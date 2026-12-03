// GJIMT Workshop Registration – Google Apps Script backend
// Paste in Extensions > Apps Script of your Google Sheet, then Deploy > Web app (new version after every edit)
const SHEET_NAME        = 'Workshop Registrations';
const ADMIN_PIN         = '1234';     // CHANGE THIS (admin dashboard)
const WORKSHOP_PASSWORD = 'Bingo';    // password to open the registration page
const DUP_BY_DATE       = false;      // false: one registration per mobile number ever; true: one per number per date

const KEYS = ['timestamp','date','studentName','contact','program','category','dob','email',
  'parentsName','parentsContact','marks10','marks12','school','source','address','counselor'];
const HEAD = ['Timestamp','Date','Student Name','Contact No.','Program','Category','DOB','E-Mail Id',
  'Parents Name','Parents Contact No.','10th Marks','12th Marks/Stream','School','Source','House Address','Counselor'];

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEAD);
    sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold').setBackground('#c8501e').setFontColor('#fff');
    sh.setFrozenRows(1);
    ['A:D','G:G','J:K'].forEach(r => sh.getRange(r).setNumberFormat('@'));
  }
  return sh;
}
const out_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
function phone_(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.length === 12 && d.indexOf('91') === 0) d = d.slice(2);
  else if (d.length === 11 && d[0] === '0') d = d.slice(1);
  return d;
}
const okPhone_ = d => /^[6-9]\d{9}$/.test(d);
const day_ = v => v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(v);

function doPost(e) {                               // save a registration
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const d = JSON.parse(e.postData.contents);
    if (d.pass !== WORKSHOP_PASSWORD) return out_({ ok: false, error: 'Wrong workshop password' });
    d.contact = phone_(d.contact); d.parentsContact = d.parentsContact ? phone_(d.parentsContact) : '';
    if (!d.studentName || !d.date || !d.program || !d.counselor) return out_({ ok: false, error: 'Required fields missing' });
    if (!okPhone_(d.contact)) return out_({ ok: false, error: 'Enter a valid 10-digit Indian mobile number' });
    if (d.parentsContact && !okPhone_(d.parentsContact)) return out_({ ok: false, error: 'Parents contact number is not valid' });
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) return out_({ ok: false, error: 'Email address is not valid' });
    const sh = sheet_(), rows = sh.getDataRange().getValues().slice(1);
    const dup = rows.some(r => phone_(r[3]) === d.contact && (!DUP_BY_DATE || day_(r[1]) === d.date));
    if (dup) return out_({ ok: false, duplicate: true, error: 'This mobile number is already registered' });
    d.timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    sh.appendRow(KEYS.map(k => String(d[k] || '')));
    return out_({ ok: true });
  } catch (err) { return out_({ ok: false, error: String(err) });
  } finally { try { lock.releaseLock(); } catch (x) {} }
}
function doGet(e) {
  const p = e.parameter || {};
  if (p.action === 'check')                        // unlock the registration page
    return out_(p.pass === WORKSHOP_PASSWORD ? { ok: true } : { ok: false, error: 'Wrong password' });
  if (!p.pin || p.pin !== ADMIN_PIN) return out_({ ok: false, error: 'Wrong PIN' });
  const rows = sheet_().getDataRange().getValues().slice(1).map(r => {
    const o = {}; KEYS.forEach((k, i) => o[k] = day_(r[i])); return o; });
  return out_({ ok: true, rows });
}
