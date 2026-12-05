import assert from "node:assert/strict";
import { test } from "node:test";
import { createProgressStore } from "../src/renderer/progress-store.js";

test("renderer writes use successive revisions and snapshot their input", async () => {
  let revision = 4;
  const writes: unknown[] = [];
  const api = {
    async save(request: { state: unknown; revision: number }) {
      assert.equal(request.revision, revision);
      await new Promise((resolve) => setTimeout(resolve, 5));
      writes.push(request.state);
      return { revision: ++revision };
    },
    async bootstrap() {
      return { state: null, revision };
    },
  };
  const store = createProgressStore(api);
  store.accept({ state: { attempts: 0 }, revision });
  const first = { attempts: 1 };
  const writing = store.save(first);
  first.attempts = 100;
  await Promise.all([writing, store.save({ attempts: 2 })]);
  assert.deepEqual(writes, [{ attempts: 1 }, { attempts: 2 }]);
  assert.equal(store.revision, 6);
  assert.deepEqual(store.committed, { attempts: 2 });
});

test("a failed transaction retains its revision and can be retried once", async () => {
  let failed = true;
  let commits = 0;
  const store = createProgressStore({
    async save(request: { state: unknown; revision: number }) {
      assert.equal(request.revision, 2);
      if (failed) throw new Error("Disk full");
      commits++;
      return { revision: 3 };
    },
    async bootstrap() {
      return { state: { attempts: 1 }, revision: 2 };
    },
  });
  store.accept({ state: { attempts: 1 }, revision: 2 });
  await assert.rejects(store.save({ attempts: 2 }), /Disk full/);
  assert.equal(store.revision, 2);
  assert.deepEqual(store.committed, { attempts: 1 });
  failed = false;
  await store.save({ attempts: 2 });
  assert.equal(commits, 1);
  assert.equal(store.revision, 3);
});

test("a lost acknowledgement is reconciled from the committed database state", async () => {
  let revision = 1;
  let persisted: unknown = { attempts: 1 };
  let calls = 0;
  const store = createProgressStore({
    async save(request: { state: unknown; revision: number }) {
      persisted = request.state;
      revision++;
      calls++;
      throw new Error("Response interrupted");
    },
    async bootstrap() {
      return { state: persisted, revision };
    },
  });
  store.accept({ state: persisted, revision });
  await store.save({ attempts: 2 });
  await store.flush();
  assert.equal(calls, 1);
  assert.equal(store.revision, 2);
  assert.deepEqual(store.committed, { attempts: 2 });
});

test("a different committed snapshot is never treated as a successful save", async () => {
  const store = createProgressStore({
    async save() {
      throw new Error("Revision conflict");
    },
    async bootstrap() {
      return { state: { attempts: 9 }, revision: 3 };
    },
  });
  store.accept({ state: { attempts: 1 }, revision: 1 });
  await assert.rejects(store.save({ attempts: 2 }), /Revision conflict/);
  assert.deepEqual(store.committed, { attempts: 1 });
});
