const $ = s => document.querySelector(s);
const A = window.api;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Date().toLocaleDateString('sv');
const num = n => Math.round((+n || 0) * 1000) / 1000;
const money = n => (Math.round((+n || 0) * 100) / 100).toLocaleString('fr-FR') + ' دج';
const main = h => { $('#main').innerHTML = h; };
const pages = {}, cfgs = {}, cache = {}, H = {};
const getSet = async (k, d = '') => (await A.all('SELECT value FROM settings WHERE key=?', [k]))[0]?.value ?? d;
const setSet = (k, v) => A.run('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)', [k, v]);
let cur = 'dash', inv = null;

document.addEventListener('click', e => {
  const t = e.target.closest('[data-fn]');
  if (!t) return;
  Promise.resolve(H[t.dataset.fn](t.dataset.a, t)).catch(err => {
    const m = String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
    say(m.includes('FOREIGN KEY') ? 'لا يمكن الحذف: العنصر مرتبط بعمليات أخرى (فواتير، دفعات...)' : m);
  });
});

/* ---------- dialogs (بدل alert/confirm الأصلية التي تجمّد الكتابة في ويندوز) ---------- */
function dlg(msg, isAsk) {
  return new Promise(res => {
    const d = document.createElement('div');
    d.className = 'ov dlg';
    d.innerHTML = `<div class="box sm"><p class="msg">${esc(msg).replace(/\n/g, '<br>')}</p><div class="row"><button class="ok">${isAsk ? 'نعم' : 'حسنا'}</button>${isAsk ? '<button class="g no">لا</button>' : ''}</div></div>`;
    document.body.appendChild(d);
    const done = v => { d.remove(); res(v); };
    d.querySelector('.ok').onclick = () => done(true);
    const no = d.querySelector('.no'); if (no) no.onclick = () => done(false);
    d.querySelector('.ok').focus();
  });
}
const say = m => dlg(m, false), ask = m => dlg(m, true);

/* ---------- helpers ---------- */
const tbl = (heads, rows) => `<div class="tw"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${heads.length}" class="empty">لا توجد بيانات</td></tr>`}</tbody></table></div>`;
function bindSearch() {
  const s = $('#s'); if (!s) return;
  s.oninput = () => document.querySelectorAll('tbody tr').forEach(r => r.style.display = r.textContent.includes(s.value.trim()) ? '' : 'none');
}
const modal = (html, cls) => {
  $('#modal').innerHTML = `<div class="ov"><div class="box ${cls === true ? 'wide' : cls || ''}">${html}</div></div>`;
  setTimeout(() => $('#modal').querySelector('input:not([type=hidden]),select')?.focus(), 30);
};
H.close = () => { $('#modal').innerHTML = ''; };
H.print = () => window.print();
function field(f, v) {
  const val = v?.[f.k] ?? f.d ?? '';
  const inp = f.t === 'select'
    ? `<select name="${f.k}">${f.o.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(val) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`
    : `<input name="${f.k}" type="${f.t || 'text'}" ${f.t === 'number' ? 'step="any"' : ''} value="${esc(val)}">`;
  return `<label>${f.l}${inp}</label>`;
}
function form(title, fields, vals, onSave) {
  modal(`<h3>${title}</h3><form id="f">${fields.map(f => field(f, vals)).join('')}<div class="row"><button type="submit">حفظ</button><button type="button" class="g" data-fn="close">إلغاء</button></div></form>`);
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const o = Object.fromEntries(new FormData(e.target));
    fields.forEach(f => { if (f.t === 'number') o[f.k] = +o[f.k] || 0; });
    try { await onSave(o); H.close(); } catch (x) { say(x.message); }
  };
}
const refresh = () => pages[cur].r();

/* ---------- generic CRUD ---------- */
function crud(key, c) {
  cfgs[key] = c;
  pages[key] = {
    t: c.title,
    r: async () => {
      const rows = await A.all(c.sql || `SELECT * FROM ${c.table} ORDER BY id DESC`, typeof c.params === 'function' ? c.params() : (c.params || []));
      cache[key] = rows;
      main(`<div class="bar"><h2>${c.title}</h2><input id="s" placeholder="🔍 بحث"><button data-fn="add" data-a="${key}">+ إضافة</button></div>` +
        tbl([...c.cols.map(x => x[0]), ''], rows.map(r => `<tr class="${c.cls ? c.cls(r) : ''}">${c.cols.map(x => `<td>${esc(x[1](r))}</td>`).join('')}<td class="act">${c.extra ? c.extra(r) : ''}<button class="g" data-fn="edit" data-a="${key}:${r.id}">✎</button><button class="d" data-fn="del" data-a="${key}:${r.id}">🗑</button></td></tr>`).join('')));
      bindSearch();
    }
  };
}
async function save(c, o, id) {
  const ks = c.fields.map(f => f.k);
  if (id) await A.run(`UPDATE ${c.table} SET ${ks.map(k => k + '=?').join(',')} WHERE id=?`, [...ks.map(k => o[k]), id]);
  else {
    const fx = c.fixed || {}, all = [...ks, ...Object.keys(fx)];
    await A.run(`INSERT INTO ${c.table}(${all.join(',')}) VALUES(${all.map(() => '?').join(',')})`, [...ks.map(k => o[k]), ...Object.values(fx)]);
  }
  await refresh();
}
H.add = k => { const c = cfgs[k]; form(c.title, c.fields, c.defaults ? c.defaults() : {}, o => save(c, o)); };
H.edit = a => { const [k, id] = a.split(':'); const c = cfgs[k]; const r = cache[k].find(x => x.id == id); form(c.title, c.fields, r, o => save(c, o, r.id)); };
H.del = async a => { if (!(await ask('تأكيد الحذف؟'))) return; const [k, id] = a.split(':'); await A.run(`DELETE FROM ${cfgs[k].table} WHERE id=?`, [id]); await refresh(); };

/* ---------- parties ---------- */
const BAL = `SELECT p.*, p.init_balance + COALESCE((SELECT SUM(total-paid) FROM invoices WHERE party_id=p.id),0) - COALESCE((SELECT SUM(amount) FROM payments WHERE party_id=p.id),0) AS bal FROM parties p WHERE p.type=? ORDER BY p.name`;
const partyCfg = (type, title) => ({
  title, table: 'parties', sql: BAL, params: [type], fixed: { type },
  fields: [{ k: 'name', l: 'الاسم' }, { k: 'phone', l: 'الهاتف' }, { k: 'address', l: 'العنوان' }, { k: 'init_balance', l: 'رصيد سابق (دين)', t: 'number', d: 0 }],
  cols: [['الاسم', r => r.name], ['الهاتف', r => r.phone], ['العنوان', r => r.address], ['الرصيد (دين)', r => money(r.bal)]],
  extra: r => `<button data-fn="stmt" data-a="${r.id}">كشف</button>`
});
crud('customers', partyCfg('customer', 'الزبائن'));
crud('suppliers', partyCfg('supplier', 'الموردون'));

H.stmt = async id => {
  const p = (await A.all('SELECT * FROM parties WHERE id=?', [id]))[0];
  const iv = await A.all('SELECT * FROM invoices WHERE party_id=?', [id]);
  const py = await A.all('SELECT * FROM payments WHERE party_id=?', [id]);
  const ev = [...iv.map(i => ({ d: i.date, t: 'فاتورة رقم ' + i.id, a: i.total - i.paid })), ...py.map(x => ({ d: x.date, t: 'دفعة ' + (x.note || ''), a: -x.amount }))].sort((a, b) => a.d < b.d ? -1 : 1);
  let b = p.init_balance || 0;
  const rows = `<tr><td></td><td>رصيد سابق</td><td></td><td>${money(b)}</td></tr>` + ev.map(e => { b += e.a; return `<tr><td>${esc(e.d)}</td><td>${esc(e.t)}</td><td>${money(e.a)}</td><td>${money(b)}</td></tr>`; }).join('');
  modal(`<h3>كشف حساب: ${esc(p.name)}</h3>` + tbl(['التاريخ', 'البيان', 'المبلغ', 'الرصيد'], rows) + `<div class="row noprint"><button data-fn="print">طباعة</button><button class="g" data-fn="close">إغلاق</button></div>`, true);
};

/* ---------- products ---------- */
crud('products', {
  title: 'المخزون والمنتجات', table: 'products', sql: 'SELECT * FROM products ORDER BY kind DESC, name',
  fields: [{ k: 'name', l: 'اسم المنتج' }, { k: 'kind', l: 'النوع', t: 'select', o: [['raw', 'مادة أولية'], ['final', 'منتج نهائي']] }, { k: 'unit', l: 'الوحدة', d: 'كغ' },
    { k: 'price_buy', l: 'سعر الشراء', t: 'number', d: 0 }, { k: 'price_sell', l: 'سعر البيع', t: 'number', d: 0 }, { k: 'qty', l: 'الكمية في المخزون', t: 'number', d: 0 }, { k: 'min_qty', l: 'حد التنبيه', t: 'number', d: 0 }],
  cols: [['المنتج', r => r.name], ['النوع', r => r.kind === 'raw' ? 'مادة أولية' : 'منتج نهائي'], ['الكمية', r => num(r.qty) + ' ' + r.unit], ['سعر الشراء', r => money(r.price_buy)], ['سعر البيع', r => money(r.price_sell)], ['قيمة المخزون', r => money(r.qty * r.price_buy)]],
  cls: r => r.min_qty > 0 && r.qty <= r.min_qty ? 'low' : ''
});

/* ---------- employees ---------- */
crud('emp', {
  title: 'العمال', table: 'employees',
  sql: 'SELECT e.*, COALESCE((SELECT SUM(amount) FROM emp_ops WHERE emp_id=e.id AND substr(date,1,7)=?),0) AS paid FROM employees e ORDER BY name',
  params: () => [today().slice(0, 7)],
  fields: [{ k: 'name', l: 'الاسم' }, { k: 'phone', l: 'الهاتف' }, { k: 'salary', l: 'الأجر الشهري', t: 'number', d: 0 }],
  cols: [['الاسم', r => r.name], ['الهاتف', r => r.phone], ['الأجر', r => money(r.salary)], ['المدفوع هذا الشهر', r => money(r.paid)], ['المتبقي', r => money(r.salary - r.paid)]],
  extra: r => `<button data-fn="empop" data-a="${r.id}">+ دفعة</button><button data-fn="emphist" data-a="${r.id}">السجل</button>`
});
H.empop = id => form('دفعة لعامل', [
  { k: 'kind', l: 'النوع', t: 'select', o: [['salary', 'أجر'], ['advance', 'سلفة'], ['bonus', 'منحة']] },
  { k: 'amount', l: 'المبلغ', t: 'number', d: 0 }, { k: 'date', l: 'التاريخ', t: 'date', d: today() }, { k: 'note', l: 'ملاحظة' }], {},
  async o => { await A.run('INSERT INTO emp_ops(emp_id,date,kind,amount,note) VALUES(?,?,?,?,?)', [id, o.date, o.kind, o.amount, o.note]); await refresh(); });
H.emphist = async id => {
  const rows = await A.all('SELECT * FROM emp_ops WHERE emp_id=? ORDER BY date DESC', [id]);
  const kn = { salary: 'أجر', advance: 'سلفة', bonus: 'منحة' };
  modal('<h3>سجل العامل</h3>' + tbl(['التاريخ', 'النوع', 'المبلغ', 'ملاحظة', ''], rows.map(r => `<tr><td>${esc(r.date)}</td><td>${kn[r.kind]}</td><td>${money(r.amount)}</td><td>${esc(r.note)}</td><td><button class="d" data-fn="delop" data-a="${r.id}">🗑</button></td></tr>`).join('')) + '<div class="row"><button class="g" data-fn="close">إغلاق</button></div>', true);
};
H.delop = async id => { if (!(await ask('حذف؟'))) return; await A.run('DELETE FROM emp_ops WHERE id=?', [id]); H.close(); await refresh(); };

/* ---------- cash ---------- */
crud('cash', {
  title: 'الإيرادات والمصاريف', table: 'cash', sql: 'SELECT * FROM cash ORDER BY date DESC, id DESC',
  fields: [{ k: 'date', l: 'التاريخ', t: 'date' }, { k: 'kind', l: 'النوع', t: 'select', o: [['expense', 'مصروف'], ['income', 'إيراد']] }, { k: 'label', l: 'البيان' }, { k: 'amount', l: 'المبلغ', t: 'number', d: 0 }],
  defaults: () => ({ date: today() }),
  cols: [['التاريخ', r => r.date], ['النوع', r => r.kind === 'income' ? 'إيراد' : 'مصروف'], ['البيان', r => r.label], ['المبلغ', r => money(r.amount)]]
});

/* ---------- payments ---------- */
pages.pay = {
  t: 'دفعات الزبائن والموردين',
  r: async () => {
    const rows = await A.all('SELECT y.*, p.name, p.type FROM payments y JOIN parties p ON p.id=y.party_id ORDER BY y.date DESC, y.id DESC');
    main(`<div class="bar"><h2>دفعات الزبائن والموردين</h2><input id="s" placeholder="🔍 بحث"><button data-fn="newpay">+ دفعة</button></div>` +
      tbl(['التاريخ', 'الطرف', 'النوع', 'المبلغ', 'ملاحظة', ''], rows.map(r => `<tr><td>${esc(r.date)}</td><td>${esc(r.name)}</td><td>${r.type === 'customer' ? 'قبض من زبون' : 'دفع لمورد'}</td><td>${money(r.amount)}</td><td>${esc(r.note)}</td><td class="act"><button class="d" data-fn="delpay" data-a="${r.id}">🗑</button></td></tr>`).join('')));
    bindSearch();
  }
};
H.newpay = async () => {
  const ps = await A.all('SELECT * FROM parties ORDER BY type, name');
  if (!ps.length) return say('أضف زبونا أو موردا أولا');
  form('دفعة جديدة', [{ k: 'party', l: 'الطرف', t: 'select', o: ps.map(p => [p.id, (p.type === 'customer' ? 'زبون: ' : 'مورد: ') + p.name]) },
    { k: 'amount', l: 'المبلغ', t: 'number', d: 0 }, { k: 'date', l: 'التاريخ', t: 'date', d: today() }, { k: 'note', l: 'ملاحظة' }], {},
    async o => { await A.run('INSERT INTO payments(party_id,date,amount,note) VALUES(?,?,?,?)', [o.party, o.date, o.amount, o.note]); await refresh(); });
};
H.delpay = async id => { if (!(await ask('حذف الدفعة؟'))) return; await A.run('DELETE FROM payments WHERE id=?', [id]); await refresh(); };

/* ---------- invoices ---------- */
const r2 = n => Math.round((+n || 0) * 100) / 100;
const fmt = n => r2(n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dmy = d => String(d || '').split('-').reverse().join('/');

/* المبلغ بالحروف بالفرنسية */
const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
const TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
function below100(n) {
  if (n < 20) return U[n];
  const d = Math.floor(n / 10), u = n % 10;
  if (d === 7) return u === 1 ? 'soixante et onze' : 'soixante-' + U[10 + u];
  if (d === 9) return 'quatre-vingt-' + U[10 + u];
  if (d === 8) return u === 0 ? 'quatre-vingts' : 'quatre-vingt-' + U[u];
  if (u === 0) return TENS[d];
  return TENS[d] + (u === 1 ? ' et un' : '-' + U[u]);
}
function below1000(n, final) {
  const h = Math.floor(n / 100), r = n % 100;
  let s = '';
  if (h) s = (h === 1 ? 'cent' : U[h] + ' cent') + (h > 1 && r === 0 && final ? 's' : '');
  if (r) s += (s ? ' ' : '') + (r === 80 && !final ? 'quatre-vingt' : below100(r));
  return s;
}
function frInt(n) {
  if (n === 0) return 'zéro';
  const bn = Math.floor(n / 1e9), mn = Math.floor(n % 1e9 / 1e6), th = Math.floor(n % 1e6 / 1000), rest = n % 1000, p = [];
  if (bn) p.push(below1000(bn, true) + ' milliard' + (bn > 1 ? 's' : ''));
  if (mn) p.push(below1000(mn, true) + ' million' + (mn > 1 ? 's' : ''));
  if (th) p.push(th === 1 ? 'mille' : below1000(th, false) + ' mille');
  if (rest) p.push(below1000(rest, true));
  return p.join(' ');
}
function frWords(n) {
  n = r2(n);
  const i = Math.floor(n), c = Math.round((n - i) * 100);
  return frInt(i) + (i >= 1e6 && i % 1e6 === 0 ? ' de' : '') + ' dinar' + (i > 1 ? 's' : '') + ' algérien' + (i > 1 ? 's' : '') + (c ? ' et ' + frInt(c) + ' centime' + (c > 1 ? 's' : '') : '');
}

const CO_KEYS = ['company', 'co_act', 'co_adr', 'co_rc', 'co_art', 'co_mf', 'tva'];
async function getCo() {
  const v = await Promise.all(CO_KEYS.map(k => getSet(k)));
  const o = Object.fromEntries(CO_KEYS.map((k, i) => [k, v[i]]));
  return { name: o.company, act: o.co_act, adr: o.co_adr, rc: o.co_rc, art: o.co_art, mf: o.co_mf, tva: +o.tva || 0 };
}

/* قالب الفاتورة (نفس الشكل للإدخال وللعرض/الطباعة) */
function paper(o) {
  const sale = o.type === 'sale', cols = o.edit ? 6 : 5;
  const ids = [o.co.rc && 'R.C : ' + esc(o.co.rc), o.co.art && 'ART : ' + esc(o.co.art), o.co.mf && 'MF : ' + esc(o.co.mf)].filter(Boolean).join('<br>');
  return `<div class="paper">
    <div class="p-head">${o.co.name ? `<b>${esc(o.co.name)}</b>` : '<b class="noprint hint">⚠ اكتب اسم المؤسسة وعنوانها من صفحة «إعدادات المؤسسة»</b>'}<div>${esc(o.co.act)}</div><div>${esc(o.co.adr)}</div></div>
    <div class="p-ids"><div>${ids}</div><div class="doit"><b>${sale ? 'DOIT :' : 'FOURNISSEUR :'}</b><br>${o.partyHtml}</div></div>
    <div class="p-title">${sale ? 'FACTURE' : "FACTURE D'ACHAT"}${o.num ? ' N° ' + o.num : ''}</div>
    <div class="p-meta"><span>LE : ${o.dateHtml}</span><span>A : ${o.cityHtml}</span></div>
    <table class="p-tbl"><thead><tr><th class="c1">N°</th><th>DESIGNATION</th><th class="c3">QUANTITE</th><th class="c4">PRIX UNITAIRE</th><th class="c5">MONTANT</th>${o.edit ? '<th class="x noprint"></th>' : ''}</tr></thead>
      <tbody id="lines">${o.rowsHtml}<tr class="fill">${'<td></td>'.repeat(cols - (o.edit ? 1 : 0))}${o.edit ? '<td class="x noprint"></td>' : ''}</tr></tbody></table>
    <div class="p-bottom">
      <div class="p-left">CH : ${o.driverHtml}<br>MT : ${o.plateHtml}</div>
      <table class="p-tot"><tr><td>HT</td><td class="n" id="tht">${o.ht}</td></tr><tr><td>TVA ${o.rateHtml}</td><td class="n" id="ttva">${o.tv}</td></tr><tr><td>TTC</td><td class="n" id="tttc">${o.ttc}</td></tr></table>
    </div>
    <p class="p-words">Arrêtée la présente facture à la somme de : <b id="words">${esc(o.words || '')}</b></p>
    <div class="p-sign">Fournisseur</div>
  </div>`;
}

function invPage(type) {
  pages[type] = {
    t: type === 'sale' ? 'فواتير البيع' : 'فواتير الشراء',
    r: async () => {
      const rows = await A.all('SELECT i.*, p.name pname FROM invoices i JOIN parties p ON p.id=i.party_id WHERE i.type=? ORDER BY i.date DESC, i.id DESC', [type]);
      main(`<div class="bar"><h2>${pages[type].t}</h2><input id="s" placeholder="🔍 بحث"><button data-fn="newinv" data-a="${type}">+ فاتورة جديدة</button></div>` +
        tbl(['رقم', 'التاريخ', type === 'sale' ? 'الزبون' : 'المورد', 'المجموع (TTC)', 'المدفوع', 'المتبقي', ''], rows.map(r => `<tr><td>${r.id}</td><td>${esc(r.date)}</td><td>${esc(r.pname)}</td><td>${money(r.total)}</td><td>${money(r.paid)}</td><td>${money(r.total - r.paid)}</td><td class="act"><button data-fn="vinv" data-a="${r.id}">عرض/طباعة</button><button class="d" data-fn="delinv" data-a="${r.id}">🗑</button></td></tr>`).join('')));
      bindSearch();
    }
  };
}
invPage('sale'); invPage('purchase');

H.newinv = async type => {
  const sale = type === 'sale';
  const parties = await A.all('SELECT * FROM parties WHERE type=? ORDER BY name', [sale ? 'customer' : 'supplier']);
  const prods = await A.all('SELECT * FROM products ORDER BY name');
  if (!parties.length) return say('أضف ' + (sale ? 'زبونا من صفحة الزبائن' : 'موردا من صفحة الموردين') + ' أولا');
  if (!prods.length) return say('أضف منتجا من صفحة المخزون أولا');
  const co = await getCo();
  inv = { type, prods, parties, total: 0 };
  modal(paper({
    co, type, edit: true, num: '',
    partyHtml: `<select id="party">${parties.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select><div id="paddr" class="muted"></div>`,
    dateHtml: `<input id="date" type="date" value="${today()}">`,
    cityHtml: '<input id="city">', rowsHtml: '',
    rateHtml: `<input id="tva" class="rate" type="number" step="any" value="${co.tva}"> %`,
    driverHtml: '<input id="driver">', plateHtml: '<input id="plate">',
    ht: '0,00', tv: '0,00', ttc: '0,00', words: ''
  }) + `<div class="row noprint pay"><label>المدفوع<input id="paid" type="number" step="any" value="0"></label><button type="button" data-fn="fullpay" style="align-self:end">دفع كامل</button>
    <label style="flex:2">ملاحظة<input id="note"></label></div>
    <div class="row noprint"><button data-fn="addline" type="button" class="g">+ سطر</button><span style="flex:1"></span><button data-fn="saveinv">حفظ الفاتورة</button><button class="g" data-fn="close">إلغاء</button></div>`, 'paperbox');
  const showAddr = () => { const p = inv.parties.find(x => x.id == $('#party').value); $('#paddr').textContent = [p.address, p.phone].filter(Boolean).join(' — '); };
  $('#party').onchange = showAddr; showAddr();
  $('#tva').oninput = calc;
  H.addline();
};
H.addline = () => {
  const tr = document.createElement('tr');
  tr.className = 'ln';
  tr.innerHTML = `<td class="c1"></td><td><select class="lp">${inv.prods.map(p => `<option value="${p.id}">${esc(p.name)} (${num(p.qty)} ${esc(p.unit)})</option>`).join('')}</select></td><td><input class="lq n" type="number" step="any" value="1"></td><td><input class="lr n" type="number" step="any"></td><td class="ls n">0,00</td><td class="x noprint"><button type="button" class="d" data-fn="rmline">×</button></td>`;
  $('#lines').insertBefore(tr, $('#lines .fill'));
  const sel = tr.querySelector('.lp');
  const setP = () => { const p = inv.prods.find(x => x.id == sel.value); tr.querySelector('.lr').value = inv.type === 'sale' ? p.price_sell : p.price_buy; calc(); };
  sel.onchange = setP; tr.oninput = calc; setP();
};
H.rmline = (a, t) => { t.closest('tr').remove(); calc(); };
function calc() {
  if (!$('#tht')) return;
  let ht = 0;
  document.querySelectorAll('#lines tr.ln').forEach(tr => {
    const s = (+tr.querySelector('.lq').value || 0) * (+tr.querySelector('.lr').value || 0);
    tr.querySelector('.ls').textContent = fmt(s); ht += s;
  });
  ht = r2(ht);
  const tv = r2(ht * (+$('#tva').value || 0) / 100), ttc = r2(ht + tv);
  $('#tht').textContent = fmt(ht); $('#ttva').textContent = fmt(tv); $('#tttc').textContent = fmt(ttc);
  $('#words').textContent = frWords(ttc);
  inv.total = ttc;
}
H.fullpay = () => { calc(); $('#paid').value = inv.total; };
H.saveinv = async () => {
  const lines = [...document.querySelectorAll('#lines tr.ln')].map(tr => ({ p: +tr.querySelector('.lp').value, q: +tr.querySelector('.lq').value || 0, r: +tr.querySelector('.lr').value || 0 })).filter(l => l.q > 0);
  if (!lines.length) return say('أضف سطرا واحدا على الأقل');
  const ht = r2(lines.reduce((s, l) => s + l.q * l.r, 0)), rate = +$('#tva').value || 0, total = r2(ht + ht * rate / 100);
  if (inv.type === 'sale' && lines.some(l => l.q > inv.prods.find(p => p.id == l.p).qty) && !(await ask('الكمية المباعة أكبر من المخزون لبعض المنتجات. متابعة؟'))) return;
  const sg = inv.type === 'sale' ? -1 : 1;
  await A.tx([
    ['INSERT INTO invoices(type,party_id,date,total,paid,note,tva,driver,plate,city) VALUES(?,?,?,?,?,?,?,?,?,?)', [inv.type, +$('#party').value, $('#date').value || today(), total, +$('#paid').value || 0, $('#note').value, rate, $('#driver').value.trim(), $('#plate').value.trim(), $('#city').value.trim()]],
    ...lines.map(l => ['INSERT INTO invoice_lines(invoice_id,product_id,qty,price) VALUES(?,?,?,?)', ['$first', l.p, l.q, l.r]]),
    ...lines.map(l => ['UPDATE products SET qty=qty+? WHERE id=?', [sg * l.q, l.p]]),
    ...(inv.type === 'purchase' ? lines.map(l => ['UPDATE products SET price_buy=? WHERE id=?', [l.r, l.p]]) : [])
  ]);
  H.close(); await refresh();
};
H.vinv = async id => {
  const co = await getCo();
  const i = (await A.all('SELECT i.*, p.name pname, p.phone, p.address FROM invoices i JOIN parties p ON p.id=i.party_id WHERE i.id=?', [id]))[0];
  const ls = await A.all('SELECT l.*, p.name, p.unit FROM invoice_lines l JOIN products p ON p.id=l.product_id WHERE invoice_id=?', [id]);
  const ht = r2(ls.reduce((s, l) => s + l.qty * l.price, 0)), rate = +i.tva || 0;
  modal(paper({
    co, type: i.type, num: i.id,
    partyHtml: `${esc(i.pname)}<br>${esc(i.address || '')}<br>${esc(i.phone || '')}`,
    dateHtml: esc(dmy(i.date)), cityHtml: esc(i.city || ''),
    rowsHtml: ls.map(l => `<tr class="ln"><td class="c1"></td><td>${esc(l.name)}</td><td class="n">${num(l.qty)}</td><td class="n">${fmt(l.price)}</td><td class="n">${fmt(l.qty * l.price)}</td></tr>`).join(''),
    rateHtml: rate ? `${rate} %` : '', driverHtml: esc(i.driver || ''), plateHtml: esc(i.plate || ''),
    ht: fmt(ht), tv: fmt(i.total - ht), ttc: fmt(i.total), words: frWords(i.total)
  }) + `<p class="noprint muted">المدفوع: ${money(i.paid)} — المتبقي: ${money(i.total - i.paid)}${i.note ? ' — ملاحظة: ' + esc(i.note) : ''}</p>
    <div class="row noprint"><button data-fn="print">طباعة</button><button class="g" data-fn="close">إغلاق</button></div>`, 'paperbox');
};
H.delinv = async id => {
  if (!(await ask('حذف الفاتورة؟ سيتم عكس حركة المخزون.'))) return;
  const i = (await A.all('SELECT type FROM invoices WHERE id=?', [id]))[0];
  const ls = await A.all('SELECT * FROM invoice_lines WHERE invoice_id=?', [id]);
  const sg = i.type === 'sale' ? 1 : -1;
  await A.tx([...ls.map(l => ['UPDATE products SET qty=qty+? WHERE id=?', [sg * l.qty, l.product_id]]), ['DELETE FROM invoices WHERE id=?', [id]]]);
  await refresh();
};

/* ---------- production ---------- */
pages.prod = {
  t: 'الإنتاج',
  r: async () => {
    const rows = await A.all('SELECT x.*, p.name pname, p.unit FROM productions x JOIN products p ON p.id=x.product_id ORDER BY x.date DESC, x.id DESC');
    main(`<div class="bar"><h2>الإنتاج (خلطات العلف)</h2><button data-fn="newprod">+ عملية إنتاج</button></div>` +
      tbl(['التاريخ', 'المنتج', 'الكمية', 'التكلفة', 'تكلفة الوحدة', ''], rows.map(r => `<tr><td>${esc(r.date)}</td><td>${esc(r.pname)}</td><td>${num(r.qty)} ${esc(r.unit)}</td><td>${money(r.cost)}</td><td>${money(r.qty ? r.cost / r.qty : 0)}</td><td class="act"><button data-fn="vprod" data-a="${r.id}">المكونات</button><button class="d" data-fn="delprod" data-a="${r.id}">🗑</button></td></tr>`).join('')));
  }
};
H.newprod = async () => {
  const prods = await A.all('SELECT * FROM products ORDER BY name');
  const fin = prods.filter(p => p.kind === 'final'), raw = prods.filter(p => p.kind === 'raw');
  if (!fin.length || !raw.length) return say('أضف منتجا نهائيا ومادة أولية على الأقل في المخزون');
  inv = { raw, fin };
  modal(`<h3>عملية إنتاج</h3><div class="row"><label style="flex:2">المنتج النهائي<select id="pf">${fin.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
    <label style="flex:1">الكمية المنتجة<input id="pq" type="number" step="any" value="0"></label><label style="flex:1">التاريخ<input id="pd" type="date" value="${today()}"></label></div>
    <h4>المواد الأولية المستعملة</h4><table><tbody id="lines"></tbody></table>
    <div class="row"><button type="button" data-fn="addraw">+ مادة</button></div>
    <div class="row"><button data-fn="saveprod">حفظ</button><button class="g" data-fn="close">إلغاء</button></div>`, true);
  H.addraw();
};
H.addraw = () => {
  const tr = document.createElement('tr');
  tr.innerHTML = `<td><select class="lp">${inv.raw.map(p => `<option value="${p.id}">${esc(p.name)} (${num(p.qty)} ${esc(p.unit)})</option>`).join('')}</select></td><td><input class="lq" type="number" step="any" value="0"></td><td><button type="button" class="d" data-fn="rmline">×</button></td>`;
  $('#lines').appendChild(tr);
};
H.saveprod = async () => {
  const q = +$('#pq').value || 0, pf = +$('#pf').value;
  const ls = [...document.querySelectorAll('#lines tr')].map(tr => ({ p: +tr.querySelector('.lp').value, q: +tr.querySelector('.lq').value || 0 })).filter(l => l.q > 0);
  if (q <= 0 || !ls.length) return say('أدخل الكمية المنتجة ومادة أولية واحدة على الأقل');
  const need = {};
  ls.forEach(l => { need[l.p] = (need[l.p] || 0) + l.q; });
  const short = Object.entries(need).filter(([id, n]) => n > inv.raw.find(r => r.id == id).qty).map(([id]) => inv.raw.find(r => r.id == id).name);
  if (short.length && !(await ask('الكمية المستعملة أكبر من المخزون في: ' + short.join('، ') + '\nمتابعة؟'))) return;
  const cost = ls.reduce((s, l) => s + l.q * inv.raw.find(r => r.id == l.p).price_buy, 0);
  const fp = inv.fin.find(x => x.id == pf);
  const oldQty = Math.max(0, fp.qty || 0);
  const newCost = Math.round(((oldQty * fp.price_buy + cost) / (oldQty + q)) * 100) / 100;
  await A.tx([
    ['INSERT INTO productions(date,product_id,qty,cost) VALUES(?,?,?,?)', [$('#pd').value || today(), pf, q, cost]],
    ...ls.map(l => ['INSERT INTO production_lines(production_id,product_id,qty) VALUES(?,?,?)', ['$first', l.p, l.q]]),
    ['UPDATE products SET qty=qty+?, price_buy=? WHERE id=?', [q, newCost, pf]],
    ...ls.map(l => ['UPDATE products SET qty=qty-? WHERE id=?', [l.q, l.p]])
  ]);
  H.close(); await refresh();
};
H.vprod = async id => {
  const ls = await A.all('SELECT l.*, p.name, p.unit FROM production_lines l JOIN products p ON p.id=l.product_id WHERE production_id=?', [id]);
  modal('<h3>المواد المستعملة</h3>' + tbl(['المادة', 'الكمية'], ls.map(l => `<tr><td>${esc(l.name)}</td><td>${num(l.qty)} ${esc(l.unit)}</td></tr>`).join('')) + '<div class="row"><button class="g" data-fn="close">إغلاق</button></div>');
};
H.delprod = async id => {
  if (!(await ask('حذف عملية الإنتاج؟ سيتم عكس المخزون.'))) return;
  const x = (await A.all('SELECT * FROM productions WHERE id=?', [id]))[0];
  const ls = await A.all('SELECT * FROM production_lines WHERE production_id=?', [id]);
  await A.tx([['UPDATE products SET qty=qty-? WHERE id=?', [x.qty, x.product_id]], ...ls.map(l => ['UPDATE products SET qty=qty+? WHERE id=?', [l.qty, l.product_id]]), ['DELETE FROM productions WHERE id=?', [id]]]);
  await refresh();
};

/* ---------- dashboard ---------- */
let dash = null;
const dashRange = () => {
  const t = today(), y = t.slice(0, 4), m = t.slice(0, 7);
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 2);
  const q = d.toLocaleDateString('sv').slice(0, 7) + '-01';
  const map = {
    today: [t, t], month: [m + '-01', m + '-31'], q3: [q, m + '-31'], year: [y + '-01-01', y + '-12-31'],
    all: ['0000-01-01', '9999-12-31'], custom: [dash.from || '0000-01-01', dash.to || '9999-12-31']
  };
  return map[dash.r] || map.month;
};
pages.dash = {
  t: 'الرئيسية',
  r: async () => {
    if (!dash) { try { dash = JSON.parse(await getSet('dash', '{"r":"month"}')); } catch { dash = { r: 'month' }; } }
    const [f, t] = dashRange(), P = [f, t];
    const g = async (sql, p) => Object.fromEntries((await A.all(sql, p)).filter(x => x.m).map(x => [x.m, x.v]));
    const S = await g("SELECT substr(date,1,7) m, SUM(total) v FROM invoices WHERE type='sale' AND date BETWEEN ? AND ? GROUP BY m", P);
    const B = await g("SELECT substr(date,1,7) m, SUM(total) v FROM invoices WHERE type='purchase' AND date BETWEEN ? AND ? GROUP BY m", P);
    const X = await g("SELECT substr(date,1,7) m, SUM(amount) v FROM cash WHERE kind='expense' AND date BETWEEN ? AND ? GROUP BY m", P);
    const I = await g("SELECT substr(date,1,7) m, SUM(amount) v FROM cash WHERE kind='income' AND date BETWEEN ? AND ? GROUP BY m", P);
    const W = await g('SELECT substr(date,1,7) m, SUM(amount) v FROM emp_ops WHERE date BETWEEN ? AND ? GROUP BY m', P);
    const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    const nInv = (await A.all("SELECT COUNT(*) v FROM invoices WHERE type='sale' AND date BETWEEN ? AND ?", P))[0].v;
    const sales = sum(S), purch = sum(B), exp = sum(X), inc = sum(I), sal = sum(W);
    const months = [...new Set([...Object.keys(S), ...Object.keys(B), ...Object.keys(X), ...Object.keys(I), ...Object.keys(W)])].sort().reverse();
    const debts = await A.all('SELECT type, SUM(bal) v FROM (SELECT p.type, p.init_balance + COALESCE((SELECT SUM(total-paid) FROM invoices WHERE party_id=p.id),0) - COALESCE((SELECT SUM(amount) FROM payments WHERE party_id=p.id),0) AS bal FROM parties p) GROUP BY type');
    const dc = debts.find(d => d.type === 'customer')?.v || 0, ds = debts.find(d => d.type === 'supplier')?.v || 0;
    const q1 = async (sql, p = []) => (await A.all(sql, p))[0].v;
    const stock = await q1('SELECT COALESCE(SUM(qty*price_buy),0) v FROM products');
    const low = await q1('SELECT COUNT(*) v FROM products WHERE min_qty>0 AND qty<=min_qty');
    const c = (await A.all(`SELECT
      (SELECT COALESCE(SUM(paid),0) FROM invoices WHERE type='sale') a,
      (SELECT COALESCE(SUM(amount),0) FROM payments WHERE party_id IN (SELECT id FROM parties WHERE type='customer')) b,
      (SELECT COALESCE(SUM(amount),0) FROM cash WHERE kind='income') c,
      (SELECT COALESCE(SUM(paid),0) FROM invoices WHERE type='purchase') d,
      (SELECT COALESCE(SUM(amount),0) FROM payments WHERE party_id IN (SELECT id FROM parties WHERE type='supplier')) e,
      (SELECT COALESCE(SUM(amount),0) FROM cash WHERE kind='expense') f,
      (SELECT COALESCE(SUM(amount),0) FROM emp_ops) g`))[0];
    const box = c.a + c.b + c.c - c.d - c.e - c.f - c.g;
    const card = (l, v, cl = '') => `<div class="card ${cl}"><small>${l}</small><b>${money(v)}</b></div>`;
    const opts = [['today', 'اليوم'], ['month', 'هذا الشهر'], ['q3', 'آخر 3 أشهر'], ['year', 'هذه السنة'], ['all', 'كل المدة'], ['custom', 'فترة محددة']];
    const label = dash.r === 'custom' ? `من ${dash.from || '...'} إلى ${dash.to || '...'}` : opts.find(o => o[0] === dash.r)[1];
    const diff = sales + inc - purch - exp - sal;
    main(`<div class="bar"><h2>الرئيسية — ${label}</h2>
      <select id="dr">${opts.map(([k, v]) => `<option value="${k}" ${k === dash.r ? 'selected' : ''}>${v}</option>`).join('')}</select>
      ${dash.r === 'custom' ? `<label class="inl">من <input id="df" type="date" value="${esc(dash.from || '')}"></label><label class="inl">إلى <input id="dt" type="date" value="${esc(dash.to || '')}"></label>` : ''}</div>
      <h4 class="sec">حركة الفترة المختارة</h4><div class="cards">
      ${card('المبيعات', sales)}${card('المشتريات', purch)}${card('المصاريف', exp)}
      ${card('إيرادات أخرى', inc)}${card('أجور وسلفات', sal)}${card('الفرق التقريبي', diff, diff < 0 ? 'red' : 'green')}
      <div class="card"><small>عدد فواتير البيع</small><b>${nInv}</b></div></div>
      <h4 class="sec">الوضع الحالي (كل المدة)</h4><div class="cards">
      ${card('رصيد الصندوق', box, box < 0 ? 'red' : 'green')}${card('ديون الزبائن (لنا)', dc, 'green')}${card('ديون الموردين (علينا)', ds, 'red')}${card('قيمة المخزون', stock)}
      <div class="card ${low ? 'red' : ''}"><small>منتجات تحت حد التنبيه</small><b>${low}</b></div></div>` +
      (months.length > 1 ? `<h4 class="sec">ملخص شهري</h4>` + tbl(['الشهر', 'مبيعات', 'مشتريات', 'مصاريف', 'إيرادات أخرى', 'أجور', 'الفرق'],
        months.map(k => { const d = (S[k] || 0) + (I[k] || 0) - (B[k] || 0) - (X[k] || 0) - (W[k] || 0); return `<tr><td>${k}</td><td>${money(S[k] || 0)}</td><td>${money(B[k] || 0)}</td><td>${money(X[k] || 0)}</td><td>${money(I[k] || 0)}</td><td>${money(W[k] || 0)}</td><td style="color:${d < 0 ? '#c0392b' : '#1f7a44'}"><b>${money(d)}</b></td></tr>`; }).join('')) : '') +
      `<p class="muted">الفرق التقريبي = مبيعات + إيرادات − مشتريات − مصاريف − أجور (ليس ربحا محاسبيا دقيقا). لإضافة رصيد افتتاحي للصندوق سجله كإيراد في صفحة الإيرادات والمصاريف.</p>`);
    const save = async () => { await setSet('dash', JSON.stringify(dash)); await pages.dash.r(); };
    $('#dr').onchange = e => { dash.r = e.target.value; save(); };
    if ($('#df')) { $('#df').onchange = e => { dash.from = e.target.value; save(); }; $('#dt').onchange = e => { dash.to = e.target.value; save(); }; }
  }
};

/* ---------- settings ---------- */
const COF = [['company', 'اسم المؤسسة / صاحب النشاط'], ['co_act', 'النشاط (مثال: Vente Aliment de Bétail)'], ['co_adr', 'العنوان'], ['co_rc', 'R.C'], ['co_art', 'ART'], ['co_mf', 'MF'], ['tva', 'نسبة TVA الافتراضية في الفواتير (%) — اكتب 0 إذا لا تُطبّق']];
pages.settings = {
  t: 'إعدادات المؤسسة',
  r: async () => {
    const v = {};
    for (const [k] of COF) v[k] = await getSet(k, k === 'tva' ? '0' : '');
    main(`<div class="bar"><h2>إعدادات المؤسسة (تظهر أعلى الفاتورة)</h2></div><div class="card" style="max-width:640px">
      ${COF.map(([k, l]) => `<label>${l}<input id="set_${k}" ${k === 'tva' ? 'type="number" step="any"' : ''} value="${esc(v[k])}"></label>`).join('')}
      <div class="row"><button data-fn="saveset">حفظ</button></div></div>`);
  }
};
H.saveset = async () => { for (const [k] of COF) await setSet(k, $('#set_' + k).value.trim()); await say('تم الحفظ ✓'); };

/* ---------- backup ---------- */
pages.backup = {
  t: 'نسخ احتياطي واسترجاع',
  r: async () => {
    main(`<div class="bar"><h2>نسخ احتياطي واسترجاع</h2></div><div class="card" style="max-width:560px">
      <p id="bkst"></p>
      <div class="row"><button data-fn="backup" class="big">💾 نسخ احتياطي</button><button data-fn="restore" class="d big">♻ استرجاع</button></div>
      <p class="muted">نسخ احتياطي: تختار مكان الحفظ (الفلاش مثلا) ويُحفظ ملف واحد. استرجاع: تختار ملف نسخة سابقة (.db) فتحلّ بياناته محل بيانات هذا الحاسوب.</p></div>`);
    await refreshBk();
  }
};
H.backup = async () => {
  const r = await A.backupRun();
  if (r.canceled) return;
  await say(r.ok ? 'تم حفظ النسخة الاحتياطية ✓\n' + r.file : r.msg);
  await refreshBk();
};
H.restore = async () => {
  if (!(await ask('تحذير: سيتم استبدال كل بيانات هذا الحاسوب ببيانات الملف المختار، وسيعاد تشغيل البرنامج. متابعة؟'))) return;
  await A.restore();
};
async function refreshBk() {
  const s = await A.backupStatus(), el = $('#bk');
  const last = s.last ? new Date(s.last) : null;
  const txt = last ? 'آخر نسخة احتياطية: ' + last.toLocaleString('fr-FR') : '⚠ لم تتم أي نسخة احتياطية بعد';
  if (el) { el.className = last && last.toLocaleDateString('sv') === today() ? 'ok' : 'warn'; el.textContent = txt; }
  if ($('#bkst')) $('#bkst').textContent = txt;
}

/* ---------- navigation ---------- */
const order = ['dash', 'sale', 'purchase', 'customers', 'suppliers', 'products', 'prod', 'pay', 'emp', 'cash', 'settings', 'backup'];
H.go = async k => {
  cur = k;
  document.querySelectorAll('#nav .n').forEach(b => b.classList.toggle('on', b.dataset.a === k));
  await pages[k].r();
};
$('#nav').innerHTML = '<h1>🌾 مصنع العلف</h1>' + order.map(k => `<button class="n" data-fn="go" data-a="${k}">${pages[k].t}</button>`).join('') +
  '<div class="sp"></div><div id="bk"></div><button class="fl" data-fn="backup">💾 نسخ احتياطي</button>';
(async () => {
  try {
    if (localStorage.company && !(await getSet('company'))) await setSet('company', localStorage.company);
    localStorage.removeItem('company');
  } catch {}
  refreshBk(); H.go('dash');
})();
