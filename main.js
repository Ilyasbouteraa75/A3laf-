const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS parties(id INTEGER PRIMARY KEY, type TEXT NOT NULL, name TEXT NOT NULL, phone TEXT, address TEXT, init_balance REAL DEFAULT 0);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT NOT NULL, kind TEXT DEFAULT 'raw', unit TEXT DEFAULT 'كغ', price_buy REAL DEFAULT 0, price_sell REAL DEFAULT 0, qty REAL DEFAULT 0, min_qty REAL DEFAULT 0);
CREATE TABLE IF NOT EXISTS invoices(id INTEGER PRIMARY KEY, type TEXT NOT NULL, party_id INTEGER NOT NULL REFERENCES parties(id), date TEXT, total REAL DEFAULT 0, paid REAL DEFAULT 0, note TEXT);
CREATE TABLE IF NOT EXISTS invoice_lines(id INTEGER PRIMARY KEY, invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE, product_id INTEGER NOT NULL REFERENCES products(id), qty REAL, price REAL);
CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY, party_id INTEGER NOT NULL REFERENCES parties(id), date TEXT, amount REAL, note TEXT);
CREATE TABLE IF NOT EXISTS employees(id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT, salary REAL DEFAULT 0);
CREATE TABLE IF NOT EXISTS emp_ops(id INTEGER PRIMARY KEY, emp_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE, date TEXT, kind TEXT, amount REAL, note TEXT);
CREATE TABLE IF NOT EXISTS cash(id INTEGER PRIMARY KEY, date TEXT, kind TEXT, label TEXT, amount REAL);
CREATE TABLE IF NOT EXISTS productions(id INTEGER PRIMARY KEY, date TEXT, product_id INTEGER NOT NULL REFERENCES products(id), qty REAL, cost REAL DEFAULT 0, note TEXT);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS production_lines(id INTEGER PRIMARY KEY, production_id INTEGER NOT NULL REFERENCES productions(id) ON DELETE CASCADE, product_id INTEGER NOT NULL REFERENCES products(id), qty REAL);
`;

let win, db, dataDir, dbPath, cfgPath;

const today = () => new Date().toLocaleDateString('sv');
const getCfg = () => { try { return JSON.parse(fs.readFileSync(cfgPath, 'utf8')); } catch { return {}; } };
const setCfg = o => fs.writeFileSync(cfgPath, JSON.stringify({ ...getCfg(), ...o }));

// ترقية القاعدة القديمة بإضافة أعمدة جديدة فقط (لا يُحذف شيء)
function migrate() {
  const cols = db.prepare('PRAGMA table_info(invoices)').all().map(c => c.name);
  for (const [n, d] of [['tva', 'REAL DEFAULT 0'], ['driver', 'TEXT'], ['plate', 'TEXT'], ['city', 'TEXT']]) {
    if (!cols.includes(n)) db.exec(`ALTER TABLE invoices ADD COLUMN ${n} ${d}`);
  }
}

function openDb() {
  db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  migrate();
}

app.whenReady().then(() => {
  // خارج Documents لتفادي مزامنة OneDrive التي قد تتلف ملف SQLite
  dataDir = path.join(app.getPath('appData'), 'LogicielAliment');
  fs.mkdirSync(dataDir, { recursive: true });
  dbPath = path.join(dataDir, 'data.db');
  const oldDir = path.join(app.getPath('documents'), 'LogicielAliment');
  if (!fs.existsSync(dbPath) && fs.existsSync(path.join(oldDir, 'data.db'))) {
    for (const f of ['data.db', 'config.json']) {
      if (fs.existsSync(path.join(oldDir, f))) fs.copyFileSync(path.join(oldDir, f), path.join(dataDir, f));
    }
  }
  cfgPath = path.join(dataDir, 'config.json');
  openDb();

  ipcMain.handle('all', (e, sql, p) => db.prepare(sql).all(...p));
  ipcMain.handle('run', (e, sql, p) => {
    const r = db.prepare(sql).run(...p);
    return { id: Number(r.lastInsertRowid), changes: r.changes };
  });
  // ops: [[sql, params]]; '$first' = id of first statement, '$last' = id of previous
  ipcMain.handle('tx', (e, ops) => db.transaction(list => {
    let first = null, last = null;
    list.forEach(([sql, p], idx) => {
      const r = db.prepare(sql).run(...p.map(x => x === '$first' ? first : x === '$last' ? last : x));
      last = Number(r.lastInsertRowid);
      if (idx === 0) first = last;
    });
    return first;
  })(ops));

  ipcMain.handle('bk:status', () => ({ last: getCfg().lastBackup || '', dir: getCfg().backupDir || '' }));
  ipcMain.handle('bk:run', async () => {
    const c = getCfg();
    const startDir = c.backupDir && fs.existsSync(c.backupDir) ? c.backupDir : app.getPath('desktop');
    const r = await dialog.showSaveDialog(win, {
      title: 'اختر مكان حفظ النسخة الاحتياطية (مثلا الفلاش)',
      defaultPath: path.join(startDir, `backup_${today()}.db`),
      filters: [{ name: 'Database', extensions: ['db'] }]
    });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    let dest = r.filePath;
    if (!/\.db$/i.test(dest)) dest += '.db';
    const tmp = dest + '.tmp';
    try {
      await db.backup(tmp);
      fs.renameSync(tmp, dest);
      setCfg({ lastBackup: new Date().toISOString(), backupDir: path.dirname(dest) });
      return { ok: true, file: dest };
    } catch (err) {
      try { fs.unlinkSync(tmp); } catch {}
      return { ok: false, msg: 'فشل النسخ: ' + err.message };
    }
  });
  ipcMain.handle('bk:restore', async () => {
    const r = await dialog.showOpenDialog(win, { title: 'اختر ملف النسخة الاحتياطية (.db)', defaultPath: getCfg().backupDir, filters: [{ name: 'Database', extensions: ['db'] }], properties: ['openFile'] });
    if (r.canceled) return false;
    const src = r.filePaths[0];
    const head = Buffer.alloc(15); const fd = fs.openSync(src, 'r'); fs.readSync(fd, head, 0, 15, 0); fs.closeSync(fd);
    if (head.toString() !== 'SQLite format 3') throw new Error('هذا الملف ليس قاعدة بيانات صالحة');
    // ننسخ الملف المختار أولا إلى مكان مؤقت؛ إذا فشل شيء تبقى القاعدة الحالية سليمة
    const tmp = path.join(dataDir, 'restore.tmp');
    fs.copyFileSync(src, tmp);
    db.close();
    try {
      fs.copyFileSync(dbPath, path.join(dataDir, `before-restore_${Date.now()}.db`));
      fs.renameSync(tmp, dbPath);
      for (const x of ['-journal', '-wal', '-shm']) { try { fs.unlinkSync(dbPath + x); } catch {} }
    } catch (err) {
      try { fs.unlinkSync(tmp); } catch {}
      openDb();
      throw new Error('فشل الاسترجاع، بقيت البيانات الحالية كما هي: ' + err.message);
    }
    app.relaunch(); app.exit(0);
    return true;
  });

  win = new BrowserWindow({
    width: 1280, height: 800, autoHideMenuBar: true, title: 'لوجيسيال مصنع العلف',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true }
  });
  const indexPath = path.join(__dirname, 'renderer', 'index.html');
  if (!fs.existsSync(indexPath)) dialog.showErrorBox('ملف ناقص', 'الملف غير موجود:\n' + indexPath + '\nضع index.html و app.js و style.css داخل مجلد renderer');
  let shown = false;
  const wc = win.webContents;
  wc.on('did-fail-load', (e, code, desc, url) => dialog.showErrorBox('فشل تحميل الصفحة', desc + ' (' + code + ')\n' + url));
  wc.on('preload-error', (e, p, err) => dialog.showErrorBox('خطأ preload', String(err)));
  wc.on('console-message', (e, level, msg, line, src) => {
    if (level >= 3 && !shown) { shown = true; dialog.showErrorBox('خطأ JavaScript', msg + '\n' + src + ':' + line); }
  });
  wc.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F12') wc.toggleDevTools(); });
  win.on('focus', () => wc.focus());
  win.loadFile(indexPath);
});

app.on('window-all-closed', () => app.quit());
