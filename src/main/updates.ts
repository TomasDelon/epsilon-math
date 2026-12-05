import type { EventEmitter } from 'node:events';
import type { BrowserWindow } from 'electron';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'ready'
  | 'installing'
  | 'up-to-date'
  | 'error';

export interface UpdateState {
  status: UpdateStatus;
  version?: string;
  percent?: number;
  message?: string;
}

export interface UpdateDriver extends EventEmitter {
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  autoRunAppAfterInstall: boolean;
  allowPrerelease: boolean;
  allowDowngrade: boolean;
  checkForUpdates(): Promise<unknown>;
  downloadUpdate(): Promise<string[]>;
  quitAndInstall(isSilent?: boolean, isForceRunAfter?: boolean): void | Promise<void>;
  dispose?(): void;
}

interface UpdateRuntime {
  platform: NodeJS.Platform;
  packaged: boolean;
  appImage?: string;
}

export interface UpdateDependencies {
  runtime(): UpdateRuntime | Promise<UpdateRuntime>;
  updater(): UpdateDriver | Promise<UpdateDriver>;
  macUpdater?(): UpdateDriver | Promise<UpdateDriver>;
}

const productionDependencies: UpdateDependencies = {
  async runtime() {
    const { app } = await import('electron');
    return {
      platform: process.platform,
      packaged: app.isPackaged,
      appImage: process.env.APPIMAGE,
    };
  },
  async updater() {
    // electron-updater is CommonJS. Its default export works in Electron's ESM loader.
    const { default: electronUpdater } = await import('electron-updater');
    return electronUpdater.autoUpdater;
  },
  async macUpdater() {
    const { app } = await import('electron');
    const { MacUpdateDriver } = await import('./mac-updater.ts');
    return new MacUpdateDriver({version: app.getVersion(), executable: app.getPath('exe'), resources: process.resourcesPath, quit: () => app.quit()});
  },
};

/** Checking, downloading, and installing are separate operations. */
export class UpdateController {
  private readonly window: BrowserWindow;
  private readonly beforeInstall: () => void | Promise<void>;
  private readonly dependencies: UpdateDependencies;
  private state: UpdateState = { status: 'idle' };
  private driver?: UpdateDriver;
  private operation?: Promise<UpdateState>;
  private availableVersion?: string;
  private downloadedVersion?: string;
  private installRequested = false;
  private disposed = false;
  private listeners: Array<[string, (...args: any[]) => void]> = [];

  constructor(
    window: BrowserWindow,
    beforeInstall: () => void | Promise<void>,
    dependencies: UpdateDependencies = productionDependencies,
  ) {
    this.window = window;
    this.beforeInstall = beforeInstall;
    this.dependencies = dependencies;
  }

  getState(): UpdateState {
    return { ...this.state };
  }

  check(): Promise<UpdateState> {
    return this.run(async () => {
      if (this.installRequested) return;
      if (this.downloadedVersion) {
        this.publish({ status: 'ready', version: this.downloadedVersion, percent: 100 });
        return;
      }
      const driver = await this.initialize();
      if (!driver) return;
      this.availableVersion = undefined;
      this.publish({ status: 'checking' });
      const result = await driver.checkForUpdates();
      // Some environments disable checks without emitting a result event.
      if (this.state.status === 'checking') {
        this.publish(result
          ? { status: 'up-to-date' }
          : { status: 'error', message: 'Updates are unavailable in this installation.' });
      }
    });
  }

  download(): Promise<UpdateState> {
    return this.run(async () => {
      if (this.installRequested || this.downloadedVersion) return;
      if (!this.driver || !this.availableVersion) {
        this.publish({ status: 'error', message: 'Check for an available update before downloading.' });
        return;
      }
      this.publish({ status: 'downloading', version: this.availableVersion, percent: 0 });
      await this.driver.downloadUpdate();
    });
  }

  install(): Promise<UpdateState> {
    return this.run(async () => {
      if (this.installRequested) return;
      if (!this.driver || !this.downloadedVersion) {
        this.publish({ status: 'error', message: 'Download the update before installing it.' });
        return;
      }
      this.installRequested = true;
      this.publish({ status: 'installing', version: this.downloadedVersion, percent: 100 });
      // Flush pending saves and finish the backup before the updater can close the app.
      await this.beforeInstall();
      await this.driver.quitAndInstall(true, true);
    });
  }

  dispose(): void {
    this.disposed = true;
    for (const [event, listener] of this.listeners) this.driver?.removeListener(event, listener);
    this.listeners = [];
    this.driver?.dispose?.();
  }

  private run(action: () => Promise<void>): Promise<UpdateState> {
    if (this.operation) return this.operation;
    if (this.disposed) return Promise.resolve(this.getState());
    this.operation = Promise.resolve()
      .then(action)
      .catch(error => this.fail(error))
      .then(() => this.getState())
      .finally(() => { this.operation = undefined; });
    return this.operation;
  }

  private async initialize(): Promise<UpdateDriver | undefined> {
    if (this.driver) return this.driver;
    const runtime = await this.dependencies.runtime();
    if (!runtime.packaged) {
      this.publish({ status: 'error', message: runtime.platform === 'darwin' ? 'Updates are available from the installed Mac application.' : 'Updates are available from the installed Linux AppImage.' });
      return;
    }
    const mac = runtime.platform === 'darwin';
    if (mac ? !this.dependencies.macUpdater : (runtime.platform !== 'linux' || !runtime.appImage)) {
      this.publish({ status: 'error', message: 'Automatic updates are unavailable in this installation.' });
      return;
    }

    const driver = mac ? await this.dependencies.macUpdater!() : await this.dependencies.updater();
    if (this.disposed) return;
    driver.autoDownload = false;
    driver.autoInstallOnAppQuit = false;
    driver.autoRunAppAfterInstall = true;
    driver.allowPrerelease = false;
    driver.allowDowngrade = false;
    this.driver = driver;

    this.listen('checking-for-update', () => this.publish({ status: 'checking' }));
    this.listen('update-available', (info: { version: string }) => {
      this.availableVersion = info.version;
      this.publish({ status: 'available', version: info.version });
    });
    this.listen('update-not-available', (info: { version: string }) => {
      this.availableVersion = undefined;
      this.publish({ status: 'up-to-date', version: info.version });
    });
    this.listen('download-progress', (progress: { percent: number }) => {
      const percent = Number.isFinite(progress.percent) ? Math.min(100, Math.max(0, progress.percent)) : 0;
      this.publish({ status: 'downloading', version: this.availableVersion, percent });
    });
    this.listen('update-downloaded', (info: { version: string }) => {
      this.downloadedVersion = info.version;
      this.publish({ status: 'ready', version: info.version, percent: 100 });
    });
    this.listen('update-cancelled', () => {
      this.publish({ status: 'available', version: this.availableVersion, message: 'Download cancelled. You can try again.' });
    });
    this.listen('error', (error: Error) => this.fail(error));
    return driver;
  }

  private listen(event: string, listener: (...args: any[]) => void): void {
    this.listeners.push([event, listener]);
    this.driver!.on(event, listener);
  }

  private fail(error: unknown): void {
    this.installRequested = false;
    const detail = error instanceof Error ? error.message : String(error);
    this.publish({ status: 'error', version: this.downloadedVersion || this.availableVersion, message: detail });
  }

  private publish(state: UpdateState): void {
    if (this.disposed) return;
    this.state = state;
    if (!this.window.isDestroyed() && !this.window.webContents.isDestroyed()) {
      this.window.webContents.send('update:state', this.getState());
    }
  }
}
