const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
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
CREATE TABLE IF NOT EXISTS recipes(id INTEGER PRIMARY KEY, name TEXT NOT NULL, product_id INTEGER NOT NULL REFERENCES products(id), base_qty REAL DEFAULT 100, note TEXT);
CREATE TABLE IF NOT EXISTS recipe_lines(id INTEGER PRIMARY KEY, recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE, product_id INTEGER NOT NULL REFERENCES products(id), qty REAL);
CREATE TABLE IF NOT EXISTS cheques(id INTEGER PRIMARY KEY, dir TEXT, party_id INTEGER REFERENCES parties(id), party_name TEXT, number TEXT, bank TEXT, amount REAL DEFAULT 0, due TEXT, status TEXT DEFAULT 'pending', note TEXT);
CREATE TABLE IF NOT EXISTS weighings(id INTEGER PRIMARY KEY, date TEXT, dir TEXT, party_name TEXT, product_id INTEGER REFERENCES products(id), plate TEXT, driver TEXT, gross REAL, tare REAL, net REAL, qty REAL, note TEXT);
CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY, text TEXT, due TEXT, done INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, ts TEXT, action TEXT, detail TEXT);
CREATE TABLE IF NOT EXISTS stock_adj(id INTEGER PRIMARY KEY, date TEXT, product_id INTEGER NOT NULL REFERENCES products(id), diff REAL, reason TEXT);
CREATE TABLE IF NOT EXISTS price_hist(id INTEGER PRIMARY KEY, date TEXT, product_id INTEGER NOT NULL REFERENCES products(id), price_sell REAL, price_whole REAL);
`;

let win, db, dataDir, dbPath, cfgPath, backupDir;

const today = () => new Date().toLocaleDateString('sv');
const getCfg = () => { try { return JSON.parse(fs.readFileSync(cfgPath, 'utf8')); } catch { return {}; } };
const setCfg = o => fs.writeFileSync(cfgPath, JSON.stringify({ ...getCfg(), ...o }));
const delCfg = keys => { const c = getCfg(); keys.forEach(k => delete c[k]); fs.writeFileSync(cfgPath, JSON.stringify(c)); };

// ترقية القاعدة القديمة بإضافة أعمدة جديدة فقط (لا يُحذف شيء)
function migrate() {
  const add = (table, col, def) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
    if (!cols.includes(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
  };
  const L = {
    invoices: [['tva', 'REAL DEFAULT 0'], ['driver', 'TEXT'], ['plate', 'TEXT'], ['city', 'TEXT'], ['party_name', 'TEXT'], ['status', "TEXT DEFAULT 'ok'"], ['num', 'INTEGER'], ['yr', 'INTEGER'], ['discount', 'REAL DEFAULT 0'], ['is_return', 'INTEGER DEFAULT 0'], ['src_doc', 'INTEGER'], ['nb', 'INTEGER DEFAULT 0'], ['cycle', 'INTEGER DEFAULT 1']],
    invoice_lines: [['cost', 'REAL DEFAULT 0'], ['lot', 'TEXT'], ['exp', 'TEXT']],
    products: [['price_whole', 'REAL DEFAULT 0'], ['shelf_days', 'INTEGER DEFAULT 0']],
    parties: [['sys', 'INTEGER DEFAULT 0'], ['credit_limit', 'REAL DEFAULT 0'], ['price_mode', "TEXT DEFAULT 'retail'"], ['main_product_id', 'INTEGER'], ['cycle', 'INTEGER DEFAULT 1']],
    productions: [['in_qty', 'REAL DEFAULT 0'], ['exp', 'TEXT'], ['recipe_name', 'TEXT']],
    cash: [['cat', 'TEXT']],
    payments: [['cycle', 'INTEGER DEFAULT 1']]
  };
  for (const t in L) for (const [n, d] of L[t]) add(t, n, d);
}

function openDb() {
  db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  migrate();
}

/* ---------- النسخ الاحتياطي التلقائي ---------- */
const prune = (dir, prefix, keep) => {
  try {
    fs.readdirSync(dir).filter(f => f.startsWith(prefix) && f.endsWith('.db')).sort().reverse().slice(keep).forEach(f => { try { fs.unlinkSync(path.join(dir, f)); } catch {} });
  } catch {}
};
async function autoBackup() {
  fs.mkdirSync(backupDir, { recursive: true });
  const f = path.join(backupDir, `auto_${today()}.db`);
  await db.backup(f + '.tmp');
  fs.renameSync(f + '.tmp', f);
  prune(backupDir, 'auto_', 14);
  const c = getCfg();
  let extra = '';
  if (c.extraDir && fs.existsSync(c.extraDir)) {
    try { fs.copyFileSync(f, path.join(c.extraDir, `LogicielAliment_${today()}.db`)); prune(c.extraDir, 'LogicielAliment_', 10); extra = c.extraDir; } catch {}
  }
  setCfg({ lastAuto: new Date().toISOString(), lastExtra: extra ? new Date().toISOString() : c.lastExtra });
}
const listAuto = () => { try { return fs.readdirSync(backupDir).filter(f => /^auto_.*\.db$/.test(f)).sort().reverse().map(f => ({ name: f, size: fs.statSync(path.join(backupDir, f)).size })); } catch { return []; } };

/* استبدال القاعدة بملف نسخة (مع الاحتفاظ بنسخة من الحالية) */
function restoreFrom(src, relaunch) {
  const head = Buffer.alloc(15); const fd = fs.openSync(src, 'r'); fs.readSync(fd, head, 0, 15, 0); fs.closeSync(fd);
  if (head.toString() !== 'SQLite format 3') throw new Error('هذا الملف ليس قاعدة بيانات صالحة');
  const tmp = path.join(dataDir, 'restore.tmp');
  fs.copyFileSync(src, tmp);
  try { db.close(); } catch {}
  try {
    if (fs.existsSync(dbPath)) fs.copyFileSync(dbPath, path.join(dataDir, `before-restore_${Date.now()}.db`));
    fs.renameSync(tmp, dbPath);
    for (const x of ['-journal', '-wal', '-shm']) { try { fs.unlinkSync(dbPath + x); } catch {} }
  } catch (err) {
    try { fs.unlinkSync(tmp); } catch {}
    openDb();
    throw new Error('فشل الاسترجاع، بقيت البيانات الحالية كما هي: ' + err.message);
  }
  if (relaunch) { app.relaunch(); app.exit(0); } else openDb();
}

// نسخة تلقائية بعد كل عملية حفظ (بعد 4 ثوان من آخر عملية حتى لا تتكرر بلا داع)
let bkTimer = null, bkBusy = false;
function scheduleBackup() {
  clearTimeout(bkTimer);
  bkTimer = setTimeout(async () => { if (bkBusy) return scheduleBackup(); bkBusy = true; try { await autoBackup(); } catch {} bkBusy = false; }, 4000);
}
const hashPw = (pw, salt) => crypto.pbkdf2Sync(String(pw), salt, 100000, 32, 'sha256').toString('hex');

app.whenReady().then(() => {
  // خارج Documents لتفادي مزامنة OneDrive التي قد تتلف ملف SQLite
  dataDir = path.join(app.getPath('appData'), 'LogicielAliment');
  fs.mkdirSync(dataDir, { recursive: true });
  dbPath = path.join(dataDir, 'data.db');
  backupDir = path.join(dataDir, 'backups');
  const oldDir = path.join(app.getPath('documents'), 'LogicielAliment');
  if (!fs.existsSync(dbPath) && fs.existsSync(path.join(oldDir, 'data.db'))) {
    for (const f of ['data.db', 'config.json']) {
      if (fs.existsSync(path.join(oldDir, f))) fs.copyFileSync(path.join(oldDir, f), path.join(dataDir, f));
    }
  }
  cfgPath = path.join(dataDir, 'config.json');
  // فتح القاعدة مع فحص السلامة (مثلا بعد انقطاع الكهرباء) واسترجاع آخر نسخة تلقائية عند الحاجة
  try {
    openDb();
    if (db.pragma('quick_check', { simple: true }) !== 'ok') throw new Error('corrupt');
  } catch {
    try { db.close(); } catch {}
    const last = listAuto()[0];
    const buttons = last ? ['استرجاع آخر نسخة تلقائية', 'البدء بقاعدة فارغة (يُحفظ الملف التالف)', 'خروج'] : ['البدء بقاعدة فارغة (يُحفظ الملف التالف)', 'خروج'];
    const pick = dialog.showMessageBoxSync({ type: 'error', buttons, defaultId: 0, cancelId: buttons.length - 1, title: 'قاعدة البيانات متضررة', message: 'قاعدة البيانات متضررة (ربما بسبب انقطاع الكهرباء).' + (last ? '\nآخر نسخة تلقائية: ' + last.name : '\nلا توجد نسخ تلقائية.') });
    const choice = buttons[pick];
    if (choice === 'خروج') { app.exit(1); return; }
    try { fs.copyFileSync(dbPath, path.join(dataDir, `corrupt_${Date.now()}.db`)); } catch {}
    if (choice.startsWith('استرجاع')) {
      try { restoreFrom(path.join(backupDir, last.name), false); } catch (err) { dialog.showErrorBox('فشل الاسترجاع', err.message); app.exit(1); return; }
    } else {
      try { fs.unlinkSync(dbPath); } catch {}
      for (const x of ['-journal', '-wal', '-shm']) { try { fs.unlinkSync(dbPath + x); } catch {} }
      openDb();
    }
  }

  ipcMain.handle('all', (e, sql, p) => db.prepare(sql).all(...p));
  ipcMain.handle('run', (e, sql, p) => {
    const r = db.prepare(sql).run(...p);
    scheduleBackup();
    return { id: Number(r.lastInsertRowid), changes: r.changes };
  });
  // ops: [[sql, params]]; '$first' = id of first statement, '$last' = id of previous
  ipcMain.handle('tx', (e, ops) => { const out = db.transaction(list => {
    let first = null, last = null;
    list.forEach(([sql, p], idx) => {
      const r = db.prepare(sql).run(...p.map(x => x === '$first' ? first : x === '$last' ? last : x));
      last = Number(r.lastInsertRowid);
      if (idx === 0) first = last;
    });
    return first;
  })(ops); scheduleBackup(); return out; });

  /* ---- النسخ الاحتياطي ---- */
  ipcMain.handle('bk:status', () => {
    const c = getCfg();
    return { last: c.lastBackup || '', lastAuto: c.lastAuto || '', dir: c.backupDir || '', extraDir: c.extraDir || '', autoDir: backupDir, files: listAuto() };
  });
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
  ipcMain.handle('bk:extra', async () => {
    const r = await dialog.showOpenDialog(win, { title: 'اختر مجلد النسخ الإضافي (مثلا الفلاش)', properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled) return { ok: false };
    setCfg({ extraDir: r.filePaths[0] });
    return { ok: true, dir: r.filePaths[0] };
  });
  ipcMain.handle('bk:extraClear', () => { delCfg(['extraDir']); return true; });
  ipcMain.handle('bk:now', async () => { await autoBackup(); return true; });
  ipcMain.handle('bk:open', () => shell.openPath(backupDir));
  ipcMain.handle('bk:restore', async () => {
    const r = await dialog.showOpenDialog(win, { title: 'اختر ملف النسخة الاحتياطية (.db)', defaultPath: getCfg().backupDir, filters: [{ name: 'Database', extensions: ['db'] }], properties: ['openFile'] });
    if (r.canceled) return false;
    restoreFrom(r.filePaths[0], true);
    return true;
  });
  ipcMain.handle('bk:restoreAuto', (e, name) => {
    if (!/^auto_[\d-]+\.db$/.test(name)) throw new Error('اسم غير صالح');
    restoreFrom(path.join(backupDir, name), true);
    return true;
  });

  // تصفير البرنامج: يُحفظ كل شيء في نسخة أولا ثم تُمسح الجداول (وتبقى إعدادات المؤسسة)
  ipcMain.handle('db:reset', async () => {
    fs.mkdirSync(backupDir, { recursive: true });
    await db.backup(path.join(backupDir, `before-reset_${Date.now()}.db`));
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'settings'").all().map(t => t.name);
    db.pragma('foreign_keys = OFF');
    db.transaction(() => { tables.forEach(t => db.prepare(`DELETE FROM ${t}`).run()); try { db.prepare('DELETE FROM sqlite_sequence').run(); } catch {} })();
    db.pragma('foreign_keys = ON');
    try { db.exec('VACUUM'); } catch {}
    return true;
  });

  /* ---- ملفات ---- */
  ipcMain.handle('file:save', async (e, name, content) => {
    const r = await dialog.showSaveDialog(win, { title: 'حفظ الملف', defaultPath: path.join(app.getPath('documents'), name), filters: [{ name: 'CSV (Excel)', extensions: ['csv'] }] });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(r.filePath, content, 'utf8');
    return { ok: true, file: r.filePath };
  });
  ipcMain.handle('file:open', async () => {
    const r = await dialog.showOpenDialog(win, { title: 'اختر ملف CSV', filters: [{ name: 'CSV', extensions: ['csv', 'txt'] }], properties: ['openFile'] });
    if (r.canceled) return { ok: false, canceled: true };
    const buf = fs.readFileSync(r.filePaths[0]);
    let t = buf.toString('utf8');
    if (t.includes('\ufffd')) t = new TextDecoder('windows-1256').decode(buf);
    return { ok: true, name: path.basename(r.filePaths[0]), text: t.replace(/^\ufeff/, '') };
  });
  ipcMain.handle('pdf:save', async (e, name) => {
    const r = await dialog.showSaveDialog(win, { title: 'حفظ PDF', defaultPath: path.join(getCfg().pdfDir && fs.existsSync(getCfg().pdfDir) ? getCfg().pdfDir : app.getPath('documents'), name), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    const buf = await win.webContents.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true });
    fs.writeFileSync(r.filePath, buf);
    setCfg({ pdfDir: path.dirname(r.filePath) });
    return { ok: true, file: r.filePath };
  });
  ipcMain.handle('url:open', (e, url) => {
    if (!/^https:\/\/wa\.me\/\d+(\?text=.*)?$/.test(url)) throw new Error('رابط غير مسموح');
    return shell.openExternal(url);
  });

  /* ---- كلمة السر ---- */
  ipcMain.handle('pwd:has', () => !!getCfg().pwd);
  ipcMain.handle('pwd:check', (e, pw) => { const c = getCfg(); return !!c.pwd && hashPw(pw, c.pwd.salt) === c.pwd.hash; });
  ipcMain.handle('pwd:set', (e, pw, old) => {
    const c = getCfg();
    if (c.pwd && hashPw(old || '', c.pwd.salt) !== c.pwd.hash) throw new Error('كلمة السر الحالية غير صحيحة');
    if (!pw) { delCfg(['pwd', 'rec']); return {}; }
    if (String(pw).length < 4) throw new Error('كلمة السر قصيرة (4 أحرف على الأقل)');
    const salt = crypto.randomBytes(16).toString('hex'), rs = crypto.randomBytes(16).toString('hex');
    const rec = crypto.randomBytes(5).toString('hex').toUpperCase();
    setCfg({ pwd: { salt, hash: hashPw(pw, salt) }, rec: { salt: rs, hash: hashPw(rec, rs) } });
    return { rec };
  });
  ipcMain.handle('pwd:recover', (e, code) => {
    const c = getCfg();
    if (!c.rec || hashPw(String(code).trim().toUpperCase(), c.rec.salt) !== c.rec.hash) return false;
    delCfg(['pwd', 'rec']);
    return true;
  });

  win = new BrowserWindow({
    width: 1366, height: 768, minWidth: 1000, minHeight: 600, autoHideMenuBar: true, title: 'لوجيسيال مصنع العلف',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true }
  });
  win.maximize();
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

  // نسخة تلقائية عند الإغلاق (مرة أخيرة قبل الخروج)
  let closing = false;
  win.on('close', async e => {
    if (closing) return;
    e.preventDefault(); closing = true;
    try { await autoBackup(); } catch {}
    win.destroy();
  });
  // ونسخة كل نصف ساعة، وعند التشغيل إن لم تكن هناك نسخة لهذا اليوم
  setInterval(() => autoBackup().catch(() => {}), 30 * 60 * 1000);
  setTimeout(() => { if (!listAuto().some(f => f.name === `auto_${today()}.db`)) autoBackup().catch(() => {}); }, 8000);

  win.loadFile(indexPath);
});

app.on('window-all-closed', () => app.quit());
