/* ====== EDIT THIS SECTION ====== */
const CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbwJ0EJOMK-vFi5NqlP2vc93pkI7-EgF6dxVAem-gj_T-JVRPOiF0MjT90ye7rsojYGAJA/exec',
  COUNSELORS: ['Ms. Namneet', 'Ms. Gurpreeti', 'Ms. Amrit'],   // "Other" is added automatically
  PROGRAMS: ['BBA', 'BBA with AI', 'BCA', 'BCA with AI', 'BCA with Data Science', 'BCA with Full Stack Development', 'B.Com (Hons.)', 'B.Com with AI', 'MBA', 'MBA with AI', 'MCA', 'MCA with AI', 'AI Workshop', 'Other'],
  CATEGORIES: ['General', 'SC', 'BC', 'OBC', 'EWS', 'Other'],
  SOURCES: ['Social Media', 'Newspaper', 'Referral', 'Walk-in', 'School Visit', 'Website', 'Other']
};
/* =============================== */
const FIELDS = [
  { k: 'date', l: 'Date', t: 'date', req: 1 },
  { k: 'studentName', l: 'Student Name', req: 1 },
  { k: 'contact', l: 'Contact No.', t: 'tel', req: 1, ph: 'tel' },
  { k: 'program', l: 'Program', opts: CONFIG.PROGRAMS, req: 1 },
  { k: 'category', l: 'Category', opts: CONFIG.CATEGORIES },
  { k: 'dob', l: 'DOB', t: 'date' },
  { k: 'email', l: 'E-Mail Id', t: 'email' },
  { k: 'parentsName', l: 'Parents Name' },
  { k: 'parentsContact', l: 'Parents Contact No.', t: 'tel', ph: 'tel' },
  { k: 'marks10', l: '10th Marks' },
  { k: 'marks12', l: '12th Marks/Stream' },
  { k: 'school', l: 'School' },
  { k: 'source', l: 'Source / How do you know about GJIMT?', opts: CONFIG.SOURCES },
  { k: 'address', l: 'House Address', t: 'textarea', wide: 1 },
  { k: 'counselor', l: 'Counselor', opts: [...CONFIG.COUNSELORS, 'Other'], req: 1 }
];
const COLS = FIELDS.map(f => [f.k, f.l]);
const $ = s => document.querySelector(s);
const z = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tally = (rows, k) => rows.reduce((m, r) => { const v = r[k] || 'Not set'; m[v] = (m[v] || 0) + 1; return m; }, {});
const topOf = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0];
const apiReady = () => !CONFIG.API_URL.startsWith('PASTE');
let pin = '', wpass = '', ALL = [], F = [], charts = {};

/* Indian mobile: 10 digits starting 6-9 (also accepts +91 / 91 / 0 prefix) */
const phone = v => { let d = String(v).replace(/\D/g, ''); if (d.length === 12 && d.startsWith('91')) d = d.slice(2); else if (d.length === 11 && d[0] === '0') d = d.slice(1); return d; };
const okPhone = d => /^[6-9]\d{9}$/.test(d);
const okMail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

/* ---------- tabs ---------- */
document.querySelectorAll('.tab').forEach(b => b.onclick = () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === b));
  $('#view-form').hidden = b.dataset.v !== 'form';
  $('#view-admin').hidden = b.dataset.v !== 'admin';
});

/* ---------- workshop password gate ---------- */
async function unlock() {
  const m = $('#gateMsg'), p = $('#wpass').value.trim();
  if (!apiReady()) { m.textContent = 'Set API_URL in app.js first.'; return; }
  if (!p) { m.textContent = 'Enter the password.'; return; }
  m.className = ''; m.textContent = 'Checking…';
  try {
    const j = await (await fetch(CONFIG.API_URL + '?action=check&pass=' + encodeURIComponent(p))).json();
    if (!j.ok) throw new Error('Wrong password');
    wpass = p; $('#gate').hidden = true; $('#enq').hidden = false; $('#f_studentName').focus();
  } catch (err) { m.className = 'bad'; m.textContent = err.message === 'Wrong password' ? 'Wrong password. Please try again.' : 'Could not connect: ' + err.message; }
}
$('#unlockBtn').onclick = unlock;
$('#wpass').onkeydown = e => { if (e.key === 'Enter') unlock(); };

/* ---------- registration form ---------- */
$('#fields').innerHTML = FIELDS.map(f => {
  const id = 'f_' + f.k, r = f.req ? 'required' : '';
  const inp = f.opts
    ? `<select id="${id}" name="${f.k}" ${r}><option value="">Select</option>${f.opts.map(o => `<option>${esc(o)}</option>`).join('')}</select>`
    : f.t === 'textarea' ? `<textarea id="${id}" name="${f.k}" rows="2"></textarea>`
    : `<input id="${id}" name="${f.k}" type="${f.t || 'text'}" ${r} ${f.ph ? 'inputmode="numeric" maxlength="16" placeholder="10-digit mobile number" autocomplete="off"' : ''}>`;
  const other = f.k === 'counselor' ? `<div class="fld" id="otherWrap" hidden><label for="f_counselorOther">Counselor name <i>*</i></label><input id="f_counselorOther" placeholder="Enter counselor name"></div>` : '';
  return `<div class="fld${f.wide ? ' wide' : ''}" id="w_${f.k}"><label for="${id}">${esc(f.l)}${f.req ? ' <i>*</i>' : ''}</label>${inp}</div>${other}`;
}).join('');
$('#f_date').value = ymd(new Date());
$('#f_counselor').onchange = e => { $('#otherWrap').hidden = e.target.value !== 'Other'; };
FIELDS.filter(f => f.ph).forEach(f => $('#f_' + f.k).onblur = e => { const d = phone(e.target.value); if (d) e.target.value = d; });

$('#enq').onsubmit = async e => {
  e.preventDefault();
  const msg = $('#formMsg'); msg.className = 'bad';
  document.querySelectorAll('.fld').forEach(x => x.classList.remove('err'));
  const data = { pass: wpass };
  FIELDS.forEach(f => data[f.k] = $('#f_' + f.k).value.trim());
  data.contact = phone(data.contact);
  if (data.parentsContact) data.parentsContact = phone(data.parentsContact);
  if (data.counselor === 'Other') data.counselor = $('#f_counselorOther').value.trim();
  const bad = (k, t) => { (k === 'counselorOther' ? $('#otherWrap') : $('#w_' + k)).classList.add('err'); msg.textContent = t; };
  if (!data.date) return bad('date', 'Select the date.');
  if (!data.studentName) return bad('studentName', 'Enter the student name.');
  if (!okPhone(data.contact)) return bad('contact', 'Enter a valid 10-digit Indian mobile number (starting with 6, 7, 8 or 9).');
  if (!data.program) return bad('program', 'Select a program.');
  if (data.email && !okMail(data.email)) return bad('email', 'Enter a valid email address.');
  if (data.parentsContact && !okPhone(data.parentsContact)) return bad('parentsContact', 'Parents contact number is not a valid Indian mobile number.');
  if (!data.counselor) return bad($('#f_counselor').value === 'Other' ? 'counselorOther' : 'counselor', 'Select the counselor, or enter the name if Other.');
  if (!apiReady()) { msg.textContent = 'Set API_URL in app.js first.'; return; }
  msg.className = ''; msg.textContent = 'Saving…';
  const btn = e.submitter; btn.disabled = true;
  try {
    const r = await (await fetch(CONFIG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data) })).json();
    if (!r.ok) { if (r.duplicate) $('#w_contact').classList.add('err'); throw new Error(r.error); }
    msg.className = 'ok'; msg.textContent = 'Registration saved for ' + data.studentName + '.';
    const d = $('#f_date').value;
    FIELDS.forEach(f => $('#f_' + f.k).value = ''); $('#f_counselorOther').value = ''; $('#otherWrap').hidden = true;
    $('#f_date').value = d;
  } catch (err) { msg.className = 'bad'; msg.textContent = err.message; }
  btn.disabled = false;
};

/* ---------- admin ---------- */
$('#loginBtn').onclick = () => { pin = $('#pin').value; load(); };
$('#pin').onkeydown = e => { if (e.key === 'Enter') $('#loginBtn').click(); };
$('#refresh').onclick = load;
['period', 'from', 'to', 'cn'].forEach(id => $('#' + id).onchange = apply);
$('#q').oninput = apply;
$('#period').addEventListener('change', () => document.querySelectorAll('.cust').forEach(x => x.hidden = $('#period').value !== 'custom'));

async function load() {
  const m = $('#loginMsg'); m.textContent = 'Loading…';
  try {
    const j = await (await fetch(CONFIG.API_URL + '?pin=' + encodeURIComponent(pin))).json();
    if (!j.ok) throw new Error(j.error);
    ALL = j.rows;
    const names = [...new Set([...CONFIG.COUNSELORS, ...ALL.map(r => r.counselor).filter(Boolean)])];
    const cur = $('#cn').value;
    $('#cn').innerHTML = '<option value="all">All counselors</option>' + names.map(n => `<option>${esc(n)}</option>`).join('');
    $('#cn').value = names.includes(cur) ? cur : 'all';
    $('#login').hidden = true; $('#dash').hidden = false; m.textContent = '';
    apply();
  } catch (err) { m.textContent = 'Could not load: ' + err.message; }
}

function range() {
  const p = $('#period').value, t = new Date(); t.setHours(0, 0, 0, 0);
  const today = ymd(t);
  if (p === 'today') return [today, today];
  if (p === 'week') { const s = new Date(t); s.setDate(t.getDate() - (t.getDay() + 6) % 7); return [ymd(s), '9999']; }
  if (p === 'month') return [ymd(new Date(t.getFullYear(), t.getMonth(), 1)), '9999'];
  if (p === 'custom') return [$('#from').value || '0000', $('#to').value || '9999'];
  return ['0000', '9999'];
}

function apply() {
  const [a, b] = range(), c = $('#cn').value, q = $('#q').value.toLowerCase();
  F = ALL.filter(r => r.date >= a && r.date <= b && (c === 'all' || r.counselor === c) &&
    (!q || [r.studentName, r.contact, r.school, r.parentsName].join(' ').toLowerCase().includes(q)))
    .sort((x, y) => (y.date + y.timestamp).localeCompare(x.date + x.timestamp));
  const tc = topOf(tally(F, 'counselor')), tp = topOf(tally(F, 'program')), ts = topOf(tally(F, 'source'));
  $('#stats').innerHTML = [['Total registrations', F.length], ['Top counselor', tc ? `${tc[0]} (${tc[1]})` : '–'],
    ['Top program', tp ? `${tp[0]} (${tp[1]})` : '–'], ['Top source', ts ? `${ts[0]} (${ts[1]})` : '–']]
    .map(([l, v]) => `<div class="stat"><b>${esc(v)}</b><span>${l}</span></div>`).join('');
  const day = tally(F, 'date'), dk = Object.keys(day).sort();
  draw('cCn', 'bar', tally(F, 'counselor'), 'Registrations');
  draw('cPr', 'doughnut', tally(F, 'program'));
  draw('cDay', 'line', Object.fromEntries(dk.map(k => [k, day[k]])), 'Registrations');
  draw('cSrc', 'bar', tally(F, 'source'), 'Registrations', 'y');
  $('#tbl').innerHTML = '<tr>' + COLS.map(c => `<th>${esc(c[1])}</th>`).join('') + '</tr>' +
    (F.length ? F.map(r => '<tr>' + COLS.map(c => `<td>${esc(r[c[0]])}</td>`).join('') + '</tr>').join('')
      : `<tr><td colspan="${COLS.length}">No registrations for this selection.</td></tr>`);
}

const PAL = ['#c8501e', '#5f6062', '#e8844a', '#8c8e90', '#a32a2a', '#f1b27f', '#3f4042', '#bfc1c3'];
function draw(id, type, obj, label, axis) {
  if (charts[id]) charts[id].destroy();
  const pie = type === 'doughnut';
  charts[id] = new Chart($('#' + id), {
    type, data: { labels: Object.keys(obj), datasets: [{ label, data: Object.values(obj),
      backgroundColor: pie ? PAL : '#c8501e', borderColor: type === 'line' ? '#c8501e' : undefined, tension: .3 }] },
    options: { indexAxis: axis || 'x', plugins: { legend: { display: pie } },
      scales: pie ? {} : { [axis === 'y' ? 'x' : 'y']: { beginAtZero: true, ticks: { precision: 0 } } } }
  });
}
document.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
  const a = document.createElement('a'); a.download = b.dataset.c + '.png';
  a.href = charts[b.dataset.c].toBase64Image(); a.click();
});

/* ---------- Excel download ---------- */
$('#xl').onclick = () => {
  const wb = XLSX.utils.book_new(), [a, b] = range();
  const sh = (name, rows) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{ Note: 'No data' }]), name);
  sh('Registrations', F.map(r => Object.fromEntries(COLS.map(c => [c[1], r[c[0]]]))));
  const progs = [...new Set(F.map(r => r.program || 'Not set'))];
  sh('Counselor Report', Object.keys(tally(F, 'counselor')).map(n => {
    const rows = F.filter(r => (r.counselor || 'Not set') === n), t = tally(rows, 'program');
    return { Counselor: n, Total: rows.length, ...Object.fromEntries(progs.map(p => [p, t[p] || 0])) };
  }));
  const d = tally(F, 'date');
  sh('Daily Summary', Object.keys(d).sort().map(k => ({ Date: k, Registrations: d[k] })));
  sh('Source Summary', Object.entries(tally(F, 'source')).map(([k, v]) => ({ Source: k, Registrations: v })));
  XLSX.writeFile(wb, `GJIMT_Workshop_${a === '0000' ? 'start' : a}_to_${b === '9999' ? ymd(new Date()) : b}.xlsx`);
};
