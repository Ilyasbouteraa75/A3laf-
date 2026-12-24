/* =====================================================================
   لوجيسيال مصنع العلف — الواجهة
   ===================================================================== */
const $ = s => document.querySelector(s);
const A = window.api;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Date().toLocaleDateString('sv');
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv'); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const r2 = n => Math.round((+n || 0) * 100) / 100;
const num = n => Math.round((+n || 0) * 1000) / 1000;
const money = n => { const v = r2(n); return (v < 0 ? '\u200E-' : '') + Math.abs(v).toLocaleString('fr-FR') + ' دج'; };
const fmt = n => r2(n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dmy = d => String(d || '').split('-').reverse().join('/');
const short = n => { const a = Math.abs(n); return a >= 1e6 ? +(n / 1e6).toFixed(1) + 'M' : a >= 1e3 ? +(n / 1e3).toFixed(1) + 'k' : String(Math.round(n)); };
const OK = "COALESCE(status,'ok')<>'cancelled'";        // فواتير غير ملغاة
const OKI = "COALESCE(i.status,'ok')<>'cancelled'";
const pages = {}, cfgs = {}, cache = {}, H = {};
let cur = 'dash', inv = null;
const getSet = async (k, d = '') => (await A.all('SELECT value FROM settings WHERE key=?', [k]))[0]?.value ?? d;
const setSet = (k, v) => A.run('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)', [k, v]);
const log = (a, d = '') => A.run('INSERT INTO audit(ts,action,detail) VALUES(?,?,?)', [new Date().toISOString(), a, d]).catch(() => {});

/* ---------- أيقونات ---------- */
const ICONS = {
  home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  bell: 'M6 9a6 6 0 0 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9M10 21a2 2 0 0 0 4 0',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6',
  cart: 'M3 4h2l2.4 11h10.2l2-8H6.2M9 20.5h.01M17 20.5h.01',
  users: 'M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21 20v-1.5a4 4 0 0 0-3-3.9M16 4.2a3.5 3.5 0 0 1 0 6.6',
  truck: 'M2 6h11v10H2zM13 9h5l3 3v4h-8zM6 19.5h.01M17 19.5h.01',
  box: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v9',
  factory: 'M3 21V9l6 4V9l6 4V5h6v16zM7 17h2M12 17h2M17 17h2',
  wallet: 'M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2M16 14h2',
  ucheck: 'M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M17 11l2 2 4-4',
  money: 'M2 7h20v10H2zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M6 10v.01M18 14v.01',
  cog: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4',
  save: 'M5 3h11l3 3v15H5zM8 3v6h8V3M8 21v-7h8v7',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M21 21l-5-5',
  clip: 'M9 3h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h6',
  scale: 'M12 3v18M5 21h14M5 8h14M5 8l-3 7a3 3 0 0 0 6 0zM19 8l-3 7a3 3 0 0 0 6 0z',
  cheque: 'M3 6h18v12H3zM7 10h6M7 14h3M16 11l1.5 1.5L20 10',
  cal: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
  notes: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
  imp: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  chart: 'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 8.5v.01',
  list: 'M8 6h13M8 12h13M8 18h13M3 6v.01M3 12v.01M3 18v.01',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  cchk: 'M9 3h6v3H9zM7 5H5v16h14V5h-2M9 14l2 2 4-4',
  lock: 'M6 10V7a6 6 0 0 1 12 0v3M5 10h14v11H5z',
  recv: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6',
  zap: 'M13 2L4 14h7l-1 8 9-12h-7z',
  plus: 'M12 5v14M5 12h14',
  edit: 'M4 20h4l11-11-4-4L4 16zM13 7l4 4',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  print: 'M7 9V3h10v6M6 17H4v-7h16v7h-2M7 14h10v7H7z',
  down: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  x: 'M6 6l12 12M18 6L6 18',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  phone: 'M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  check: 'M5 12l5 5 9-10',
  menu: 'M4 6h16M4 12h16M4 18h16',
  book: 'M4 4h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v15h-6a3 3 0 0 0-2 1 3 3 0 0 0-2-1H4z'
};
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS.list}"/></svg>`;

/* ---------- الإشعارات والحوارات (بدل alert/confirm الأصلية التي تجمّد الكتابة في ويندوز) ---------- */
function toast(msg, kind = 'ok') {
  const t = document.createElement('div');
  t.className = 'toast ' + kind; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}
function dlg(msg, mode, opt = {}) {
  return new Promise(res => {
    const d = document.createElement('div');
    d.className = 'ov dlg';
    const inp = mode === 'input' ? `<input class="dinp" type="${opt.type || 'text'}" value="${esc(opt.value || '')}" placeholder="${esc(opt.ph || '')}">` : '';
    d.innerHTML = `<div class="box sm"><p class="msg">${esc(msg).replace(/\n/g, '<br>')}</p>${inp}<div class="row"><button class="ok">${mode === 'ask' ? 'نعم' : mode === 'input' ? 'موافق' : 'حسنا'}</button>${mode !== 'say' ? '<button class="g no">' + (mode === 'ask' ? 'لا' : 'إلغاء') + '</button>' : ''}</div></div>`;
    document.body.appendChild(d);
    const field = d.querySelector('.dinp');
    const done = v => { d.remove(); res(v); };
    d.querySelector('.ok').onclick = () => done(mode === 'input' ? field.value : true);
    const no = d.querySelector('.no'); if (no) no.onclick = () => done(mode === 'input' ? null : false);
    if (field) { field.focus(); field.onkeydown = e => { if (e.key === 'Enter') d.querySelector('.ok').click(); }; } else d.querySelector('.ok').focus();
  });
}
const say = m => dlg(m, 'say'), ask = m => dlg(m, 'ask'), askInput = (m, o) => dlg(m, 'input', o);

/* ---------- كلمة السر ---------- */
let hasPwd = false, pwdUntil = 0;
async function guard(why = 'هذه العملية محمية بكلمة سر') {
  if (!hasPwd || Date.now() < pwdUntil) return true;
  const pw = await askInput(why, { type: 'password', ph: 'كلمة السر' });
  if (pw === null) return false;
  if (await A.pwdCheck(pw)) { pwdUntil = Date.now() + 3 * 60 * 1000; return true; }
  await say('كلمة السر غير صحيحة');
  return false;
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-fn]');
  if (!t) return;
  if (!H[t.dataset.fn]) return;
  Promise.resolve(H[t.dataset.fn](t.dataset.a, t)).catch(err => {
    const m = String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
    say(m.includes('FOREIGN KEY') ? 'لا يمكن الحذف: العنصر مرتبط بعمليات أخرى (فواتير، دفعات، وصفات...)' : m);
  });
});

/* ---------- الجداول: ترتيب بالضغط على العنوان + أول 100 سطر + بحث ---------- */
const tbl = (heads, rows, cls = '') => `<div class="tw ${cls}" data-enh><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${heads.length}" class="empty">لا توجد بيانات</td></tr>`}</tbody></table></div>`;
function sortKey(x) {
  x = x.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(x)) return x;
  let m = x.match(/^(\d+)\/(\d{4})$/); if (m) return +m[2] * 1e6 + +m[1];
  const n = parseFloat(x.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'));
  return /\d/.test(x) && !isNaN(n) ? n : x;
}
function enhance(w) {
  const t = w.querySelector('table'), tb = t.tBodies[0];
  const rows = [...tb.rows].filter(r => !r.querySelector('td.empty'));
  if (!rows.length) return;
  const st = { q: '', col: -1, dir: 1, n: 100 };
  rows.forEach(r => { r._t = r.textContent.toLowerCase(); });
  let more = null;
  const apply = () => {
    const list = rows.filter(r => { r._hide = !r._t.includes(st.q); return !r._hide; });
    if (st.col >= 0) list.sort((a, b) => {
      const x = sortKey(a.cells[st.col]?.textContent ?? ''), y = sortKey(b.cells[st.col]?.textContent ?? '');
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'ar')) * st.dir;
    });
    rows.forEach(r => { r.style.display = 'none'; });
    list.forEach((r, i) => { r.style.display = i < st.n ? '' : 'none'; tb.appendChild(r); });
    if (more) more.remove();
    if (list.length > st.n) {
      more = document.createElement('div'); more.className = 'moreb';
      more.innerHTML = `<button class="g">عرض المزيد (${list.length - st.n} سطر آخر)</button> <button class="g">عرض الكل</button>`;
      const [b1, b2] = more.querySelectorAll('button');
      b1.onclick = () => { st.n += 100; apply(); }; b2.onclick = () => { st.n = 1e9; apply(); };
      w.after(more);
    }
    w.querySelectorAll('th').forEach((th, i) => th.classList.toggle('srt', i === st.col));
    w.querySelectorAll('th').forEach((th, i) => th.dataset.dir = i === st.col ? (st.dir > 0 ? '▲' : '▼') : '');
  };
  w.querySelectorAll('th').forEach((th, i) => {
    if (!th.textContent.trim()) return;
    th.classList.add('sortable');
    th.onclick = () => { st.dir = st.col === i ? -st.dir : 1; st.col = i; apply(); };
  });
  w._set = q => { st.q = q.trim().toLowerCase(); st.n = 100; apply(); };
  w._rows = rows;
  apply();
}
function bindSearch() {
  const s = $('#s'); if (!s) return;
  s.oninput = () => document.querySelectorAll('#main .tw').forEach(w => w._set && w._set(s.value));
}
const main = h => {
  $('#main').innerHTML = h;
  document.querySelectorAll('#main .tw[data-enh]').forEach(enhance);
  addExport();
};
const bar = (k, extra = '', search = true) => `<div class="bar"><h2>${ic(pages[k].i)} ${pages[k].t}</h2>${search ? '<span class="sbox">' + ic('search') + '<input id="s" placeholder="بحث..."></span>' : ''}${extra}</div>`;

/* ---------- تصدير إلى Excel ---------- */
const csvq = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
async function saveCsv(name, rows) {
  const r = await A.saveFile(name, '\ufeff' + rows.map(x => x.map(csvq).join(';')).join('\r\n'));
  if (r.ok) toast('تم حفظ الملف (يفتح في Excel): ' + r.file);
  return r;
}
function addExport() {
  const b = $('#main .bar'), t = $('#main .tw table');
  if (!b || !t || ['dash', 'alerts', 'closing', 'backup', 'settings'].includes(cur)) return;
  const x = document.createElement('button'); x.className = 'g'; x.dataset.fn = 'csv'; x.innerHTML = ic('down') + ' Excel'; b.appendChild(x);
}
H.csv = async () => {
  const w = $('#main .tw'), t = w.querySelector('table');
  const keep = [...t.querySelectorAll('thead th')].map(th => th.textContent.trim() !== '');
  const cell = c => {
    let v = c.textContent.replace(/\s+/g, ' ').trim().replace(/\s*دج$/, '');
    if (/^-?[\d\s]+(,\d+)?$/.test(v)) v = v.replace(/\s/g, '');
    return v;
  };
  const trs = [...t.tBodies[0].rows].filter(r => !r._hide && !r.querySelector('td.empty'));
  const head = [...t.querySelectorAll('thead th')].filter((c, i) => keep[i]).map(c => c.textContent.trim());
  await saveCsv(pages[cur].t + '_' + today() + '.csv', [head, ...trs.map(tr => [...tr.children].filter((c, i) => keep[i]).map(cell))]);
};

/* ---------- نوافذ ونماذج ---------- */
const modal = (html, cls) => {
  $('#modal').innerHTML = `<div class="ov"><div class="box ${cls === true ? 'wide' : cls || ''}">${html}</div></div>`;
  setTimeout(() => $('#modal').querySelector('input:not([type=hidden]),select')?.focus(), 30);
};
H.close = () => { $('#modal').innerHTML = ''; };
H.print = () => window.print();
H.pdf = async name => {
  const r = await A.savePdf(name + '.pdf');
  if (r.ok) toast('تم حفظ ملف PDF: ' + r.file);
};
function field(f, v) {
  const val = v?.[f.k] ?? f.d ?? '';
  const inp = f.t === 'select'
    ? `<select name="${f.k}">${(typeof f.o === 'function' ? f.o(v) : f.o).map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(val) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`
    : f.t === 'textarea' ? `<textarea name="${f.k}" rows="3">${esc(val)}</textarea>`
    : `<input name="${f.k}" type="${f.t || 'text'}" ${f.t === 'number' ? 'step="any"' : ''} ${f.list ? `list="${f.list}"` : ''} value="${esc(val)}">`;
  return `<label>${f.l}${inp}</label>`;
}
function form(title, fields, vals, onSave) {
  modal(`<h3>${title}</h3><form id="f">${fields.map(f => field(f, vals)).join('')}<div class="row"><button type="submit">${ic('check')} حفظ</button><button type="button" class="g" data-fn="close">إلغاء</button></div></form>`);
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const o = Object.fromEntries(new FormData(e.target));
    fields.forEach(f => { if (f.t === 'number') o[f.k] = +o[f.k] || 0; });
    try { await onSave(o); H.close(); } catch (x) { say(String(x.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); }
  };
}
const refresh = () => pages[cur].r();

/* ---------- رسوم بيانية (SVG بسيطة بدون مكتبات) ---------- */
function barChart(labels, series, h = 230) {
  const W = 680, pl = 46, pb = 30, pt = 10, pr = 8, ih = h - pb - pt, iw = W - pl - pr;
  const max = Math.max(1, ...series.flatMap(s => s.values));
  const mag = Math.pow(10, Math.floor(Math.log10(max))), top = Math.ceil(max / mag * 2) / 2 * mag;
  const gw = iw / Math.max(1, labels.length), bw = Math.min(34, gw * 0.72 / series.length);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${h}" direction="ltr">`;
  for (let i = 0; i <= 4; i++) {
    const v = top * i / 4, y = pt + ih - ih * i / 4;
    s += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="#e3e9f1"/><text x="${pl - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="#667">${short(v)}</text>`;
  }
  labels.forEach((lb, i) => {
    const cx = pl + gw * i + gw / 2;
    series.forEach((se, j) => {
      const v = se.values[i] || 0, bh = ih * v / top, x = cx - bw * series.length / 2 + bw * j;
      s += `<rect x="${x}" y="${pt + ih - bh}" width="${bw - 2}" height="${Math.max(0, bh)}" rx="2" fill="${se.color}"><title>${esc(se.name)}: ${money(v)}</title></rect>`;
    });
    s += `<text x="${cx}" y="${h - 10}" text-anchor="middle" font-size="11" fill="#445">${esc(lb)}</text>`;
  });
  return s + '</svg>';
}
function lineChart(labels, values, color = '#1d6fe0', h = 200) {
  if (!values.length) return '';
  const W = 680, pl = 50, pb = 28, pt = 10, pr = 10, ih = h - pb - pt, iw = W - pl - pr;
  const mn = Math.min(...values), mx = Math.max(...values), rg = mx - mn || mx || 1, lo = mn - rg * 0.15, hi = mx + rg * 0.15;
  const X = i => pl + (values.length === 1 ? iw / 2 : iw * i / (values.length - 1)), Y = v => pt + ih - ih * (v - lo) / (hi - lo);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${h}" direction="ltr">`;
  for (let i = 0; i <= 3; i++) { const v = lo + (hi - lo) * i / 3, y = Y(v); s += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="#e3e9f1"/><text x="${pl - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="#667">${short(v)}</text>`; }
  s += `<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${values.map((v, i) => X(i) + ',' + Y(v)).join(' ')}"/>`;
  values.forEach((v, i) => { s += `<circle cx="${X(i)}" cy="${Y(v)}" r="3.5" fill="${color}"><title>${esc(labels[i])}: ${money(v)}</title></circle>`; });
  const step = Math.ceil(labels.length / 8);
  labels.forEach((l, i) => { if (i % step === 0) s += `<text x="${X(i)}" y="${h - 8}" text-anchor="middle" font-size="10" fill="#445">${esc(l)}</text>`; });
  return s + '</svg>';
}
const kpi = (label, value, icon, cl = '') => `<div class="kpi ${cl}"><span class="ki">${ic(icon)}</span><div><small>${label}</small><b>${value}</b></div></div>`;

/* ---------- CRUD عام ---------- */
function crud(key, c) {
  cfgs[key] = c;
  pages[key] = {
    t: c.title, i: c.icon || 'list',
    r: async () => {
      const rows = await A.all(c.sql || `SELECT * FROM ${c.table} ORDER BY id DESC`, typeof c.params === 'function' ? c.params() : (c.params || []));
      cache[key] = rows;
      if (c.prep) await c.prep(rows);
      main(bar(key, `<button data-fn="add" data-a="${key}">${ic('plus')} إضافة</button>`) +
        tbl([...c.cols.map(x => x[0]), ''], rows.map(r => `<tr class="${c.cls ? c.cls(r) : ''}">${c.cols.map(x => `<td>${x[2] ? x[1](r) : esc(x[1](r))}</td>`).join('')}<td class="act">${c.extra ? c.extra(r) : ''}<button class="ib" title="تعديل" data-fn="edit" data-a="${key}:${r.id}">${ic('edit')}</button><button class="ib d" title="حذف" data-fn="del" data-a="${key}:${r.id}">${ic('trash')}</button></td></tr>`).join('')));
      bindSearch();
    }
  };
}
async function save(c, o, id) {
  const ks = c.fields.filter(f => !f.virtual).map(f => f.k);       // الحقول الافتراضية ليست أعمدة في الجدول
  if (c.before) await c.before(o, id);
  if (c.table === 'parties' || c.table === 'products') await warnDup(c, o, id);
  let nid = id;
  if (id) await A.run(`UPDATE ${c.table} SET ${ks.map(k => k + '=?').join(',')} WHERE id=?`, [...ks.map(k => o[k]), id]);
  else {
    const fx = c.fixed || {}, all = [...ks, ...Object.keys(fx)];
    nid = (await A.run(`INSERT INTO ${c.table}(${all.join(',')}) VALUES(${all.map(() => '?').join(',')})`, [...ks.map(k => o[k]), ...Object.values(fx)])).id;
  }
  if (c.after) await c.after(o, nid);
  await refresh();
}
/* تنبيه فقط عند تكرار الاسم، بدون منع */
async function warnDup(c, o, id) {
  const nm = String(o.name || '').trim().toLowerCase();
  if (!nm) return;
  const rows = c.table === 'parties'
    ? await A.all('SELECT id, name FROM parties WHERE type=? AND COALESCE(sys,0)=0', [c.fixed.type])
    : await A.all('SELECT id, name FROM products');
  if (rows.some(x => x.id != id && x.name.trim().toLowerCase() === nm) && !(await ask(`الاسم «${o.name.trim()}» مسجل من قبل. هل تحفظه رغم ذلك؟`))) throw new Error('لم يتم الحفظ');
}
async function ensureProdList() {
  let d = document.getElementById('prodnames');
  if (!d) { d = document.createElement('datalist'); d.id = 'prodnames'; document.body.appendChild(d); }
  d.innerHTML = (await A.all('SELECT name FROM products ORDER BY name')).map(p => `<option value="${esc(p.name)}">`).join('');
}
H.add = async k => { const c = cfgs[k]; if (c.prelist) await ensureProdList(); form(c.title, c.fields, c.defaults ? c.defaults() : {}, o => save(c, o)); };
H.edit = async a => { const [k, id] = a.split(':'); const c = cfgs[k]; if (c.prelist) await ensureProdList(); const r = cache[k].find(x => x.id == id); form(c.title, c.fields, r, o => save(c, o, r.id)); };
H.del = async a => {
  const [k, id] = a.split(':'), c = cfgs[k], r = cache[k].find(x => x.id == id);
  if (!(await ask('تأكيد الحذف؟')) || !(await guard('الحذف محمي بكلمة سر'))) return;
  await A.run(`DELETE FROM ${c.table} WHERE id=?`, [id]);
  log('حذف: ' + c.title, r?.name || r?.label || r?.text || id);
  await refresh();
};
/* ---------- الزبائن والموردون ---------- */
const UNITS = ['قنطار', 'كغ', 'طن', 'لتر', 'كيس', 'قطعة'];
const UNIT_F = { 'كغ': 1, 'قنطار': 100, 'طن': 1000 };
const KINDS = { raw: 'مادة أولية', final: 'منتج نهائي', pack: 'مواد تعبئة (أكياس...)' };
const BAL = `SELECT p.*, (SELECT name FROM products WHERE id=p.main_product_id) AS material,
  COALESCE((SELECT SUM(total) FROM invoices WHERE party_id=p.id AND type IN ('sale','purchase') AND ${OK}),0) AS tot,
  COALESCE((SELECT SUM(paid) FROM invoices WHERE party_id=p.id AND type IN ('sale','purchase') AND ${OK}),0) + COALESCE((SELECT SUM(amount) FROM payments WHERE party_id=p.id),0) AS paidall,
  p.init_balance + COALESCE((SELECT SUM(total-paid) FROM invoices WHERE party_id=p.id AND type IN ('sale','purchase') AND ${OK}),0) - COALESCE((SELECT SUM(amount) FROM payments WHERE party_id=p.id),0) AS bal
  FROM parties p WHERE p.type=? AND COALESCE(p.sys,0)=0 ORDER BY p.name`;
let ages = {}, ovDays = 30;
/* عمر أقدم دين غير مسدد (الدفعات تُسدّد الأقدم أولا) */
async function debtAges() {
  const iv = await A.all(`SELECT party_id, COALESCE(cycle,1) c, date, total-paid d FROM invoices WHERE type IN ('sale','purchase') AND ${OK} ORDER BY date, id`);
  const py = await A.all('SELECT party_id, COALESCE(cycle,1) c, SUM(amount) s FROM payments GROUP BY party_id, COALESCE(cycle,1)');
  const credits = Object.fromEntries(py.map(x => [x.party_id + ':' + x.c, x.s]));
  const by = {}; iv.forEach(x => (by[x.party_id + ':' + x.c] ||= []).push(x));
  const res = {};
  for (const p of await A.all('SELECT id, init_balance, COALESCE(cycle,1) cycle FROM parties')) {
    for (let c = 1; c <= p.cycle; c++) {
      const key = p.id + ':' + c;
      let credit = credits[key] || 0, ib = c === 1 ? p.init_balance || 0 : 0;
      if (ib > 0) { const u = Math.min(credit, ib); credit -= u; ib -= u; }
      if (ib > 0.5) { res[p.id] = 9999; break; }
      for (const x of by[key] || []) {
        if (x.d < 0) { credit += -x.d; continue; }
        const u = Math.min(credit, x.d); credit -= u;
        if (x.d - u > 0.5) { res[p.id] = Math.max(res[p.id] || 0, daysBetween(x.date, today())); break; }
      }
    }
  }
  return res;
}
const partyCfg = (type, title) => {
  const cust = type === 'customer';
  return {
    title, icon: cust ? 'users' : 'truck', table: 'parties', sql: BAL, params: [type], fixed: { type }, prelist: !cust,
    fields: [{ k: 'name', l: 'الاسم' }, { k: 'phone', l: 'الهاتف' }, { k: 'address', l: 'العنوان' }, { k: 'init_balance', l: cust ? 'رصيد سابق (دين عليه لنا)' : 'رصيد سابق (دين علينا له)', t: 'number', d: 0 },
      ...(cust ? [{ k: 'credit_limit', l: 'سقف الدين المسموح (0 = بدون سقف)', t: 'number', d: 0 }, { k: 'price_mode', l: 'نوع الأسعار لهذا الزبون', t: 'select', o: [['retail', 'تجزئة'], ['whole', 'جملة']], d: 'retail' }]
        : [{ k: 'material', l: 'المادة الأولية التي يوردها (اختياري — تُضاف للمخزون تلقائيا إن لم تكن موجودة)', virtual: true, list: 'prodnames' }, { k: 'm_unit', l: 'وحدة المادة (إن كانت جديدة)', virtual: true, t: 'select', o: UNITS.map(u => [u, u]), d: 'قنطار' }])],
    after: async (o, id) => {
      if (cust) return;
      const nm = (o.material || '').trim();
      if (!nm) { await A.run('UPDATE parties SET main_product_id=NULL WHERE id=?', [id]); return; }
      const ex = (await A.all('SELECT id FROM products WHERE lower(name)=lower(?)', [nm]))[0];
      const pid = ex ? ex.id : (await A.run("INSERT INTO products(name,kind,unit,price_buy,price_sell,qty,min_qty) VALUES(?,'raw',?,0,0,0,0)", [nm, o.m_unit || 'قنطار'])).id;
      await A.run('UPDATE parties SET main_product_id=? WHERE id=?', [pid, id]);
    },
    prep: async () => { ages = await debtAges(); ovDays = +(await getSet('overdue_days', '30')) || 30; },
    cols: [['الاسم', r => `<a class="pl" data-fn="stmt" data-a="${r.id}" title="افتح كشف الحساب">${esc(r.name)}</a>`, 1], ['الهاتف', r => r.phone],
      ...(cust ? [['الأسعار', r => r.price_mode === 'whole' ? 'جملة' : 'تجزئة']] : [['المادة الأولية', r => r.material]]),
      [cust ? 'إجمالي ما أخذ' : 'إجمالي ما اشتريناه', r => money(r.tot)], ['المسدّد', r => money(r.paidall)], ['الصافي (الرصيد)', r => `<b>${money(r.bal)}</b>`, 1],
      ['عمر الدين', r => r.bal > 0.5 && ages[r.id] != null ? (ages[r.id] === 9999 ? '<span class="bdg red">قديم</span>' : `<span class="bdg ${ages[r.id] > ovDays ? 'red' : 'blue'}">${ages[r.id]} يوم</span>`) : '', 1]],
    cls: r => r.bal > 0.5 && ages[r.id] != null && ages[r.id] > ovDays ? 'warnrow' : '',
    extra: r => `<button data-fn="stmt" data-a="${r.id}">${ic('book')} الحساب</button><button class="ib" title="${cust ? 'فاتورة بيع' : 'فاتورة شراء'} لهذا ${cust ? 'الزبون' : 'المورد'}" data-fn="partyinv" data-a="${r.id}">${ic('plus')}</button><button class="ib" title="دفعة" data-fn="paynow" data-a="${r.id}">${ic('money')}</button>${cust && r.phone ? `<button class="ib" title="تذكير واتساب" data-fn="wa" data-a="${r.id}">${ic('phone')}</button>` : ''}`
  };
};
crud('customers', partyCfg('customer', 'الزبائن'));
crud('suppliers', partyCfg('supplier', 'الموردون'));

/* تنبيه عند دفع أكبر من الدين (لا يمنع، فقد يكون تسبيقا) */
async function checkOver(pid, cyc, amount) {
  const p = (await A.all('SELECT * FROM parties WHERE id=?', [pid]))[0];
  const due = Math.max(0, await cycleBal(p, +cyc || p.cycle || 1)), extra = r2(amount - due);
  if (extra > 0.5 && !(await ask(`⚠ المبلغ أكبر من الدين\n${p.name}${p.cycle > 1 ? ' (دين هذه الدورة)' : ''}: الدين ${money(due)} والمبلغ ${money(amount)}\nالزائد ${money(extra)} يبقى تسبيقا. متابعة؟`))) throw new Error('لم يتم الحفظ');
}
H.paynow = async a => {
  const [id, back, cyc] = String(a).split(':');
  const p = (await A.all('SELECT * FROM parties WHERE id=?', [id]))[0];
  form((p.type === 'customer' ? 'قبض من الزبون: ' : 'دفع للمورد: ') + p.name, [{ k: 'amount', l: 'المبلغ', t: 'number', d: 0 }, { k: 'date', l: 'التاريخ', t: 'date', d: today() }, { k: 'note', l: 'ملاحظة' }], {},
    async o => { if (o.amount <= 0) throw new Error('أدخل مبلغا أكبر من صفر'); await checkOver(id, cyc, o.amount); const y = await A.run('INSERT INTO payments(party_id,date,amount,note,cycle) VALUES(?,?,?,?,COALESCE(?,(SELECT cycle FROM parties WHERE id=?)))', [id, o.date, o.amount, o.note, cyc ? +cyc : null, id]); await setUndo({ kind: 'pay', id: y.id }); await refresh(); if (back) setTimeout(() => H.stmt(cyc ? id + ':' + cyc : id), 60); });
};
H.partyinv = async id => {
  const p = (await A.all('SELECT * FROM parties WHERE id=?', [id]))[0], sup = p.type === 'supplier';
  H.close();
  await openInv(sup ? 'purchase' : 'sale', { prefill: { party: p.name, lines: sup && p.main_product_id ? [{ p: p.main_product_id, q: 1 }] : undefined } });
};
const waPhone = p => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); else if (d.startsWith('0')) d = '213' + d.slice(1); return d; };
H.wa = async id => {
  const p = cache.customers.find(x => x.id == id), ph = waPhone(p.phone);
  if (!ph) return say('رقم الهاتف غير صالح');
  const co = await getCo();
  const text = `السلام عليكم ${p.name}،\nنذكّركم بأن رصيدكم المستحق لدى ${co.name || 'مؤسستنا'} هو ${money(p.bal)}.\nنرجو التسديد في أقرب وقت. شكرا لتعاملكم معنا.`;
  await A.openUrl('https://wa.me/' + ph + '?text=' + encodeURIComponent(text));
};

/* ---------- كشف الحساب التفصيلي (جدول ما أخذه الزبون / ما اشتريناه من المورد) ---------- */
let ledger = null;
/* محتوى الكشف فرنسي دائما، مهما كانت لغة البرنامج */
const FR_UNIT = { 'قنطار': 'Qx', 'كغ': 'kg', 'طن': 'T', 'لتر': 'L', 'كيس': 'Sac', 'قطعة': 'Pièce' };
const fu = u => FR_UNIT[u] || u;
const da = n => fmt(n) + ' DA';
/* رصيد دورة واحدة */
const cycleBal = async (p, c) => r2((c === 1 ? p.init_balance || 0 : 0)
  + ((await A.all(`SELECT SUM(total-paid) v FROM invoices WHERE party_id=? AND COALESCE(cycle,1)=? AND type IN ('sale','purchase') AND ${OK}`, [p.id, c]))[0].v || 0)
  - ((await A.all('SELECT SUM(amount) v FROM payments WHERE party_id=? AND COALESCE(cycle,1)=?', [p.id, c]))[0].v || 0));
H.stmt = async arg => {
  const [id, sel] = String(arg).split(':');
  const p = (await A.all('SELECT * FROM parties WHERE id=?', [id]))[0], cust = p.type === 'customer';
  const current = p.cycle || 1, cyc = +sel || current, old = cyc < current;
  const rs = await A.all(`SELECT i.id iid, i.type, i.ship, i.ship_us, i.unship, i.unship_us, i.date, i.num, i.yr, i.is_return, i.discount, i.paid, i.total, l.qty, l.price, pr.name pname, pr.unit
    FROM invoices i LEFT JOIN invoice_lines l ON l.invoice_id=i.id LEFT JOIN products pr ON pr.id=l.product_id
    WHERE i.party_id=? AND COALESCE(i.cycle,1)=? AND i.type IN ('sale','purchase') AND ${OKI} ORDER BY i.date, i.id, l.id`, [id, cyc]);
  const py = await A.all('SELECT * FROM payments WHERE party_id=? AND COALESCE(cycle,1)=? ORDER BY date, id', [id, cyc]);
  const invs = new Map();
  rs.forEach(r => { if (!invs.has(r.iid)) invs.set(r.iid, { ...r, lines: [] }); if (r.pname) invs.get(r.iid).lines.push(r); });
  const ev = [...[...invs.values()].map(x => ({ d: x.date, k: 0, id: x.iid, inv: x })), ...py.map(x => ({ d: x.date, k: 1, id: x.id, py: x }))].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.k - b.k || a.id - b.id);
  const init = cyc === 1 ? p.init_balance || 0 : 0;
  let bal = init, tot = 0, paid = 0;
  const rows = [], prod = {};
  if (cyc === 1) rows.push({ d: '', n: '', t: 'Solde antérieur', q: '', pr: '', a: init, v: '', b: bal, cls: 'h' });
  for (const e of ev) {
    if (e.inv) {
      const i = e.inv, sg = i.is_return ? -1 : 1; let first = true, sum = 0;
      for (const l of i.lines) {
        const amt = r2(l.qty * l.price); sum += amt; bal = r2(bal + amt);
        const pp = (prod[l.pname] ||= { unit: l.unit, q: 0, a: 0 }); pp.q += l.qty; pp.a += amt;
        rows.push({ d: first ? i.date : '', n: first ? docNo(i) : '', t: l.pname + (i.is_return ? ' (retour)' : ''), q: num(Math.abs(l.qty)) + ' ' + fu(l.unit), pr: l.price, a: amt, v: '', b: bal }); first = false;
      }
      const dsc = i.discount ? (i.is_return ? 1 : -1) * i.discount : 0;
      if (dsc) { sum += dsc; bal = r2(bal + dsc); rows.push({ d: '', n: '', t: 'Remise', q: '', pr: '', a: dsc, v: '', b: bal }); }
      for (const x of invCharges(i)) {
        if (!x.amount || x.us) continue;
        const v = i.type === 'purchase' ? -x.amount : x.amount;
        sum += v; bal = r2(bal + v); rows.push({ d: first ? i.date : '', n: first ? docNo(i) : '', t: x.fr, q: '', pr: '', a: v, v: '', b: bal }); first = false;
      }
      const res = r2(i.total - sum);
      if (Math.abs(res) > 0.5) { bal = r2(bal + res); rows.push({ d: '', n: '', t: 'Régularisation (ancienne TVA)', q: '', pr: '', a: res, v: '', b: bal }); }
      if (i.paid) { bal = r2(bal - i.paid); rows.push({ d: '', n: '', t: i.paid < 0 ? 'Remboursé en espèces' : 'Payé à la facture', q: '', pr: '', a: '', v: i.paid, b: bal, cls: 'pay' }); }
      tot += i.total; paid += i.paid;
    } else {
      const y = e.py; bal = r2(bal - y.amount); paid += y.amount;
      const note = String(y.note || '').replace('شيك رقم', 'Chèque N°');
      rows.push({ d: y.date, n: '', t: 'Versement' + (note ? ' — ' + note : ''), q: '', pr: '', a: '', v: y.amount, b: bal, cls: 'pay' });
    }
  }
  ledger = { p, rows, prod, tot, paid, bal };
  const state = bal > 0.5 ? 'NON SOLDÉ ENTIÈREMENT' : 'SOLDÉ';
  let pick = '';
  if (current > 1) {
    const opts = [];
    for (let c = current; c >= 1; c--) opts.push(`<option value="${c}" ${c === cyc ? 'selected' : ''}>${c === current ? 'الدورة الحالية' : 'دورة مؤرشفة'} ${c}${c < current && (await cycleBal(p, c)) > 0.5 ? ' — لم تسدد كاملة' : ''}</option>`);
    pick = `<div class="row noprint" style="margin-top:0"><label class="inl">الدورة <select id="st_c">${opts.join('')}</select></label></div>`;
  }
  const co = await getCo();
  modal(`${pick}<div class="paper rep stmt">${paperHead(co)}<div class="p-title">${cust ? 'RELEVÉ CLIENT' : 'RELEVÉ FOURNISSEUR'} — ${esc(p.name)}</div>
    <div class="p-meta"><span>${esc(p.phone || '')} ${esc(p.address || '')}</span><span>${current > 1 ? 'CYCLE ' + cyc + (old ? ' — ' + state : '') + ' · ' : ''}LE : ${esc(dmy(today()))}</span></div>
    <div class="kpis noprint3">${kpi(cust ? 'Total des achats' : 'Total acheté', da(tot), 'file')}${kpi('Total versé', da(paid), 'money', 'green')}${kpi('Reste à payer', da(bal), 'wallet', bal > 0.5 ? 'red' : 'green')}</div>
    <table class="lg"><thead><tr><th>DATE</th><th>N°</th><th>DÉSIGNATION</th><th>QUANTITÉ</th><th>PRIX</th><th>MONTANT</th><th>VERS</th><th>CRÉDIT</th></tr></thead><tbody>
    ${rows.map(r => `<tr class="${r.cls || ''}"><td>${esc(dmy(r.d))}</td><td>${esc(r.n)}</td><td>${esc(r.t)}</td><td>${esc(r.q)}</td><td>${r.pr === '' ? '' : fmt(r.pr)}</td><td>${r.a === '' ? '' : fmt(r.a)}</td><td>${r.v === '' ? '' : fmt(r.v)}</td><td><b>${fmt(r.b)}</b></td></tr>`).join('')}
    </tbody></table>
    ${Object.keys(prod).length ? `<h4 class="sec">Total par produit</h4><table class="lg sm"><thead><tr><th>PRODUIT</th><th>QUANTITÉ TOTALE</th><th>MONTANT</th><th>PRIX MOYEN</th></tr></thead><tbody>${Object.entries(prod).map(([n, x]) => `<tr><td>${esc(n)}</td><td>${num(x.q)} ${esc(fu(x.unit))}</td><td>${fmt(x.a)}</td><td>${x.q ? fmt(x.a / x.q) : ''}</td></tr>`).join('')}</tbody></table>` : ''}</div>
    <div class="row noprint">${old ? '' : `<button data-fn="partyinv" data-a="${p.id}">${ic('plus')} ${cust ? 'فاتورة بيع جديدة' : 'فاتورة شراء جديدة'}</button>`}<button data-fn="paynow" data-a="${p.id}:back${old ? ':' + cyc : ''}">${ic('money')} ${cust ? 'قبض دفعة' : 'دفع دفعة'}</button><button data-fn="print">${ic('print')} طباعة</button><button data-fn="pdf" data-a="compte_${p.id}_C${cyc}_${today()}">${ic('save')} PDF</button><button class="g" data-fn="ledgercsv">${ic('down')} Excel</button>${cust && !old && ev.length + (init ? 1 : 0) ? `<button class="g" data-fn="closecycle" data-a="${p.id}">${ic('check')} إغلاق الدورة وبدء دورة جديدة</button>` : ''}<button class="g" data-fn="close">إغلاق</button></div>`, 'paperbox');
  const sc = $('#st_c'); if (sc) sc.onchange = () => H.stmt(p.id + ':' + sc.value);
};
H.closecycle = async id => {
  const p = (await A.all('SELECT * FROM parties WHERE id=?', [id]))[0], c = p.cycle || 1, b = await cycleBal(p, c);
  if (!(await ask(`إغلاق الدورة ${c} للزبون «${p.name}»؟\n${b > 0.5 ? `ستُؤرشف بدينها ${money(b)} وتُعلَّم «لم تسدد كاملة»، ولا يُرحَّل شيء.` : 'ستُؤرشف، وتبدأ دورة جديدة فارغة.'}`)) || !(await guard('إغلاق الدورة محمي بكلمة سر'))) return;
  await A.run('UPDATE parties SET cycle=? WHERE id=?', [c + 1, id]);
  log('إغلاق دورة', `${p.name} — الدورة ${c} — الرصيد ${money(b)}`); toast('بدأت دورة جديدة'); await H.stmt(id);
};
H.ledgercsv = async () => {
  const L = ledger;
  await saveCsv(`releve_${L.p.name}_${today()}.csv`, [['DATE', 'N°', 'DÉSIGNATION', 'QUANTITÉ', 'PRIX', 'MONTANT', 'VERS', 'CRÉDIT'], ...L.rows.map(r => [r.d, r.n, r.t, r.q, r.pr, r.a, r.v, r.b])]);
};

/* ---------- المنتجات ---------- */
crud('products', {
  title: 'المخزون والمنتجات', icon: 'box', table: 'products', sql: 'SELECT * FROM products ORDER BY kind DESC, name',
  fields: [{ k: 'name', l: 'اسم المنتج' }, { k: 'kind', l: 'النوع', t: 'select', o: Object.entries(KINDS) },
    { k: 'unit', l: 'الوحدة', t: 'select', d: 'قنطار', o: v => [...UNITS, ...(v?.unit && !UNITS.includes(v.unit) ? [v.unit] : [])].map(u => [u, u]) },
    { k: 'price_buy', l: 'سعر الشراء / التكلفة', t: 'number', d: 0 }, { k: 'price_sell', l: 'سعر البيع (تجزئة)', t: 'number', d: 0 }, { k: 'price_whole', l: 'سعر الجملة (0 = نفس التجزئة)', t: 'number', d: 0 },
    { k: 'qty', l: 'الكمية في المخزون', t: 'number', d: 0 }, { k: 'min_qty', l: 'حد التنبيه', t: 'number', d: 0 }, { k: 'shelf_days', l: 'مدة الصلاحية بالأيام (0 = بدون)', t: 'number', d: 0 }],
  after: async (o, id) => {
    const old = id && cache.products.find(x => x.id == id);
    if (old && (old.price_sell != o.price_sell || old.price_whole != o.price_whole)) {
      await A.run('INSERT INTO price_hist(date,product_id,price_sell,price_whole) VALUES(?,?,?,?)', [today(), id, o.price_sell, o.price_whole]);
      log('تغيير أسعار بيع', `${o.name}: ${old.price_sell}→${o.price_sell} / جملة ${old.price_whole}→${o.price_whole}`);
    }
  },
  cols: [['المنتج', r => r.name], ['النوع', r => KINDS[r.kind] || r.kind], ['الكمية', r => num(r.qty) + ' ' + r.unit], ['التكلفة', r => money(r.price_buy)], ['تجزئة', r => money(r.price_sell)], ['جملة', r => r.price_whole > 0 ? money(r.price_whole) : '—'], ['قيمة المخزون', r => money(r.qty * r.price_buy)]],
  cls: r => r.min_qty > 0 && r.qty <= r.min_qty ? 'low' : '',
  extra: r => `<button class="ib" title="حركة المنتج" data-fn="pmov" data-a="${r.id}">${ic('list')}</button><button class="ib" title="تحويل الوحدة" data-fn="convunit" data-a="${r.id}">${ic('scale')}</button>`
});
H.pmov = async id => {
  const p = (await A.all('SELECT * FROM products WHERE id=?', [id]))[0];
  const rows = await A.all(`SELECT i.date d, CASE WHEN i.is_return=1 THEN 'مرتجع' WHEN i.type='sale' THEN 'بيع' ELSE 'شراء' END t, COALESCE(i.party_name, pp.name) who, CASE i.type WHEN 'sale' THEN -l.qty ELSE l.qty END q
      FROM invoice_lines l JOIN invoices i ON i.id=l.invoice_id JOIN parties pp ON pp.id=i.party_id WHERE l.product_id=? AND i.type IN ('sale','purchase') AND ${OKI}
    UNION ALL SELECT x.date, 'إنتاج (ناتج)', '', x.qty FROM productions x WHERE x.product_id=?
    UNION ALL SELECT x.date, 'إنتاج (مستهلك)', '', -pl.qty FROM production_lines pl JOIN productions x ON x.id=pl.production_id WHERE pl.product_id=?
    UNION ALL SELECT date, 'تسوية جرد', COALESCE(reason,''), diff FROM stock_adj WHERE product_id=?
    ORDER BY d DESC LIMIT 100`, [id, id, id, id]);
  const ph = await A.all('SELECT * FROM price_hist WHERE product_id=? ORDER BY date DESC, id DESC LIMIT 10', [id]);
  modal(`<h3>حركة: ${esc(p.name)} — المخزون الحالي ${num(p.qty)} ${esc(p.unit)}</h3>` + tbl(['التاريخ', 'العملية', 'الطرف', 'الكمية'],
    rows.map(r => `<tr><td>${esc(r.d)}</td><td>${r.t}</td><td>${esc(r.who)}</td><td style="color:${r.q < 0 ? '#c0392b' : '#1f7a44'}"><b>${r.q > 0 ? '+' : ''}${num(r.q)}</b> ${esc(p.unit)}</td></tr>`).join('')) +
    (ph.length ? '<h4 class="sec">سجل تغيّر أسعار البيع</h4>' + tbl(['تاريخ السريان', 'تجزئة', 'جملة'], ph.map(x => `<tr><td>${esc(x.date)}</td><td>${money(x.price_sell)}</td><td>${x.price_whole > 0 ? money(x.price_whole) : '—'}</td></tr>`).join('')) : '') +
    '<p class="muted">آخر 100 حركة.</p><div class="row"><button class="g" data-fn="close">إغلاق</button></div>', true);
};
H.convunit = async id => {
  const p = cache.products.find(x => x.id == id);
  if (!UNIT_F[p.unit]) return say('التحويل متاح فقط بين: كغ، قنطار، طن. وحدة هذا المنتج: ' + p.unit);
  form('تحويل وحدة: ' + p.name, [{ k: 'to', l: `الوحدة الحالية «${p.unit}» ← إلى`, t: 'select', o: Object.keys(UNIT_F).filter(u => u !== p.unit).map(u => [u, u]) }], {}, async o => {
    const f = UNIT_F[p.unit] / UNIT_F[o.to];
    if (!(await ask(`سيتم تحويل الكمية (${num(p.qty)} ${p.unit} ← ${num(p.qty * f)} ${o.to}) والأسعار وكل فواتير ووصفات هذا المنتج إلى «${o.to}». لا يمكن التراجع إلا بتحويل عكسي. متابعة؟`)) || !(await guard('تحويل الوحدة محمي بكلمة سر'))) throw new Error('تم الإلغاء');
    await A.tx([
      ['UPDATE products SET unit=?, qty=qty*?, min_qty=min_qty*?, price_buy=price_buy/?, price_sell=price_sell/?, price_whole=price_whole/? WHERE id=?', [o.to, f, f, f, f, f, id]],
      ['UPDATE invoice_lines SET qty=qty*?, price=price/?, cost=cost/? WHERE product_id=?', [f, f, f, id]],
      ['UPDATE production_lines SET qty=qty*? WHERE product_id=?', [f, id]],
      ['UPDATE productions SET qty=qty*?, in_qty=in_qty*? WHERE product_id=?', [f, f, id]],
      ['UPDATE recipe_lines SET qty=qty*? WHERE product_id=?', [f, id]],
      ['UPDATE recipes SET base_qty=base_qty*? WHERE product_id=?', [f, id]],
      ["UPDATE settings SET value=CAST(value AS REAL)/? WHERE value<>'' AND key IN (SELECT 'rcost_'||id FROM recipes WHERE product_id=?)", [f, id]],
      ['UPDATE stock_adj SET diff=diff*? WHERE product_id=?', [f, id]],
      ['UPDATE price_hist SET price_sell=price_sell/?, price_whole=price_whole/? WHERE product_id=?', [f, f, id]]
    ]);
    await setUndo(null);
    log('تحويل وحدة', `${p.name}: ${p.unit} → ${o.to}`);
  });
};

/* ---------- العمال وكشف الراتب ---------- */
crud('emp', {
  title: 'العمال', icon: 'ucheck', table: 'employees',
  sql: 'SELECT e.*, COALESCE((SELECT SUM(amount) FROM emp_ops WHERE emp_id=e.id AND substr(date,1,7)=?),0) AS paid FROM employees e ORDER BY name',
  params: () => [today().slice(0, 7)],
  fields: [{ k: 'name', l: 'الاسم' }, { k: 'phone', l: 'الهاتف' }, { k: 'salary', l: 'الأجر الشهري', t: 'number', d: 0 }],
  cols: [['الاسم', r => r.name], ['الهاتف', r => r.phone], ['الأجر', r => money(r.salary)], ['المدفوع هذا الشهر', r => money(r.paid)], ['المتبقي', r => money(r.salary - r.paid)]],
  extra: r => `<button class="ib" title="دفعة / سلفة" data-fn="empop" data-a="${r.id}">${ic('money')}</button><button class="ib" title="كشف الراتب" data-fn="payslip" data-a="${r.id}">${ic('recv')}</button><button class="ib" title="السجل" data-fn="emphist" data-a="${r.id}">${ic('list')}</button>`
});
H.empop = id => form('دفعة لعامل', [
  { k: 'kind', l: 'النوع', t: 'select', o: [['salary', 'أجر'], ['advance', 'سلفة'], ['bonus', 'منحة']] },
  { k: 'amount', l: 'المبلغ', t: 'number', d: 0 }, { k: 'date', l: 'التاريخ', t: 'date', d: today() }, { k: 'note', l: 'ملاحظة' }], {},
  async o => { await A.run('INSERT INTO emp_ops(emp_id,date,kind,amount,note) VALUES(?,?,?,?,?)', [id, o.date, o.kind, o.amount, o.note]); await refresh(); });
const EKN = { salary: 'أجر', advance: 'سلفة', bonus: 'منحة' };
H.emphist = async id => {
  const rows = await A.all('SELECT * FROM emp_ops WHERE emp_id=? ORDER BY date DESC', [id]);
  modal('<h3>سجل العامل</h3>' + tbl(['التاريخ', 'النوع', 'المبلغ', 'ملاحظة', ''], rows.map(r => `<tr><td>${esc(r.date)}</td><td>${EKN[r.kind]}</td><td>${money(r.amount)}</td><td>${esc(r.note)}</td><td><button class="ib d" data-fn="delop" data-a="${r.id}">${ic('trash')}</button></td></tr>`).join('')) + '<div class="row"><button class="g" data-fn="close">إغلاق</button></div>', true);
};
H.delop = async id => {
  if (!(await ask('حذف؟')) || !(await guard('الحذف محمي بكلمة سر'))) return;
  await A.run('DELETE FROM emp_ops WHERE id=?', [id]); log('حذف عملية عامل', id); H.close(); await refresh();
};
H.payslip = async id => {
  const e = cache.emp.find(x => x.id == id), wd = +(await getSet('work_days', '26')) || 26, mo = today().slice(0, 7);
  const ops = async m => { const r = await A.all('SELECT kind, SUM(amount) s FROM emp_ops WHERE emp_id=? AND substr(date,1,7)=? GROUP BY kind', [id, m]); return Object.fromEntries(r.map(x => [x.kind, x.s])); };
  let o = await ops(mo);
  const html = () => `<h3>كشف راتب: ${esc(e.name)}</h3>
    <div class="row"><label>الشهر<input id="ps_m" type="month" value="${mo}"></label><label>أيام العمل الفعلية (من ${wd})<input id="ps_d" type="number" step="any" value="${wd}"></label></div>
    <div class="row"><label>منحة إضافية<input id="ps_b" type="number" step="any" value="0"></label><label>خصم إضافي<input id="ps_x" type="number" step="any" value="0"></label></div>
    <div id="ps_t"></div><div class="row noprint"><button data-fn="psSave">تسجيل كدفعة أجر</button><button data-fn="print">${ic('print')} طباعة</button><button data-fn="pdf" data-a="rateb_${esc(e.name)}_${mo}">${ic('save')} PDF</button><button class="g" data-fn="close">إغلاق</button></div>`;
  modal(html());
  const calcPs = () => {
    const d = +$('#ps_d').value || 0, earned = r2(e.salary / wd * d), net = r2(earned + (o.bonus || 0) + (+$('#ps_b').value || 0) - (o.advance || 0) - (+$('#ps_x').value || 0));
    $('#ps_t').innerHTML = `<div class="paper slip"><div class="p-title">BULLETIN DE PAIE — ${esc($('#ps_m').value)}</div><p><b>${esc(e.name)}</b></p>
      <table class="p-tot slipt"><tr><td>الأجر الشهري</td><td class="n">${fmt(e.salary)}</td></tr><tr><td>الأجر المستحق (${d} يوم من ${wd})</td><td class="n">${fmt(earned)}</td></tr>
      <tr><td>منح</td><td class="n">${fmt((o.bonus || 0) + (+$('#ps_b').value || 0))}</td></tr><tr><td>سلف مخصومة</td><td class="n">- ${fmt(o.advance || 0)}</td></tr>
      <tr><td>خصومات أخرى</td><td class="n">- ${fmt(+$('#ps_x').value || 0)}</td></tr><tr><td><b>الصافي</b></td><td class="n" id="ps_net">${fmt(net)}</td></tr></table>
      <p class="muted">أجور سبق دفعها في هذا الشهر: ${fmt(o.salary || 0)}</p></div>`;
    $('#ps_t')._net = net;
  };
  const upd = async () => { o = await ops($('#ps_m').value); calcPs(); };
  $('#ps_m').onchange = upd; $('#ps_d').oninput = calcPs; $('#ps_b').oninput = calcPs; $('#ps_x').oninput = calcPs;
  calcPs();
  H.psSave = async () => {
    const net = $('#ps_t')._net;
    if (net <= 0) return say('الصافي صفر أو سالب');
    if (!(await ask(`تسجيل دفعة أجر بقيمة ${money(net)}؟`))) return;
    await A.run('INSERT INTO emp_ops(emp_id,date,kind,amount,note) VALUES(?,?,?,?,?)', [id, today(), 'salary', net, 'كشف راتب ' + $('#ps_m').value]);
    toast('تم تسجيل الدفعة'); H.close(); await refresh();
  };
};

/* ---------- الإيرادات والمصاريف ---------- */
const CATS = ['شحن وتفريغ', 'كهرباء', 'وقود', 'نقل', 'صيانة', 'أجور خارجية', 'ضرائب ورسوم', 'إيجار', 'مشتريات صغيرة', 'أخرى'];
crud('cash', {
  title: 'الإيرادات والمصاريف', icon: 'money', table: 'cash', sql: 'SELECT * FROM cash WHERE COALESCE(kind,\'\')<>\'adv\' ORDER BY date DESC, id DESC',
  fields: [{ k: 'date', l: 'التاريخ', t: 'date' }, { k: 'kind', l: 'النوع', t: 'select', o: [['expense', 'مصروف'], ['income', 'إيراد']] },
    { k: 'cat', l: 'صنف المصروف', t: 'select', o: [['', '— بدون —'], ...CATS.map(c => [c, c])] }, { k: 'label', l: 'البيان' }, { k: 'amount', l: 'المبلغ', t: 'number', d: 0 }],
  defaults: () => ({ date: today() }),
  cols: [['التاريخ', r => r.date], ['النوع', r => r.kind === 'income' ? 'إيراد' : 'مصروف'], ['الصنف', r => r.cat], ['البيان', r => r.label], ['المبلغ', r => money(r.amount)]]
});

/* ---------- الدفعات والوصولات ---------- */
pages.pay = {
  t: 'دفعات الزبائن والموردين', i: 'money',
  r: async () => {
    const rows = await A.all('SELECT y.*, p.name, p.type FROM payments y JOIN parties p ON p.id=y.party_id ORDER BY y.date DESC, y.id DESC');
    main(bar('pay', `<button data-fn="newpay">${ic('plus')} دفعة</button>`) +
      tbl(['رقم', 'التاريخ', 'الطرف', 'النوع', 'المبلغ', 'ملاحظة', ''], rows.map(r => `<tr><td>${r.id}</td><td>${esc(r.date)}</td><td>${esc(r.name)}</td><td>${r.type === 'customer' ? 'قبض من زبون' : 'دفع لمورد'}</td><td>${money(r.amount)}</td><td>${esc(r.note)}</td><td class="act"><button class="ib" title="وصل" data-fn="receipt" data-a="${r.id}">${ic('recv')}</button><button class="ib d" data-fn="delpay" data-a="${r.id}">${ic('trash')}</button></td></tr>`).join('')));
    bindSearch();
  }
};
H.newpay = async () => {
  const ps = await A.all('SELECT * FROM parties WHERE COALESCE(sys,0)=0 ORDER BY type, name');
  if (!ps.length) return say('أضف زبونا أو موردا أولا');
  form('دفعة جديدة', [{ k: 'party', l: 'الطرف', t: 'select', o: ps.map(p => [p.id, (p.type === 'customer' ? 'زبون: ' : 'مورد: ') + p.name]) },
    { k: 'amount', l: 'المبلغ', t: 'number', d: 0 }, { k: 'date', l: 'التاريخ', t: 'date', d: today() }, { k: 'note', l: 'ملاحظة' }], {},
    async o => { if (o.amount <= 0) throw new Error('أدخل مبلغا أكبر من صفر'); await checkOver(o.party, null, o.amount); const y = await A.run('INSERT INTO payments(party_id,date,amount,note,cycle) VALUES(?,?,?,?,(SELECT cycle FROM parties WHERE id=?))', [o.party, o.date, o.amount, o.note, o.party]); await setUndo({ kind: 'pay', id: y.id }); await refresh(); });
};
H.delpay = async id => {
  if (!(await ask('حذف الدفعة؟')) || !(await guard('الحذف محمي بكلمة سر'))) return;
  await A.run('DELETE FROM payments WHERE id=?', [id]); log('حذف دفعة', id); await refresh();
};
H.receipt = async id => {
  const y = (await A.all('SELECT y.*, p.name, p.type FROM payments y JOIN parties p ON p.id=y.party_id WHERE y.id=?', [id]))[0];
  const co = await getCo(), c = y.type === 'customer';
  modal(`<div class="paper">${paperHead(co)}<div class="p-title">${c ? 'REÇU DE PAIEMENT' : 'BON DE PAIEMENT'} N° ${y.id}</div>
    <div class="p-meta"><span>LE : ${esc(dmy(y.date))}</span></div>
    <p class="rc">${c ? 'Reçu de M./Société' : 'Payé à M./Société'} : <b>${esc(y.name)}</b></p>
    <p class="rc">La somme de : <b>${fmt(y.amount)} DA</b></p><p class="rc"><b>${esc(frWords(y.amount))}</b></p>
    <p class="rc">Motif : ${esc(y.note || 'Règlement')}</p><div class="p-sign">Signature</div></div>
    <div class="row noprint"><button data-fn="print">${ic('print')} طباعة</button><button data-fn="pdf" data-a="recu_${y.id}_${y.date}">${ic('save')} حفظ PDF</button><button class="g" data-fn="close">إغلاق</button></div>`, 'paperbox');
};
/* ---------- الفواتير والمستندات ---------- */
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
const DT = {
  sale: { t: 'FACTURE', who: 'DOIT :', w: 'Arrêtée la présente facture à la somme de', party: 'customer', stock: -1, fin: 1, label: 'فاتورة بيع' },
  purchase: { t: "FACTURE D'ACHAT", who: 'FOURNISSEUR :', w: 'Arrêtée la présente facture à la somme de', party: 'supplier', stock: 1, fin: 1, label: 'فاتورة شراء' },
  bl: { t: 'BON DE LIVRAISON', who: 'CLIENT :', w: 'Arrêté le présent bon à la somme de', party: 'customer', stock: 0, label: 'وصل تسليم' },
  bc: { t: 'BON DE COMMANDE', who: 'FOURNISSEUR :', w: 'Arrêté le présent bon à la somme de', party: 'supplier', stock: 0, label: 'طلب شراء' },
  devis: { t: 'DEVIS', who: 'CLIENT :', w: 'Arrêté le présent devis à la somme de', party: 'customer', stock: 0, label: 'عرض سعر' }
};
const docNo = i => i.num && i.yr ? i.num + '/' + i.yr : String(i.id);
const paperHead = co => `<div class="p-head">${co.name ? `<b>${esc(co.name)}</b>` : '<b class="noprint hint">⚠ اكتب اسم المؤسسة وعنوانها من صفحة «إعدادات المؤسسة»</b>'}<div>${esc(co.act)}</div><div>${esc(co.adr)}</div></div>`;
const titleOf = (type, ret) => ret ? (type === 'sale' ? 'AVOIR (RETOUR CLIENT)' : 'RETOUR FOURNISSEUR') : DT[type].t;

/* قالب الورقة (نفسه للإدخال وللعرض والطباعة) */
function paper(o) {
  const m = DT[o.type], cols = o.edit ? 6 : 5, showDisc = o.edit || o.disc > 0;
  const ids = [o.co.rc && 'R.C : ' + esc(o.co.rc), o.co.art && 'ART : ' + esc(o.co.art), o.co.mf && 'MF : ' + esc(o.co.mf)].filter(Boolean).join('<br>');
  return `<div class="paper ${o.cancelled ? 'cancelled' : ''}">${paperHead(o.co)}
    <div class="p-ids"><div>${ids}</div><div class="doit"><b>${m.who}</b><br>${o.partyHtml}</div></div>
    <div class="p-title">${titleOf(o.type, o.ret)}${o.num ? ' N° ' + esc(o.num) : ''}</div>
    <div class="p-meta"><span>LE : ${o.dateHtml}</span><span>A : ${o.cityHtml}</span></div>
    <table class="p-tbl"><thead><tr><th class="c1">N°</th><th>DESIGNATION</th><th class="c3">QUANTITE</th><th class="c4">PRIX UNITAIRE</th><th class="c5">MONTANT</th>${o.edit ? '<th class="x noprint"></th>' : ''}</tr></thead>
      <tbody id="lines">${o.rowsHtml}<tr class="fill">${'<td></td>'.repeat(5)}${o.edit ? '<td class="x noprint"></td>' : ''}</tr></tbody></table>
    <div class="p-bottom">
      <div class="p-left">CH : ${o.driverHtml}<br>MT : ${o.plateHtml}</div>
      <table class="p-tot"><tr><td>HT</td><td class="n" id="tht">${o.ht}</td></tr>
        ${showDisc ? `<tr><td>REMISE ${o.discHtml}</td><td class="n" id="tdisc">${o.discv}</td></tr><tr><td>NET HT</td><td class="n" id="tnet">${o.net}</td></tr>` : ''}
        <tr><td>TVA ${o.rateHtml}</td><td class="n" id="ttva">${o.tv}</td></tr><tr><td>TTC</td><td class="n" id="tttc">${o.ttc}</td></tr>${o.extra || ''}</table>
    </div>
    <p class="p-words">${m.w} : <b id="words">${esc(o.words || '')}</b></p>
    <div class="p-sign">Fournisseur</div>${o.cancelled ? '<div class="stamp">ANNULÉE</div>' : ''}
  </div>`;
}

/* ---------- قائمة الفواتير ---------- */
const flt = { sale: { from: '', to: '' }, purchase: { from: '', to: '' } };
function invPage(type) {
  pages[type] = {
    t: type === 'sale' ? 'فواتير البيع' : 'فواتير الشراء', i: type === 'sale' ? 'file' : 'cart',
    r: async () => {
      const f = flt[type], sale = type === 'sale';
      const rows = await A.all(`SELECT i.*, COALESCE(i.party_name, p.name) pname,
          (SELECT SUM(l.qty*(l.price-CASE WHEN l.cost>0 THEN l.cost ELSE pr.price_buy END)) FROM invoice_lines l JOIN products pr ON pr.id=l.product_id WHERE l.invoice_id=i.id) - i.discount*CASE WHEN i.is_return=1 THEN -1 ELSE 1 END AS profit
        FROM invoices i JOIN parties p ON p.id=i.party_id WHERE i.type=? AND i.date>=? AND i.date<=? ORDER BY i.date DESC, i.id DESC`, [type, f.from || '0000-01-01', f.to || '9999-12-31']);
      const heads = ['رقم', 'التاريخ', sale ? 'الزبون' : 'المورد', 'المبلغ', 'المدفوع', 'المتبقي', ...(sale ? ['الربح'] : []), 'الحالة', ''];
      main(bar(type, `<span class="dfl">من <input id="f_from" type="date" value="${f.from}"> إلى <input id="f_to" type="date" value="${f.to}"></span>
        <button data-fn="newinv" data-a="${type}">${ic('plus')} فاتورة جديدة</button><button class="g" data-fn="newret" data-a="${type}">${ic('undo')} مرتجع</button>`) +
        tbl(heads, rows.map(r => {
          const c = r.status === 'cancelled';
          return `<tr class="${c ? 'cancelledrow' : ''}"><td>${docNo(r)}</td><td>${esc(r.date)}</td><td>${esc(r.pname)}${r.is_return ? ' <span class="bdg orange">مرتجع</span>' : ''}</td><td>${money(r.total)}</td><td>${money(r.paid)}</td><td>${money(r.total - r.paid)}</td>${sale ? `<td>${c ? '' : money(r.profit)}</td>` : ''}<td>${c ? '<span class="bdg red">ملغاة</span>' : (r.total - r.paid) > 0.5 ? '<span class="bdg orange">غير مسددة</span>' : '<span class="bdg green">مسددة</span>'}</td>
            <td class="act"><button class="ib" title="عرض / طباعة" data-fn="vinv" data-a="${r.id}">${ic('eye')}</button>${c ? '' : `<button class="ib" title="تعديل" data-fn="editinv" data-a="${r.id}">${ic('edit')}</button><button class="ib d" title="إلغاء الفاتورة" data-fn="cancelinv" data-a="${r.id}">${ic('x')}</button>`}</td></tr>`;
        }).join('')));
      bindSearch();
      $('#f_from').onchange = e => { f.from = e.target.value; pages[type].r(); };
      $('#f_to').onchange = e => { f.to = e.target.value; pages[type].r(); };
    }
  };
}
invPage('sale'); invPage('purchase');

/* ---------- أدوات ---------- */
async function walkinId(ptype = 'customer') {
  const r = await A.all('SELECT id FROM parties WHERE sys=1 AND type=? LIMIT 1', [ptype]);
  if (r.length) return r[0].id;
  return (await A.run("INSERT INTO parties(type,name,phone,address,init_balance,sys) VALUES(?,?,'','',0,1)", [ptype, ptype === 'customer' ? '— زبون عابر —' : '— مورد عابر —'])).id;
}
async function partyBal(id, excl = 0) {
  return (await A.all(`SELECT p.init_balance + COALESCE((SELECT SUM(total-paid) FROM invoices WHERE party_id=p.id AND type IN ('sale','purchase') AND ${OK} AND id<>?),0) - COALESCE((SELECT SUM(amount) FROM payments WHERE party_id=p.id),0) AS b FROM parties p WHERE p.id=?`, [excl, id]))[0].b;
}
function parseDisc(v, ht) {
  v = String(v || '').trim(); let d = 0;
  if (v.endsWith('%')) d = ht * (parseFloat(v) || 0) / 100; else d = parseFloat(v.replace(',', '.')) || 0;
  return r2(Math.min(Math.max(0, d), ht));
}
const unitPrice = pid => {
  const p = inv.prods.find(x => x.id == pid); if (!p) return 0;
  if (inv.last && inv.last[pid] != null) return inv.last[pid];
  if (DT[inv.type].party === 'supplier') return p.price_buy;
  return inv.cust?.price_mode === 'whole' && p.price_whole > 0 ? p.price_whole : p.price_sell;
};

/* ---------- نموذج فاتورة / مستند جديد أو تعديل ---------- */
H.newinv = type => openInv(type, {});
H.newret = type => openInv(type, { ret: 1 });
H.editinv = async id => { if (await guard('التعديل محمي بكلمة سر')) openInv(null, { editId: +id }); };
async function openInv(type, opt) {
  let old = null, oldLines = [];
  if (opt.editId) {
    old = (await A.all('SELECT i.*, COALESCE(i.party_name, p.name) pname FROM invoices i JOIN parties p ON p.id=i.party_id WHERE i.id=?', [opt.editId]))[0];
    oldLines = await A.all('SELECT * FROM invoice_lines WHERE invoice_id=?', [opt.editId]);
    type = old.type; opt.ret = old.is_return;
  }
  const m = DT[type], sale = m.party === 'customer', isDoc = !m.fin;
  const parties = await A.all('SELECT * FROM parties WHERE type=? AND COALESCE(sys,0)=0 ORDER BY name', [m.party]);
  const prods = (await A.all('SELECT * FROM products ORDER BY name')).filter(p => p.kind !== 'pack' || !sale);
  if (sale && !prods.length) return say('أضف منتجا من صفحة المخزون أولا');
  const co = await getCo();
  inv = { type, prods, parties, total: 0, paidTouched: !!old && Math.abs(old.paid - old.total) > 0.005, ret: opt.ret ? 1 : 0, editId: opt.editId || 0, old, oldLines, isDoc, cust: null, last: null, srcDoc: opt.prefill?.src_doc || 0 };
  modal(paper({
    co, type, ret: inv.ret, edit: true, num: old ? docNo(old) : '',
    partyHtml: `<input id="party" list="plist" autocomplete="off" placeholder="${sale ? 'اسم الزبون (اختر أو اكتب أي اسم)' : 'اسم المورد (اختر أو اكتب اسما جديدا)'}"><datalist id="plist">${parties.map(p => `<option value="${esc(p.name)}"></option>`).join('')}</datalist><div id="paddr" class="muted"></div>`,
    dateHtml: `<input id="date" type="date" value="${today()}">`, cityHtml: '<input id="city">', rowsHtml: '',
    rateHtml: `<input id="tva" class="rate" type="number" step="any" value="${co.tva}"> %`,
    discHtml: '<input id="disc" class="rate" placeholder="0 أو 5%">', discv: '0,00', net: '0,00',
    driverHtml: '<input id="driver">', plateHtml: '<input id="plate">', ht: '0,00', tv: '0,00', ttc: '0,00', words: ''
  }) + `${isDoc || opt.ret ? '' : chargeRows(sale ? 'على الزبون' : 'على المورد')}${isDoc ? '' : `<div class="row noprint pay"><label>${inv.ret ? 'المبلغ المُرجَع نقدا (يتعبّى تلقائيا)' : 'المدفوع (يتعبّى تلقائيا بالمجموع — عدّله إذا كان الدفع جزئيا أو كريدي)'}<input id="paid" type="number" step="any" value="0"></label><button type="button" data-fn="fullpay" style="align-self:end">دفع كامل</button></div>`}
    <div class="row noprint"><label style="flex:1;margin:0">ملاحظة<input id="note"></label></div>
    <div class="row noprint"><button data-fn="addline" type="button" class="g">${ic('plus')} سطر</button><span style="flex:1"></span><button data-fn="saveinv">${ic('check')} حفظ</button><button class="g" data-fn="close">إلغاء</button></div>`, 'paperbox');
  const onParty = async () => {
    const nm = $('#party').value.trim().toLowerCase(), p = inv.parties.find(x => x.name.trim().toLowerCase() === nm);
    inv.cust = p || null; inv.last = null;
    $('#paddr').textContent = p ? [p.address, p.phone].filter(Boolean).join(' — ') : (nm ? (sale ? '(زبون عابر — لا يُسجَّل له دين إلا إذا حفظته كزبون دائم)' : '(مورد جديد — سيُضاف تلقائيا إلى قائمة الموردين)') : '');
    const lt = type === 'sale' ? 'sale' : type === 'purchase' ? 'purchase' : null;
    if (p && lt) {
      const r = await A.all(`SELECT l.product_id pid, l.price FROM invoice_lines l JOIN invoices i ON i.id=l.invoice_id WHERE i.party_id=? AND i.type=? AND i.is_return=0 AND ${OKI} ORDER BY i.date, i.id`, [p.id, lt]);
      inv.last = {}; r.forEach(x => { inv.last[x.pid] = x.price; });
    }
    const fl = document.querySelectorAll('#lines tr.ln');
    if (p?.main_product_id && !sale && !inv.editId && fl.length === 1 && !fl[0].dataset.userpick && !fl[0].dataset.touched && inv.prods.some(x => x.id == p.main_product_id)) {
      fl[0].querySelector('.lp').value = p.main_product_id; fl[0].querySelector('.un').textContent = inv.prods.find(x => x.id == p.main_product_id).unit;
    }
    document.querySelectorAll('#lines tr.ln').forEach(tr => { if (!tr.dataset.touched && tr.querySelector('.lp').value !== 'new') { tr.querySelector('.lr').value = unitPrice(tr.querySelector('.lp').value); } });
    calc();
  };
  $('#party').oninput = onParty; $('#party').onchange = onParty;
  $('#tva').oninput = calc; $('#disc').oninput = calc;
  CHG.forEach(([k]) => {
    const a = $('#c_' + k); if (!a) return;
    a.oninput = calc; $(`#c_${k}_us`).onchange = calc;
    if (old) { a.value = old[k] || ''; $(`#c_${k}_us`).value = old[k + '_us'] === 0 ? '0' : '1'; $(`#c_${k}_show`).checked = !!old[k + '_show']; }
  });
  if (!isDoc) $('#paid').oninput = () => { inv.paidTouched = true; };
  const pf = opt.prefill;
  if (old) {
    $('#party').value = old.pname; $('#date').value = old.date; $('#city').value = old.city || ''; $('#driver').value = old.driver || ''; $('#plate').value = old.plate || '';
    $('#tva').value = old.tva || 0; $('#disc').value = old.discount || ''; $('#note').value = old.note || ''; if (!isDoc) $('#paid').value = Math.abs(old.paid);
    await onParty();
    oldLines.forEach(l => H.addline({ p: l.product_id, q: Math.abs(l.qty), r: l.price, lot: l.lot, exp: l.exp, touched: 1 }));
  } else {
    if (pf) { $('#party').value = pf.party || ''; $('#city').value = pf.city || ''; $('#driver').value = pf.driver || ''; $('#plate').value = pf.plate || ''; $('#note').value = pf.note || ''; await onParty(); }
    if (pf?.lines?.length) pf.lines.forEach(l => H.addline({ ...l, touched: 1 })); else H.addline();
  }
  calc();
  $('#party').focus();
}
H.addline = o => {
  o = o && o.nodeType ? {} : (o || {});
  const tr = document.createElement('tr');
  tr.className = 'ln';
  const buy = DT[inv.type].party === 'supplier', fin = !!DT[inv.type].fin;
  tr.innerHTML = `<td class="c1"></td><td><select class="lp">${inv.prods.map(p => `<option value="${p.id}">${esc(p.name)} (${num(p.qty)} ${esc(p.unit)})</option>`).join('')}${buy ? '<option value="new">➕ منتج / مادة جديدة...</option>' : ''}</select>
    <div class="newp" style="display:none"><input class="nn" placeholder="اسم المادة (مثال: صوجا)"><select class="nu">${UNITS.map(u => `<option>${u}</option>`).join('')}</select></div>
    ${inv.type === 'purchase' ? '<div class="lotx"><input class="lot" placeholder="رقم الدفعة (اختياري)"><input class="exp" type="date" title="تاريخ الصلاحية (اختياري)"></div>' : ''}</td>
    <td><input class="lq n" type="number" step="any" value="${o.q ?? 1}"><span class="un"></span></td><td><input class="lr n" type="number" step="any"></td><td class="ls n">0,00</td><td class="x noprint"><button type="button" class="d" data-fn="rmline">×</button></td>`;
  $('#lines').insertBefore(tr, $('#lines .fill'));
  const sel = tr.querySelector('.lp');
  if (o.p) sel.value = o.p;
  const setP = () => {
    const isNew = sel.value === 'new';
    tr.querySelector('.newp').style.display = isNew ? 'flex' : 'none';
    const p = inv.prods.find(x => x.id == sel.value);
    tr.querySelector('.un').textContent = p ? p.unit : '';
    if (isNew) { tr.querySelector('.lr').value = ''; tr.querySelector('.nn').focus(); } else if (!tr.dataset.touched) tr.querySelector('.lr').value = unitPrice(sel.value);
    calc();
  };
  sel.onchange = () => { delete tr.dataset.touched; tr.dataset.userpick = 1; setP(); };
  tr.querySelector('.lr').oninput = () => { tr.dataset.touched = 1; };
  tr.oninput = calc;
  if (o.r != null) { tr.dataset.touched = 1; }
  if (!inv.prods.length && buy) sel.value = 'new';
  setP();
  if (o.r != null) tr.querySelector('.lr').value = o.r;
  if (o.lot) tr.querySelector('.lot').value = o.lot;
  if (o.exp) tr.querySelector('.exp').value = o.exp;
  calc();
};
H.rmline = (a, t) => { t.closest('tr').remove(); calc(); };
function calc() {
  if (!$('#tht')) return;
  let ht = 0;
  document.querySelectorAll('#lines tr.ln').forEach(tr => {
    const s = (+tr.querySelector('.lq').value || 0) * (+tr.querySelector('.lr').value || 0);
    tr.querySelector('.ls').textContent = fmt(inv.ret ? -s : s); ht += s;
  });
  ht = r2(ht);
  const sg = inv.ret ? -1 : 1, disc = parseDisc($('#disc')?.value, ht), net = r2(ht - disc), tv = r2(net * (+$('#tva').value || 0) / 100), ttc = r2(net + tv);
  $('#tht').textContent = fmt(sg * ht); $('#tdisc').textContent = fmt(sg * disc); $('#tnet').textContent = fmt(sg * net); $('#ttva').textContent = fmt(sg * tv); $('#tttc').textContent = fmt(sg * ttc);
  $('#words').textContent = (inv.ret ? 'Avoir : ' : '') + frWords(ttc);
  const adj = chargesOf({ type: inv.type, chg: readCharges() });
  inv.total = r2(sg * net + adj);             // الحسابات الفعلية بدون TVA (تظهر في الفاتورة فقط)
  if ($('#c_net')) $('#c_net').textContent = adj ? `المطلوب مع الشحن والتفريغ: ${money(inv.total)}` : '';
  if (!inv.isDoc && !inv.paidTouched) $('#paid').value = inv.total;
}
H.fullpay = () => { calc(); $('#paid').value = inv.total; inv.paidTouched = true; };

const readCharges = () => CHG.filter(([k]) => $('#c_' + k)).map(([k, ar]) => ({ k, ar, amount: Math.max(0, +$('#c_' + k).value || 0), us: $(`#c_${k}_us`).value === '1', show: $(`#c_${k}_show`).checked }));
function collect() {
  const lines = [...document.querySelectorAll('#lines tr.ln')].map(tr => ({
    p: tr.querySelector('.lp').value, q: +tr.querySelector('.lq').value || 0, r: +tr.querySelector('.lr').value || 0,
    lot: tr.querySelector('.lot')?.value.trim() || null, exp: tr.querySelector('.exp')?.value || null,
    newName: tr.querySelector('.nn')?.value.trim(), newUnit: tr.querySelector('.nu')?.value
  })).filter(l => l.q > 0);
  return {
    type: inv.type, ret: inv.ret, editId: inv.editId, srcDoc: inv.srcDoc, name: $('#party').value.trim(), date: $('#date').value || today(), city: $('#city').value.trim(),
    driver: $('#driver').value.trim(), plate: $('#plate').value.trim(), rate: +$('#tva').value || 0, discText: $('#disc').value, paid: inv.isDoc ? 0 : (+$('#paid').value || 0), note: $('#note').value, lines, chg: readCharges()
  };
}
H.saveinv = async () => {
  const id = await commitInvoice(collect());
  if (id) { H.close(); toast('تم الحفظ'); await refresh(); }
};

/* تحذيرات قبل الحفظ: أقل من التكلفة، سعر بعيد عن آخر سعر، كمية كبيرة جدا */
const PRICE_GAP = 0.15, QTY_TIMES = 3;
async function riskWarnings(d, prods, found) {
  const out = [], excl = d.editId || 0;
  const from = `FROM invoice_lines l JOIN invoices i ON i.id=l.invoice_id WHERE l.product_id=? AND i.type=? AND i.is_return=0 AND ${OKI} AND i.id<>?`;
  for (const l of d.lines) {
    const p = prods.find(x => x.id == l.p);
    if (!p) continue;                                   // مادة جديدة: لا تاريخ لها
    const args = [p.id, d.type, excl];
    if (d.type === 'sale' && p.price_buy > 0 && l.r < p.price_buy) out.push(`${p.name}: السعر ${money(l.r)} أقل من التكلفة ${money(p.price_buy)}`);
    let last = found ? (await A.all(`SELECT l.price ${from} AND i.party_id=? ORDER BY i.date DESC, i.id DESC, l.id DESC LIMIT 1`, [...args, found.id]))[0] : null;
    last ||= (await A.all(`SELECT l.price ${from} ORDER BY i.date DESC, i.id DESC, l.id DESC LIMIT 1`, args))[0];
    if (last?.price > 0 && Math.abs(l.r - last.price) / last.price > PRICE_GAP) out.push(`${p.name}: السعر ${money(l.r)} بعيد عن آخر سعر ${money(last.price)}`);
    const h = (await A.all(`SELECT COUNT(*) n, MAX(ABS(l.qty)) m ${from}`, args))[0];
    if (h.n >= 3 && l.q > QTY_TIMES * h.m) out.push(`${p.name}: الكمية ${num(l.q)} ${p.unit} كبيرة جدا (أكبر كمية سابقة ${num(h.m)})`);
  }
  return out;
}

/* حفظ فاتورة/مستند (جديد أو تعديل) — يُستعمل أيضا في البيع السريع */
function chargesOf(d) {           // ما يُضاف لحساب الطرف (بيع) أو يُنقص من ديننا له (شراء)
  const c = d.chg || [];
  return r2(c.reduce((s, x) => s + (x.us ? 0 : x.amount), 0) * (d.type === 'purchase' ? -1 : 1));
}
const CHG = [['ship', 'الشحن', 'Frais de chargement'], ['unship', 'التفريغ', 'Frais de déchargement']];
async function migrateCharges() {       // الأعمدة تُضاف من هنا عند التشغيل
  const add = async (t, c, def) => { if (!(await A.all(`PRAGMA table_info(${t})`)).some(x => x.name === c)) await A.run(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`); };
  for (const [k] of CHG) { await add('invoices', k, 'REAL DEFAULT 0'); await add('invoices', k + '_us', 'INTEGER DEFAULT 1'); await add('invoices', k + '_show', 'INTEGER DEFAULT 0'); }
  await add('cash', 'inv_id', 'INTEGER');
}
const invCharges = i => CHG.map(([k, ar, fr]) => ({ k, ar, fr, amount: +i[k] || 0, us: i[k + '_us'] !== 0, show: !!i[k + '_show'] }));
function chargeRows(partyLabel) {
  return `<div class="noprint">${CHG.map(([k, ar]) => `<div class="row"><label style="flex:2">${ar}<input id="c_${k}" type="number" step="any" placeholder="0"></label><label style="flex:2">على من<select id="c_${k}_us"><option value="1">علينا</option><option value="0">${partyLabel}</option></select></label><label class="inl" style="align-self:center"><input id="c_${k}_show" type="checkbox"> تظهر في الفاتورة</label></div>`).join('')}<p class="muted" id="c_net"></p></div>`;
}

async function commitInvoice(d, prods = inv.prods, parties = inv.parties) {
  const m = DT[d.type], isFin = !!m.fin, sale = m.party === 'customer', sg = m.stock, ret = d.ret ? 1 : 0;
  if (!d.name) { await say('اكتب اسم ' + (sale ? 'الزبون' : 'المورد')); return 0; }
  if (!d.lines.length) { await say('أضف سطرا واحدا على الأقل'); return 0; }
  for (const l of d.lines) if (l.p === 'new' && !l.newName) { await say('اكتب اسم المادة الجديدة'); return 0; }
  const ht = r2(d.lines.reduce((s, l) => s + l.q * l.r, 0)), disc = parseDisc(d.discText, ht), net = r2(ht - disc);
  const chg = isFin && !ret ? (d.chg || []) : [];
  const total = r2(net * (ret ? -1 : 1) + (isFin && !ret ? chargesOf(d) : 0));       // TVA للعرض في الفاتورة فقط ولا تدخل في الأرصدة
  let paid = isFin ? d.paid : 0;
  if (ret) paid = -Math.abs(paid);
  const stockOf = pid => prods.find(p => p.id == pid);
  if (isFin && !ret && sale && d.lines.some(l => l.p !== 'new' && stockOf(l.p) && l.q > stockOf(l.p).qty + (d.editId ? ((inv.oldLines || []).filter(o => o.product_id == l.p).reduce((s, o) => s + o.qty, 0)) : 0)) && !(await ask('الكمية المباعة أكبر من المخزون لبعض المنتجات. متابعة؟'))) return 0;

  // الطرف
  const found = parties.find(p => p.name.trim().toLowerCase() === d.name.toLowerCase());
  let partyId, partyName = null;
  if (isFin && !ret) {
    const w = await riskWarnings(d, prods, found);
    if (w.length && !(await ask('⚠ تحقق قبل الحفظ:\n' + w.join('\n') + '\nمتابعة؟'))) return 0;
  }
  if (found) partyId = found.id;
  else if (!isFin) { partyId = await walkinId(m.party); partyName = d.name; }
  else if (sale) {
    if (!ret && paid >= total - 0.005) { partyId = await walkinId('customer'); partyName = d.name; }
    else if (ret && paid <= total + 0.005) { partyId = await walkinId('customer'); partyName = d.name; }
    else {
      if (!(await ask(`المدفوع لا يساوي المجموع، ولا يمكن تسجيل دين على زبون عابر.\nهل تسجّل «${d.name}» كزبون دائم ليبقى الفرق دينا عليه؟`))) return 0;
      partyId = (await A.run("INSERT INTO parties(type,name,phone,address,init_balance) VALUES('customer',?,'','',0)", [d.name])).id;
    }
  } else partyId = (await A.run("INSERT INTO parties(type,name,phone,address,init_balance) VALUES('supplier',?,'','',0)", [d.name])).id;

  // سقف دين الزبون
  if (isFin && sale && !ret && found?.credit_limit > 0) {
    const nb = (await partyBal(found.id, d.editId)) + total - paid;
    if (nb > found.credit_limit && !(await ask(`رصيد الزبون سيصبح ${money(nb)} وهو أكبر من السقف المسموح (${money(found.credit_limit)}).\nمتابعة؟`))) return 0;
  }

  // مواد جديدة تُنشأ في المخزون مباشرة
  const lines = [];
  for (const l of d.lines) {
    let pid = l.p === 'new' ? null : +l.p;
    if (pid === null) {
      const ex = (await A.all('SELECT id FROM products WHERE lower(name)=lower(?)', [l.newName]))[0];
      pid = ex ? ex.id : (await A.run("INSERT INTO products(name,kind,unit,price_buy,price_sell,qty,min_qty) VALUES(?,'raw',?,0,0,0,0)", [l.newName, l.newUnit || 'قنطار'])).id;
      if (!prods.find(p => p.id == pid)) prods.push({ id: pid, name: l.newName, unit: l.newUnit, qty: 0, price_buy: 0, price_sell: 0 });
    }
    lines.push({ ...l, p: pid });
  }
  const yr = +String(d.date).slice(0, 4);
  const ops = []; let invId = d.editId;
  const fields = [d.date, total, paid, d.note ?? '', d.rate ?? 0, d.driver ?? '', d.plate ?? '', d.city ?? '', partyName, disc, partyId];
  if (d.editId) {
    const old = inv.old;
    if (isFin) for (const ol of inv.oldLines) ops.push(['UPDATE products SET qty=qty-? WHERE id=?', [sg * ol.qty, ol.product_id]]);
    ops.push(['DELETE FROM invoice_lines WHERE invoice_id=?', [d.editId]]);
    ops.push(['UPDATE invoices SET date=?, total=?, paid=?, note=?, tva=?, driver=?, plate=?, city=?, party_name=?, discount=?, cycle=CASE WHEN party_id=? THEN cycle ELSE (SELECT cycle FROM parties WHERE id=?) END, party_id=?, nb=1 WHERE id=?', [...fields.slice(0, -1), partyId, partyId, partyId, d.editId]]);
  } else {
    const num_ = (await A.all('SELECT COALESCE(MAX(num),0)+1 v FROM invoices WHERE type=? AND yr=? AND COALESCE(is_return,0)=?', [d.type, yr, ret]))[0].v;
    ops.push(['INSERT INTO invoices(type,party_id,date,total,paid,note,tva,driver,plate,city,party_name,discount,is_return,num,yr,src_doc,status,nb,cycle) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,(SELECT cycle FROM parties WHERE id=?))',
      [d.type, partyId, d.date, total, paid, d.note ?? '', d.rate ?? 0, d.driver ?? '', d.plate ?? '', d.city ?? '', partyName, disc, ret, num_, yr, d.srcDoc || null, 'ok', partyId]]);
  }
  const idRef = d.editId || '$first';
  const st = {};
  for (const l of lines) {
    const p = stockOf(l.p) || { qty: 0, price_buy: 0 };
    const q = ret ? -l.q : l.q;
    const cost = sale ? (p.price_buy || 0) : l.r;
    ops.push(['INSERT INTO invoice_lines(invoice_id,product_id,qty,price,cost,lot,exp) VALUES(?,?,?,?,?,?,?)', [idRef, l.p, q, l.r, cost, l.lot ?? null, l.exp ?? null]]);
    if (isFin) {
      ops.push(['UPDATE products SET qty=qty+? WHERE id=?', [sg * q, l.p]]);
      if (d.type === 'purchase' && !ret && !d.editId) {            // متوسط التكلفة المرجّح
        const s0 = st[l.p] || { qty: Math.max(0, p.qty), cost: p.price_buy || 0 };
        const nq = s0.qty + l.q, nc = nq > 0 ? r2((s0.qty * s0.cost + l.q * l.r) / nq) : l.r;
        st[l.p] = { qty: nq, cost: nc };
        ops.push(['UPDATE products SET price_buy=? WHERE id=?', [nc, l.p]]);
      } else if (d.type === 'purchase' && !ret && p.price_buy === 0) ops.push(['UPDATE products SET price_buy=? WHERE id=?', [l.r, l.p]]);
    }
  }
  // الشحن والتفريغ: الأعمدة + خروج المبلغ من الصندوق (علينا = مصروف، على الغير = سلفة لا تُحسب مصروفا)
  if (d.editId) ops.push(['DELETE FROM cash WHERE inv_id=?', [d.editId]]);
  for (const c of chg) {
    ops.push([`UPDATE invoices SET ${c.k}=?, ${c.k}_us=?, ${c.k}_show=? WHERE id=${d.editId ? '?' : '(SELECT MAX(id) FROM invoices)'}`, [c.amount, c.us ? 1 : 0, c.show ? 1 : 0, ...(d.editId ? [d.editId] : [])]]);
    if (c.amount > 0) ops.push([`INSERT INTO cash(date,kind,cat,label,amount,inv_id) VALUES(?,?,?,?,?,${d.editId ? '?' : '(SELECT MAX(id) FROM invoices)'})`, [d.date, c.us ? 'expense' : 'adv', 'شحن وتفريغ', `${c.ar} — ${m.label} — ${d.name}`, c.amount, ...(d.editId ? [d.editId] : [])]]);
  }
  if (d.srcDoc) ops.push(["UPDATE invoices SET status='converted' WHERE id=?", [d.srcDoc]]);
  const costs = async () => d.type === 'purchase' ? Object.fromEntries((await A.all(`SELECT id, price_buy FROM products WHERE id IN (${lines.map(() => '?').join(',')})`, lines.map(l => l.p))).map(x => [x.id, x.price_buy])) : {};
  const before = await costs();
  const rid = await A.tx(ops);
  invId = d.editId || rid;
  if (isFin && !d.editId) await setUndo({ kind: 'inv', id: invId, before, after: await costs() });
  log(d.editId ? 'تعديل ' + m.label : 'إنشاء ' + m.label, `${d.name} — ${money(total)}`);
  return invId;
}

/* ---------- عرض / إلغاء ---------- */
const shownAdj = i => chargesOf({ type: i.type, chg: invCharges(i).filter(x => x.show) });
function printCharges(i, ttc) {          // أسطر داخل جدول المجموع في الفاتورة
  const c = invCharges(i).filter(x => x.amount && x.show), adj = shownAdj(i);
  return c.map(x => `<tr><td>${x.fr}${x.us ? ' (à notre charge)' : ''}</td><td class="n">${fmt(x.amount)}</td></tr>`).join('') + (adj ? `<tr><td><b>NET À PAYER</b></td><td class="n"><b>${fmt(ttc + adj)}</b></td></tr>` : '');
}
H.vinv = async id => {
  const co = await getCo();
  const i = (await A.all('SELECT i.*, COALESCE(i.party_name, p.name) pname, p.phone, p.address FROM invoices i JOIN parties p ON p.id=i.party_id WHERE i.id=?', [id]))[0];
  const ls = await A.all('SELECT l.*, p.name, p.unit, p.price_buy pb FROM invoice_lines l JOIN products p ON p.id=l.product_id WHERE invoice_id=?', [id]);
  const sg = i.is_return ? -1 : 1, ht = r2(ls.reduce((s, l) => s + Math.abs(l.qty) * l.price, 0)), rate = +i.tva || 0, disc = +i.discount || 0, net = r2(ht - disc), canc = i.status === 'cancelled', m = DT[i.type];
  // فواتير قديمة كان مبلغها يشمل TVA (قبل التعديل): نعرضها كما سُجّلت
  const oldIncl = !i.nb && rate > 0, tvAmt = oldIncl ? r2(Math.abs(i.total) - net) : r2(net * rate / 100), ttcAmt = r2(net + tvAmt);
  const profit = i.type === 'sale' ? r2(ls.reduce((s, l) => s + l.qty * (l.price - (l.cost > 0 ? l.cost : l.pb)), 0) - disc * (i.is_return ? -1 : 1)) : null;
  modal(paper({
    co, type: i.type, ret: i.is_return, cancelled: canc, num: docNo(i), disc,
    partyHtml: `${esc(i.pname)}<br>${esc(i.address || '')}<br>${esc(i.phone || '')}`,
    dateHtml: esc(dmy(i.date)), cityHtml: esc(i.city || ''),
    rowsHtml: ls.map(l => `<tr class="ln"><td class="c1"></td><td>${esc(l.name)}</td><td class="n">${num(Math.abs(l.qty))}</td><td class="n">${fmt(l.price)}</td><td class="n">${fmt(Math.abs(l.qty) * l.price * sg)}</td></tr>`).join(''),
    rateHtml: rate ? `${rate} %` : '', discHtml: '', driverHtml: esc(i.driver || ''), plateHtml: esc(i.plate || ''),
    ht: fmt(sg * ht), discv: fmt(sg * disc), net: fmt(sg * net), tv: fmt(sg * tvAmt), ttc: fmt(sg * ttcAmt), words: (i.is_return ? 'Avoir : ' : '') + frWords(ttcAmt + shownAdj(i)), extra: printCharges(i, sg * ttcAmt)
  }) + `<p class="noprint muted">${m.fin ? `المدفوع: ${money(i.paid)} — المتبقي: ${money(i.total - i.paid)}` : ''}${i.note ? ' — ملاحظة: ' + esc(i.note) : ''}${profit !== null && !canc ? ` — الربح التقريبي: <b>${money(profit)}</b>` : ''}</p>
    <div class="row noprint"><button data-fn="print">${ic('print')} طباعة</button><button data-fn="pdf" data-a="${i.type}_${docNo(i).replace('/', '-')}_${i.date}">${ic('save')} حفظ PDF</button>
    ${canc || i.status === 'converted' ? '' : `<button class="g" data-fn="editinv" data-a="${i.id}">${ic('edit')} تعديل</button>`}${!m.fin && !canc && i.status !== 'converted' ? `<button data-fn="convdoc" data-a="${i.id}">تحويل إلى فاتورة</button>` : ''}<button class="g" data-fn="close">إغلاق</button></div>`, 'paperbox');
};
H.cancelinv = async id => {
  const i = (await A.all('SELECT * FROM invoices WHERE id=?', [id]))[0], m = DT[i.type];
  if (!(await ask(`إلغاء الفاتورة رقم ${docNo(i)}؟\nتبقى مسجلة بوسم «ملغاة» (للحفاظ على الترقيم) ويُعاد المخزون.`)) || !(await guard('الإلغاء محمي بكلمة سر'))) return;
  const ls = await A.all('SELECT * FROM invoice_lines WHERE invoice_id=?', [id]);
  await A.tx([...(m.fin ? ls.map(l => ['UPDATE products SET qty=qty-? WHERE id=?', [m.stock * l.qty, l.product_id]]) : []), ["UPDATE invoices SET status='cancelled' WHERE id=?", [id]], ['DELETE FROM cash WHERE inv_id=?', [id]]]);
  log('إلغاء ' + m.label, `رقم ${docNo(i)} — ${money(i.total)}`);
  toast('تم الإلغاء'); await refresh();
};

/* ---------- المستندات: وصل تسليم، طلب شراء، عرض سعر ---------- */
let docFilter = '';
pages.docs = {
  t: 'وصل تسليم · طلب · عرض سعر', i: 'clip',
  r: async () => {
    const rows = await A.all(`SELECT i.*, COALESCE(i.party_name, p.name) pname FROM invoices i JOIN parties p ON p.id=i.party_id WHERE i.type IN ('bl','bc','devis') ${docFilter ? 'AND i.type=?' : ''} ORDER BY i.date DESC, i.id DESC`, docFilter ? [docFilter] : []);
    main(bar('docs', `<select id="dtype"><option value="">كل المستندات</option>${['bl', 'bc', 'devis'].map(k => `<option value="${k}" ${docFilter === k ? 'selected' : ''}>${DT[k].label}</option>`).join('')}</select>
      <button data-fn="newinv" data-a="bl">+ وصل تسليم</button><button data-fn="newinv" data-a="devis">+ عرض سعر</button><button data-fn="newinv" data-a="bc">+ طلب شراء</button>`) +
      tbl(['النوع', 'رقم', 'التاريخ', 'الطرف', 'المبلغ', 'الحالة', ''], rows.map(r => `<tr class="${r.status === 'converted' ? 'cancelledrow' : ''}"><td>${DT[r.type].label}</td><td>${docNo(r)}</td><td>${esc(r.date)}</td><td>${esc(r.pname)}</td><td>${money(r.total)}</td><td>${r.status === 'converted' ? '<span class="bdg green">حُوّل لفاتورة</span>' : '<span class="bdg blue">جاري</span>'}</td>
        <td class="act"><button class="ib" title="عرض / طباعة" data-fn="vinv" data-a="${r.id}">${ic('eye')}</button>${r.status === 'converted' ? '' : `<button class="ib" title="تحويل إلى فاتورة" data-fn="convdoc" data-a="${r.id}">${ic('file')}</button><button class="ib" title="تعديل" data-fn="editinv" data-a="${r.id}">${ic('edit')}</button>`}<button class="ib d" title="حذف" data-fn="deldoc" data-a="${r.id}">${ic('trash')}</button></td></tr>`).join('')));
    bindSearch();
    $('#dtype').onchange = e => { docFilter = e.target.value; pages.docs.r(); };
  }
};
H.deldoc = async id => {
  if (!(await ask('حذف هذا المستند نهائيا؟')) || !(await guard('الحذف محمي بكلمة سر'))) return;
  await A.run('DELETE FROM invoices WHERE id=?', [id]); log('حذف مستند', id); await refresh();
};
H.convdoc = async id => {
  const i = (await A.all('SELECT i.*, COALESCE(i.party_name, p.name) pname FROM invoices i JOIN parties p ON p.id=i.party_id WHERE i.id=?', [id]))[0];
  const ls = await A.all('SELECT * FROM invoice_lines WHERE invoice_id=?', [id]);
  H.close();
  await openInv(DT[i.type].party === 'customer' ? 'sale' : 'purchase', { prefill: { party: i.pname, city: i.city, driver: i.driver, plate: i.plate, note: i.note, src_doc: id, lines: ls.map(l => ({ p: l.product_id, q: l.qty, r: l.price })) } });
};

/* ---------- بيع سريع للزبون العابر ---------- */
H.quick = async () => {
  const prods = (await A.all("SELECT * FROM products WHERE kind<>'pack' ORDER BY name")), parties = await A.all("SELECT * FROM parties WHERE type='customer' AND COALESCE(sys,0)=0 ORDER BY name");
  if (!prods.length) return say('أضف منتجا من صفحة المخزون أولا');
  const co = await getCo();
  modal(`<h3>${ic('zap')} بيع سريع</h3>
    <label>اسم الزبون (اختياري)<input id="q_n" list="q_pl" placeholder="اتركه فارغا للزبون العابر" autocomplete="off"><datalist id="q_pl">${parties.map(p => `<option value="${esc(p.name)}">`).join('')}</datalist></label>
    <label>المنتج<select id="q_p"><option value="">— اختر المنتج —</option>${prods.map(p => `<option value="${p.id}">${esc(p.name)} — ${num(p.qty)} ${esc(p.unit)}</option>`).join('')}</select></label>
    <div class="row"><label style="flex:1">الكمية <span id="q_u" class="muted"></span><input id="q_q" type="number" step="any" value="1"></label><label style="flex:1">سعر الوحدة<input id="q_r" type="number" step="any"></label></div>
    <div class="qtot">المجموع: <b id="q_t">0</b> دج</div>
    <div id="q_pf" class="muted"></div>
    <div class="row"><button data-fn="qsave" data-a="0">${ic('check')} حفظ</button><button data-fn="qsave" data-a="1">${ic('print')} حفظ وعرض الفاتورة</button><button class="g" data-fn="close">إلغاء</button></div>`);
  const prod = () => prods.find(x => x.id == $('#q_p').value);
  const price = () => { const p = prod(), nm = $('#q_n').value.trim().toLowerCase(), c = parties.find(x => x.name.toLowerCase() === nm); $('#q_u').textContent = p ? '(' + p.unit + ')' : ''; $('#q_r').value = p ? (c?.price_mode === 'whole' && p.price_whole > 0 ? p.price_whole : p.price_sell) : ''; tot(); };
  const tot = () => {
    const p = prod(), q = +$('#q_q').value || 0, t = r2(q * (+$('#q_r').value || 0)), pf = $('#q_pf');
    $('#q_t').textContent = fmt(t);
    pf.style.color = '';
    if (!p) { pf.textContent = ''; return; }
    if (!(p.price_buy > 0)) { pf.textContent = 'تكلفة هذا المنتج غير معروفة، لا يمكن حساب الربح'; return; }
    const cost = r2(q * p.price_buy), gain = r2(t - cost);
    pf.textContent = `التكلفة: ${money(cost)} — الربح: ${money(gain)}${gain < 0 ? ' ⚠ خسارة' : ''}`;
    if (gain < 0) pf.style.color = 'var(--red)';
  };
  $('#q_p').onchange = price; $('#q_n').onchange = price; $('#q_q').oninput = tot; $('#q_r').oninput = tot;
  inv = { prods, parties, type: 'sale', oldLines: [] };
  price(); $('#q_q').focus();
};
H.qsave = async show => {
  if (!$('#q_p').value) return say('اختر المنتج');
  if (!(+$('#q_q').value > 0)) return say('أدخل الكمية');
  const co = await getCo(), nm = $('#q_n').value.trim() || 'زبون عابر';
  const id = await commitInvoice({ type: 'sale', ret: 0, editId: 0, name: nm, date: today(), city: '', driver: '', plate: '', rate: co.tva, discText: '', paid: r2((+$('#q_q').value || 0) * (+$('#q_r').value || 0)), note: '', lines: [{ p: $('#q_p').value, q: +$('#q_q').value || 0, r: +$('#q_r').value || 0 }] }, inv.prods, inv.parties);
  if (!id) return;
  H.close(); toast('تم البيع'); if (cur === 'sale') await refresh();
  if (+show) H.vinv(id);
};
let pst = {};
/* ---------- الوصفات ---------- */
let rst = null;
pages.recipes = {
  t: 'وصفات التركيبة', i: 'clip',
  r: async () => {
    const rows = await A.all(`SELECT r.*, p.name pname, p.unit, (SELECT COUNT(*) FROM recipe_lines WHERE recipe_id=r.id) n,
        COALESCE((SELECT SUM(l.qty*m.price_buy) FROM recipe_lines l JOIN products m ON m.id=l.product_id WHERE l.recipe_id=r.id),0) cost FROM recipes r JOIN products p ON p.id=r.product_id ORDER BY r.name`);
    for (const r of rows) r.manual = +(await getSet('rcost_' + r.id)) || 0;
    main(bar('recipes', `<button data-fn="newrec">${ic('plus')} وصفة جديدة</button>`) +
      tbl(['الوصفة', 'المنتج الناتج', 'تكفي لإنتاج', 'عدد المواد', 'تكلفة الوحدة', ''], rows.map(r => `<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.pname)}</td><td>${num(r.base_qty)} ${esc(r.unit)}</td><td>${r.n}</td><td>${money(r.manual || (r.base_qty ? r.cost / r.base_qty : 0))}</td>
        <td class="act"><button data-fn="prodrec" data-a="${r.id}">${ic('factory')} إنتاج</button><button class="ib" title="تعديل" data-fn="editrec" data-a="${r.id}">${ic('edit')}</button><button class="ib d" title="حذف" data-fn="delrec" data-a="${r.id}">${ic('trash')}</button></td></tr>`).join('')));
    bindSearch();
  }
};
H.newrec = () => recForm();
H.editrec = id => recForm(+id);
async function recForm(id) {
  const prods = await A.all('SELECT * FROM products ORDER BY name');
  const fin = prods.filter(p => p.kind === 'final'), mats = prods.filter(p => p.kind !== 'final');
  if (!fin.length || !mats.length) return say('أضف منتجا نهائيا ومادة أولية على الأقل في المخزون');
  let r = { name: '', product_id: fin[0].id, base_qty: 100 }, ls = [];
  if (id) { r = (await A.all('SELECT * FROM recipes WHERE id=?', [id]))[0]; ls = await A.all('SELECT * FROM recipe_lines WHERE recipe_id=?', [id]); }
  rst = { id, mats, fin };
  modal(`<h3>${id ? 'تعديل' : 'إنشاء'} وصفة</h3>
    <div class="row"><label style="flex:2">المنتج الناتج<select id="r_p">${fin.map(p => `<option value="${p.id}" ${p.id == r.product_id ? 'selected' : ''}>${esc(p.name)} (${esc(p.unit)})</option>`).join('')}</select></label>
    <label style="flex:1">الكمية الناتجة <span class="muted" id="r_u"></span><input id="r_b" type="number" step="any" value="${r.base_qty}"></label>
    <label style="flex:1">تكلفة الوحدة (اختياري)<input id="r_c" type="number" step="any" value="${esc(id ? await getSet('rcost_' + id) : '')}" placeholder="من المواد"></label></div>
    <p class="muted">اكتب المواد وكمياتها اللازمة لإنتاج الكمية أعلاه (مثلا: لإنتاج 100 قنطار). عند الإنتاج تكتب الكمية المطلوبة فقط وتُحسب المواد تلقائيا. استعمل نفس وحدة كل مادة في المخزون.</p>
    <table><tbody id="lines"></tbody></table><div class="row"><button type="button" class="g" data-fn="addrl">${ic('plus')} مادة</button><span id="r_tot" class="muted" style="align-self:center"></span></div>
    <div class="row"><button data-fn="saverec">${ic('check')} حفظ</button><button class="g" data-fn="close">إلغاء</button></div>`, true);
  const unit = () => { $('#r_u').textContent = '(' + (fin.find(p => p.id == $('#r_p').value)?.unit || '') + ')'; };
  $('#r_p').onchange = unit; unit();
  (ls.length ? ls : [{}]).forEach(l => H.addrl(l));
}
H.addrl = o => {
  o = o && o.nodeType ? {} : (o || {});
  const tr = document.createElement('tr');
  tr.innerHTML = `<td><select class="lp">${rst.mats.map(p => `<option value="${p.id}" ${p.id == o.product_id ? 'selected' : ''}>${esc(p.name)} (${esc(p.unit)})</option>`).join('')}</select></td><td style="width:140px"><input class="lq" type="number" step="any" value="${o.qty ?? 0}"></td><td style="width:36px"><button type="button" class="d" data-fn="rmline">×</button></td>`;
  $('#lines').appendChild(tr);
};
H.saverec = async () => {
  const base = +$('#r_b').value || 0, pid = +$('#r_p').value;
  const ls = [...document.querySelectorAll('#lines tr')].map(tr => ({ p: +tr.querySelector('.lp').value, q: +tr.querySelector('.lq').value || 0 })).filter(l => l.q > 0);
  if (base <= 0 || !ls.length) return say('اكتب الكمية الناتجة ومادة واحدة على الأقل');
  // اسم الوصفة = اسم المنتج (مع رقم إن كانت له وصفة أخرى)
  const pname = rst.fin.find(p => p.id === pid).name, used = (await A.all('SELECT name FROM recipes WHERE id<>?', [rst.id || 0])).map(x => x.name);
  let name = pname;
  for (let n = 2; used.includes(name); n++) name = pname + ' ' + n;
  const unitCost = +$('#r_c').value > 0 ? $('#r_c').value : '';
  const ops = [];
  if (rst.id) ops.push(['UPDATE recipes SET name=?, product_id=?, base_qty=? WHERE id=?', [name, pid, base, rst.id]], ['DELETE FROM recipe_lines WHERE recipe_id=?', [rst.id]]);
  else ops.push(['INSERT INTO recipes(name,product_id,base_qty) VALUES(?,?,?)', [name, pid, base]]);
  ls.forEach(l => ops.push(['INSERT INTO recipe_lines(recipe_id,product_id,qty) VALUES(?,?,?)', [rst.id || '$first', l.p, l.q]]));
  const first = await A.tx(ops); await setSet('rcost_' + (rst.id || first), unitCost); log('وصفة', name); H.close(); toast('تم حفظ الوصفة'); await refresh();
};
H.delrec = async id => {
  if (!(await ask('حذف الوصفة؟ (عمليات الإنتاج السابقة لا تتأثر)')) || !(await guard('الحذف محمي بكلمة سر'))) return;
  await A.run('DELETE FROM recipes WHERE id=?', [id]); await setSet('rcost_' + id, ''); log('حذف وصفة', id); await refresh();
};

/* ---------- الإنتاج ---------- */
pages.prod = {
  t: 'الإنتاج', i: 'factory',
  r: async () => {
    const rows = await A.all('SELECT x.*, p.name pname, p.unit FROM productions x JOIN products p ON p.id=x.product_id ORDER BY x.date DESC, x.id DESC');
    main(bar('prod', `<button data-fn="newprod">${ic('plus')} عملية إنتاج</button>`) +
      tbl(['التاريخ', 'المنتج', 'الوصفة', 'الكمية', 'المردود', 'التكلفة', 'تكلفة الوحدة', ''], rows.map(r => {
        const y = r.in_qty > 0 ? r.qty / r.in_qty * 100 : 0;
        return `<tr><td>${esc(r.date)}</td><td>${esc(r.pname)}</td><td>${esc(r.recipe_name || '')}</td><td>${num(r.qty)} ${esc(r.unit)}</td><td>${r.in_qty > 0 ? `<span class="bdg ${y >= 97 ? 'green' : y >= 92 ? 'orange' : 'red'}" title="الناتج ÷ مجموع المواد">${y.toFixed(1)}%</span>` : ''}</td><td>${money(r.cost)}</td><td>${money(r.qty ? r.cost / r.qty : 0)}</td>
          <td class="act"><button class="ib" title="المكونات" data-fn="vprod" data-a="${r.id}">${ic('eye')}</button><button class="ib d" title="حذف" data-fn="delprod" data-a="${r.id}">${ic('trash')}</button></td></tr>`;
      }).join('')) + '<p class="muted">المردود = الكمية الناتجة ÷ مجموع المواد الأولية المستعملة (بنفس الوحدة). الفرق هو الهدر.</p>');
    bindSearch();
  }
};
H.newprod = () => prodForm(0);
H.prodrec = id => prodForm(+id);
async function prodForm(recId) {
  const prods = await A.all('SELECT * FROM products ORDER BY name');
  const fin = prods.filter(p => p.kind === 'final'), raw = prods.filter(p => p.kind !== 'final');
  if (!fin.length || !raw.length) return say('أضف منتجا نهائيا ومادة أولية على الأقل في المخزون');
  const recs = await A.all('SELECT * FROM recipes ORDER BY name');
  pst = { raw, fin, recs, rl: {} };
  modal(`<h3>${ic('factory')} عملية إنتاج</h3>
    <div class="row"><label style="flex:2">الوصفة<select id="pr"><option value="0">— بدون وصفة (إدخال يدوي) —</option>${recs.map(r => `<option value="${r.id}" ${r.id === recId ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
    <label style="flex:2">المنتج النهائي<select id="pf">${fin.map(p => `<option value="${p.id}">${esc(p.name)} (${esc(p.unit)})</option>`).join('')}</select></label>
    <label style="flex:1">الكمية المنتجة <span id="pu" class="muted"></span><input id="pq" type="number" step="any" value="0"></label>
    <label style="flex:1">تكلفة الوحدة (اختياري)<input id="pc" type="number" step="any" placeholder="من المواد"></label></div>
    <div class="row"><label style="flex:1">التاريخ<input id="pd" type="date" value="${today()}"></label><label style="flex:1">تاريخ الصلاحية<input id="pe" type="date"></label></div>
    <h4 class="sec">المواد المستعملة</h4><table><tbody id="lines"></tbody></table>
    <div class="row"><button type="button" class="g" data-fn="addraw">${ic('plus')} مادة</button><span id="pinfo" class="muted" style="align-self:center"></span></div>
    <div class="row"><button data-fn="saveprod">${ic('check')} حفظ</button><button class="g" data-fn="close">إلغاء</button></div>`, true);
  const unitSh = () => { const p = fin.find(x => x.id == $('#pf').value); $('#pu').textContent = '(' + p.unit + ')'; if (p.shelf_days > 0) $('#pe').value = addDays($('#pd').value || today(), p.shelf_days); else $('#pe').value = ''; };
  $('#pf').onchange = unitSh; $('#pd').onchange = unitSh;
  const loadRec = async () => {
    const rid = +$('#pr').value;
    $('#lines').innerHTML = '';
    $('#pc').value = rid ? await getSet('rcost_' + rid) : '';
    if (!rid) { pst.rec = null; H.addraw(); unitSh(); return; }
    pst.rec = { ...recs.find(r => r.id === rid), lines: await A.all('SELECT * FROM recipe_lines WHERE recipe_id=?', [rid]) };
    $('#pf').value = pst.rec.product_id; unitSh();
    if (!(+$('#pq').value)) $('#pq').value = pst.rec.base_qty;
    pst.rec.lines.forEach(l => H.addraw({ p: l.product_id, base: l.qty })); scaleRec();
  };
  const scaleRec = () => {
    if (!pst.rec) return;
    const f = (+$('#pq').value || 0) / pst.rec.base_qty;
    document.querySelectorAll('#lines tr').forEach(tr => { if (tr.dataset.base && !tr.dataset.touched) tr.querySelector('.lq').value = num(+tr.dataset.base * f); });
    pinfo();
  };
  $('#pr').onchange = loadRec; $('#pq').oninput = () => { scaleRec(); pinfo(); }; $('#pc').oninput = () => pinfo();
  pst.pinfo = pinfo;
  unitSh();
  await loadRec();
}
function pinfo() {
  let cost = 0, inq = 0, warn = [];
  const need = {};
  document.querySelectorAll('#lines tr').forEach(tr => { const id = +tr.querySelector('.lp').value, q = +tr.querySelector('.lq').value || 0, p = pst.raw.find(x => x.id === id); cost += q * p.price_buy; if (p.kind !== 'pack') inq += q; need[id] = (need[id] || 0) + q; tr.querySelector('.st').textContent = `المخزون: ${num(p.qty)} ${p.unit}`; tr.classList.toggle('lowrow', q > p.qty); });
  const q = +$('#pq').value || 0, manual = +$('#pc').value || 0;
  if (manual > 0) cost = manual * q;
  $('#pinfo').innerHTML = `مجموع المواد: <b>${num(inq)}</b> — التكلفة: <b>${money(cost)}</b>${q > 0 ? ` — تكلفة الوحدة: <b>${money(cost / q)}</b>${manual > 0 ? ' (يدوية)' : ''}` : ''}${q > 0 && inq > 0 ? ` — المردود المتوقع: <b>${(q / inq * 100).toFixed(1)}%</b>` : ''}`;
}
H.addraw = o => {
  o = o && o.nodeType ? {} : (o || {});
  const tr = document.createElement('tr');
  if (o.base != null) tr.dataset.base = o.base;
  tr.innerHTML = `<td><select class="lp">${pst.raw.map(p => `<option value="${p.id}" ${p.id == o.p ? 'selected' : ''}>${esc(p.name)} (${esc(p.unit)})</option>`).join('')}</select></td><td style="width:140px"><input class="lq" type="number" step="any" value="0"></td><td class="st muted" style="width:170px"></td><td style="width:36px"><button type="button" class="d" data-fn="rmline">×</button></td>`;
  $('#lines').appendChild(tr);
  tr.oninput = e => { if (e.target.classList.contains('lq')) tr.dataset.touched = 1; pinfo(); };
  tr.querySelector('.lp').onchange = () => { delete tr.dataset.touched; pinfo(); };
  pinfo();
};
H.rmline = (a, t) => { t.closest('tr').remove(); if ($('#tht')) calc(); else if (pst && $('#pinfo')) pinfo(); };
H.saveprod = async () => {
  const q = +$('#pq').value || 0, pf = +$('#pf').value;
  const ls = [...document.querySelectorAll('#lines tr')].map(tr => ({ p: +tr.querySelector('.lp').value, q: +tr.querySelector('.lq').value || 0 })).filter(l => l.q > 0);
  if (q <= 0 || !ls.length) return say('أدخل الكمية المنتجة ومادة أولية واحدة على الأقل');
  const need = {};
  ls.forEach(l => { need[l.p] = (need[l.p] || 0) + l.q; });
  const shortN = Object.entries(need).filter(([id, n]) => n > pst.raw.find(r => r.id == id).qty).map(([id]) => pst.raw.find(r => r.id == id).name);
  if (shortN.length && !(await ask('الكمية المستعملة أكبر من المخزون في: ' + shortN.join('، ') + '\nمتابعة؟'))) return;
  const manual = +$('#pc').value || 0;
  const cost = r2(manual > 0 ? manual * q : ls.reduce((s, l) => s + l.q * pst.raw.find(r => r.id == l.p).price_buy, 0));
  const inq = ls.reduce((s, l) => s + (pst.raw.find(r => r.id == l.p).kind === 'pack' ? 0 : l.q), 0);
  const fp = pst.fin.find(x => x.id == pf), oldQty = Math.max(0, fp.qty || 0);
  const newCost = r2((oldQty * fp.price_buy + cost) / (oldQty + q));
  await A.tx([
    ['INSERT INTO productions(date,product_id,qty,cost,in_qty,exp,recipe_name) VALUES(?,?,?,?,?,?,?)', [$('#pd').value || today(), pf, q, cost, inq, $('#pe').value || null, pst.rec?.name || null]],
    ...ls.map(l => ['INSERT INTO production_lines(production_id,product_id,qty) VALUES(?,?,?)', ['$first', l.p, l.q]]),
    ['UPDATE products SET qty=qty+?, price_buy=? WHERE id=?', [q, newCost, pf]],
    ...ls.map(l => ['UPDATE products SET qty=qty-? WHERE id=?', [l.q, l.p]])
  ]);
  log('إنتاج', `${fp.name} ${num(q)} — تكلفة ${money(cost)}`);
  H.close(); toast('تم تسجيل الإنتاج'); await refresh();
};
H.vprod = async id => {
  const ls = await A.all('SELECT l.*, p.name, p.unit, p.price_buy FROM production_lines l JOIN products p ON p.id=l.product_id WHERE production_id=?', [id]);
  modal('<h3>المواد المستعملة</h3>' + tbl(['المادة', 'الكمية', 'تكلفة (بسعر اليوم)'], ls.map(l => `<tr><td>${esc(l.name)}</td><td>${num(l.qty)} ${esc(l.unit)}</td><td>${money(l.qty * l.price_buy)}</td></tr>`).join('')) + '<div class="row"><button class="g" data-fn="close">إغلاق</button></div>');
};
H.delprod = async id => {
  if (!(await ask('حذف عملية الإنتاج؟ سيتم عكس المخزون.')) || !(await guard('الحذف محمي بكلمة سر'))) return;
  const x = (await A.all('SELECT * FROM productions WHERE id=?', [id]))[0];
  const ls = await A.all('SELECT * FROM production_lines WHERE production_id=?', [id]);
  await A.tx([['UPDATE products SET qty=qty-? WHERE id=?', [x.qty, x.product_id]], ...ls.map(l => ['UPDATE products SET qty=qty+? WHERE id=?', [l.qty, l.product_id]]), ['DELETE FROM productions WHERE id=?', [id]]]);
  log('حذف إنتاج', `رقم ${id}`); await refresh();
};

/* ---------- التراجع عن آخر فاتورة أو دفعة (خطوة واحدة) ---------- */
const setUndo = v => setSet('undo', v ? JSON.stringify(v) : '');
H.undo = async () => {
  let u = null; try { u = JSON.parse(await getSet('undo')); } catch {}
  const none = () => say('لا توجد عملية يمكن التراجع عنها');
  if (!u) return none();
  if (u.kind === 'pay') {
    const y = (await A.all('SELECT y.*, p.name FROM payments y JOIN parties p ON p.id=y.party_id WHERE y.id=?', [u.id]))[0];
    if (!y) return none();
    if (!(await ask(`التراجع عن دفعة ${money(y.amount)} — ${y.name}؟`)) || !(await guard('التراجع محمي بكلمة سر'))) return;
    await A.run('DELETE FROM payments WHERE id=?', [u.id]);
    log('تراجع عن دفعة', `${y.name} — ${money(y.amount)}`);
  } else {
    const i = (await A.all('SELECT i.*, COALESCE(i.party_name, p.name) pname FROM invoices i JOIN parties p ON p.id=i.party_id WHERE i.id=?', [u.id]))[0];
    if (!i || i.status === 'cancelled') return none();
    const m = DT[i.type];
    if (!(await ask(`التراجع عن ${m.label} ${docNo(i)} — ${i.pname} — ${money(i.total)}؟\nتبقى مسجلة بوسم «ملغاة» ويُعاد المخزون.`)) || !(await guard('التراجع محمي بكلمة سر'))) return;
    const ls = await A.all('SELECT * FROM invoice_lines WHERE invoice_id=?', [u.id]);
    await A.tx([
      ...ls.map(l => ['UPDATE products SET qty=qty-? WHERE id=?', [m.stock * l.qty, l.product_id]]),
      // إعادة تكلفة الشراء السابقة، فقط إذا لم تتغير منذ هذه الفاتورة
      ...Object.keys(u.before || {}).map(pid => ['UPDATE products SET price_buy=? WHERE id=? AND price_buy=?', [u.before[pid], +pid, u.after[pid]]]),
      ["UPDATE invoices SET status='cancelled' WHERE id=?", [u.id]],
      ['DELETE FROM cash WHERE inv_id=?', [u.id]],
      ...(i.src_doc ? [["UPDATE invoices SET status='ok' WHERE id=?", [i.src_doc]]] : [])
    ]);
    log('تراجع عن ' + m.label, `رقم ${docNo(i)} — ${money(i.total)}`);
  }
  await setUndo(null); H.close(); toast('تم التراجع'); await refresh();
};

/* ---------- تدقيق المخزون ---------- */
async function stockAudit() {
  const ps = await A.all('SELECT * FROM products ORDER BY name');
  const mv = await A.all(`SELECT pid, COUNT(*) n, MAX(ABS(q)) m FROM (
      SELECT l.product_id pid, l.qty q FROM invoice_lines l JOIN invoices i ON i.id=l.invoice_id WHERE i.type IN ('sale','purchase') AND ${OKI}
      UNION ALL SELECT product_id, qty FROM productions UNION ALL SELECT product_id, qty FROM production_lines) GROUP BY pid`);
  const by = Object.fromEntries(mv.map(x => [x.pid, x]));
  const out = [];
  for (const p of ps) {
    const why = [], h = by[p.id];
    if (p.qty < -0.0005) why.push('كمية سالبة');
    else if (p.qty !== 0 && Math.abs(p.qty - num(p.qty)) > 1e-9) why.push('كسور غريبة (أكثر من 3 أرقام بعد الفاصلة)');
    if (h && h.n >= 3 && p.qty > 10 * h.m) why.push(`أكبر من 10 أضعاف أكبر حركة (${num(h.m)})`);
    if (p.qty > 0 && !(p.price_buy > 0)) why.push('مخزون بلا تكلفة');
    if (why.length) out.push({ p, why });
  }
  return out;
}

/* ---------- الجرد ---------- */
pages.count = {
  t: 'الجرد', i: 'cchk',
  r: async () => {
    const ps = await A.all('SELECT * FROM products ORDER BY kind DESC, name');
    const hist = await A.all('SELECT a.*, p.name, p.unit FROM stock_adj a JOIN products p ON p.id=a.product_id ORDER BY a.id DESC LIMIT 30');
    const bad = await stockAudit();
    main(bar('count', `<label class="inl">السبب <select id="c_r"><option>ضياع / فقدان</option><option>تلف</option><option>خطأ في التسجيل</option><option>زيادة</option><option>أخرى</option></select></label><button data-fn="savecount">${ic('check')} حفظ الجرد</button>`, false) +
      (bad.length ? `<div class="warnbox">⚠ تدقيق المخزون: ${bad.length} منتج يحتاج مراجعة<br>${bad.map(x => `<b>${esc(x.p.name)}</b>: ${num(x.p.qty)} ${esc(x.p.unit)} — ${x.why.join('، ')}`).join('<br>')}</div>` : '<p class="muted">✓ تدقيق المخزون: لا كميات سالبة أو غريبة.</p>') +
      '<p class="muted">اكتب الكمية الفعلية الموجودة في المخزن فقط للمنتجات التي جردتها، واترك الباقي فارغا. الفروقات تُسجَّل وتُعدّل بها الكميات.</p>' +
      tbl(['المنتج', 'كمية البرنامج', 'الكمية الفعلية', 'الفرق', 'قيمة الفرق'], ps.map(p => `<tr data-id="${p.id}" data-q="${p.qty}" data-c="${p.price_buy}"><td>${esc(p.name)}</td><td>${num(p.qty)} ${esc(p.unit)}</td><td><input class="cnt" type="number" step="any" style="width:130px"></td><td class="df"></td><td class="dv"></td></tr>`).join('')) +
      '<h4 class="sec">آخر التسويات</h4>' + tbl(['التاريخ', 'المنتج', 'الفرق', 'السبب'], hist.map(h => `<tr><td>${esc(h.date)}</td><td>${esc(h.name)}</td><td style="color:${h.diff < 0 ? '#c0392b' : '#1f7a44'}"><b>${h.diff > 0 ? '+' : ''}${num(h.diff)}</b> ${esc(h.unit)}</td><td>${esc(h.reason)}</td></tr>`).join('')));
    document.querySelectorAll('input.cnt').forEach(i => { i.oninput = () => { const tr = i.closest('tr'); if (i.value === '') { tr.querySelector('.df').textContent = ''; tr.querySelector('.dv').textContent = ''; return; } const d = r2((+i.value) - (+tr.dataset.q)); tr.querySelector('.df').innerHTML = `<b style="color:${d < 0 ? '#c0392b' : d > 0 ? '#1f7a44' : '#667'}">${d > 0 ? '+' : ''}${num(d)}</b>`; tr.querySelector('.dv').textContent = money(d * (+tr.dataset.c)); }; });
  }
};
H.savecount = async () => {
  const ch = [...document.querySelectorAll('#main tr[data-id]')].map(tr => ({ id: +tr.dataset.id, d: r2((+tr.querySelector('.cnt').value) - (+tr.dataset.q)), has: tr.querySelector('.cnt').value !== '' })).filter(x => x.has && Math.abs(x.d) > 0.0005);
  if (!ch.length) return say('لا توجد فروقات لتسجيلها');
  if (!(await ask(`تسجيل ${ch.length} تسوية جرد وتعديل المخزون؟`)) || !(await guard('الجرد محمي بكلمة سر'))) return;
  const why = $('#c_r').value;
  await A.tx(ch.flatMap(x => [['INSERT INTO stock_adj(date,product_id,diff,reason) VALUES(?,?,?,?)', [today(), x.id, x.d, why]], ['UPDATE products SET qty=qty+? WHERE id=?', [x.d, x.id]]]));
  log('جرد', `${ch.length} تسوية — ${why}`); toast('تم الجرد'); await refresh();
};

/* ---------- الصلاحية والدفعات ---------- */
async function getLots() {
  const ps = Object.fromEntries((await A.all('SELECT * FROM products')).map(p => [p.id, p]));
  const bought = await A.all(`SELECT l.product_id pid, l.lot, l.exp, l.qty, i.date, 'شراء' src FROM invoice_lines l JOIN invoices i ON i.id=l.invoice_id WHERE i.type='purchase' AND i.is_return=0 AND ${OKI} AND l.exp IS NOT NULL AND l.exp<>''`);
  const made = await A.all("SELECT product_id pid, recipe_name lot, exp, qty, date, 'إنتاج' src FROM productions WHERE exp IS NOT NULL AND exp<>''");
  const by = {}; [...bought, ...made].forEach(l => (by[l.pid] ||= []).push(l));
  const out = [];
  for (const pid in by) {
    let s = Math.max(0, ps[pid].qty);                       // الأحدث يُفترض أنه ما زال في المخزن (FIFO)
    by[pid].sort((a, b) => a.date < b.date ? 1 : -1).forEach(l => { const rem = Math.min(l.qty, s); s -= rem; out.push({ ...l, rem, p: ps[pid], left: daysBetween(today(), l.exp) }); });
  }
  return out.sort((a, b) => a.exp < b.exp ? -1 : 1);
}
let lotsAll = false;
pages.lots = {
  t: 'الصلاحية والدفعات', i: 'layers',
  r: async () => {
    const lots = (await getLots()).filter(l => lotsAll || l.rem > 0);
    main(bar('lots', `<label class="inl"><input type="checkbox" id="l_all" ${lotsAll ? 'checked' : ''}> عرض الدفعات المنتهية الكمية</label>`) +
      '<p class="muted">تُسجَّل الصلاحية عند الشراء (حقل تاريخ الصلاحية في سطر الفاتورة) وعند الإنتاج (تلقائيا من «مدة الصلاحية» في بطاقة المنتج). الكمية المتبقية تقديرية: نفترض أن الأقدم يُباع أولا.</p>' +
      tbl(['المنتج', 'الدفعة', 'المصدر', 'تاريخ الدخول', 'تاريخ الصلاحية', 'المتبقي للانتهاء', 'الكمية المتبقية'], lots.map(l => `<tr class="${l.rem > 0 && l.left < 0 ? 'warnrow' : ''}"><td>${esc(l.p.name)}</td><td>${esc(l.lot || '')}</td><td>${l.src}</td><td>${esc(l.date)}</td><td>${esc(l.exp)}</td><td>${l.rem > 0 ? `<span class="bdg ${l.left < 0 ? 'red' : l.left <= 30 ? 'orange' : 'green'}">${l.left < 0 ? 'منتهية منذ ' + (-l.left) + ' يوم' : l.left + ' يوم'}</span>` : '—'}</td><td>${num(l.rem)} ${esc(l.p.unit)}</td></tr>`).join('')));
    bindSearch(); $('#l_all').onchange = e => { lotsAll = e.target.checked; pages.lots.r(); };
  }
};

/* ---------- التوريد وتتبع الأسعار ---------- */
const plan = { win: 30, cover: 15, pid: 0 };
pages.plan = {
  t: 'التوريد والأسعار', i: 'tag',
  r: async () => {
    const since = addDays(today(), -plan.win);
    const used = {};
    (await A.all('SELECT pl.product_id pid, SUM(pl.qty) s FROM production_lines pl JOIN productions x ON x.id=pl.production_id WHERE x.date>=? GROUP BY pl.product_id', [since])).forEach(x => { used[x.pid] = (used[x.pid] || 0) + x.s; });
    (await A.all(`SELECT l.product_id pid, SUM(l.qty) s FROM invoice_lines l JOIN invoices i ON i.id=l.invoice_id WHERE i.type='sale' AND ${OKI} AND i.date>=? GROUP BY l.product_id`, [since])).forEach(x => { used[x.pid] = (used[x.pid] || 0) + x.s; });
    const ps = (await A.all("SELECT * FROM products WHERE kind<>'final' ORDER BY name"));
    const rows = ps.map(p => { const u = used[p.id] || 0, pd = u / plan.win, left = pd > 0 ? p.qty / pd : null, need = Math.max(0, pd * plan.cover - p.qty); return { p, u, pd, left, need }; }).sort((a, b) => (a.left ?? 1e9) - (b.left ?? 1e9));
    const allp = await A.all('SELECT * FROM products ORDER BY name');
    if (!plan.pid && allp.length) plan.pid = allp.find(p => p.kind === 'raw')?.id || allp[0].id;
    const hist = plan.pid ? await A.all(`SELECT i.date, COALESCE(i.party_name, pp.name) who, l.qty, l.price FROM invoice_lines l JOIN invoices i ON i.id=l.invoice_id JOIN parties pp ON pp.id=i.party_id WHERE l.product_id=? AND i.type='purchase' AND i.is_return=0 AND ${OKI} ORDER BY i.date, i.id`, [plan.pid]) : [];
    const sp = allp.find(p => p.id == plan.pid);
    const lastBy = {}; hist.forEach(h => { lastBy[h.who] = h; });
    const prices = hist.map(h => h.price), avg = hist.length ? hist.reduce((s, h) => s + h.price * h.qty, 0) / hist.reduce((s, h) => s + h.qty, 0) : 0;
    main(bar('plan', '', false) +
      `<h4 class="sec">${ic('cart')} واش نشري؟ — حسب الاستهلاك الفعلي</h4><div class="row" style="margin:0 0 8px"><label class="inl">متوسط الاستهلاك لآخر <input id="p_w" type="number" value="${plan.win}" style="width:70px"> يوم</label><label class="inl">أريد مخزونا يكفي <input id="p_c" type="number" value="${plan.cover}" style="width:70px"> يوم</label></div>` +
      tbl(['المادة', 'المخزون', `استهلاك ${plan.win} يوم`, 'المعدل اليومي', 'تكفي لـ', 'الكمية المقترح شراؤها'], rows.map(r => `<tr class="${r.left !== null && r.left < 7 ? 'warnrow' : ''}"><td>${esc(r.p.name)}</td><td>${num(r.p.qty)} ${esc(r.p.unit)}</td><td>${num(r.u)}</td><td>${num(r.pd)}</td><td>${r.left === null ? '<span class="muted">لا استهلاك</span>' : `<span class="bdg ${r.left < 7 ? 'red' : r.left < 15 ? 'orange' : 'green'}">${Math.round(r.left)} يوم</span>`}</td><td><b>${r.need > 0 ? num(Math.ceil(r.need * 10) / 10) + ' ' + esc(r.p.unit) : '—'}</b></td></tr>`).join('')) +
      `<h4 class="sec">${ic('chart')} تتبع أسعار الشراء</h4><div class="row" style="margin:0 0 8px"><label class="inl">المادة <select id="p_p">${allp.map(p => `<option value="${p.id}" ${p.id == plan.pid ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label></div>` +
      (hist.length ? `<div class="kpis">${kpi('آخر سعر', money(prices[prices.length - 1]), 'tag')}${kpi('أقل سعر', money(Math.min(...prices)), 'down', 'green')}${kpi('أعلى سعر', money(Math.max(...prices)), 'chart', 'red')}${kpi('المتوسط المرجّح', money(avg), 'scale')}</div><div class="card chartcard">${lineChart(hist.map(h => dmy(h.date).slice(0, 5)), prices)}</div>` +
        tbl(['التاريخ', 'المورد', 'الكمية', 'السعر'], [...hist].reverse().map(h => `<tr><td>${esc(h.date)}</td><td>${esc(h.who)}</td><td>${num(h.qty)} ${esc(sp?.unit)}</td><td>${money(h.price)}</td></tr>`).join('')) +
        '<h4 class="sec">آخر سعر لدى كل مورد</h4>' + tbl(['المورد', 'آخر سعر', 'التاريخ'], Object.entries(lastBy).sort((a, b) => a[1].price - b[1].price).map(([w, h]) => `<tr><td>${esc(w)}</td><td>${money(h.price)}</td><td>${esc(h.date)}</td></tr>`).join('')) : '<p class="muted">لا توجد مشتريات مسجلة لهذه المادة.</p>'));
    bindSearch();
    $('#p_w').onchange = e => { plan.win = Math.max(1, +e.target.value || 30); pages.plan.r(); };
    $('#p_c').onchange = e => { plan.cover = Math.max(1, +e.target.value || 15); pages.plan.r(); };
    $('#p_p').onchange = e => { plan.pid = +e.target.value; pages.plan.r(); };
  }
};

/* ---------- وصل الوزن ---------- */
pages.weigh = {
  t: 'وصل الوزن', i: 'scale',
  r: async () => {
    const rows = await A.all('SELECT w.*, p.name pname, p.unit FROM weighings w LEFT JOIN products p ON p.id=w.product_id ORDER BY w.date DESC, w.id DESC');
    main(bar('weigh', `<button data-fn="newweigh">${ic('plus')} وصل جديد</button>`) +
      tbl(['رقم', 'التاريخ', 'النوع', 'الطرف', 'المنتج', 'الشاحنة', 'قائم / فارغ (كغ)', 'الصافي (كغ)', 'الكمية', ''], rows.map(r => `<tr><td>${r.id}</td><td>${esc(r.date)}</td><td>${r.dir === 'in' ? 'استلام' : 'تسليم'}</td><td>${esc(r.party_name)}</td><td>${esc(r.pname)}</td><td>${esc(r.plate)}${r.driver ? ' — ' + esc(r.driver) : ''}</td><td>${num(r.gross)} / ${num(r.tare)}</td><td><b>${num(r.net)}</b></td><td>${num(r.qty)} ${esc(r.unit)}</td>
        <td class="act"><button class="ib" title="طباعة الوصل" data-fn="vweigh" data-a="${r.id}">${ic('print')}</button><button class="ib" title="إنشاء فاتورة" data-fn="weighinv" data-a="${r.id}">${ic('file')}</button><button class="ib d" title="حذف" data-fn="delweigh" data-a="${r.id}">${ic('trash')}</button></td></tr>`).join('')));
    bindSearch();
  }
};
H.newweigh = async () => {
  const ps = await A.all("SELECT * FROM products WHERE kind<>'pack' ORDER BY name"), pa = await A.all('SELECT name FROM parties WHERE COALESCE(sys,0)=0 ORDER BY name');
  if (!ps.length) return say('أضف منتجا أولا');
  modal(`<h3>${ic('scale')} وصل وزن جديد</h3>
    <div class="row"><label style="flex:1">التاريخ<input id="w_d" type="date" value="${today()}"></label><label style="flex:1">النوع<select id="w_t"><option value="in">استلام مواد (شراء)</option><option value="out">تسليم بضاعة (بيع)</option></select></label></div>
    <div class="row"><label style="flex:1">الطرف<input id="w_n" list="w_pl" autocomplete="off"><datalist id="w_pl">${pa.map(p => `<option value="${esc(p.name)}">`).join('')}</datalist></label><label style="flex:1">المنتج<select id="w_p">${ps.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label></div>
    <div class="row"><label style="flex:1">رقم الشاحنة<input id="w_pl2"></label><label style="flex:1">السائق<input id="w_dr"></label></div>
    <div class="row"><label style="flex:1">الوزن القائم (محمّلة) كغ<input id="w_g" type="number" step="any"></label><label style="flex:1">وزن الشاحنة فارغة كغ<input id="w_tr" type="number" step="any"></label></div>
    <div class="qtot">الصافي: <b id="w_net">0</b> كغ — الكمية بوحدة المنتج: <input id="w_q" type="number" step="any" style="width:120px"> <span id="w_u"></span></div>
    <div class="row"><button data-fn="saveweigh">${ic('check')} حفظ</button><button class="g" data-fn="close">إلغاء</button></div>`);
  const calcW = () => { const net = r2((+$('#w_g').value || 0) - (+$('#w_tr').value || 0)), p = ps.find(x => x.id == $('#w_p').value); $('#w_net').textContent = num(net); $('#w_u').textContent = p.unit; if (UNIT_F[p.unit]) $('#w_q').value = num(net / UNIT_F[p.unit]); };
  ['w_g', 'w_tr'].forEach(i => { $('#' + i).oninput = calcW; }); $('#w_p').onchange = calcW; calcW();
};
H.saveweigh = async () => {
  const g = +$('#w_g').value || 0, t = +$('#w_tr').value || 0, net = r2(g - t);
  if (g <= 0 || net <= 0) return say('تحقق من الأوزان (القائم أكبر من الفارغ)');
  await A.run('INSERT INTO weighings(date,dir,party_name,product_id,plate,driver,gross,tare,net,qty) VALUES(?,?,?,?,?,?,?,?,?,?)', [$('#w_d').value, $('#w_t').value, $('#w_n').value.trim(), +$('#w_p').value, $('#w_pl2').value.trim(), $('#w_dr').value.trim(), g, t, net, +$('#w_q').value || 0]);
  H.close(); toast('تم حفظ الوصل'); await refresh();
};
H.vweigh = async id => {
  const w = (await A.all('SELECT w.*, p.name pname, p.unit FROM weighings w LEFT JOIN products p ON p.id=w.product_id WHERE w.id=?', [id]))[0], co = await getCo();
  modal(`<div class="paper">${paperHead(co)}<div class="p-title">BON DE PESÉE N° ${w.id}</div><div class="p-meta"><span>LE : ${esc(dmy(w.date))}</span><span>${w.dir === 'in' ? 'RÉCEPTION' : 'LIVRAISON'}</span></div>
    <table class="p-tot slipt wide"><tr><td>${w.dir === 'in' ? 'Fournisseur' : 'Client'}</td><td>${esc(w.party_name)}</td></tr><tr><td>Produit</td><td>${esc(w.pname)}</td></tr><tr><td>Camion / Chauffeur</td><td>${esc(w.plate)} ${esc(w.driver)}</td></tr>
    <tr><td>Poids brut (kg)</td><td class="n">${fmt(w.gross)}</td></tr><tr><td>Tare (kg)</td><td class="n">${fmt(w.tare)}</td></tr><tr><td><b>Poids net (kg)</b></td><td class="n"><b>${fmt(w.net)}</b></td></tr><tr><td>Quantité</td><td class="n">${num(w.qty)} ${esc(w.unit)}</td></tr></table><div class="p-sign">Signature</div></div>
    <div class="row noprint"><button data-fn="print">${ic('print')} طباعة</button><button data-fn="pdf" data-a="pesee_${w.id}_${w.date}">${ic('save')} PDF</button><button class="g" data-fn="close">إغلاق</button></div>`, 'paperbox');
};
H.weighinv = async id => {
  const w = (await A.all('SELECT * FROM weighings WHERE id=?', [id]))[0];
  await openInv(w.dir === 'in' ? 'purchase' : 'sale', { prefill: { party: w.party_name, driver: w.driver, plate: w.plate, lines: [{ p: w.product_id, q: w.qty || 1 }] } });
};
H.delweigh = async id => { if (!(await ask('حذف الوصل؟')) || !(await guard('الحذف محمي بكلمة سر'))) return; await A.run('DELETE FROM weighings WHERE id=?', [id]); await refresh(); };
/* ---------- الشيكات ---------- */
let chqFilter = 'pending';
const CHQ = { pending: ['بانتظار الاستحقاق', 'blue'], cashed: ['محصّل / مدفوع', 'green'], bounced: ['مرتجع (بدون رصيد)', 'red'] };
pages.cheques = {
  t: 'الشيكات', i: 'cheque',
  r: async () => {
    const all = await A.all('SELECT c.*, COALESCE(p.name, c.party_name) who FROM cheques c LEFT JOIN parties p ON p.id=c.party_id ORDER BY c.due, c.id');
    const rows = all.filter(c => !chqFilter || c.status === chqFilter);
    const sum = (d, s = 'pending') => all.filter(c => c.dir === d && c.status === s).reduce((a, c) => a + c.amount, 0);
    const soon = all.filter(c => c.status === 'pending' && c.due <= addDays(today(), 7)).length;
    main(bar('cheques', `<select id="c_f">${[['', 'الكل'], ['pending', 'بانتظار الاستحقاق'], ['cashed', 'المحصّلة'], ['bounced', 'المرتجعة']].map(([k, v]) => `<option value="${k}" ${chqFilter === k ? 'selected' : ''}>${v}</option>`).join('')}</select><button data-fn="newchq">${ic('plus')} شيك جديد</button>`) +
      `<div class="kpis">${kpi('شيكات مستلمة بانتظار التحصيل', money(sum('in')), 'down', 'green')}${kpi('شيكات مدفوعة بانتظار الصرف', money(sum('out')), 'cheque', 'red')}${kpi('تستحق خلال 7 أيام', soon, 'bell', soon ? 'red' : '')}</div>` +
      tbl(['النوع', 'رقم الشيك', 'الطرف', 'البنك', 'المبلغ', 'الاستحقاق', 'الحالة', ''], rows.map(c => {
        const left = daysBetween(today(), c.due);
        return `<tr class="${c.status === 'pending' && left <= 0 ? 'warnrow' : ''}"><td>${c.dir === 'in' ? 'مستلم' : 'مدفوع'}</td><td>${esc(c.number)}</td><td>${esc(c.who)}</td><td>${esc(c.bank)}</td><td>${money(c.amount)}</td><td>${esc(c.due)} ${c.status === 'pending' ? `<span class="bdg ${left < 0 ? 'red' : left <= 7 ? 'orange' : 'blue'}">${left < 0 ? 'متأخر ' + (-left) : left} يوم</span>` : ''}</td><td><span class="bdg ${CHQ[c.status][1]}">${CHQ[c.status][0]}</span></td>
          <td class="act">${c.status === 'pending' ? `<button class="ib" title="تحصيل / صرف" data-fn="chqcash" data-a="${c.id}">${ic('check')}</button><button class="ib d" title="مرتجع" data-fn="chqbounce" data-a="${c.id}">${ic('undo')}</button>` : ''}<button class="ib" title="تعديل" data-fn="editchq" data-a="${c.id}">${ic('edit')}</button><button class="ib d" title="حذف" data-fn="delchq" data-a="${c.id}">${ic('trash')}</button></td></tr>`;
      }).join('')));
    bindSearch(); $('#c_f').onchange = e => { chqFilter = e.target.value; pages.cheques.r(); };
    cache.chq = all;
  }
};
async function chqForm(c) {
  const pa = await A.all('SELECT * FROM parties WHERE COALESCE(sys,0)=0 ORDER BY name');
  modal(`<h3>${c ? 'تعديل' : 'تسجيل'} شيك</h3><div class="row"><label style="flex:1">النوع<select id="q_d"><option value="in" ${c?.dir === 'in' ? 'selected' : ''}>شيك مستلم من زبون</option><option value="out" ${c?.dir === 'out' ? 'selected' : ''}>شيك مدفوع لمورد</option></select></label>
    <label style="flex:1">الطرف<input id="q_n" list="q_pl" autocomplete="off" value="${esc(c ? (c.party_id ? pa.find(p => p.id == c.party_id)?.name : c.party_name) : '')}"><datalist id="q_pl">${pa.map(p => `<option value="${esc(p.name)}">`).join('')}</datalist></label></div>
    <div class="row"><label style="flex:1">رقم الشيك<input id="q_no" value="${esc(c?.number || '')}"></label><label style="flex:1">البنك<input id="q_b" value="${esc(c?.bank || '')}"></label></div>
    <div class="row"><label style="flex:1">المبلغ<input id="q_a" type="number" step="any" value="${c?.amount ?? 0}"></label><label style="flex:1">تاريخ الاستحقاق<input id="q_due" type="date" value="${c?.due || today()}"></label></div>
    <label>ملاحظة<input id="q_nt" value="${esc(c?.note || '')}"></label><div class="row"><button data-fn="savechq" data-a="${c?.id || 0}">${ic('check')} حفظ</button><button class="g" data-fn="close">إلغاء</button></div>`);
}
H.newchq = () => chqForm(null);
H.editchq = id => chqForm(cache.chq.find(x => x.id == id));
H.savechq = async id => {
  const nm = $('#q_n').value.trim(), amt = +$('#q_a').value || 0;
  if (!nm || amt <= 0) return say('اكتب اسم الطرف والمبلغ');
  const p = (await A.all('SELECT id FROM parties WHERE lower(name)=lower(?) AND COALESCE(sys,0)=0', [nm]))[0];
  const v = [$('#q_d').value, p?.id || null, p ? null : nm, $('#q_no').value.trim(), $('#q_b').value.trim(), amt, $('#q_due').value, $('#q_nt').value];
  if (+id) await A.run('UPDATE cheques SET dir=?, party_id=?, party_name=?, number=?, bank=?, amount=?, due=?, note=? WHERE id=?', [...v, id]);
  else await A.run('INSERT INTO cheques(dir,party_id,party_name,number,bank,amount,due,note) VALUES(?,?,?,?,?,?,?,?)', v);
  H.close(); await refresh();
};
H.chqcash = async id => {
  const c = cache.chq.find(x => x.id == id);
  if (!(await ask(`${c.dir === 'in' ? 'تأكيد تحصيل' : 'تأكيد صرف'} الشيك رقم ${c.number} بمبلغ ${money(c.amount)}؟\n${c.party_id ? 'سيُسجَّل تلقائيا كدفعة في حساب الطرف.' : ''}`))) return;
  await A.tx([["UPDATE cheques SET status='cashed' WHERE id=?", [id]], ...(c.party_id ? [['INSERT INTO payments(party_id,date,amount,note,cycle) VALUES(?,?,?,?,(SELECT cycle FROM parties WHERE id=?))', [c.party_id, today(), c.amount, 'شيك رقم ' + c.number, c.party_id]]] : [])]);
  await setUndo(null);
  log('شيك', `${c.dir === 'in' ? 'تحصيل' : 'صرف'} ${c.number} — ${money(c.amount)}`); await refresh();
};
H.chqbounce = async id => { if (!(await ask('تسجيل الشيك كمرتجع (بدون رصيد)؟'))) return; await A.run("UPDATE cheques SET status='bounced' WHERE id=?", [id]); log('شيك مرتجع', id); await refresh(); };
H.delchq = async id => { if (!(await ask('حذف الشيك؟')) || !(await guard('الحذف محمي بكلمة سر'))) return; await A.run('DELETE FROM cheques WHERE id=?', [id]); await refresh(); };

/* ---------- إقفال اليوم ---------- */
let closeDate = today();
async function cashFlow(from, to) {      // حركة الصندوق بين تاريخين (شاملتين)
  const f = { sale: 0, purch: 0 };
  f.sale = (await A.all(`SELECT SUM(paid) v FROM invoices WHERE type='sale' AND ${OK} AND date>=? AND date<=?`, [from, to]))[0].v || 0;
  f.purch = (await A.all(`SELECT SUM(paid) v FROM invoices WHERE type='purchase' AND ${OK} AND date>=? AND date<=?`, [from, to]))[0].v || 0;
  f.custPay = (await A.all("SELECT SUM(y.amount) v FROM payments y JOIN parties p ON p.id=y.party_id WHERE p.type='customer' AND y.date>=? AND y.date<=?", [from, to]))[0].v || 0;
  f.suppPay = (await A.all("SELECT SUM(y.amount) v FROM payments y JOIN parties p ON p.id=y.party_id WHERE p.type='supplier' AND y.date>=? AND y.date<=?", [from, to]))[0].v || 0;
  f.income = (await A.all("SELECT SUM(amount) v FROM cash WHERE kind='income' AND date>=? AND date<=?", [from, to]))[0].v || 0;
  f.expense = (await A.all("SELECT SUM(amount) v FROM cash WHERE kind='expense' AND date>=? AND date<=?", [from, to]))[0].v || 0;
  f.adv = (await A.all("SELECT SUM(amount) v FROM cash WHERE kind='adv' AND date>=? AND date<=?", [from, to]))[0].v || 0;
  f.wages = (await A.all('SELECT SUM(amount) v FROM emp_ops WHERE date>=? AND date<=?', [from, to]))[0].v || 0;
  f.in = f.sale + f.custPay + f.income; f.out = f.purch + f.suppPay + f.expense + f.wages + f.adv; f.net = f.in - f.out;
  return f;
}
pages.closing = {
  t: 'إقفال اليوم', i: 'cal',
  r: async () => {
    const d = closeDate, f = await cashFlow(d, d), o = await cashFlow('0000-01-01', addDays(d, -1));
    const st = (await A.all(`SELECT COUNT(*) n, SUM(total) t, SUM(total-paid) c FROM invoices WHERE type='sale' AND ${OK} AND date=?`, [d]))[0];
    const co = await getCo();
    const row = (l, v, cl = '') => `<tr class="${cl}"><td>${l}</td><td class="n">${fmt(v)}</td></tr>`;
    main(bar('closing', `<input id="cl_d" type="date" value="${d}"><button data-fn="print">${ic('print')} طباعة</button><button class="g" data-fn="pdf" data-a="cloture_${d}">${ic('save')} PDF</button>`, false) +
      `<div class="paper rep">${paperHead(co)}<div class="p-title">CLÔTURE DE CAISSE — ${esc(dmy(d))}</div>
      <table class="p-tot slipt wide"><tr class="h"><td colspan="2"><b>الرصيد الافتتاحي (بداية اليوم)</b></td></tr>${row('رصيد الصندوق في بداية اليوم', o.net)}
      <tr class="h"><td colspan="2"><b>المقبوضات</b></td></tr>${row('مبيعات نقدية (المدفوع في فواتير اليوم)', f.sale)}${row('دفعات الزبائن', f.custPay)}${row('إيرادات أخرى', f.income)}${row('مجموع المقبوضات', f.in, 'sum')}
      <tr class="h"><td colspan="2"><b>المدفوعات</b></td></tr>${row('مشتريات مدفوعة', f.purch)}${row('دفعات الموردين', f.suppPay)}${row('مصاريف', f.expense)}${row('أجور وسلف العمال', f.wages)}${f.adv ? row('شحن وتفريغ على الغير', f.adv) : ''}${row('مجموع المدفوعات', f.out, 'sum')}
      ${row('<b>الرصيد النظري للصندوق (نهاية اليوم)</b>', o.net + f.net, 'sum total')}</table>
      <p class="rc">مبيعات اليوم: ${st.n || 0} فاتورة — ${fmt(st.t || 0)} دج، منها بالدين: ${fmt(st.c || 0)} دج</p>
      <p class="rc noprint">النقد الفعلي في الصندوق: <input id="cl_real" type="number" step="any" style="width:140px"> الفرق: <b id="cl_diff"></b></p>
      <div class="p-bottom"><div>توقيع المسؤول: ______________</div><div>التاريخ: ${esc(dmy(today()))}</div></div></div>`);
    $('#cl_d').onchange = e => { closeDate = e.target.value || today(); pages.closing.r(); };
    $('#cl_real').oninput = e => { const x = r2((+e.target.value || 0) - (o.net + f.net)); $('#cl_diff').innerHTML = e.target.value === '' ? '' : `<span style="color:${Math.abs(x) < 0.5 ? '#1f7a44' : '#c0392b'}">${x > 0 ? '+' : ''}${fmt(x)} دج</span>`; };
  }
};

/* ---------- الملاحظات والتذكيرات ---------- */
pages.notes = {
  t: 'ملاحظات وتذكيرات', i: 'notes',
  r: async () => {
    const rows = await A.all("SELECT * FROM notes ORDER BY done, CASE WHEN due IS NULL OR due='' THEN '9999' ELSE due END, id DESC");
    cache.notes = rows;
    main(bar('notes', `<button data-fn="newnote">${ic('plus')} ملاحظة</button>`) +
      tbl(['', 'الملاحظة', 'الموعد', ''], rows.map(n => `<tr class="${n.done ? 'cancelledrow' : (n.due && n.due <= today() ? 'warnrow' : '')}"><td style="width:40px"><input type="checkbox" ${n.done ? 'checked' : ''} data-fn="togglenote" data-a="${n.id}"></td><td>${esc(n.text)}</td><td>${esc(n.due || '')} ${n.due && !n.done ? `<span class="bdg ${n.due < today() ? 'red' : n.due === today() ? 'orange' : 'blue'}">${n.due < today() ? 'متأخر' : n.due === today() ? 'اليوم' : daysBetween(today(), n.due) + ' يوم'}</span>` : ''}</td>
        <td class="act"><button class="ib" data-fn="editnote" data-a="${n.id}">${ic('edit')}</button><button class="ib d" data-fn="delnote" data-a="${n.id}">${ic('trash')}</button></td></tr>`).join('')));
    bindSearch();
  }
};
const noteForm = n => form(n ? 'تعديل ملاحظة' : 'ملاحظة جديدة', [{ k: 'text', l: 'النص', t: 'textarea' }, { k: 'due', l: 'تذكير بتاريخ (اختياري)', t: 'date' }], n || {}, async o => {
  if (!o.text.trim()) throw new Error('اكتب نص الملاحظة');
  if (n) await A.run('UPDATE notes SET text=?, due=? WHERE id=?', [o.text, o.due || null, n.id]); else await A.run('INSERT INTO notes(text,due) VALUES(?,?)', [o.text, o.due || null]);
  await refresh(); refreshBadge();
});
H.newnote = () => noteForm(null); H.editnote = id => noteForm(cache.notes.find(x => x.id == id));
H.togglenote = async (id, el) => { await A.run('UPDATE notes SET done=? WHERE id=?', [el.checked ? 1 : 0, id]); await refresh(); refreshBadge(); };
H.delnote = async id => { if (!(await ask('حذف الملاحظة؟'))) return; await A.run('DELETE FROM notes WHERE id=?', [id]); await refresh(); refreshBadge(); };

/* ---------- سجل العمليات ---------- */
pages.audit = {
  t: 'سجل العمليات', i: 'list',
  r: async () => {
    const rows = await A.all('SELECT * FROM audit ORDER BY id DESC LIMIT 500');
    main(bar('audit') + '<p class="muted">آخر 500 عملية مهمة (إنشاء/تعديل/إلغاء/حذف/نسخ/استرجاع...).</p>' + tbl(['الوقت', 'العملية', 'التفاصيل'], rows.map(r => `<tr><td>${esc(new Date(r.ts).toLocaleString('fr-FR'))}</td><td>${esc(r.action)}</td><td>${esc(r.detail)}</td></tr>`).join('')));
    bindSearch();
  }
};

/* ---------- استيراد من Excel (CSV) ---------- */
function parseCsv(text) {
  const first = text.split(/\r?\n/)[0], delim = [';', ',', '\t'].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(x => x.trim() !== '')) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell); if (row.some(x => x.trim() !== '')) rows.push(row);
  return rows;
}
const SYN = { name: ['name', 'nom', 'الاسم', 'اسم', 'المنتج', 'اسم المنتج', 'الزبون', 'المورد', 'designation', 'désignation'], phone: ['phone', 'tel', 'téléphone', 'telephone', 'الهاتف', 'هاتف', 'رقم الهاتف'], address: ['address', 'adresse', 'العنوان'], init_balance: ['balance', 'solde', 'رصيد', 'الرصيد', 'رصيد سابق', 'دين'], unit: ['unit', 'unité', 'unite', 'الوحدة', 'وحدة'], kind: ['kind', 'type', 'النوع'], price_buy: ['price_buy', 'prix achat', 'سعر الشراء', 'التكلفة'], price_sell: ['price_sell', 'prix vente', 'prix', 'سعر البيع', 'سعر'], qty: ['qty', 'quantité', 'quantite', 'الكمية', 'كمية', 'stock'], min_qty: ['min', 'min_qty', 'حد التنبيه'] };
const IMP = { customers: { l: 'الزبائن', f: ['name', 'phone', 'address', 'init_balance'] }, suppliers: { l: 'الموردون', f: ['name', 'phone', 'address', 'init_balance'] }, products: { l: 'المنتجات (المخزون)', f: ['name', 'kind', 'unit', 'price_buy', 'price_sell', 'qty', 'min_qty'] } };
const FN = { name: 'الاسم', phone: 'الهاتف', address: 'العنوان', init_balance: 'الرصيد السابق', unit: 'الوحدة', kind: 'النوع', price_buy: 'سعر الشراء', price_sell: 'سعر البيع', qty: 'الكمية', min_qty: 'حد التنبيه' };
let imp = { ent: 'customers', data: null };
pages.import = {
  t: 'استيراد من Excel', i: 'imp',
  r: async () => {
    const d = imp.data, E = IMP[imp.ent];
    let map = [];
    if (d) { const hd = d.rows[0].map(h => h.trim().toLowerCase()); map = hd.map(h => E.f.find(f => SYN[f].includes(h)) || null); }
    main(bar('import', '', false) + `<div class="card"><p class="muted">1) احفظ جدول Excel بصيغة CSV (ملف ← حفظ باسم ← CSV). 2) السطر الأول عناوين الأعمدة (الاسم، الهاتف...). 3) اختر النوع والملف ثم راجع المعاينة واضغط استيراد. الأسماء الموجودة مسبقا لا تُكرَّر. يُفضّل عمل نسخة احتياطية قبل الاستيراد.</p>
      <div class="row"><label style="flex:1">نوع البيانات<select id="i_e">${Object.entries(IMP).map(([k, v]) => `<option value="${k}" ${k === imp.ent ? 'selected' : ''}>${v.l}</option>`).join('')}</select></label>
      <button data-fn="impfile" style="align-self:end">${ic('imp')} اختيار ملف CSV</button><button class="g" data-fn="imptpl" style="align-self:end">${ic('down')} تحميل نموذج فارغ</button></div></div>` +
      (d ? `<div class="card"><p><b>${esc(d.name)}</b> — ${d.rows.length - 1} سطر. الأعمدة المعروفة: ${map.map((m, i) => m ? `<span class="bdg green">${esc(d.rows[0][i])} ← ${FN[m]}</span>` : `<span class="bdg orange">${esc(d.rows[0][i])} (متجاهل)</span>`).join(' ')}</p>` +
        (map.includes('name') ? tbl(d.rows[0].map(String), d.rows.slice(1, 9).map(r => `<tr>${d.rows[0].map((_, i) => `<td>${esc(r[i])}</td>`).join('')}</tr>`).join('')) + `<div class="row"><button data-fn="impgo">${ic('check')} استيراد ${d.rows.length - 1} سطر</button></div>` : '<p class="warnbox">لم أجد عمود «الاسم». تأكد من عنوان الأعمدة.</p>') + '</div>' : ''));
    $('#i_e').onchange = e => { imp.ent = e.target.value; imp.data = null; pages.import.r(); };
  }
};
H.impfile = async () => { const r = await A.openFile(); if (!r.ok) return; imp.data = { name: r.name, rows: parseCsv(r.text) }; if (imp.data.rows.length < 2) { imp.data = null; return say('الملف فارغ أو لا يحتوي بيانات'); } await pages.import.r(); };
H.imptpl = async () => {
  const E = IMP[imp.ent], ex = { name: 'مثال', phone: '0550000000', address: 'المدينة', init_balance: 0, unit: 'قنطار', kind: 'raw', price_buy: 0, price_sell: 0, qty: 0, min_qty: 0 };
  await saveCsv('نموذج_' + imp.ent + '.csv', [E.f.map(f => FN[f]), E.f.map(f => ex[f])]);
};
H.impgo = async () => {
  if (!(await ask('بدء الاستيراد؟')) || !(await guard('الاستيراد محمي بكلمة سر'))) return;
  const d = imp.data, E = IMP[imp.ent], hd = d.rows[0].map(h => h.trim().toLowerCase()), map = hd.map(h => E.f.find(f => SYN[f].includes(h)) || null);
  const tab = imp.ent === 'products' ? 'products' : 'parties', ex = new Set((await A.all(`SELECT lower(name) n FROM ${tab}`)).map(x => x.n));
  const kindOf = v => { v = String(v).trim().toLowerCase(); return ['final', 'منتج نهائي', 'نهائي'].includes(v) ? 'final' : ['pack', 'تعبئة', 'مواد تعبئة'].includes(v) ? 'pack' : 'raw'; };
  const nn = v => parseFloat(String(v).replace(/\s/g, '').replace(',', '.')) || 0;
  const ops = []; let skip = 0;
  for (const r of d.rows.slice(1)) {
    const o = {}; map.forEach((f, i) => { if (f) o[f] = (r[i] ?? '').trim(); });
    if (!o.name) continue;
    if (ex.has(o.name.toLowerCase())) { skip++; continue; }
    ex.add(o.name.toLowerCase());
    if (tab === 'parties') ops.push(['INSERT INTO parties(type,name,phone,address,init_balance) VALUES(?,?,?,?,?)', [imp.ent === 'customers' ? 'customer' : 'supplier', o.name, o.phone || '', o.address || '', nn(o.init_balance)]]);
    else ops.push(['INSERT INTO products(name,kind,unit,price_buy,price_sell,qty,min_qty) VALUES(?,?,?,?,?,?,?)', [o.name, kindOf(o.kind || ''), o.unit || 'قنطار', nn(o.price_buy), nn(o.price_sell), nn(o.qty), nn(o.min_qty)]]);
  }
  if (!ops.length) return say('لا توجد أسطر جديدة للاستيراد' + (skip ? ` (${skip} مكررة)` : ''));
  await A.tx(ops); log('استيراد', `${E.l}: ${ops.length} سطر`); imp.data = null;
  await say(`تم استيراد ${ops.length} سطر${skip ? ` وتجاهل ${skip} مكررة` : ''}`); await refresh();
};

/* ---------- تقرير المحاسب ---------- */
const acc = { from: today().slice(0, 7) + '-01', to: today() };
pages.accountant = {
  t: 'تقرير المحاسب', i: 'book',
  r: async () => {
    main(bar('accountant', '', false) + `<div class="card"><div class="row" style="margin-top:0"><label class="inl">من <input id="a_f" type="date" value="${acc.from}"></label><label class="inl">إلى <input id="a_t" type="date" value="${acc.to}"></label>
      <button class="g" data-fn="accq" data-a="m">هذا الشهر</button><button class="g" data-fn="accq" data-a="q">هذا الربع</button><button class="g" data-fn="accq" data-a="y">هذه السنة</button></div>
      <div class="row"><button data-fn="accinv">${ic('down')} تصدير الفواتير (Excel)</button><button data-fn="accexp">${ic('down')} تصدير المصاريف (Excel)</button><button data-fn="accsum">${ic('print')} ملخص الفترة (طباعة / PDF)</button></div>
      <p class="muted">ملف الفواتير يحوي: الرقم، التاريخ، النوع، الطرف، HT، الخصم، TVA وTTC (للعرض فقط)، المبلغ المعتمد في الحسابات، المدفوع، المتبقي، الحالة.</p></div>`);
    $('#a_f').onchange = e => { acc.from = e.target.value; }; $('#a_t').onchange = e => { acc.to = e.target.value; };
  }
};
H.accq = k => { const t = today(), y = +t.slice(0, 4), m = +t.slice(5, 7); acc.to = t; acc.from = k === 'm' ? t.slice(0, 7) + '-01' : k === 'y' ? y + '-01-01' : y + '-' + String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, '0') + '-01'; pages.accountant.r(); };
H.accinv = async () => {
  const rows = await A.all(`SELECT i.*, COALESCE(i.party_name, p.name) pname, (SELECT SUM(ABS(l.qty)*l.price) FROM invoice_lines l WHERE l.invoice_id=i.id) ht FROM invoices i JOIN parties p ON p.id=i.party_id WHERE i.type IN ('sale','purchase') AND i.date>=? AND i.date<=? ORDER BY i.date, i.id`, [acc.from, acc.to]);
  const f = x => fmt(x).replace(/\s/g, '');
  await saveCsv(`فواتير_${acc.from}_${acc.to}.csv`, [['الرقم', 'التاريخ', 'النوع', 'الطرف', 'HT', 'الخصم', 'TVA %', 'TVA (للعرض)', 'TTC (للعرض)', 'المبلغ المعتمد (بدون TVA)', 'المدفوع', 'المتبقي', 'الحالة'],
    ...rows.map(r => { const sg = r.is_return ? -1 : 1, ht = sg * (r.ht || 0), dc = sg * (r.discount || 0), net = ht - dc, tva = r.nb ? r2(net * (r.tva || 0) / 100) : r2(r.total - net), ttc = r.nb ? net + tva : r.total; return [docNo(r), r.date, (r.type === 'sale' ? 'بيع' : 'شراء') + (r.is_return ? ' (مرتجع)' : ''), r.pname, f(ht), f(dc), r.tva || 0, f(tva), f(ttc), f(r.total), f(r.paid), f(r.total - r.paid), r.status === 'cancelled' ? 'ملغاة' : '']; })]);
};
H.accexp = async () => {
  const rows = await A.all("SELECT * FROM cash WHERE date>=? AND date<=? AND COALESCE(kind,'')<>'adv' ORDER BY date, id", [acc.from, acc.to]);
  await saveCsv(`مصاريف_${acc.from}_${acc.to}.csv`, [['التاريخ', 'النوع', 'الصنف', 'البيان', 'المبلغ'], ...rows.map(r => [r.date, r.kind === 'income' ? 'إيراد' : 'مصروف', r.cat || '', r.label || '', r.amount])]);
};
H.accsum = async () => {
  const co = await getCo(), P = [acc.from, acc.to];
  const s = async sql => (await A.all(sql, P))[0];
  const sale = await s(`SELECT SUM(total) t, SUM(paid) p, COUNT(*) n FROM invoices WHERE type='sale' AND ${OK} AND date>=? AND date<=?`), pur = await s(`SELECT SUM(total) t, SUM(paid) p, COUNT(*) n FROM invoices WHERE type='purchase' AND ${OK} AND date>=? AND date<=?`);
  const cats = await A.all("SELECT COALESCE(NULLIF(cat,''),'بدون صنف') c, SUM(amount) v FROM cash WHERE kind='expense' AND date>=? AND date<=? GROUP BY c ORDER BY v DESC", P);
  const inc = (await s("SELECT SUM(amount) v FROM cash WHERE kind='income' AND date>=? AND date<=?")).v || 0, wag = (await s('SELECT SUM(amount) v FROM emp_ops WHERE date>=? AND date<=?')).v || 0;
  const row = (l, v, c = '') => `<tr class="${c}"><td>${l}</td><td class="n">${fmt(v)}</td></tr>`;
  modal(`<div class="paper rep">${paperHead(co)}<div class="p-title">SYNTHÈSE DE LA PÉRIODE</div><div class="p-meta"><span>Du ${esc(dmy(acc.from))} au ${esc(dmy(acc.to))}</span></div>
    <table class="p-tot slipt wide">${row(`المبيعات TTC (${sale.n || 0} فاتورة)`, sale.t || 0)}${row('المقبوض منها', sale.p || 0)}${row(`المشتريات TTC (${pur.n || 0} فاتورة)`, pur.t || 0)}${row('المدفوع منها', pur.p || 0)}${row('إيرادات أخرى', inc)}
    <tr class="h"><td colspan="2"><b>المصاريف حسب الصنف</b></td></tr>${cats.map(c => row(esc(c.c), c.v)).join('')}${row('أجور وسلف العمال', wag)}</table>
    <p class="muted">للاطلاع فقط — الأرقام من بيانات البرنامج وليست ميزانية محاسبية.</p></div>
    <div class="row noprint"><button data-fn="print">${ic('print')} طباعة</button><button data-fn="pdf" data-a="synthese_${acc.from}_${acc.to}">${ic('save')} PDF</button><button class="g" data-fn="close">إغلاق</button></div>`, 'paperbox');
};
/* ---------- التنبيهات ---------- */
async function getAlerts() {
  const sec = [];
  const add = (key, title, icon, cl, head, rows) => { if (rows.length) sec.push({ key, title, icon, cl, head, rows }); };
  const low = await A.all('SELECT * FROM products WHERE min_qty>0 AND qty<=min_qty ORDER BY name');
  add('low', 'مخزون منخفض', 'box', 'red', ['المنتج', 'المتوفر', 'حد التنبيه'], low.map(p => [esc(p.name), `<b>${num(p.qty)} ${esc(p.unit)}</b>`, num(p.min_qty) + ' ' + esc(p.unit)]));
  const lots = (await getLots()).filter(l => l.rem > 0 && l.left <= 30);
  add('lots', 'صلاحية قريبة أو منتهية', 'layers', 'red', ['المنتج', 'الدفعة', 'الصلاحية', 'المتبقي', 'الكمية'], lots.map(l => [esc(l.p.name), esc(l.lot || ''), esc(l.exp), `<span class="bdg ${l.left < 0 ? 'red' : 'orange'}">${l.left < 0 ? 'منتهية منذ ' + (-l.left) : l.left} يوم</span>`, num(l.rem) + ' ' + esc(l.p.unit)]));
  const ag = await debtAges(), ov = +(await getSet('overdue_days', '30')) || 30;
  const cu = await A.all(BAL, ['customer']), su = await A.all(BAL, ['supplier']);
  add('overdue', `ديون زبائن متأخرة (أكثر من ${ov} يوم)`, 'users', 'red', ['الزبون', 'الدين', 'عمر الدين'], cu.filter(p => p.bal > 0.5 && (ag[p.id] || 0) > ov).sort((a, b) => ag[b.id] - ag[a.id]).map(p => [esc(p.name), `<b>${money(p.bal)}</b>`, ag[p.id] === 9999 ? 'قديم' : ag[p.id] + ' يوم']));
  add('limit', 'زبائن تجاوزوا سقف الدين', 'users', 'red', ['الزبون', 'الدين', 'السقف'], cu.filter(p => p.credit_limit > 0 && p.bal > p.credit_limit).map(p => [esc(p.name), `<b>${money(p.bal)}</b>`, money(p.credit_limit)]));
  add('suppdue', 'ديون الموردين المتأخرة', 'truck', 'orange', ['المورد', 'المستحق علينا', 'عمر الدين'], su.filter(p => p.bal > 0.5 && (ag[p.id] || 0) > ov).map(p => [esc(p.name), `<b>${money(p.bal)}</b>`, ag[p.id] === 9999 ? 'قديم' : ag[p.id] + ' يوم']));
  const ch = await A.all("SELECT c.*, COALESCE(p.name, c.party_name) who FROM cheques c LEFT JOIN parties p ON p.id=c.party_id WHERE status='pending' AND due<=? ORDER BY due", [addDays(today(), 7)]);
  add('cheques', 'شيكات مستحقة خلال 7 أيام أو متأخرة', 'cheque', 'orange', ['النوع', 'الطرف', 'الشيك', 'المبلغ', 'الاستحقاق'], ch.map(c => [c.dir === 'in' ? 'مستلم' : 'مدفوع', esc(c.who), esc(c.number), money(c.amount), `${esc(c.due)} <span class="bdg ${c.due < today() ? 'red' : 'orange'}">${c.due < today() ? 'متأخر' : daysBetween(today(), c.due) + ' يوم'}</span>`]));
  const bc = await A.all("SELECT c.*, COALESCE(p.name, c.party_name) who FROM cheques c LEFT JOIN parties p ON p.id=c.party_id WHERE status='bounced'");
  add('bounced', 'شيكات مرتجعة', 'cheque', 'red', ['الطرف', 'الشيك', 'المبلغ'], bc.map(c => [esc(c.who), esc(c.number), money(c.amount)]));
  // زبائن تأخروا عن موعد شرائهم المعتاد
  const iv = await A.all(`SELECT i.party_id, i.date, COALESCE(p.name,'') name FROM invoices i JOIN parties p ON p.id=i.party_id WHERE i.type='sale' AND i.is_return=0 AND ${OKI} AND COALESCE(p.sys,0)=0 ORDER BY i.date`);
  const by = {}; iv.forEach(x => { (by[x.party_id] ||= { name: x.name, d: new Set() }).d.add(x.date); });
  const re = [];
  for (const id in by) {
    const d = [...by[id].d].sort(); if (d.length < 3) continue;
    const avg = daysBetween(d[0], d[d.length - 1]) / (d.length - 1), since = daysBetween(d[d.length - 1], today());
    if (avg > 0 && avg <= 90 && since > Math.max(avg * 1.5, avg + 7)) re.push([esc(by[id].name), d.length + ' عملية', 'كل ' + Math.round(avg) + ' يوم تقريبا', `<span class="bdg orange">${since} يوم بلا شراء</span>`, d[d.length - 1]]);
  }
  add('reorder', 'زبائن تأخروا عن موعد شرائهم المعتاد', 'users', 'blue', ['الزبون', 'عدد مرات الشراء', 'المعدل', 'المدة', 'آخر شراء'], re);
  const nt = await A.all("SELECT * FROM notes WHERE done=0 AND due IS NOT NULL AND due<>'' AND due<=? ORDER BY due", [today()]);
  add('notes', 'تذكيرات مستحقة', 'notes', 'orange', ['الملاحظة', 'الموعد'], nt.map(n => [esc(n.text), esc(n.due)]));
  const bs = await A.backupStatus(), lastOut = [bs.last, bs.lastExtra].filter(Boolean).sort().pop();
  if (!lastOut || daysBetween(lastOut.slice(0, 10), today()) > 7) add('backup', 'لا توجد نسخة احتياطية خارج الحاسوب', 'save', 'red', ['التنبيه'], [[lastOut ? `آخر نسخة خارجية كانت قبل ${daysBetween(lastOut.slice(0, 10), today())} يوم. النسخ التلقائية موجودة على نفس الحاسوب، فاحفظ نسخة على الفلاش من صفحة «نسخ احتياطي».` : 'لم تُحفظ أي نسخة خارج الحاسوب بعد. احفظ نسخة على الفلاش من صفحة «نسخ احتياطي».']]);
  return sec;
}
async function refreshBadge() {
  try {
    const n = (await getAlerts()).reduce((s, x) => s + x.rows.length, 0);
    document.querySelectorAll('.alertbadge').forEach(b => { b.textContent = n; b.style.display = n ? '' : 'none'; });
  } catch {}
}
pages.alerts = {
  t: 'مركز التنبيهات', i: 'bell',
  r: async () => {
    const sec = await getAlerts();
    main(bar('alerts', '', false) + (sec.length ? sec.map(x => `<div class="card sec-${x.cl}"><div class="ch ${x.cl}">${ic(x.icon)} ${x.title} <span class="bdg white">${x.rows.length}</span></div>${tbl(x.head, x.rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join(''))}</div>`).join('') : `<div class="card allgood">${ic('check')} <b>لا توجد تنبيهات</b> — كل شيء على ما يرام.</div>`));
    refreshBadge();
  }
};

/* ---------- البحث الشامل ---------- */
async function globalSearch(q) {
  const box = $('#gs'); q = q.trim();
  if (q.length < 2) { box.innerHTML = ''; box.style.display = 'none'; return; }
  const like = '%' + q + '%', out = [];
  const ps = await A.all('SELECT * FROM parties WHERE COALESCE(sys,0)=0 AND (name LIKE ? OR phone LIKE ?) LIMIT 6', [like, like]);
  const pr = await A.all('SELECT * FROM products WHERE name LIKE ? LIMIT 6', [like]);
  const iv = await A.all(`SELECT i.*, COALESCE(i.party_name, p.name) pname FROM invoices i JOIN parties p ON p.id=i.party_id WHERE (COALESCE(i.party_name,p.name) LIKE ? OR (i.num||'/'||i.yr) LIKE ? OR CAST(i.total AS TEXT) LIKE ? OR i.date LIKE ?) ORDER BY i.date DESC LIMIT 8`, [like, like, like, like]);
  const ch = await A.all('SELECT * FROM cheques WHERE number LIKE ? LIMIT 4', [like]);
  ps.forEach(p => out.push([ic(p.type === 'customer' ? 'users' : 'truck'), esc(p.name), (p.type === 'customer' ? 'زبون' : 'مورد') + (p.phone ? ' — ' + esc(p.phone) : ''), `stmt:${p.id}`]));
  pr.forEach(p => out.push([ic('box'), esc(p.name), `${num(p.qty)} ${esc(p.unit)}`, `pmov:${p.id}`]));
  iv.forEach(i => out.push([ic('file'), `${DT[i.type]?.label || i.type} ${docNo(i)}`, `${esc(i.pname)} — ${money(i.total)} — ${esc(i.date)}${i.status === 'cancelled' ? ' (ملغاة)' : ''}`, `vinv:${i.id}`]));
  ch.forEach(c => out.push([ic('cheque'), 'شيك ' + esc(c.number), money(c.amount) + ' — ' + esc(c.due), 'go:cheques']));
  box.style.display = 'block';
  box.innerHTML = out.length ? out.map(o => `<button class="gsr" data-fn="gsgo" data-a="${o[3]}">${o[0]}<span><b>${o[1]}</b><small>${o[2]}</small></span></button>`).join('') : '<div class="gsn">لا نتائج</div>';
}
H.gsgo = a => { const [f, id] = a.split(':'); $('#gs').style.display = 'none'; $('#gq').value = ''; if (f === 'go') return H.go(id); return H[f](id); };

/* ---------- الرئيسية ---------- */
let dash = null;
const dashRange = () => {
  const t = today(), y = t.slice(0, 4), m = t.slice(0, 7);
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 2);
  const q = d.toLocaleDateString('sv').slice(0, 7) + '-01';
  const map = { today: [t, t], month: [m + '-01', m + '-31'], q3: [q, m + '-31'], year: [y + '-01-01', y + '-12-31'], all: ['0000-01-01', '9999-12-31'], custom: [dash.from || '0000-01-01', dash.to || '9999-12-31'] };
  return map[dash.r] || map.month;
};
pages.dash = {
  t: 'الرئيسية', i: 'home',
  r: async () => {
    if (!dash) { try { dash = JSON.parse(await getSet('dash', '{"r":"month"}')); } catch { dash = { r: 'month' }; } }
    const [f, t] = dashRange(), P = [f, t];
    const g = async (sql, p) => Object.fromEntries((await A.all(sql, p)).filter(x => x.m).map(x => [x.m, x.v]));
    const S = await g(`SELECT substr(date,1,7) m, SUM(total) v FROM invoices WHERE type='sale' AND ${OK} AND date BETWEEN ? AND ? GROUP BY m`, P);
    const B = await g(`SELECT substr(date,1,7) m, SUM(total) v FROM invoices WHERE type='purchase' AND ${OK} AND date BETWEEN ? AND ? GROUP BY m`, P);
    const X = await g("SELECT substr(date,1,7) m, SUM(amount) v FROM cash WHERE kind='expense' AND date BETWEEN ? AND ? GROUP BY m", P);
    const I = await g("SELECT substr(date,1,7) m, SUM(amount) v FROM cash WHERE kind='income' AND date BETWEEN ? AND ? GROUP BY m", P);
    const W = await g('SELECT substr(date,1,7) m, SUM(amount) v FROM emp_ops WHERE date BETWEEN ? AND ? GROUP BY m', P);
    const PF = await g(`SELECT substr(i.date,1,7) m, SUM(l.qty*(l.price-CASE WHEN l.cost>0 THEN l.cost ELSE pr.price_buy END)) v FROM invoice_lines l JOIN invoices i ON i.id=l.invoice_id JOIN products pr ON pr.id=l.product_id WHERE i.type='sale' AND ${OKI} AND i.date BETWEEN ? AND ? GROUP BY m`, P);
    const DS = await g(`SELECT substr(date,1,7) m, SUM(discount*CASE WHEN is_return=1 THEN -1 ELSE 1 END) v FROM invoices WHERE type='sale' AND ${OK} AND date BETWEEN ? AND ? GROUP BY m`, P);
    const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    const nInv = (await A.all(`SELECT COUNT(*) v FROM invoices WHERE type='sale' AND is_return=0 AND ${OK} AND date BETWEEN ? AND ?`, P))[0].v;
    const sales = sum(S), purch = sum(B), exp = sum(X), inc = sum(I), sal = sum(W), profit = sum(PF) - sum(DS), net = profit + inc - exp - sal;
    const months = [...new Set([...Object.keys(S), ...Object.keys(B), ...Object.keys(X), ...Object.keys(I), ...Object.keys(W)])].sort();
    const cats = await A.all("SELECT COALESCE(NULLIF(cat,''),'بدون صنف') c, SUM(amount) v FROM cash WHERE kind='expense' AND date BETWEEN ? AND ? GROUP BY c ORDER BY v DESC", P);
    const topP = await A.all(`SELECT pr.name n, SUM(l.qty*l.price) v FROM invoice_lines l JOIN invoices i ON i.id=l.invoice_id JOIN products pr ON pr.id=l.product_id WHERE i.type='sale' AND ${OKI} AND i.date BETWEEN ? AND ? GROUP BY pr.id ORDER BY v DESC LIMIT 5`, P);
    const topC = await A.all(`SELECT COALESCE(i.party_name,p.name) n, SUM(i.total) v FROM invoices i JOIN parties p ON p.id=i.party_id WHERE i.type='sale' AND ${OKI} AND i.date BETWEEN ? AND ? GROUP BY COALESCE(p.sys,0)*i.id + CASE WHEN COALESCE(p.sys,0)=0 THEN p.id ELSE 0 END ORDER BY v DESC LIMIT 5`, P);
    const cu = (await A.all(BAL, ['customer'])), su = (await A.all(BAL, ['supplier']));
    const dc = cu.reduce((s, p) => s + Math.max(0, p.bal), 0), ds = su.reduce((s, p) => s + Math.max(0, p.bal), 0);
    const unk = (await A.all(`SELECT COUNT(*) n, SUM(l.qty*l.price) v FROM invoice_lines l JOIN invoices i ON i.id=l.invoice_id JOIN products pr ON pr.id=l.product_id WHERE i.type='sale' AND ${OKI} AND i.date BETWEEN ? AND ? AND l.cost<=0 AND pr.price_buy<=0`, P))[0];
    const byP = await A.all(`SELECT pr.name n, SUM(l.qty) q, SUM(l.qty*l.price) rev, SUM(l.qty*CASE WHEN l.cost>0 THEN l.cost ELSE pr.price_buy END) cst FROM invoice_lines l JOIN invoices i ON i.id=l.invoice_id JOIN products pr ON pr.id=l.product_id WHERE i.type='sale' AND ${OKI} AND i.date BETWEEN ? AND ? GROUP BY pr.id ORDER BY (rev-cst) DESC LIMIT 8`, P);
    const q1 = async sql => (await A.all(sql))[0].v || 0;
    const stock = await q1('SELECT SUM(qty*price_buy) v FROM products WHERE qty>0');
    const low = await q1('SELECT COUNT(*) v FROM products WHERE min_qty>0 AND qty<=min_qty');
    const box = (await cashFlow('0000-01-01', '9999-12-31')).net;
    const topT = (title, list, icn) => `<div class="card"><div class="ch">${ic(icn)} ${title}</div>${tbl(['الاسم', 'القيمة'], list.map(x => `<tr><td>${esc(x.name || x.n)}</td><td><b>${money(x.bal ?? x.v)}</b></td></tr>`).join(''))}</div>`;
    const opts = [['today', 'اليوم'], ['month', 'هذا الشهر'], ['q3', 'آخر 3 أشهر'], ['year', 'هذه السنة'], ['all', 'كل المدة'], ['custom', 'فترة محددة']];
    const label = dash.r === 'custom' ? `من ${dash.from || '...'} إلى ${dash.to || '...'}` : opts.find(o => o[0] === dash.r)[1];
    main(`<div class="bar"><h2>${ic('home')} الرئيسية — ${label}</h2><select id="dr">${opts.map(([k, v]) => `<option value="${k}" ${k === dash.r ? 'selected' : ''}>${v}</option>`).join('')}</select>
      ${dash.r === 'custom' ? `<label class="inl">من <input id="df" type="date" value="${esc(dash.from || '')}"></label><label class="inl">إلى <input id="dt" type="date" value="${esc(dash.to || '')}"></label>` : ''}</div>
      <div class="qacts">${[['newinv', 'sale', 'file', 'بيع جديد', 'blue'], ['quick', '', 'zap', 'بيع سريع', 'green'], ['newpay', '', 'money', 'قبض / دفع دفعة', 'violet'], ['newinv', 'purchase', 'cart', 'شراء جديد', 'orange'], ['newprod', '', 'factory', 'عملية إنتاج', 'navy'], ['add', 'cash', 'wallet', 'مصروف / إيراد', 'red']].map(([fn, arg, i, l, c]) => `<button class="qa ${c}" data-fn="${fn}" data-a="${arg}">${ic(i)}<span>${l}</span></button>`).join('')}</div>
      ${unk.n ? `<div class="warnbox">⚠ ${unk.n} سطر مبيعات (${money(unk.v)}) لمنتجات تكلفتها غير معروفة، وتُحسب هذه المبيعات كلها ربحا. اكتب «سعر الشراء / التكلفة» للمنتج في صفحة المخزون، أو أنتجه من وصفة لتُحسب تكلفته تلقائيا.</div>` : ''}
      <div class="kpis main4">${kpi('المبيعات', money(sales), 'file')}${kpi('الربح من المبيعات', money(profit), 'chart', profit < 0 ? 'red' : 'green')}${kpi('رصيد الصندوق', money(box), 'wallet', box < 0 ? 'red' : 'green')}${kpi('ديون الزبائن (لنا)', money(dc), 'users', 'green')}</div>
      <div class="kpis sm4">${kpi('المشتريات', money(purch), 'cart')}${kpi('المصاريف', money(exp), 'wallet')}${kpi('أجور وسلف', money(sal), 'ucheck')}${kpi('الصافي بعد المصاريف', money(net), 'money', net < 0 ? 'red' : 'green')}${kpi('ديون الموردين (علينا)', money(ds), 'truck', 'red')}${kpi('قيمة المخزون', money(stock), 'box')}${kpi('عدد فواتير البيع', nInv, 'list')}${kpi('منتجات تحت حد التنبيه', low, 'bell', low ? 'red' : '')}</div>
      <div class="grid2"><div class="card"><div class="ch">${ic('chart')} المبيعات والمشتريات شهريا<span class="lg"><i style="background:#1d6fe0"></i>مبيعات <i style="background:#2fb36d"></i>مشتريات</span></div>${months.length ? barChart(months.map(m => m.slice(2)), [{ name: 'مبيعات', color: '#1d6fe0', values: months.map(m => S[m] || 0) }, { name: 'مشتريات', color: '#2fb36d', values: months.map(m => B[m] || 0) }]) : '<p class="muted pad">لا توجد بيانات في هذه الفترة</p>'}</div>
      <div class="card"><div class="ch">${ic('wallet')} المصاريف حسب الصنف</div>${cats.length ? barChart(cats.slice(0, 7).map(c => c.c), [{ name: 'مصاريف', color: '#e0933a', values: cats.slice(0, 7).map(c => c.v) }]) : '<p class="muted pad">لا توجد مصاريف في هذه الفترة</p>'}</div></div>
      <div class="card"><div class="ch">${ic('chart')} الربح حسب المنتج</div>${tbl(['المنتج', 'الكمية المباعة', 'المبيعات', 'التكلفة', 'الربح', 'الهامش'], byP.map(x => `<tr><td>${esc(x.n)}</td><td>${num(x.q)}</td><td>${money(x.rev)}</td><td>${money(x.cst)}</td><td><b style="color:${x.rev - x.cst < 0 ? '#d64545' : '#1f9d55'}">${money(x.rev - x.cst)}</b></td><td>${x.rev ? ((x.rev - x.cst) / x.rev * 100).toFixed(1) + '%' : ''}</td></tr>`).join(''))}</div>
      <div class="grid2">${topT('أكثر المنتجات مبيعا', topP.map(x => ({ n: x.n, v: x.v })), 'box')}${topT('أفضل الزبائن (مبيعات)', topC, 'users')}</div>
      <div class="grid2">${topT('أكبر ديون الزبائن (لنا)', cu.filter(x => x.bal > 0.5).sort((a, b) => b.bal - a.bal).slice(0, 5), 'users')}${topT('أكبر ديون الموردين (علينا)', su.filter(x => x.bal > 0.5).sort((a, b) => b.bal - a.bal).slice(0, 5), 'truck')}</div>
      <p class="muted">الربح = (سعر البيع − تكلفة المنتج وقت البيع) × الكمية − الخصومات. الفواتير القديمة قبل هذا التحديث تُحسب بتكلفة المنتج الحالية. الصافي = الربح + إيرادات أخرى − المصاريف − الأجور. الأرصدة والصندوق تُحسب بدون TVA (تظهر في الفاتورة المطبوعة فقط).</p>`);
    const save = async () => { await setSet('dash', JSON.stringify(dash)); await pages.dash.r(); };
    $('#dr').onchange = e => { dash.r = e.target.value; save(); };
    if ($('#df')) { $('#df').onchange = e => { dash.from = e.target.value; save(); }; $('#dt').onchange = e => { dash.to = e.target.value; save(); }; }
  }
};

/* ---------- الإعدادات وكلمة السر ---------- */
const COF = [
  ['company', '1) اسم المؤسسة / صاحب النشاط', 'مثال: BENNACEUR MOURAD'], ['co_act', '2) النشاط', 'مثال: Vente Aliment de Bétail'],
  ['co_adr', '3) العنوان', 'مثال: RUE CHOHADA ILOT 04 HAI ELSALAME / MECHERIA NAAMA'], ['co_rc', '4) رقم السجل التجاري (R.C)', 'مثال: 45/00XXXXXXA13'],
  ['co_art', '5) رقم المادة (ART)', 'مثال: 4502XXXXXXX'], ['co_mf', '6) الرقم الجبائي (MF)', 'مثال: 1985XXXXXXXXXXX'],
  ['tva', '7) نسبة TVA التي تظهر في الفاتورة المطبوعة % (للعرض فقط، لا تدخل في الأرصدة والصندوق)', 'مثال: 19'], ['overdue_days', '8) عدد أيام الدين قبل اعتباره متأخرا', 'مثال: 30'], ['work_days', '9) أيام العمل في الشهر (لكشف الراتب)', 'مثال: 26']
];
pages.settings = {
  t: 'إعدادات المؤسسة', i: 'cog',
  r: async () => {
    const v = {};
    for (const [k] of COF) v[k] = await getSet(k, k === 'tva' ? '0' : k === 'overdue_days' ? '30' : k === 'work_days' ? '26' : '');
    main(bar('settings', '', false) + `<div class="card" style="max-width:680px"><div class="ch">${ic('cog')} معلومات الفاتورة والإعدادات</div><div class="pad"><p class="muted">هذه المعلومات تظهر في أعلى كل فاتورة تُطبع. املأ كل خانة تحت عنوانها مباشرة ثم اضغط حفظ.</p>
      ${COF.map(([k, l, ph]) => `<label>${l}<input id="set_${k}" placeholder="${esc(ph)}" ${['tva', 'overdue_days', 'work_days'].includes(k) ? 'type="number" step="any"' : ''} value="${esc(v[k])}"></label>`).join('')}
      <div class="row"><button data-fn="saveset">${ic('check')} حفظ</button><button class="g" data-fn="fixtva">إعادة حساب الفواتير القديمة بدون TVA</button></div></div></div>
      <div class="card" style="max-width:680px"><div class="ch">${ic('lock')} كلمة السر</div><div class="pad"><p>${hasPwd ? '<span class="bdg green">كلمة السر مفعّلة</span>' : '<span class="bdg orange">غير مفعّلة</span>'}</p><p class="muted">عند التفعيل يُطلب إدخالها عند فتح البرنامج، وعند الحذف والإلغاء والتعديل والاسترجاع والاستيراد. ستحصل على «رمز استرداد» تكتبه وتحتفظ به لو نسيت كلمة السر.</p>
      <div class="row"><button data-fn="setpwd">${hasPwd ? 'تغيير كلمة السر' : 'تفعيل كلمة سر'}</button>${hasPwd ? '<button class="d" data-fn="rmpwd">إلغاء كلمة السر</button>' : ''}</div></div></div>`);
  }
};
H.fixtva = async () => {
  const rows = await A.all("SELECT id,total,paid,tva FROM invoices WHERE type IN ('sale','purchase') AND tva>0 AND COALESCE(nb,0)=0");
  if (!rows.length) return say('لا توجد فواتير قديمة بحاجة للتصحيح.');
  if (!(await ask(`${rows.length} فاتورة سابقة سُجّل مبلغها شاملا TVA. هل تعيد حسابها بدون TVA (المبلغ = قبل الضريبة)؟\nالفواتير المسددة كاملا تبقى مسددة كاملا. (يُنصح بنسخة احتياطية قبل ذلك)`)) || !(await guard('هذه العملية محمية بكلمة سر'))) return;
  await A.tx(rows.map(r => { const nt = r2(r.total / (1 + r.tva / 100)); const np = Math.abs(r.paid - r.total) < 0.01 ? nt : r.paid; return ['UPDATE invoices SET total=?, paid=?, nb=1 WHERE id=?', [nt, np, r.id]]; }));
  log('إعادة حساب فواتير بدون TVA', rows.length + ' فاتورة'); toast('تم تصحيح ' + rows.length + ' فاتورة');
};
H.saveset = async () => { for (const [k] of COF) await setSet(k, $('#set_' + k).value.trim()); toast('تم الحفظ'); };
H.setpwd = async () => {
  let old = '';
  if (hasPwd) { old = await askInput('كلمة السر الحالية', { type: 'password' }); if (old === null) return; }
  const a = await askInput('كلمة السر الجديدة (4 أحرف على الأقل)', { type: 'password' }); if (a === null) return;
  const b = await askInput('أعد كتابتها للتأكيد', { type: 'password' }); if (b === null) return;
  if (a !== b) return say('كلمتا السر غير متطابقتين');
  const r = await A.pwdSet(a, old); hasPwd = true; pwdUntil = Date.now() + 180000; log('كلمة السر', 'تفعيل/تغيير');
  await say('تم تفعيل كلمة السر ✓\n\nرمز الاسترداد (اكتبه على ورقة واحتفظ به، يظهر مرة واحدة فقط):\n\n' + r.rec); await refresh();
};
H.rmpwd = async () => {
  const old = await askInput('اكتب كلمة السر الحالية لإلغائها', { type: 'password' }); if (old === null) return;
  await A.pwdSet('', old); hasPwd = false; log('كلمة السر', 'إلغاء'); toast('تم إلغاء كلمة السر'); await refresh();
};

/* ---------- النسخ الاحتياطي ---------- */
pages.backup = {
  t: 'نسخ احتياطي واسترجاع', i: 'save',
  r: async () => {
    const s = await A.backupStatus();
    const fm = x => x ? new Date(x).toLocaleString('fr-FR') : '—';
    main(bar('backup', '', false) + `<div class="card" style="max-width:760px"><div class="ch">${ic('save')} نسخة يدوية (على الفلاش أو أي مكان)</div><div class="pad"><p id="bkst">آخر نسخة يدوية: ${fm(s.last)}</p>
      <div class="row"><button data-fn="backup" class="big">${ic('save')} نسخ احتياطي</button><button data-fn="restore" class="d big">${ic('undo')} استرجاع من ملف</button></div></div></div>
      <div class="card" style="max-width:760px"><div class="ch">${ic('cchk')} النسخ التلقائي</div><div class="pad"><p>يحفظ البرنامج نسخة تلقائيا <b>بعد كل عملية حفظ (خلال ثوان) وعند إغلاقه</b>، ويحتفظ بآخر 14 يوما. آخر نسخة تلقائية: <b>${fm(s.lastAuto)}</b></p>
      <p class="muted">النسخ التلقائية على نفس الحاسوب، فاختر مجلدا إضافيا على الفلاش ليُنسخ إليه كل يوم تلقائيا (يشترط أن يكون الفلاش موصولا).</p>
      <p>المجلد الإضافي: <b>${s.extraDir ? esc(s.extraDir) : 'غير محدد'}</b></p>
      <div class="row"><button data-fn="bkextra">${ic('plus')} اختيار مجلد إضافي (الفلاش)</button>${s.extraDir ? '<button class="g" data-fn="bkextraoff">إيقاف</button>' : ''}<button class="g" data-fn="bknow">نسخ الآن</button><button class="g" data-fn="bkopen">فتح مجلد النسخ</button></div></div></div>
      <div class="card" style="max-width:760px"><div class="ch red">${ic('trash')} بداية جديدة (تصفير البرنامج)</div><div class="pad"><p class="muted">حذف البرنامج من الحاسوب (Uninstall) <b>لا يحذف بياناتك</b> عمدا حتى لا تضيع بالخطأ؛ تبقى في مجلد <b>%APPDATA%\\LogicielAliment</b> وتعود عند إعادة التثبيت. لهذا رأيت نفس البيانات بعد إعادة التثبيت.<br>لمسح بيانات التجربة قبل بدء العمل الحقيقي استعمل الزر التالي: يحفظ كل شيء في نسخة أولا ثم يفرّغ الزبائن والموردين والمنتجات والفواتير... (وتبقى معلومات المؤسسة).</p><div class="row"><button class="d" data-fn="resetall">تصفير كل البيانات</button></div></div></div>
      <div class="card" style="max-width:760px"><div class="ch">${ic('list')} النسخ التلقائية المتوفرة</div>${tbl(['الملف', 'الحجم', ''], s.files.map(f => `<tr><td>${esc(f.name)}</td><td>${Math.round(f.size / 1024)} ك.ب</td><td class="act"><button class="d" data-fn="bkrestore" data-a="${esc(f.name)}">استرجاع</button></td></tr>`).join(''))}</div>`);
  }
};
H.backup = async () => {
  const r = await A.backupRun();
  if (r.canceled) return;
  await say(r.ok ? 'تم حفظ النسخة الاحتياطية ✓\n' + r.file : r.msg);
  if (r.ok) log('نسخ احتياطي يدوي', r.file);
  await refreshBk(); if (cur === 'backup') await refresh();
};
H.restore = async () => {
  if (!(await ask('تحذير: سيتم استبدال كل بيانات هذا الحاسوب ببيانات الملف المختار، وسيعاد تشغيل البرنامج (تُحفظ نسخة من الحالية قبل ذلك). متابعة؟')) || !(await guard('الاسترجاع محمي بكلمة سر'))) return;
  log('استرجاع من ملف'); await A.restore();
};
H.bkrestore = async name => {
  if (!(await ask(`استرجاع النسخة ${name}؟ ستُستبدل بيانات الحاسوب الحالية وسيعاد تشغيل البرنامج.`)) || !(await guard('الاسترجاع محمي بكلمة سر'))) return;
  log('استرجاع نسخة تلقائية', name); await A.restoreAuto(name);
};
H.resetall = async () => {
  if (!(await ask('تصفير البرنامج سيحذف كل الزبائن والموردين والمنتجات والفواتير والدفعات والعمال... (تبقى معلومات المؤسسة). تُحفظ نسخة كاملة قبل ذلك. متابعة؟')) || !(await guard('التصفير محمي بكلمة سر'))) return;
  const t = await askInput('للتأكيد النهائي اكتب كلمة: تصفير', {});
  if (t === null || t.trim() !== 'تصفير') return say('لم يتم التصفير');
  await A.resetAll(); await setUndo(null); log('تصفير البرنامج'); await say('تم التصفير ✓ (النسخة السابقة محفوظة في مجلد النسخ). سيُعاد تحميل البرنامج.'); location.reload();
};
H.bkextra = async () => { const r = await A.backupExtra(); if (r.ok) { toast('تم تحديد المجلد'); await A.backupNow(); await refresh(); } };
H.bkextraoff = async () => { await A.backupExtraClear(); await refresh(); };
H.bknow = async () => { await A.backupNow(); toast('تم النسخ'); await refresh(); refreshBk(); };
H.bkopen = () => A.backupOpen();
async function refreshBk() {
  const s = await A.backupStatus(), el = $('#bkst2');
  const last = [s.lastAuto, s.last].filter(Boolean).sort().pop();
  if (el) { el.textContent = last ? 'آخر نسخة: ' + new Date(last).toLocaleString('fr-FR') : 'لا توجد نسخة بعد'; el.className = last && last.slice(0, 10) === today() ? 'ok' : 'warn'; }
}
/* ---------- الهيكل والتنقل ---------- */
const NAV = [
  ['', ['dash', 'alerts']],
  ['المبيعات', [{ act: 'quick', t: 'بيع سريع', i: 'zap' }, 'sale', 'docs', 'customers', 'pay', 'cheques']],
  ['المشتريات', ['purchase', 'suppliers', 'plan']],
  ['المخزون والإنتاج', ['products', 'prod', 'recipes', 'weigh', 'count', 'lots']],
  ['المالية والعمال', ['cash', 'emp', 'closing', 'accountant']],
  ['أدوات', ['notes', 'import', 'audit', 'settings', 'backup']]
];
const VERSION = '2.1';
H.go = async k => {
  cur = k;
  document.querySelectorAll('#nav .n').forEach(b => b.classList.toggle('on', b.dataset.a === k));
  const mn = $('#main');
  mn.scrollTop = 0;
  await pages[k].r();
  mn.classList.add('enter'); clearTimeout(H._a); H._a = setTimeout(() => mn.classList.remove('enter'), 500);
  if (Date.now() - (H._b || 0) > 15000) { H._b = Date.now(); refreshBadge(); }
  refreshBk();
};
function buildShell() {
  $('#top').innerHTML = `<div class="logo">${ic('factory')}</div><div class="ttl"><b>لوجيسيال مصنع العلف</b><small>تسيير المبيعات والمخزون والإنتاج</small></div>
    <div class="gsw"><span class="sbox big">${ic('search')}<input id="gq" placeholder="بحث شامل: زبون، مورد، منتج، رقم فاتورة، مبلغ..." autocomplete="off"></span><div id="gs"></div></div>
    <span class="sp"></span><button class="bellb" title="التراجع عن آخر فاتورة أو دفعة" data-fn="undo">${ic('undo')} تراجع</button><button class="qbtn" data-fn="quick">${ic('zap')} بيع سريع</button>
    <button class="bellb" title="التنبيهات" data-fn="go" data-a="alerts">${ic('bell')}<span class="alertbadge" style="display:none">0</span></button><span class="dt">${new Date().toLocaleDateString('fr-FR')}</span>`;
  $('#nav').innerHTML = NAV.map(([g, items], gi) => `<div class="grp s${gi}">` + (g ? `<div class="ng">${g}</div>` : '') + items.map(it => {
    const o = typeof it === 'string' ? { k: it, t: pages[it].t, i: pages[it].i } : it;
    return it.act ? `<button class="n" data-fn="${o.act}">${ic(o.i)}<span>${o.t}</span></button>` : `<button class="n" data-fn="go" data-a="${o.k}">${ic(o.i)}<span>${o.t}</span>${o.k === 'alerts' ? '<span class="alertbadge" style="display:none">0</span>' : ''}</button>`;
  }).join('') + '</div>').join('');
  document.querySelectorAll('#nav .n[data-fn=go]').forEach(b => { b.dataset.a = b.dataset.a; });
  $('#foot').innerHTML = `<span class="okdot"></span> جاهز للاستخدام <span class="sp"></span><span id="bkst2"></span><span class="ver">الإصدار ${VERSION}</span>`;
  let t; $('#gq').oninput = e => { clearTimeout(t); t = setTimeout(() => globalSearch(e.target.value), 200); };
  $('#gq').onkeydown = e => { if (e.key === 'Escape') { e.target.value = ''; globalSearch(''); } };
  document.addEventListener('click', e => { if (!e.target.closest('.gsw')) $('#gs').style.display = 'none'; });
}
const origGo = H.go;
H.go = async k => { if (!pages[k]) return; return origGo(k); };

async function lockScreen() {
  return new Promise(res => {
    const d = document.createElement('div');
    d.className = 'ov lock';
    d.innerHTML = `<div class="box sm"><div class="lockic">${ic('lock')}</div><h3>لوجيسيال مصنع العلف</h3><p class="msg">أدخل كلمة السر</p><input class="dinp" type="password" placeholder="كلمة السر"><div class="row"><button class="ok">دخول</button></div><p><a href="#" class="forgot">نسيت كلمة السر؟</a></p></div>`;
    document.body.appendChild(d);
    const inp = d.querySelector('.dinp'); inp.focus();
    const go = async () => { if (await A.pwdCheck(inp.value)) { d.remove(); pwdUntil = Date.now() + 180000; res(); } else { inp.value = ''; inp.classList.add('bad'); inp.placeholder = 'كلمة سر خاطئة'; } };
    d.querySelector('.ok').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
    d.querySelector('.forgot').onclick = async e => {
      e.preventDefault();
      const c = await askInput('أدخل رمز الاسترداد الذي كتبته عند تفعيل كلمة السر', {});
      if (c && await A.pwdRecover(c)) { hasPwd = false; d.remove(); await say('تم إلغاء كلمة السر. يمكنك تفعيل كلمة سر جديدة من الإعدادات.'); res(); } else if (c !== null) await say('رمز الاسترداد غير صحيح');
    };
  });
}

document.body.insertAdjacentHTML('beforeend', '<datalist id="units">' + UNITS.map(u => `<option value="${u}">`).join('') + '</datalist>');
(async () => {
  try {
    hasPwd = await A.pwdHas();
    if (hasPwd) await lockScreen();
    try { if (localStorage.company && !(await getSet('company'))) await setSet('company', localStorage.company); } catch {}
    await migrateCharges();
    buildShell();
    await H.go('dash');
    refreshBadge();
  } catch (e) { document.body.insertAdjacentHTML('afterbegin', '<p style="color:red;padding:20px">خطأ في بدء التشغيل: ' + esc(e.message) + '</p>'); throw e; }
})();

/* خانات الأرقام لا تبدأ بصفر: تبقى فارغة وتُحسب صفرا */
const noZero = i => { if (i.type === 'number' && i.value === '0') { i.value = ''; i.placeholder = '0'; } };
new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) (n.matches('input') ? [n] : n.querySelectorAll('input')).forEach(noZero); }))).observe(document.body, { childList: true, subtree: true });
document.addEventListener('focusin', e => { if (e.target.matches('input')) noZero(e.target); });
