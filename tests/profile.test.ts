import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, linkSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { profileDirectory, requirePreviewDirectory } from '../src/main/profile.ts';

test('stable and preview use different profiles even with the same test override', () => {
  const base = join(tmpdir(), 'epsilon-profile-container');
  assert.equal(profileDirectory(base, false), join(base, 'epsilon-math'));
  assert.equal(profileDirectory(base, true), join(base, 'epsilon-math-preview'));
  assert.equal(profileDirectory(base, false, base), base);
  assert.equal(profileDirectory(base, true, base), join(base, 'preview'));
});

test('preview rejects a selected study folder and a config redirected outside its profile', t => {
  const root = mkdtempSync(join(tmpdir(), 'epsilon-profile-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const profile = join(root, 'preview');
  assert.throws(() => requirePreviewDirectory(profile, join(root, 'stable')), /own progress folder/);
  assert.equal(requirePreviewDirectory(profile, join(profile, 'data')), join(profile, 'data'));
});

test('preview rejects profile, data or SQLite symlinks before opening a database', t => {
  const root = mkdtempSync(join(tmpdir(), 'epsilon-profile-symlink-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const stable = join(root, 'stable');
  mkdirSync(stable);
  writeFileSync(join(stable, 'progress.sqlite'), 'stable-sentinel');
  const profile = join(root, 'preview');
  symlinkSync(stable, profile, 'dir');
  assert.throws(() => requirePreviewDirectory(profile, join(profile, 'data')), /symbolic link/);
  rmSync(profile);
  mkdirSync(profile);
  symlinkSync(stable, join(profile, 'data'), 'dir');
  assert.throws(() => requirePreviewDirectory(profile, join(profile, 'data')), /symbolic link/);
  rmSync(join(profile, 'data'));
  mkdirSync(join(profile, 'data'));
  symlinkSync(join(stable, 'progress.sqlite'), join(profile, 'data', 'progress.sqlite'));
  assert.throws(() => requirePreviewDirectory(profile, join(profile, 'data')), /symbolic link/);
  assert.equal(readFileSync(join(stable, 'progress.sqlite'), 'utf8'), 'stable-sentinel');
  rmSync(join(profile, 'data', 'progress.sqlite'));
  symlinkSync(join(stable, 'not-created.sqlite'), join(profile, 'data', 'progress.sqlite'));
  assert.throws(() => requirePreviewDirectory(profile, join(profile, 'data')), /symbolic link/);
  rmSync(join(profile, 'data', 'progress.sqlite'));
  linkSync(join(stable, 'progress.sqlite'), join(profile, 'data', 'progress.sqlite'));
  assert.throws(() => requirePreviewDirectory(profile, join(profile, 'data')), /linked to another profile/);
});
