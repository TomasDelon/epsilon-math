import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('epsilon', {
  bootstrap: () => ipcRenderer.invoke('app:bootstrap'),
  chooseDataDirectory: () => ipcRenderer.invoke('data:choose-directory'),
  setup: (directory?: string) => ipcRenderer.invoke('data:setup', directory),
  save: (request: { state: unknown; revision: number; activity?:unknown }) => ipcRenderer.invoke('data:save', request),
  backup: () => ipcRenderer.invoke('data:backup'),
  revealDataDirectory: () => ipcRenderer.invoke('data:reveal'),
  exportProgress: () => ipcRenderer.invoke('data:export'),
  importProgress: () => ipcRenderer.invoke('data:import'),
  migrateWebProgress: (text?:string) => ipcRenderer.invoke('data:migrate-web',text),
  savePracticeTiming: (entries:unknown) => ipcRenderer.invoke('activity:timing',entries),
  practiceHistory: (offset:number,limit:number) => ipcRenderer.invoke('activity:history',offset,limit),
  questionFeedback: () => ipcRenderer.invoke('activity:feedback'),
  removeQuestionFeedback: (id:string) => ipcRenderer.invoke('activity:remove-feedback',id),
  addQuestionFeedback: (record:unknown) => ipcRenderer.invoke('activity:add-feedback',record),
  exportActivity: (kind:'history'|'feedback') => ipcRenderer.invoke('activity:export',kind),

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
