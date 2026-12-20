const { contextBridge, ipcRenderer } = require('electron');
const i = (c, ...a) => ipcRenderer.invoke(c, ...a);
contextBridge.exposeInMainWorld('api', {
  all: (sql, p = []) => i('all', sql, p),
  run: (sql, p = []) => i('run', sql, p),
  tx: ops => i('tx', ops),
  backupStatus: () => i('bk:status'),
  backupRun: () => i('bk:run'),
  backupNow: () => i('bk:now'),
  backupExtra: () => i('bk:extra'),
  backupExtraClear: () => i('bk:extraClear'),
  backupOpen: () => i('bk:open'),
  restore: () => i('bk:restore'),
  resetAll: () => i('db:reset'),
  restoreAuto: name => i('bk:restoreAuto', name),
  saveFile: (name, content) => i('file:save', name, content),
  openFile: () => i('file:open'),
  savePdf: name => i('pdf:save', name),
  openUrl: url => i('url:open', url),
  pwdHas: () => i('pwd:has'),
  pwdCheck: pw => i('pwd:check', pw),
  pwdSet: (pw, old) => i('pwd:set', pw, old),
  pwdRecover: code => i('pwd:recover', code)
});
