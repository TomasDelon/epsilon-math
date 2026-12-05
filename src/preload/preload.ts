import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('epsilon', {
  bootstrap: () => ipcRenderer.invoke('app:bootstrap'),
  chooseDataDirectory: () => ipcRenderer.invoke('data:choose-directory'),
  setup: (directory?: string) => ipcRenderer.invoke('data:setup', directory),
  save: (request: { state: unknown; revision: number }) => ipcRenderer.invoke('data:save', request),
  backup: () => ipcRenderer.invoke('data:backup'),
  revealDataDirectory: () => ipcRenderer.invoke('data:reveal'),
  exportProgress: () => ipcRenderer.invoke('data:export'),
  importProgress: () => ipcRenderer.invoke('data:import'),
  checkForUpdates: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  confirmUpdateBoot: () => ipcRenderer.invoke('update:confirm-boot'),
  onUpdate: (callback: (state: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: unknown) => callback(state);
    ipcRenderer.on('update:state', listener);
    void ipcRenderer.invoke('update:state').then(callback);
    return () => ipcRenderer.removeListener('update:state', listener);
  },
  onPrepareClose: (callback: () => Promise<boolean>) => {
    const listener = async (_event: Electron.IpcRendererEvent, token: string) => {
      let ready = false;
      try { ready = await callback() === true; } catch { /* Main process keeps the window open. */ }
      ipcRenderer.send('lifecycle:prepared', { token, ready });
    };
    ipcRenderer.on('lifecycle:prepare-close', listener);
    return () => ipcRenderer.removeListener('lifecycle:prepare-close', listener);
  },
  onCloseCancelled: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on('lifecycle:close-cancelled', listener);
    return () => ipcRenderer.removeListener('lifecycle:close-cancelled', listener);
  },
});
