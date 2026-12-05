import { lstatSync, mkdirSync, realpathSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

/** Preview identity is compiled into the binary, never selected by a renderer or environment flag. */
export function profileDirectory(appData: string, preview: boolean, override?: string): string {
  if (!preview) return override ? resolve(override) : join(appData, 'epsilon-math');
  // An override is a test container, not permission to reuse a stable profile.
  return override ? join(resolve(override), 'preview') : join(appData, 'epsilon-math-preview');
}

export function requirePreviewDirectory(profile: string, requested: string): string {
  const expected = join(profile, 'data');
  if (resolve(requested) !== resolve(expected)) {
    throw new Error('This preview uses its own progress folder. Your study folder has not been opened.');
  }
  for (const path of [profile, expected, ...['progress.sqlite', 'progress.sqlite-wal', 'progress.sqlite-shm', 'backups'].map(name => join(expected, name))]) {
    let stat;
    try { stat = lstatSync(path); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue; throw error; }
    if (stat.isSymbolicLink()) {
      throw new Error('The preview progress folder cannot be a symbolic link.');
    }
    if (stat.isFile() && stat.nlink > 1) throw new Error('Preview progress files cannot be linked to another profile.');
  }
  mkdirSync(profile, { recursive: true, mode: 0o700 });
  mkdirSync(expected, { recursive: true, mode: 0o700 });
  if (!realpathSync(expected).startsWith(realpathSync(profile) + sep)) {
    throw new Error('The preview progress folder must stay inside its own profile.');
  }
  return expected;
}
