/** Revision-guarded durable writes. Only the desktop process owns the database. */
export function createProgressStore(api) {
  let revision = 0;
  let tail = Promise.resolve();
  let committed = null;

  function accept(snapshot) {
    if (!Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0) {
      throw new Error("The saved progress revision is invalid.");
    }
    revision = snapshot.revision;
    committed = structuredClone(snapshot.state);
  }

  async function write(candidate,activity) {
    const expected = revision;
    try {
      const receipt = await api.save({ state: candidate, revision: expected, ...(activity?{activity}:{}) });
      if (
        !Number.isSafeInteger(receipt.revision) ||
        receipt.revision <= expected
      ) {
        throw new Error("The database did not confirm the save.");
      }
      revision = receipt.revision;
      committed = structuredClone(candidate);
    } catch (error) {
      // An IPC response can fail after the database transaction committed. Inspect
      // its actual revision before retrying so one answer can never earn twice.
      try {
        const current = await api.bootstrap();
        if (
          current.revision > expected &&
          equalState(current.state, candidate)
        ) {
          accept(current);
          return;
        }
      } catch {
        // Retain the original write failure and leave the staged answer intact.
      }
      throw error;
    }
  }

  return {
    accept,
    save(next,activity) {
      const candidate = structuredClone(next);
      const metadata=activity?structuredClone(activity):undefined;
      const result = tail.then(() => write(candidate,metadata));
      tail = result.catch(() => {});
      return result;
    },
    async flush() {
      await tail;
    },
    get revision() {
      return revision;
    },
    get committed() {
      return structuredClone(committed);
    },
  };
}

function equalState(left, right) {
  if (left === right) return true;
  if (!left || !right || typeof left !== "object" || typeof right !== "object")
    return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) => Object.hasOwn(right, key) && equalState(left[key], right[key]),
    )
  );
}
