import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { MAX_SNAPSHOT_BYTES, ProgressStore, ProgressStoreError } from '../src/main/storage.ts';

function fixture(t: test.TestContext) {
  const directory = mkdtempSync(join(tmpdir(), 'epsilon-progress-test-'));
  const store = new ProgressStore(directory);
  t.after(() => { store.close(); rmSync(directory, { recursive: true, force: true }); });
  return { directory, store };
}

function snapshot(wins = 1) {
  return {
    version: 1, xp: wins * 10, wins, attempts: wins, independent: wins,
    records: { 'future-exercise-id': { attempts: wins, correct: wins, stage: 1, due: 12345, future: { confidence: 0.7 } } },
    settings: { sound: false, size: 12, futureSetting: ['keep', 12] },
    futureRoot: { value: 'preserved' },
  };
}

function code(expected: string) {
  return (error: unknown) => error instanceof ProgressStoreError && error.code === expected;
}

function backupSnapshot(file: string) {
  const backup = new DatabaseSync(file, { readOnly: true });
  try {
    assert.equal(backup.prepare('PRAGMA quick_check').get()?.quick_check, 'ok');
    const row = backup.prepare('SELECT revision, snapshot FROM progress WHERE id=1').get()!;
    return { revision: row.revision, state: row.snapshot === null ? null : JSON.parse(row.snapshot as string) };
  } finally { backup.close(); }
}

test('new progress, save, export and reopen preserve all fields and unknown exercise IDs', t => {
  const { directory, store } = fixture(t);
  assert.deepEqual(store.load(), { revision: 0, state: null });
  assert.throws(() => store.export(), code('EMPTY'));
  assert.deepEqual(store.save(snapshot(), 0), { revision: 1 });
  const loaded = store.load();
  assert.deepEqual(loaded, { revision: 1, state: snapshot() });
  loaded.state!.xp = 9999;
  assert.equal(store.load().state!.xp, 10);
  assert.deepEqual(JSON.parse(store.export()), snapshot());
  store.close();
  const reopened = new ProgressStore(directory);
  try { assert.deepEqual(reopened.load(), { revision: 1, state: snapshot() }); }
  finally { reopened.close(); }
  assert.throws(() => store.save(snapshot(), 1), code('CLOSED'));
});

test('independent database connections reject a stale revision without losing progress', t => {
  const { directory, store } = fixture(t);
  store.save(snapshot(1), 0);
  const second = new ProgressStore(directory);
  try {
    const old = second.load();
    store.save(snapshot(2), 1);
    assert.throws(() => second.save(snapshot(3), old.revision), code('CONFLICT'));
    assert.throws(() => second.replace(snapshot(3), old.revision), code('CONFLICT'));
    assert.deepEqual(second.load(), { revision: 2, state: snapshot(2) });
    assert.deepEqual(second.save(snapshot(3), second.load().revision), { revision: 3 });
    assert.deepEqual(store.load(), { revision: 3, state: snapshot(3) });
  } finally { second.close(); }
});

test('invalid imports and prototype pollution never modify saved progress or create a backup', t => {
  const { store } = fixture(t);
  store.save(snapshot(), 0);
  const cyclic: Record<string, unknown> = { version: 1, records: {} };
  cyclic.loop = cyclic;
  const inputs = [
    { version: 2, records: {} }, { version: 1, records: [] },
    { version: 1, records: {}, xp: NaN }, { version: 1, records: {}, wins: -1 },
    { version: 1, records: {}, attempts: 1.5 }, { version: 1, records: {}, reviews: '3' },
    { version: 1, records: { one: null } }, { version: 1, records: { one: { due: Infinity } } },
    { version: 1, records: {}, unknown: { value: Infinity } },
    { version: 1, records: {}, functionValue: () => 1 }, cyclic,
    JSON.parse('{"version":1,"records":{},"__proto__":{"polluted":true}}'),
    JSON.parse('{"version":1,"records":{"one":{"constructor":{"prototype":{"polluted":true}}}}}'),
    Object.assign(Object.create({ polluted: true }), { version: 1, records: {} }),
  ];
  for (const invalid of inputs) assert.throws(() => store.replace(invalid, 1), code('VALIDATION'));
  assert.deepEqual(store.load(), { revision: 1, state: snapshot() });
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.throws(() => readdirSync(store.backupDirectory), { code: 'ENOENT' });
  assert.throws(() => store.save(snapshot(), -1), code('VALIDATION'));
});

test('the size limit counts UTF-8 bytes and every successful export fits the import limit', t => {
  const { store } = fixture(t);
  const empty = { version: 1, records: {}, payload: '' };
  const overhead = Buffer.byteLength(JSON.stringify(empty));
  const exact = { ...empty, payload: 'a'.repeat(MAX_SNAPSHOT_BYTES - overhead) };
  store.save(exact, 0);
  assert.equal(Buffer.byteLength(store.export()), MAX_SNAPSHOT_BYTES);
  assert.throws(() => store.replace({ ...empty, payload: exact.payload + 'a' }, 1), code('VALIDATION'));
  assert.throws(() => store.replace({ ...empty, payload: 'é'.repeat(MAX_SNAPSHOT_BYTES / 2) }, 1), code('VALIDATION'));
  assert.equal(store.load().revision, 1);
});

test('VACUUM backups include WAL progress and daily backups remain capped at one', t => {
  const { directory, store } = fixture(t);
  store.save(snapshot(1), 0);
  const concurrentReader = new DatabaseSync(store.path);
  try {
    assert.equal(concurrentReader.prepare('PRAGMA journal_mode').get()?.journal_mode, 'wal');
    concurrentReader.exec('BEGIN');
    concurrentReader.prepare('SELECT revision FROM progress').get();
    store.save(snapshot(2), 1);
    const manual = store.backup();
    assert.deepEqual(backupSnapshot(manual), { revision: 2, state: snapshot(2) });
    store.save(snapshot(3), 2);
    const daily = readdirSync(store.backupDirectory).filter(file => file.startsWith('daily-'));
    assert.equal(daily.length, 1);
    assert.deepEqual(backupSnapshot(join(store.backupDirectory, daily[0])), { revision: 1, state: snapshot(1) });
    assert(!readdirSync(store.backupDirectory).some(file => file.startsWith('.pending-')));
    assert.equal(concurrentReader.prepare('SELECT revision FROM progress').get()?.revision, 1);
    concurrentReader.exec('ROLLBACK');
    assert.equal(concurrentReader.prepare('SELECT revision FROM progress').get()?.revision, 3);
  } finally { concurrentReader.close(); }
  assert.equal(join(directory, 'progress.sqlite'), store.path);
});

test('each replacement retains the exact previous revision in a standalone backup', t => {
  const { store } = fixture(t);
  store.save(snapshot(1), 0);
  store.replace(snapshot(3), 1);
  store.replace({ version: 1, records: {}, settings: { sound: false } }, 2);
  const copies = readdirSync(store.backupDirectory).filter(file => file.startsWith('before-replace-'));
  assert.equal(copies.length, 2);
  const states = copies.map(file => backupSnapshot(join(store.backupDirectory, file))).sort((a, b) => Number(a.revision) - Number(b.revision));
  assert.deepEqual(states, [{ revision: 1, state: snapshot(1) }, { revision: 2, state: snapshot(3) }]);
  assert.deepEqual(store.load(), { revision: 3, state: { version: 1, records: {}, settings: { sound: false } } });
});

test('a failed SQL update rolls back the transaction and keeps the previous revision', t => {
  const { store } = fixture(t);
  store.save(snapshot(), 0);
  const connection = new DatabaseSync(store.path);
  connection.exec("CREATE TRIGGER reject_update BEFORE UPDATE ON progress BEGIN SELECT RAISE(ABORT, 'simulated failed write'); END");
  try {
    assert.throws(() => store.save(snapshot(2), 1), code('STORAGE'));
    assert.deepEqual(store.load(), { revision: 1, state: snapshot() });
    connection.exec('DROP TRIGGER reject_update');
    assert.deepEqual(store.save(snapshot(2), 1), { revision: 2 });
  } finally { connection.close(); }
});

test('a corrupt daily backup is reported and cannot cause an unprotected overwrite', t => {
  const { store } = fixture(t);
  store.save(snapshot(), 0);
  store.save(snapshot(2), 1);
  const daily = readdirSync(store.backupDirectory).find(file => file.startsWith('daily-'))!;
  writeFileSync(join(store.backupDirectory, daily), 'corrupt backup');
  assert.throws(() => store.save(snapshot(3), 2), code('BACKUP'));
  assert.deepEqual(store.load(), { revision: 2, state: snapshot(2) });
});

test('database corruption is surfaced and the existing file is kept', t => {
  const directory = mkdtempSync(join(tmpdir(), 'epsilon-corrupt-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const file = join(directory, 'progress.sqlite');
  const invalid = Buffer.from('This file is not a SQLite database.');
  writeFileSync(file, invalid);
  assert.throws(() => new ProgressStore(directory), ProgressStoreError);
  assert.deepEqual(readFileSync(file), invalid);
});

test('a structurally invalid snapshot in an otherwise valid SQLite file is rejected on reopen', t => {
  const { directory, store } = fixture(t);
  store.save(snapshot(), 0);
  store.close();
  const connection = new DatabaseSync(store.path);
  connection.exec('PRAGMA ignore_check_constraints=ON');
  connection.prepare('UPDATE progress SET snapshot = ?').run('{"version":1,"records":[]}');
  connection.close();
  assert.throws(() => new ProgressStore(directory), code('CORRUPT'));
});

test('known container and field types are validated before replacing progress', t => {
  const { store } = fixture(t);
  store.save(snapshot(), 0);
  const fields: Record<string, unknown>[] = [
    { settings: [] }, { settings: null }, { settings: { sound: 'false' } },
    { settings: { theme: 2 } }, { settings: { size: '12' } }, { settings: { dailyGoal: -1 } },
    { days: {} }, { days: [1] }, { days: ['2026-02-31'] },
    { followUps: {} }, { followUps: [null] }, { followUps: [{ id: 'sign-1', after: '2' }] },
    { daily: [] }, { daily: { date: 12 } }, { daily: { date: 'not-a-date', wins: 3 } }, { daily: { date: '', wins: -1 } },
    { earned: [] }, { earned: { first: 'yesterday' } },
    { records: { 'sign-1': { everCorrect: 'true' } } },
    { records: { 'sign-1': { last: 1 } } }, { records: { 'sign-1': { stage: 7 } } },
  ];
  for (const invalid of fields) {
    assert.throws(() => store.replace({ ...snapshot(), ...invalid }, 1), code('VALIDATION'));
  }
  assert.deepEqual(store.load(), { revision: 1, state: snapshot() });
});

test('both legacy and enhanced prototype snapshots remain valid without dropping unknown data', t => {
  const { store } = fixture(t);
  const timestamp = Date.parse('2026-12-03T19:00:00Z');
  const legacy = {
    version: 1, xp: 10, attempts: 1, independent: 1, reviews: 0, recoveries: 0,
    records: { 'sign-1': { stage: 1, due: timestamp + 600000, attempts: 1, correct: 1, everCorrect: true, last: 'correct', lastAt: timestamp } },
    days: ['2026-12-03'], earned: { first: timestamp }, settings: { size: 12, theme: 'system' },
  };
  store.replace(legacy, 0);
  assert.deepEqual(store.load().state, legacy);
  const enhanced = {
    ...legacy, wins: 1, answerStreak: 1, bestAnswerStreak: 1,
    settings: { ...legacy.settings, sound: true, dailyGoal: 5, futurePreference: 'preserve' },
    daily: { date: '', wins: 0, futureDailyField: true },
    followUps: [{ id: 'sign-1', after: 3, futureFollowUpField: { keep: true } }],
    records: { ...legacy.records, 'unreleased-skill-1': { stage: 0, attempts: 1, correct: 0, due: timestamp, last: 'wrong', futureMemory: 0.81 } },
  };
  store.replace(enhanced, 1);
  assert.deepEqual(store.load().state, enhanced);
  assert.deepEqual(JSON.parse(store.export()), enhanced);
});
