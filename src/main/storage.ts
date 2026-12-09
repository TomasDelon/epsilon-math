import { randomUUID } from 'node:crypto';
import {
  chmodSync, closeSync, existsSync, fsyncSync, linkSync, mkdirSync, openSync, rmSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import * as activity from './activity-log.ts';

export const MAX_SNAPSHOT_BYTES = 2 * 1024 * 1024;
export type ProgressSnapshot = Record<string, unknown>;
export type StoredProgress = { revision: number; state: ProgressSnapshot | null };
export type ProgressErrorCode = 'VALIDATION' | 'CONFLICT' | 'CORRUPT' | 'STORAGE' | 'BACKUP' | 'EMPTY' | 'CLOSED';

export class ProgressStoreError extends Error {
  readonly code: ProgressErrorCode;

  constructor(code: ProgressErrorCode, message: string, cause?: unknown) {
    super(message, { cause });
    this.name = 'ProgressStoreError';
    this.code = code;
  }
}

const ROOT_COUNTERS = ['xp', 'wins', 'attempts', 'independent', 'reviews', 'recoveries', 'answerStreak', 'bestAnswerStreak'];
const RECORD_COUNTERS = ['stage', 'due', 'attempts', 'correct', 'lastAt'];
const UNSAFE_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

function isRecord(value: unknown): value is ProgressSnapshot {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function requireCounter(value: unknown, name: string): void {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new ProgressStoreError('VALIDATION', `${name} must be a non-negative, finite integer.`);
  }
}

// Validate JSON values before serialization so getters, NaN and cycles cannot silently change a snapshot.
function validateJson(value: unknown, parents = new Set<object>(), depth = 0): void {
  if (depth > 64) throw new ProgressStoreError('VALIDATION', 'The progress file is nested too deeply.');
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number' && Number.isFinite(value)) return;
  if (typeof value !== 'object' || (!Array.isArray(value) && !isRecord(value))) {
    throw new ProgressStoreError('VALIDATION', 'Progress must contain only finite numbers and JSON data.');
  }
  if (parents.has(value)) throw new ProgressStoreError('VALIDATION', 'Progress contains a circular reference.');
  parents.add(value);
  for (const key of Reflect.ownKeys(value)) {
    if (Array.isArray(value) && key === 'length') continue;
    if (typeof key !== 'string' || UNSAFE_KEYS.has(key)) {
      throw new ProgressStoreError('VALIDATION', 'Progress contains an unsafe property name.');
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
    if (!descriptor.enumerable || !('value' in descriptor)) {
      throw new ProgressStoreError('VALIDATION', 'Progress contains a property that cannot be saved as JSON.');
    }
    if (Array.isArray(value) && !/^(0|[1-9]\d*)$/.test(key)) {
      throw new ProgressStoreError('VALIDATION', 'Progress contains a non-JSON array property.');
    }
    validateJson(descriptor.value, parents, depth + 1);
  }
  if (Array.isArray(value) && Object.keys(value).length !== value.length) {
    throw new ProgressStoreError('VALIDATION', 'Progress contains an incomplete array.');
  }
  parents.delete(value);
}

function validDate(value: unknown): boolean {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

function validateKnownContainers(value: ProgressSnapshot): void {
  for (const key of ['settings', 'earned', 'daily']) {
    if (Object.hasOwn(value, key) && !isRecord(value[key])) {
      throw new ProgressStoreError('VALIDATION', `${key} must be an object.`);
    }
  }
  for (const key of ['days', 'followUps']) {
    if (Object.hasOwn(value, key) && !Array.isArray(value[key])) {
      throw new ProgressStoreError('VALIDATION', `${key} must be an array.`);
    }
  }
  const settings = value.settings as ProgressSnapshot | undefined;
  if (settings) {
    if (Object.hasOwn(settings, 'sound') && typeof settings.sound !== 'boolean') {
      throw new ProgressStoreError('VALIDATION', 'The sound preference must be a boolean.');
    }
    if (Object.hasOwn(settings, 'theme') && !['system', 'light', 'dark'].includes(settings.theme as string)) {
      throw new ProgressStoreError('VALIDATION', 'The appearance preference is invalid.');
    }
    if (Object.hasOwn(settings, 'size') && ![6, 12, 20].includes(settings.size as number)) {
      throw new ProgressStoreError('VALIDATION', 'The session length preference is invalid.');
    }
    if (Object.hasOwn(settings, 'dailyGoal') && ![0, 3, 5, 10].includes(settings.dailyGoal as number)) {
      throw new ProgressStoreError('VALIDATION', 'The daily goal preference is invalid.');
    }
  }
  const daily = value.daily as ProgressSnapshot | undefined;
  if (daily) {
    if (Object.hasOwn(daily, 'date') && daily.date !== '' && !validDate(daily.date)) {
      throw new ProgressStoreError('VALIDATION', 'The daily progress date is invalid.');
    }
    if (Object.hasOwn(daily, 'wins')) requireCounter(daily.wins, 'Daily wins');
  }
  if (Array.isArray(value.days) && !value.days.every(validDate)) {
    throw new ProgressStoreError('VALIDATION', 'Practice days must be valid calendar dates.');
  }
  for (const [id, earnedAt] of Object.entries((value.earned as ProgressSnapshot | undefined) ?? {})) {
    requireCounter(earnedAt, `Achievement ${id}, unlock date`);
  }
  for (const pending of (value.followUps as unknown[] | undefined) ?? []) {
    if (!isRecord(pending) || typeof pending.id !== 'string' || !pending.id) {
      throw new ProgressStoreError('VALIDATION', 'A follow-up exercise has an invalid ID.');
    }
    requireCounter(pending.after, `Follow-up ${pending.id}, due attempt`);
  }
}

function serializeSnapshot(value: unknown): string {
  validateJson(value);
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.records)) {
    throw new ProgressStoreError('VALIDATION', 'Expected a version 1 ε-math progress file with an exercise record object.');
  }
  validateKnownContainers(value);
  for (const key of ROOT_COUNTERS) {
    if (Object.hasOwn(value, key)) requireCounter(value[key], key);
  }
  for (const [id, record] of Object.entries(value.records)) {
    if (!isRecord(record)) throw new ProgressStoreError('VALIDATION', `Exercise ${id} has an invalid record.`);
    if (Object.hasOwn(record, 'everCorrect') && typeof record.everCorrect !== 'boolean') {
      throw new ProgressStoreError('VALIDATION', `Exercise ${id}, everCorrect must be a boolean.`);
    }
    if (Object.hasOwn(record, 'last') && !['correct', 'wrong', 'assisted'].includes(record.last as string)) {
      throw new ProgressStoreError('VALIDATION', `Exercise ${id} has an invalid last result.`);
    }
    if (typeof record.stage === 'number' && record.stage > 6) {
      throw new ProgressStoreError('VALIDATION', `Exercise ${id} has an unsupported review stage.`);
    }
    for (const key of RECORD_COUNTERS) {
      if (Object.hasOwn(record, key)) requireCounter(record[key], `Exercise ${id}, ${key}`);
    }
  }
  const serialized = JSON.stringify(value);
  if (Buffer.byteLength(serialized, 'utf8') > MAX_SNAPSHOT_BYTES) {
    throw new ProgressStoreError('VALIDATION', 'The progress file exceeds the 2 MiB limit.');
  }
  return serialized;
}

export function validateProgressSnapshot(value:unknown):ProgressSnapshot { return JSON.parse(serializeSnapshot(value)) as ProgressSnapshot; }

function readSnapshot(database: DatabaseSync): StoredProgress {
  const row = database.prepare('SELECT revision, snapshot FROM progress WHERE id = 1').get();
  if (!row || typeof row.revision !== 'number' || !Number.isSafeInteger(row.revision) || row.revision < 0) {
    throw new ProgressStoreError('CORRUPT', 'The saved progress revision is invalid.');
  }
  if (row.snapshot === null) return { revision: row.revision, state: null };
  if (typeof row.snapshot !== 'string') throw new ProgressStoreError('CORRUPT', 'The saved progress is invalid.');
  try {
    const state: unknown = JSON.parse(row.snapshot);
    serializeSnapshot(state);
    return { revision: row.revision, state: state as ProgressSnapshot };
  } catch (cause) {
    throw new ProgressStoreError('CORRUPT', 'The saved progress failed validation. Restore a verified backup.', cause);
  }
}

function checkDatabase(database: DatabaseSync): void {
  const version = database.prepare('PRAGMA user_version').get()?.user_version;
  if (version !== 1) throw new ProgressStoreError('CORRUPT', 'This progress database uses an unsupported schema version.');
  const results = database.prepare('PRAGMA quick_check').all();
  if (results.length !== 1 || results[0]?.quick_check !== 'ok') {
    throw new ProgressStoreError('CORRUPT', 'The progress database failed its integrity check. Restore a verified backup.');
  }
  readSnapshot(database);
}

function localDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export class ProgressStore {
  readonly path: string;
  readonly backupDirectory: string;
  private database: DatabaseSync;
  private closed = false;
  private readonly activityEnabled:boolean;

  constructor(directory: string, activityEnabled=false) {
    this.activityEnabled=activityEnabled;
    this.path = join(resolve(directory), 'progress.sqlite');
    this.backupDirectory = join(resolve(directory), 'backups');
    let opened: DatabaseSync | undefined;
    try {
      mkdirSync(resolve(directory), { recursive: true, mode: 0o700 });
      opened = new DatabaseSync(this.path, { timeout: 5000 });
      chmodSync(this.path, 0o600);
      opened.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA trusted_schema = OFF;');
      opened.exec('BEGIN IMMEDIATE');
      const schemaVersion = opened.prepare('PRAGMA user_version').get()?.user_version;
      if (schemaVersion === 0) {
        const tables = opened.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all();
        if (tables.length) throw new ProgressStoreError('CORRUPT', 'The file contains an unrecognized progress database.');
        opened.exec(`
          CREATE TABLE progress (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            revision INTEGER NOT NULL CHECK (revision >= 0),
            snapshot TEXT CHECK (snapshot IS NULL OR (json_valid(snapshot) AND length(CAST(snapshot AS BLOB)) <= ${MAX_SNAPSHOT_BYTES})),
            updated_at TEXT NOT NULL
          ) STRICT;
          INSERT INTO progress VALUES (1, 0, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
          PRAGMA user_version = 1;
        `);
      }
      opened.exec('COMMIT');
      checkDatabase(opened);
      if(activityEnabled){
        activity.activitySchema(opened);
        const existing=readSnapshot(opened).state;
        if(existing){opened.exec('BEGIN IMMEDIATE');activity.recordProgressActivity(opened,existing,existing,{});opened.exec('COMMIT');}
      }
      this.database = opened;
    } catch (cause) {
      opened?.close();
      if (cause instanceof ProgressStoreError) throw cause;
      throw new ProgressStoreError('STORAGE', 'Could not open the local progress database. Existing files were kept.', cause);
    }
  }

  load(): StoredProgress {
    this.requireOpen();
    try {
      return readSnapshot(this.database);
    } catch (cause) {
      if (cause instanceof ProgressStoreError) throw cause;
      throw new ProgressStoreError('CORRUPT', 'Could not read the saved progress. Restore a verified backup.', cause);
    }
  }

  save(state: unknown, expectedRevision: number, meta?:unknown): { revision: number } {
    return this.write(state, expectedRevision, false,meta);
  }

  // Imports and explicit resets retain a verified copy of the exact revision being replaced.
  replace(state: unknown, expectedRevision: number, kind:'restore'|'web-migration'='restore'): { revision: number } {
    return this.write(state, expectedRevision, true,{kind});
  }

  export(): string {
    const { state } = this.load();
    if (state === null) throw new ProgressStoreError('EMPTY', 'There is no saved progress to export yet.');
    return serializeSnapshot(state);
  }

  backup(): string {
    this.load();
    return this.createBackup(`manual-${Date.now()}-${randomUUID()}.sqlite`);
  }

  private requireActivity(){this.requireOpen();if(!this.activityEnabled)throw Error('Local activity history is unavailable in this build.');}
  saveTiming(entries:unknown){this.requireActivity();this.database.exec('BEGIN IMMEDIATE');try{activity.saveTiming(this.database,entries);this.database.exec('COMMIT');}catch(e){this.database.exec('ROLLBACK');throw e;}}
  history(offset=0,limit=50){this.requireActivity();return activity.listHistory(this.database,offset,limit);}
  historyExport(){this.requireActivity();return activity.exportHistory(this.database,this.load().state);}
  addFeedback(value:unknown,version:string){this.requireActivity();return activity.addFeedback(this.database,value,version);}
  feedback(){this.requireActivity();return activity.listFeedback(this.database);}
  removeFeedback(id:unknown){this.requireActivity();return activity.removeFeedback(this.database,id);}
  encryptedFeedback(){this.requireActivity();return activity.encryptFeedback(this.feedback());}

  close(): void {
    if (this.closed) return;
    this.database.close();
    this.closed = true;
  }

  private requireOpen(): void {
    if (this.closed) throw new ProgressStoreError('CLOSED', 'The progress database is closed.');
  }

  private requireRevision(expectedRevision: number): StoredProgress {
    requireCounter(expectedRevision, 'Expected revision');
    const current = this.load();
    if (current.revision !== expectedRevision) {
      throw new ProgressStoreError('CONFLICT', 'Progress changed since it was loaded. Reload it before saving.');
    }
    return current;
  }

  private write(state: unknown, expectedRevision: number, replacing: boolean, meta?:unknown): { revision: number } {
    this.requireOpen();
    const snapshot = serializeSnapshot(state);
    const current = this.requireRevision(expectedRevision);
    if (expectedRevision === Number.MAX_SAFE_INTEGER) {
      throw new ProgressStoreError('VALIDATION', 'The progress revision limit has been reached.');
    }
    if (replacing) {
      const file = this.createBackup(`before-replace-${Date.now()}-${randomUUID()}.sqlite`);
      const backedUp = this.verifyBackup(file);
      if (backedUp.revision !== expectedRevision) {
        throw new ProgressStoreError('CONFLICT', 'Progress changed while preparing its backup. Reload it before importing.');
      }
    } else if (current.state !== null) {
      const daily = `daily-${localDate()}.sqlite`;
      const file = join(this.backupDirectory, daily);
      if (existsSync(file)) this.verifyBackup(file);
      else this.createBackup(daily);
    }
    try {
      this.database.exec('BEGIN IMMEDIATE');
      this.requireRevision(expectedRevision);
      this.database.prepare('UPDATE progress SET revision = ?, snapshot = ?, updated_at = ? WHERE id = 1')
        .run(expectedRevision + 1, snapshot, new Date().toISOString());
      if(this.activityEnabled){const next=JSON.parse(snapshot);activity.recordProgressActivity(this.database,replacing?next:current.state,next,replacing?{kind:(meta as {kind?:string})?.kind??'restore'}:meta);}
      this.database.exec('COMMIT');
      return { revision: expectedRevision + 1 };
    } catch (cause) {
      if (this.database.isTransaction) this.database.exec('ROLLBACK');
      if (cause instanceof ProgressStoreError) throw cause;
      throw new ProgressStoreError('STORAGE', 'Could not save progress. The previous revision was kept.', cause);
    }
  }

  private verifyBackup(file: string): StoredProgress {
    let backup: DatabaseSync | undefined;
    try {
      backup = new DatabaseSync(file, { readOnly: true });
      checkDatabase(backup);
      return readSnapshot(backup);
    } catch (cause) {
      throw new ProgressStoreError('BACKUP', 'A progress backup failed validation. The current progress was kept.', cause);
    } finally {
      backup?.close();
    }
  }

  private createBackup(name: string): string {
    const target = join(this.backupDirectory, name);
    const temporary = join(this.backupDirectory, `.pending-${randomUUID()}.sqlite`);
    try {
      mkdirSync(this.backupDirectory, { recursive: true, mode: 0o700 });
      // VACUUM INTO includes committed WAL data and creates a consistent standalone database.
      this.database.prepare('VACUUM INTO ?').run(temporary);
      chmodSync(temporary, 0o600);
      this.verifyBackup(temporary);
      const descriptor = openSync(temporary, 'r');
      try { fsyncSync(descriptor); } finally { closeSync(descriptor); }
      try {
        // Publish the completed file atomically without replacing a concurrent daily backup.
        linkSync(temporary, target);
      } catch (cause) {
        if ((cause as NodeJS.ErrnoException).code !== 'EEXIST') throw cause;
        this.verifyBackup(target);
      }
      return target;
    } catch (cause) {
      if (cause instanceof ProgressStoreError) throw cause;
      throw new ProgressStoreError('BACKUP', 'Could not create a progress backup. The current progress was kept.', cause);
    } finally {
      rmSync(temporary, { force: true });
    }
  }
}
