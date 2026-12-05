import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import type { BrowserWindow } from 'electron';
import { UpdateController, type UpdateDependencies, type UpdateDriver, type UpdateState } from '../src/main/updates.ts';

class FakeUpdater extends EventEmitter implements UpdateDriver {
  autoDownload = true;
  autoInstallOnAppQuit = true;
  autoRunAppAfterInstall = false;
  allowPrerelease = true;
  allowDowngrade = true;
  checkCalls = 0;
  downloadCalls = 0;
  installCalls = 0;
  offerUpdate = true;
  checkError?: Error;
  downloadError?: Error;
  installError?: Error;
  downloadGate?: Promise<void>;

  async checkForUpdates() {
    this.checkCalls++;
    this.emit('checking-for-update');
    if (this.checkError) throw this.checkError;
    this.emit(this.offerUpdate ? 'update-available' : 'update-not-available', { version: this.offerUpdate ? '0.1.1' : '0.1.0' });
    return { updateInfo: { version: '0.1.1' } };
  }

  async downloadUpdate() {
    this.downloadCalls++;
    this.emit('download-progress', { percent: 37 });
    await this.downloadGate;
    if (this.downloadError) throw this.downloadError;
    this.emit('update-downloaded', { version: '0.1.1' });
    return ['/cache/update.AppImage'];
  }

  quitAndInstall() {
    this.installCalls++;
    if (this.installError) this.emit('error', this.installError);
  }
}

function fixture(options: { platform?: NodeJS.Platform; packaged?: boolean; appImage?: string; beforeInstall?: () => void | Promise<void> } = {}) {
  const driver = new FakeUpdater();
  const messages: UpdateState[] = [];
  let destroyed = false;
  const window = {
    isDestroyed: () => destroyed,
    webContents: {
      isDestroyed: () => destroyed,
      send(channel: string, state: UpdateState) {
        assert.equal(channel, 'update:state');
        messages.push(state);
      },
    },
  } as unknown as BrowserWindow;
  const dependencies: UpdateDependencies = {
    runtime: () => ({
      platform: options.platform ?? 'linux',
      packaged: options.packaged ?? true,
      appImage: options.appImage ?? '/Applications/epsilon-math.AppImage',
    }),
    updater: () => driver,
  };
  const controller = new UpdateController(window, options.beforeInstall ?? (() => {}), dependencies);
  return { controller, driver, messages, destroyWindow: () => { destroyed = true; } };
}

test('checking is explicit and an available update waits for download consent', async () => {
  const { controller, driver, messages } = fixture();
  assert.equal(controller.getState().status, 'idle');
  assert.equal(driver.checkCalls, 0);
  assert.equal(driver.downloadCalls, 0);
  assert.equal(messages.length, 0);
  assert.equal((await controller.check()).status, 'available');
  assert.equal(driver.autoDownload, false);
  assert.equal(driver.autoInstallOnAppQuit, false);
  assert.equal(driver.allowPrerelease, false);
  assert.equal(driver.allowDowngrade, false);
  assert.equal(driver.downloadCalls, 0);
});

test('download reports progress and requires a separate install request', async () => {
  const { controller, driver, messages } = fixture();
  await controller.check();
  assert.deepEqual(await controller.download(), { status: 'ready', version: '0.1.1', percent: 100 });
  assert.ok(messages.some(state => state.status === 'downloading' && state.percent === 37));
  assert.equal(driver.installCalls, 0);
  await controller.download();
  assert.equal(driver.downloadCalls, 1);
});

test('download and install cannot skip verification of an available and downloaded update', async () => {
  const { controller, driver } = fixture();
  assert.equal((await controller.download()).status, 'error');
  assert.equal((await controller.install()).status, 'error');
  await controller.check();
  assert.equal((await controller.install()).status, 'error');
  assert.equal(driver.downloadCalls, 0);
  assert.equal(driver.installCalls, 0);
});

test('concurrent actions share one operation and never install during an unfinished download', async () => {
  const { controller, driver } = fixture();
  await Promise.all([controller.check(), controller.check()]);
  assert.equal(driver.checkCalls, 1);
  let release!: () => void;
  driver.downloadGate = new Promise(resolve => { release = resolve; });
  const first = controller.download();
  const second = controller.download();
  const install = controller.install();
  await Promise.resolve();
  assert.equal(driver.downloadCalls, 1);
  assert.equal(driver.installCalls, 0);
  release();
  await Promise.all([first, second, install]);
  assert.equal(driver.downloadCalls, 1);
  assert.equal(driver.installCalls, 0);
});

test('installation awaits backup and repeated clicks cannot run it twice', async () => {
  let release!: () => void;
  let backupCalls = 0;
  const backup = new Promise<void>(resolve => { release = resolve; });
  const { controller, driver } = fixture({ beforeInstall: () => { backupCalls++; return backup; } });
  await controller.check();
  await controller.download();
  const first = controller.install();
  const second = controller.install();
  await Promise.resolve();
  assert.equal(controller.getState().status, 'installing');
  assert.equal(backupCalls, 1);
  assert.equal(driver.installCalls, 0);
  release();
  await Promise.all([first, second]);
  await controller.install();
  assert.equal(backupCalls, 1);
  assert.equal(driver.installCalls, 1);
});

test('a failed backup preserves the download and allows retry without quitting', async () => {
  let failBackup = true;
  const { controller, driver } = fixture({ beforeInstall: () => { if (failBackup) throw new Error('Backup disk is full.'); } });
  await controller.check();
  await controller.download();
  assert.equal((await controller.install()).status, 'error');
  assert.equal(driver.installCalls, 0);
  failBackup = false;
  assert.equal((await controller.check()).status, 'ready');
  await controller.install();
  assert.equal(driver.installCalls, 1);
  assert.equal(driver.checkCalls, 1);
  assert.equal(driver.downloadCalls, 1);
});

test('network failures and installer errors are visible and retryable', async () => {
  const { controller, driver } = fixture();
  driver.checkError = new Error('Offline.');
  assert.match((await controller.check()).message!, /Offline/);
  driver.checkError = undefined;
  await controller.check();
  driver.downloadError = new Error('Connection interrupted.');
  assert.equal((await controller.download()).status, 'error');
  driver.downloadError = undefined;
  await controller.download();
  driver.installError = new Error('AppImage is read-only.');
  assert.match((await controller.install()).message!, /read-only/);
  driver.installError = undefined;
  assert.equal((await controller.install()).status, 'installing');
  assert.equal(driver.installCalls, 2);
});

test('unsupported installation types make no network requests', async () => {
  for (const options of [{ platform: 'darwin' as const }, { packaged: false }, { appImage: '' }, { platform: 'win32' as const }]) {
    const { controller, driver } = fixture(options);
    const state = await controller.check();
    assert.equal(state.status, 'error');
    assert.ok(state.message);
    assert.equal(driver.checkCalls, 0);
  }
});

test('the current version, closed window and disposal are handled safely', async () => {
  const { controller, driver, messages, destroyWindow } = fixture();
  driver.offerUpdate = false;
  assert.equal((await controller.check()).status, 'up-to-date');
  const snapshot = controller.getState();
  snapshot.status = 'error';
  assert.equal(controller.getState().status, 'up-to-date');
  destroyWindow();
  const before = messages.length;
  driver.emit('download-progress', { percent: Number.NaN });
  assert.equal(messages.length, before);
  controller.dispose();
  assert.equal(driver.listenerCount('download-progress'), 0);
  await controller.check();
  assert.equal(driver.checkCalls, 1);
});

test('a packaged Mac uses its dedicated driver and awaits the native handoff', async () => {
  const driver = new FakeUpdater();
  let called = 0, finished = false;
  driver.quitAndInstall = async () => { await Promise.resolve(); finished = true; };
  const window = { isDestroyed: () => false, webContents: { isDestroyed: () => false, send() {} } } as unknown as BrowserWindow;
  const controller = new UpdateController(window, () => {}, {
    runtime: () => ({platform:'darwin', packaged:true}),
    updater: () => { throw new Error('Linux updater must not run on Mac'); },
    macUpdater: () => { called++; return driver; },
  });
  assert.equal((await controller.check()).status, 'available');
  assert.equal((await controller.download()).status, 'ready');
  assert.equal((await controller.install()).status, 'installing');
  assert.equal(called,1);
  assert.equal(finished,true);
});
