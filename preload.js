const { contextBridge, ipcRenderer } = require('electron');
const i = (c, ...a) => ipcRenderer.invoke(c, ...a);
contextBridge.exposeInMainWorld('api', {
  all: (sql, p = []) => i('all', sql, p),
  run: (sql, p = []) => i('run', sql, p),
  tx: ops => i('tx', ops),
  backupStatus: () => i('bk:status'),
  backupChoose: () => i('bk:choose'),
  backupRun: () => i('bk:run'),
  restore: () => i('bk:restore')
});
