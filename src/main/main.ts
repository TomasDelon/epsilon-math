import { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } from 'electron';
import type { IpcMainInvokeEvent } from 'electron';
import { randomUUID } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { MAX_SNAPSHOT_BYTES, ProgressStore } from './storage.ts';
import { migrateWebProgress } from './web-migration.ts';
import { UpdateController } from './updates.ts';
import { confirmMacUpdate } from './mac-updater.ts';
import { profileDirectory, requirePreviewDirectory } from './profile.ts';

declare const __EPSILON_PREVIEW__: boolean;
const previewBuild = __EPSILON_PREVIEW__;
const previewUpdateState = { status: 'idle' as const, message: 'Preview builds are installed separately. Stable updates are unchanged.' };

const APP_URL = 'epsilon://app/index.html';
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; media-src 'self' blob: data:; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'none'";
protocol.registerSchemesAsPrivileged([{ scheme: 'epsilon', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.setName(previewBuild ? 'epsilon-math-preview' : 'epsilon-math');
// The stable profile path is independent of the installed binary and its version.
const profilePath = profileDirectory(app.getPath('appData'), previewBuild, process.env.EPSILON_PROFILE_DIR);
if (previewBuild) requirePreviewDirectory(profilePath, join(profilePath, 'data'));
app.setPath('userData', profilePath);
if (previewBuild) app.setPath('sessionData', app.getPath('userData'));

let window: BrowserWindow | null = null;
let store: ProgressStore | undefined;
let directory = '';
let chosenDirectory: string | null = null;
let updater: UpdateController | undefined;
let closePermitted = false;
let quitRequested = false;
let closeAttempt: Promise<boolean> | undefined;
let closeReply: { token: string; resolve: (ready: boolean) => void } | undefined;
const configFile = join(app.getPath('userData'), 'config.json');
const suggestedDirectory = join(app.getPath('userData'), 'data');

function atomicJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const temporary = `${path}.${randomUUID()}.tmp`;
  const descriptor = openSync(temporary, 'wx', 0o600);
  try { writeFileSync(descriptor, JSON.stringify(value)); fsyncSync(descriptor); }
  finally { closeSync(descriptor); }
  renameSync(temporary, path);
}

function readConfig(): void {
  if (!existsSync(configFile)) return;
  if (statSync(configFile).size > 65536) throw new Error('The saved application configuration is too large.');
  const config = JSON.parse(readFileSync(configFile, 'utf8'));
  if (config?.version !== 1 || typeof config.directory !== 'string' || !isAbsolute(config.directory)) {
    throw new Error('The data directory configuration is invalid. Your progress has not been changed.');
  }
  directory = previewBuild ? requirePreviewDirectory(app.getPath('userData'), config.directory) : config.directory;
  store = new ProgressStore(directory,previewBuild);
}

function localPhotos(): Record<string, string> {
  // This personal file is never part of the application bundle or Git repository.
  const file = join(app.getPath('userData'), 'personal-reactions.json');
  if (!existsSync(file)) return {};
  try {
    if (statSync(file).size > 5 * 1024 * 1024) return {};
    const raw = JSON.parse(readFileSync(file, 'utf8'));
    const photos: Record<string, string> = {};
    for (const [name, data] of Object.entries(raw)) {
      if (/^[a-z0-9_-]{1,60}$/i.test(name) && typeof data === 'string'
          && /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(data)) photos[name] = data;
    }
    return photos;
  } catch { return {}; }
}

function bootstrap() {
  return {
    configured: Boolean(store), directory, suggestedDirectory,
    version: app.getVersion(), channel: previewBuild ? 'preview' : 'stable',
    ...(store?.load() ?? { revision: 0, state: null }), photos: localPhotos(),
  };
}

function trusted(event: IpcMainInvokeEvent | Electron.IpcMainEvent): void {
  if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame
      || event.senderFrame.url.split('#')[0] !== APP_URL) throw new Error('Untrusted application request.');
}

function handle(channel: string, action: (...args: any[]) => unknown) {
  ipcMain.handle(channel, async (event, ...args) => { trusted(event); return action(...args); });
}

function requireStore(): ProgressStore {
  if (!store) throw new Error('Choose a data folder before starting.');
  return store;
}

async function prepareClose(): Promise<boolean> {
  if (!window || window.isDestroyed()) return true;
  if (closeAttempt) return closeAttempt;
  closeAttempt = new Promise<boolean>(resolveReady => {
    const token = randomUUID();
    const timer = setTimeout(() => { closeReply = undefined; resolveReady(false); }, 10000);
    closeReply = { token, resolve: ready => { clearTimeout(timer); closeReply = undefined; resolveReady(ready); } };
    window!.webContents.send('lifecycle:prepare-close', token);
  }).finally(() => { closeAttempt = undefined; });
  return closeAttempt;
}

function registerIpc(): void {
  handle('app:bootstrap', bootstrap);
  handle('data:choose-directory', async () => {
    if (previewBuild) return suggestedDirectory;
    const selection = await dialog.showOpenDialog(window!, {
      title: 'Choose your ε-math data folder', defaultPath: suggestedDirectory,
      properties: ['openDirectory', 'createDirectory'],
    });
    chosenDirectory = selection.canceled ? null : selection.filePaths[0];
    return chosenDirectory;
  });
  handle('data:setup', (requested?: string) => {
    if (store) return bootstrap();
    if (requested && requested !== chosenDirectory && requested !== suggestedDirectory) throw new Error('Choose the folder using the folder picker.');
    const nextDirectory = previewBuild
      ? requirePreviewDirectory(app.getPath('userData'), requested || suggestedDirectory)
      : requested || suggestedDirectory;
    const candidate = new ProgressStore(nextDirectory,previewBuild);
    try { atomicJson(configFile, { version: 1, directory: nextDirectory }); }
    catch (error) { candidate.close(); throw error; }
    store = candidate;
    directory = nextDirectory;
    return bootstrap();
  });
  handle('data:save', (request: { state: unknown; revision: number; activity?:unknown }) => {
    if (!request || typeof request !== 'object') throw new Error('Invalid save request.');
    return requireStore().save(request.state, request.revision,previewBuild?{...(typeof request.activity==='object'&&request.activity?request.activity:{}),version:app.getVersion()}:undefined);
  });
  handle('data:backup', () => requireStore().backup());
  handle('activity:timing',(entries:unknown)=>requireStore().saveTiming(entries));
  handle('activity:history',(offset:number,limit:number)=>requireStore().history(offset,limit));
  handle('activity:feedback',()=>requireStore().feedback());
  handle('activity:remove-feedback',(id:unknown)=>requireStore().removeFeedback(id));
  handle('activity:add-feedback',(record:unknown)=>requireStore().addFeedback(record,app.getVersion()));
  handle('activity:export',async(kind:unknown)=>{
    if(!['history','feedback'].includes(String(kind)))throw Error('Unsupported export.');
    const current=requireStore(),data=kind==='history'?current.historyExport():current.encryptedFeedback();
    const selection=await dialog.showSaveDialog(window!,{title:kind==='history'?'Export practice history (includes your answers)':'Export encrypted question feedback',
      defaultPath:join(app.getPath('documents'),kind==='history'?'epsilon-practice-history.json':'epsilon-feedback-'+randomUUID()+'.encrypted.json'),
      filters:[{name:'JSON',extensions:['json']}]});
    if(selection.canceled||!selection.filePath)return false;
    atomicJson(selection.filePath,data);return true;
  });

  handle('data:reveal', async () => {
    requireStore();
    const error = await shell.openPath(directory);
    if (error) throw new Error(error);
  });
  handle('data:export', async () => {
    const json = requireStore().export();
    const selection = await dialog.showSaveDialog(window!, {
      title: 'Export your progress', defaultPath: join(app.getPath('documents'), 'epsilon-math-progress.json'),
      filters: [{ name: 'Progress JSON', extensions: ['json'] }],
    });
    if (selection.canceled || !selection.filePath) return false;
    atomicJson(selection.filePath, JSON.parse(json));
    return true;
  });
  handle('data:migrate-web', async (text?:unknown) => {
    if(!previewBuild)throw Error('Web migration is not available in this build.');
    const current=requireStore(),before=current.load();
    if(text===undefined){
      const selection=await dialog.showOpenDialog(window!,{title:'Import web progress',properties:['openFile'],filters:[{name:'Progress JSON',extensions:['json']}]});
      if(selection.canceled)return null;
      const file=selection.filePaths[0];
      if(!statSync(file).isFile()||statSync(file).size>MAX_SNAPSHOT_BYTES)throw Error('Choose a progress JSON file under 2 MiB.');
      text=readFileSync(file,'utf8');
    }
    if(typeof text!=='string'||Buffer.byteLength(text,'utf8')>MAX_SNAPSHOT_BYTES)throw Error('Choose a progress JSON file under 2 MiB.');
    const result=migrateWebProgress(before.state,JSON.parse(text));
    if(!result.alreadyImported)current.replace(result.state,before.revision);
    return {...current.load(),alreadyImported:result.alreadyImported};
  });
  handle('data:import', async () => {
    const current = requireStore();
    const selection = await dialog.showOpenDialog(window!, {
      title: 'Import ε-math progress', properties: ['openFile'], filters: [{ name: 'Progress JSON', extensions: ['json'] }],
    });
    if (selection.canceled) return null;
    const file = selection.filePaths[0];
    if (statSync(file).size > MAX_SNAPSHOT_BYTES) throw new Error('The progress file exceeds 2 MiB.');
    const nextState: unknown = JSON.parse(readFileSync(file, 'utf8'));
    const before = current.load();
    const answer = await dialog.showMessageBox(window!, {
      type: 'question', title: 'Import progress?',
      message: 'Replace your current progress with this file?',
      detail: 'A complete backup of your current progress will be kept in the data folder.',
      buttons: ['Cancel', 'Import progress'], defaultId: 0, cancelId: 0,
    });
    if (answer.response !== 1) return null;
    current.replace(nextState, before.revision);
    return current.load();
  });
  handle('update:state', () => previewBuild ? previewUpdateState : updater?.getState() ?? { status: 'idle' });
  handle('update:confirm-boot', async () => {
    if (!previewBuild && app.isPackaged && process.platform === 'darwin' && store?.load().state)
      await confirmMacUpdate(app.getPath('exe'), app.getVersion(), process.argv);
  });
  handle('update:check', () => previewBuild ? previewUpdateState : updater!.check());
  handle('update:download', () => previewBuild ? previewUpdateState : updater!.download());
  handle('update:install', async () => {
    if (previewBuild) return previewUpdateState;
    const result = await updater!.install();
    if (result.status !== 'installing') {
      closePermitted = false;
      window?.webContents.send('lifecycle:close-cancelled');
    }
    return result;
  });
  ipcMain.on('lifecycle:prepared', (event, reply) => {
    try { trusted(event); }
    catch { return; }
    if (reply?.token === closeReply?.token) closeReply?.resolve(reply.ready === true);
  });
}

function createWindow(): void {
  closePermitted = false;
  quitRequested = false;
  window = new BrowserWindow({
    title: previewBuild ? 'ε-math Preview' : 'ε-math', width: 1180, height: 840, minWidth: 360, minHeight: 540,
    backgroundColor: '#fafaf7', show: false, autoHideMenuBar: true,
    icon: join(__dirname, 'renderer/assets/logo.png'),
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      nodeIntegration: false, contextIsolation: true, sandbox: true,
      webSecurity: true, spellcheck: false,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.webContents.on('will-attach-webview', event => event.preventDefault());
  window.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  window.webContents.session.setPermissionCheckHandler(() => false);
  if (!previewBuild) updater = new UpdateController(window, async () => {
    if (process.platform === 'darwin' && app.isPackaged && directory) {
      const bundle = realpathSync(dirname(dirname(dirname(app.getPath('exe')))));
      const data = realpathSync(directory);
      if (data === bundle || data.startsWith(bundle + sep))
        throw new Error('Move your progress folder outside the application before updating.');
    }
    if (!await prepareClose()) throw new Error('Save the pending answer before installing the update.');
    if (store?.load().state) store.backup();
    closePermitted = true;
  });
  window.once('ready-to-show', () => window?.show());
  window.on('close', event => {
    if (closePermitted) return;
    event.preventDefault();
    if (closeAttempt) return;
    void prepareClose().then(async ready => {
      if (!window || window.isDestroyed()) return;
      if (!ready) {
        const answer = await dialog.showMessageBox(window, {
          type: 'warning', title: 'An answer has not been saved',
          message: 'An answer has not been saved.', detail: 'Keep the app open to retry saving it.',
          buttons: ['Keep app open', 'Quit without saving'], defaultId: 0, cancelId: 0,
        });
        if (answer.response !== 1) {
          quitRequested = false;
          window.webContents.send('lifecycle:close-cancelled');
          return;
        }
      }
      closePermitted = true;
      if (quitRequested) app.quit();
      else window.close();
    });
  });
  window.on('closed', () => { updater?.dispose(); updater = undefined; window = null; });
  void window.loadURL(APP_URL);
  // Metadata checks never download or install an update and never block offline study.
  if (!previewBuild && app.isPackaged && ['linux', 'darwin'].includes(process.platform) && !process.env.EPSILON_DISABLE_UPDATE_CHECK) {
    const firstCheck = setTimeout(() => { void updater?.check(); }, 12000);
    firstCheck.unref();
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (window?.isMinimized()) window.restore(); window?.show(); window?.focus(); });
  app.whenReady().then(async () => {
    const rendererRoot = join(__dirname, 'renderer');
    protocol.handle('epsilon', async request => {
      try {
        const url = new URL(request.url);
        if (url.hostname !== 'app' || request.method !== 'GET') return new Response('Not found', { status: 404 });
        const path = resolve(rendererRoot, `.${decodeURIComponent(url.pathname)}`);
        if (!path.startsWith(rendererRoot + sep)) return new Response('Not found', { status: 404 });
        const result = await net.fetch(pathToFileURL(path).href);
        const headers = new Headers(result.headers);
        headers.set('Content-Security-Policy', CSP);
        headers.set('X-Content-Type-Options', 'nosniff');
        return new Response(result.body, { status: result.status, headers });
      } catch { return new Response('Not found', { status: 404 }); }
    });
    try {
      if (previewBuild) requirePreviewDirectory(app.getPath('userData'), suggestedDirectory);
      readConfig();
    }
    catch (error) {
      dialog.showErrorBox('ε-math could not open your progress', `${error instanceof Error ? error.message : String(error)}\n\nYour existing files have not been replaced.\nConfiguration: ${configFile}`);
      app.quit(); return;
    }
    registerIpc();
    createWindow();
    app.on('activate', () => { if (!window) createWindow(); });
    const dailyCheck = setInterval(() => { if (!previewBuild && app.isPackaged && ['linux', 'darwin'].includes(process.platform) && !process.env.EPSILON_DISABLE_UPDATE_CHECK) void updater?.check(); }, 24 * 60 * 60 * 1000);
    dailyCheck.unref();
  }).catch(error => { dialog.showErrorBox('ε-math could not start', String(error)); app.quit(); });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('before-quit', event => {
    quitRequested = true;
    if (window && !closePermitted) { event.preventDefault(); window.close(); }
  });
  app.on('will-quit', () => { updater?.dispose(); store?.close(); });
}
