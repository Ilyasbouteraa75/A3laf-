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
    const m = String(err.message || err);
    alert(m.includes('FOREIGN KEY') ? 'لا يمكن الحذف: العنصر مرتبط بعمليات أخرى (فواتير، دفعات...)' : m);
  });
});

/* ---------- helpers ---------- */
const tbl = (heads, rows) => `<div class="tw"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${heads.length}" class="empty">لا توجد بيانات</td></tr>`}</tbody></table></div>`;
function bindSearch() {
  const s = $('#s'); if (!s) return;
  s.oninput = () => document.querySelectorAll('tbody tr').forEach(r => r.style.display = r.textContent.includes(s.value.trim()) ? '' : 'none');
}
const modal = (html, wide) => { $('#modal').innerHTML = `<div class="ov"><div class="box ${wide ? 'wide' : ''}">${html}</div></div>`; };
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
    try { await onSave(o); H.close(); } catch (x) { alert(x.message); }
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
H.del = async a => { if (!confirm('تأكيد الحذف؟')) return; const [k, id] = a.split(':'); await A.run(`DELETE FROM ${cfgs[k].table} WHERE id=?`, [id]); await refresh(); };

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
H.delop = async id => { if (!confirm('حذف؟')) return; await A.run('DELETE FROM emp_ops WHERE id=?', [id]); H.close(); await refresh(); };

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
  if (!ps.length) return alert('أضف زبونا أو موردا أولا');
  form('دفعة جديدة', [{ k: 'party', l: 'الطرف', t: 'select', o: ps.map(p => [p.id, (p.type === 'customer' ? 'زبون: ' : 'مورد: ') + p.name]) },
    { k: 'amount', l: 'المبلغ', t: 'number', d: 0 }, { k: 'date', l: 'التاريخ', t: 'date', d: today() }, { k: 'note', l: 'ملاحظة' }], {},
    async o => { await A.run('INSERT INTO payments(party_id,date,amount,note) VALUES(?,?,?,?)', [o.party, o.date, o.amount, o.note]); await refresh(); });
};
H.delpay = async id => { if (!confirm('حذف الدفعة؟')) return; await A.run('DELETE FROM payments WHERE id=?', [id]); await refresh(); };

/* ---------- invoices ---------- */
function invPage(type) {
  pages[type] = {
    t: type === 'sale' ? 'فواتير البيع' : 'فواتير الشراء',
    r: async () => {
      const rows = await A.all('SELECT i.*, p.name pname FROM invoices i JOIN parties p ON p.id=i.party_id WHERE i.type=? ORDER BY i.date DESC, i.id DESC', [type]);
      main(`<div class="bar"><h2>${pages[type].t}</h2><input id="s" placeholder="🔍 بحث"><button data-fn="newinv" data-a="${type}">+ فاتورة جديدة</button></div>` +
        tbl(['رقم', 'التاريخ', type === 'sale' ? 'الزبون' : 'المورد', 'المجموع', 'المدفوع', 'المتبقي', ''], rows.map(r => `<tr><td>${r.id}</td><td>${esc(r.date)}</td><td>${esc(r.pname)}</td><td>${money(r.total)}</td><td>${money(r.paid)}</td><td>${money(r.total - r.paid)}</td><td class="act"><button data-fn="vinv" data-a="${r.id}">عرض/طباعة</button><button class="d" data-fn="delinv" data-a="${r.id}">🗑</button></td></tr>`).join('')));
      bindSearch();
    }
  };
}
invPage('sale'); invPage('purchase');

H.newinv = async type => {
  const parties = await A.all('SELECT id,name FROM parties WHERE type=? ORDER BY name', [type === 'sale' ? 'customer' : 'supplier']);
  const prods = await A.all('SELECT * FROM products ORDER BY name');
  if (!parties.length) return alert('أضف ' + (type === 'sale' ? 'زبونا' : 'موردا') + ' أولا');
  if (!prods.length) return alert('أضف منتجا أولا');
  inv = { type, prods };
  modal(`<h3>${type === 'sale' ? 'فاتورة بيع' : 'فاتورة شراء'} جديدة</h3>
    <div class="row"><label style="flex:1">${type === 'sale' ? 'الزبون' : 'المورد'}<select id="party">${parties.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
    <label style="flex:1">التاريخ<input id="date" type="date" value="${today()}"></label></div>
    <table><thead><tr><th>المنتج</th><th>الكمية</th><th>السعر</th><th>المجموع</th><th></th></tr></thead><tbody id="lines"></tbody></table>
    <div class="row"><button type="button" data-fn="addline">+ سطر</button></div>
    <p><b>المجموع: <span id="tot">0</span></b></p>
    <div class="row"><label style="flex:1">المدفوع<input id="paid" type="number" step="any" value="0"></label><button type="button" data-fn="fullpay" style="align-self:end">دفع كامل</button>
    <label style="flex:2">ملاحظة<input id="note"></label></div>
    <div class="row"><button data-fn="saveinv">حفظ الفاتورة</button><button class="g" data-fn="close">إلغاء</button></div>`, true);
  H.addline();
};
H.addline = () => {
  const tr = document.createElement('tr');
  tr.innerHTML = `<td><select class="lp">${inv.prods.map(p => `<option value="${p.id}">${esc(p.name)} (${num(p.qty)} ${esc(p.unit)})</option>`).join('')}</select></td><td><input class="lq" type="number" step="any" value="1"></td><td><input class="lr" type="number" step="any"></td><td class="ls">0</td><td><button type="button" class="d" data-fn="rmline">×</button></td>`;
  $('#lines').appendChild(tr);
  const sel = tr.querySelector('.lp');
  const setP = () => { const p = inv.prods.find(x => x.id == sel.value); tr.querySelector('.lr').value = inv.type === 'sale' ? p.price_sell : p.price_buy; calc(); };
  sel.onchange = setP; tr.oninput = calc; setP();
};
H.rmline = (a, t) => { t.closest('tr').remove(); calc(); };
function calc() {
  let t = 0;
  document.querySelectorAll('#lines tr').forEach(tr => { const s = (+tr.querySelector('.lq').value || 0) * (+tr.querySelector('.lr').value || 0); tr.querySelector('.ls').textContent = money(s); t += s; });
  $('#tot').textContent = money(t); inv.total = t;
}
H.fullpay = () => { calc(); $('#paid').value = inv.total; };
H.saveinv = async () => {
  const lines = [...document.querySelectorAll('#lines tr')].map(tr => ({ p: +tr.querySelector('.lp').value, q: +tr.querySelector('.lq').value || 0, r: +tr.querySelector('.lr').value || 0 })).filter(l => l.q > 0);
  if (!lines.length) return alert('أضف سطرا واحدا على الأقل');
  const total = lines.reduce((s, l) => s + l.q * l.r, 0);
  if (inv.type === 'sale' && lines.some(l => l.q > inv.prods.find(p => p.id == l.p).qty) && !confirm('الكمية المباعة أكبر من المخزون لبعض المنتجات. متابعة؟')) return;
  const sg = inv.type === 'sale' ? -1 : 1;
  await A.tx([
    ['INSERT INTO invoices(type,party_id,date,total,paid,note) VALUES(?,?,?,?,?,?)', [inv.type, +$('#party').value, $('#date').value || today(), total, +$('#paid').value || 0, $('#note').value]],
    ...lines.map(l => ['INSERT INTO invoice_lines(invoice_id,product_id,qty,price) VALUES(?,?,?,?)', ['$first', l.p, l.q, l.r]]),
    ...lines.map(l => ['UPDATE products SET qty=qty+? WHERE id=?', [sg * l.q, l.p]]),
    ...(inv.type === 'purchase' ? lines.map(l => ['UPDATE products SET price_buy=? WHERE id=?', [l.r, l.p]]) : [])
  ]);
  H.close(); await refresh();
};
H.vinv = async id => {
  const company = await getSet('company');
  const i = (await A.all('SELECT i.*, p.name pname, p.phone, p.address FROM invoices i JOIN parties p ON p.id=i.party_id WHERE i.id=?', [id]))[0];
  const ls = await A.all('SELECT l.*, p.name, p.unit FROM invoice_lines l JOIN products p ON p.id=l.product_id WHERE invoice_id=?', [id]);
  modal(`<h2>${esc(company)}</h2><h3>${i.type === 'sale' ? 'فاتورة بيع' : 'فاتورة شراء'} رقم ${i.id}</h3>
    <p>${i.type === 'sale' ? 'الزبون' : 'المورد'}: ${esc(i.pname)} ${esc(i.phone || '')} — التاريخ: ${esc(i.date)}</p>` +
    tbl(['المنتج', 'الكمية', 'السعر', 'المجموع'], ls.map(l => `<tr><td>${esc(l.name)}</td><td>${num(l.qty)} ${esc(l.unit)}</td><td>${money(l.price)}</td><td>${money(l.qty * l.price)}</td></tr>`).join('')) +
    `<p><b>المجموع: ${money(i.total)}</b> — المدفوع: ${money(i.paid)} — المتبقي: ${money(i.total - i.paid)}</p>${i.note ? `<p>ملاحظة: ${esc(i.note)}</p>` : ''}
    <div class="row noprint"><button data-fn="print">طباعة</button><button class="g" data-fn="close">إغلاق</button></div>`, true);
};
H.delinv = async id => {
  if (!confirm('حذف الفاتورة؟ سيتم عكس حركة المخزون.')) return;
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
  if (!fin.length || !raw.length) return alert('أضف منتجا نهائيا ومادة أولية على الأقل في المخزون');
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
  if (q <= 0 || !ls.length) return alert('أدخل الكمية المنتجة ومادة أولية واحدة على الأقل');
  const need = {};
  ls.forEach(l => { need[l.p] = (need[l.p] || 0) + l.q; });
  const short = Object.entries(need).filter(([id, n]) => n > inv.raw.find(r => r.id == id).qty).map(([id]) => inv.raw.find(r => r.id == id).name);
  if (short.length && !confirm('الكمية المستعملة أكبر من المخزون في: ' + short.join('، ') + '\nمتابعة؟')) return;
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
  if (!confirm('حذف عملية الإنتاج؟ سيتم عكس المخزون.')) return;
  const x = (await A.all('SELECT * FROM productions WHERE id=?', [id]))[0];
  const ls = await A.all('SELECT * FROM production_lines WHERE production_id=?', [id]);
  await A.tx([['UPDATE products SET qty=qty-? WHERE id=?', [x.qty, x.product_id]], ...ls.map(l => ['UPDATE products SET qty=qty+? WHERE id=?', [l.qty, l.product_id]]), ['DELETE FROM productions WHERE id=?', [id]]]);
  await refresh();
};

/* ---------- dashboard ---------- */
pages.dash = {
  t: 'الرئيسية',
  r: async () => {
    const m = today().slice(0, 7);
    const q1 = async (sql, p = []) => (await A.all(sql, p))[0].v;
    const sales = await q1("SELECT COALESCE(SUM(total),0) v FROM invoices WHERE type='sale' AND substr(date,1,7)=?", [m]);
    const purch = await q1("SELECT COALESCE(SUM(total),0) v FROM invoices WHERE type='purchase' AND substr(date,1,7)=?", [m]);
    const exp = await q1("SELECT COALESCE(SUM(amount),0) v FROM cash WHERE kind='expense' AND substr(date,1,7)=?", [m]);
    const inc = await q1("SELECT COALESCE(SUM(amount),0) v FROM cash WHERE kind='income' AND substr(date,1,7)=?", [m]);
    const sal = await q1('SELECT COALESCE(SUM(amount),0) v FROM emp_ops WHERE substr(date,1,7)=?', [m]);
    const debts = await A.all('SELECT type, SUM(bal) v FROM (SELECT p.type, p.init_balance + COALESCE((SELECT SUM(total-paid) FROM invoices WHERE party_id=p.id),0) - COALESCE((SELECT SUM(amount) FROM payments WHERE party_id=p.id),0) AS bal FROM parties p) GROUP BY type');
    const dc = debts.find(d => d.type === 'customer')?.v || 0, ds = debts.find(d => d.type === 'supplier')?.v || 0;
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
    main(`<div class="bar"><h2>الرئيسية — شهر ${m}</h2></div><div class="cards">
      ${card('رصيد الصندوق', box, box < 0 ? 'red' : 'green')}${card('مبيعات الشهر', sales)}${card('مشتريات الشهر', purch)}
      ${card('مصاريف الشهر', exp)}${card('إيرادات أخرى', inc)}${card('أجور وسلفات الشهر', sal)}
      ${card('ديون الزبائن (لنا)', dc, 'green')}${card('ديون الموردين (علينا)', ds, 'red')}${card('قيمة المخزون', stock)}
      <div class="card ${low ? 'red' : ''}"><small>منتجات تحت حد التنبيه</small><b>${low}</b></div>
      ${card('الفرق التقريبي للشهر', sales + inc - purch - exp - sal)}</div>
      <p style="color:#667;font-size:12px">الفرق التقريبي = مبيعات + إيرادات − مشتريات − مصاريف − أجور (ليس ربحا محاسبيا دقيقا). لإضافة رصيد افتتاحي للصندوق سجله كإيراد في صفحة الإيرادات والمصاريف.</p>`);
  }
};

/* ---------- backup / settings ---------- */
pages.backup = {
  t: 'الفلاش والنسخ الاحتياطي',
  r: async () => {
    const s = await A.backupStatus();
    const company = await getSet('company');
    main(`<div class="bar"><h2>الفلاش ديسك والنسخ الاحتياطي</h2></div><div class="card" style="max-width:640px">
      <p>مجلد الفلاش: <b>${esc(s.dir || 'غير محدد')}</b> ${s.dir && !s.exists ? '<span style="color:#c0392b">(الفلاش غير موصول)</span>' : ''}</p>
      <div class="row"><button data-fn="pick">اختيار مجلد الفلاش</button><button data-fn="flash" style="background:#e8a317;color:#222">💾 تحديث الفلاش الآن</button></div>
      <hr><p><b>استرجاع:</b> على حاسوب جديد، ثبّت Setup.exe ثم اضغط استرجاع واختر data.db من الفلاش.</p>
      <button class="d" data-fn="restore">استرجاع من الفلاش</button>
      <hr><label>اسم المؤسسة (يظهر في الفواتير)<input id="co" value="${esc(company)}"></label><button data-fn="saveco">حفظ الاسم</button></div>`);
  }
};
H.pick = async () => { await A.backupChoose(); await pages.backup.r(); await refreshBk(); };
H.flash = async () => {
  let s = await A.backupStatus();
  if (!s.dir && !(await A.backupChoose())) return;
  const r = await A.backupRun();
  alert(r.ok ? 'تم تحديث الفلاش ✓' : r.msg);
  await refreshBk(); if (cur === 'backup') await pages.backup.r();
};
H.restore = async () => {
  if (!confirm('تحذير: سيتم استبدال كل بيانات هذا الحاسوب ببيانات الملف المختار، وسيعاد تشغيل البرنامج. متابعة؟')) return;
  await A.restore();
};
H.saveco = async () => { await setSet('company', $('#co').value); alert('تم'); };
async function refreshBk() {
  const s = await A.backupStatus(), el = $('#bk');
  const last = s.last ? new Date(s.last) : null;
  el.className = last && last.toLocaleDateString('sv') === today() ? 'ok' : 'warn';
  el.textContent = last ? 'آخر تحديث للفلاش: ' + last.toLocaleString('fr-FR') : '⚠ لم يتم تحديث الفلاش بعد';
}

/* ---------- navigation ---------- */
const order = ['dash', 'sale', 'purchase', 'customers', 'suppliers', 'products', 'prod', 'pay', 'emp', 'cash', 'backup'];
H.go = async k => {
  cur = k;
  document.querySelectorAll('#nav .n').forEach(b => b.classList.toggle('on', b.dataset.a === k));
  await pages[k].r();
};
$('#nav').innerHTML = '<h1>🌾 مصنع العلف</h1>' + order.map(k => `<button class="n" data-fn="go" data-a="${k}">${pages[k].t}</button>`).join('') +
  '<div class="sp"></div><div id="bk"></div><button class="fl" data-fn="flash">💾 تحديث الفلاش</button>';
(async () => {
  try {
    if (localStorage.company && !(await getSet('company'))) await setSet('company', localStorage.company);
    localStorage.removeItem('company');
  } catch {}
  refreshBk(); H.go('dash');
})();
