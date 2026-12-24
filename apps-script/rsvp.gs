/**
 * RSVP receiver for the NeenNeen & JameJame wedding card.
 *
 * Lives inside the guest-list spreadsheet (the one with the Jame and Neens tabs).
 *
 * Setup (one time):
 *  1. In that spreadsheet: Extensions → Apps Script.
 *  2. Paste this whole file into Code.gs and save.
 *  3. Run "setup" once and allow access. It adds the RSVP tab.
 *  4. Deploy → New deployment → type "Web app"
 *       Execute as:      Me
 *       Who has access:  Anyone
 *  5. Copy the Web app URL (ends with /exec) into RSVP_ENDPOINT in index.html.
 *
 * Answers go to the tab named "RSVP" (created if missing), columns:
 *   เวลา | ชื่อ | เข้าร่วม | จำนวน | ข้อความ | ตรงกับแขก | สถานะการจับคู่ | มากับ (ในลิสต์) | คนนอกลิสต์ (+1) | นับจริง | หมายเหตุ
 * ตรงกับแขก and สถานะการจับคู่ are filled in by hand; the script leaves them blank.
 * A companion whose name is in the guest list goes in "มากับ (ในลิสต์)", anyone else in "คนนอกลิสต์ (+1)".
 * นับจริง is the headcount without double counting (see recount). It is worked out
 * again after every RSVP and every hand edit; the total is in N1.
 * (same columns as the earlier rsvp.html script, so an existing Sheet keeps working).
 * Every submission adds a row. If a guest edits their answer, a new row is
 * added; the newest row for a name is their current answer.
 *
 * Name autocomplete: searches ONLY the column headed "IG/FB" (see GUEST_COLUMN) in
 * the tabs in GUEST_TABS. The card asks for GET …/exec?action=guests&q=<typed text>
 * and gets back a few matches, never the whole list.
 *
 * @OnlyCurrentDoc
 */

var HEADERS = ['เวลา', 'ชื่อ', 'เข้าร่วม', 'จำนวน', 'ข้อความ', 'ตรงกับแขก', 'สถานะการจับคู่', 'มากับ (ในลิสต์)', 'คนนอกลิสต์ (+1)', 'นับจริง', 'หมายเหตุ'];
var UNCHECKED = ' (ยังไม่ได้เช็กกับลิสต์)';
var ATTENDING = ['เข้าร่วม', 'ไม่สามารถเข้าร่วม'];
var ANSWER_TAB = 'RSVP';
var GUEST_TABS = ['Jame', 'Neens'];
var GUEST_COLUMN = 'IG/FB';
var MIN_QUERY = 3;
var MAX_MATCHES = 6;

// Run once by hand: asks for permission, adds the RSVP tab, and logs what it found.
function setup() {
  recount(getSheet());
  CacheService.getScriptCache().remove('guests');
  console.log('RSVP tab ready. IG/FB names found: ' + getGuests().length);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var p = (e && e.parameter) || {};
    var name = String(p.name || '').trim().replace(/^@+/, '').slice(0, 100);
    var attending = ATTENDING.indexOf(p.attending) >= 0 ? p.attending : '';
    if (!name || !attending) return json({ ok: false, error: 'missing name or attending' });

    var guests = attending === ATTENDING[0] ? Math.min(4, Math.max(1, parseInt(p.guests, 10) || 1)) : '';
    var message = String(p.message || '').trim().slice(0, 500);

    var companions = sortCompanions(guests > 1 ? p.companions : '', guests - 1);

    var sheet = getSheet();
    sheet.appendRow([new Date(), clean(name), attending, guests, clean(message), '', '',
      clean(companions.listed), clean(companions.extra)]);
    try { recount(sheet); } catch (err) { console.error(err); } // the RSVP is already saved
    return json({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

// Recount when someone fixes a name or a number by hand in the RSVP tab.
function onEdit(e) {
  var sheet = e.range.getSheet();
  if (sheet.getName() === ANSWER_TAB && e.range.getColumn() <= 9) recount(sheet);
}

// Fills นับจริง and หมายเหตุ for every row.
function recount(sheet) {
  sheet = sheet && sheet.getLastRow ? sheet : getSheet();
  var n = sheet.getLastRow() - 1;
  if (n < 1) return;
  sheet.getRange(2, 10, n, 2).setValues(countRows(sheet.getRange(2, 1, n, 9).getValues()));
  if (!sheet.getRange(1, 13).getValue()) {
    sheet.getRange(1, 13).setValue('รวมคนมางาน');
    sheet.getRange(1, 14).setFormula('=SUM(J2:J)');
  }
}

// Each person is counted once:
//  - several answers from one person → only the newest row counts
//  - a companion who also answered themselves → counted in their own row
//  - a companion named by two friends → counted in the first of those rows
// Rows are the same person when ตรงกับแขก (or, if blank, ชื่อ) is the same.
function countRows(rows) {
  function key(v) { return 'k:' + String(v).trim().replace(/^@+/, '').toLowerCase(); }
  function split(v) {
    return String(v).replace(UNCHECKED, '').split(',').map(function (s) { return s.trim(); }).filter(String);
  }

  var personOf = {}; // any name used → person
  rows.forEach(function (r) {
    if (String(r[5]).trim()) personOf[key(r[1])] = personOf[key(r[5])] = key(r[5]);
  });
  function person(v) { return personOf[key(v)] || key(v); }

  var newest = {};
  rows.forEach(function (r, i) { if (String(r[1]).trim()) newest[person(r[1])] = i; });

  var brought = {};
  return rows.map(function (r, i) {
    if (!String(r[1]).trim()) return ['', ''];
    var me = person(r[1]);
    if (newest[me] !== i) return [0, 'คำตอบเก่า ใช้แถวล่าสุดแทน'];
    if (r[2] !== ATTENDING[0]) return [0, ''];

    var count = Math.max(1, Number(r[3]) || 1);
    var notes = [];
    var here = {};
    function skip(name, why) { count--; notes.push(name + ' ' + why); }
    function check(name, listed) {
      var p = person(name);
      if (p === me || here[p]) return skip(name, 'ใส่ชื่อซ้ำในแถวนี้');
      here[p] = true;
      if (newest[p] !== undefined) {
        return skip(name, rows[newest[p]][2] === ATTENDING[0] ? 'ตอบเองแล้ว' : 'ตอบเองว่าไม่มา ช่วยเช็กอีกที');
      }
      // Two +1s with the same nickname may be different people, so only match listed guests.
      if (listed && brought[p]) return skip(name, 'มีเพื่อนอีกคนใส่ชื่อแล้ว');
      if (listed) brought[p] = true;
    }
    split(r[7]).forEach(function (name) { check(name, true); });
    split(r[8]).forEach(function (name) { check(name, false); });
    return [Math.max(1, count), notes.length ? 'ไม่นับซ้ำ: ' + notes.join(', ') : ''];
  });
}

// Splits the companions (one per line) into guests we already invited and +1s.
// A problem reading the guest list must never lose the RSVP itself.
function sortCompanions(text, max) {
  var names = String(text || '').split('\n').map(function (n) {
    return n.trim().replace(/^@+/, '').slice(0, 100);
  }).filter(String).slice(0, Math.max(0, max || 0));
  if (!names.length) return { listed: '', extra: '' };

  var guests = [];
  try { guests = getGuests(); } catch (err) { console.error(err); }
  if (!guests.length) return { listed: '', extra: names.join(', ') + UNCHECKED };

  var listed = [];
  var extra = [];
  names.forEach(function (n) {
    var hit = guests.filter(function (g) { return g.toLowerCase() === n.toLowerCase(); })[0];
    if (hit) listed.push(hit); else extra.push(n);
  });
  return { listed: listed.join(', '), extra: extra.join(', ') };
}

// GET …/exec                        → liveness check
// GET …/exec?action=guests&q=<text> → IG/FB names containing <text> (JSON)
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'guests') return json({ ok: true, guests: findGuests(p.q) });
  return json({ ok: true, service: 'wedding-rsvp' });
}

function findGuests(q) {
  q = String(q || '').trim().replace(/^@+/, '').toLowerCase();
  if (q.length < MIN_QUERY) return [];
  return getGuests().filter(function (n) {
    return n.toLowerCase().indexOf(q) >= 0;
  }).slice(0, MAX_MATCHES);
}

// The list is cached, so an edit in the sheet can take 5 minutes to show up.
function getGuests() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('guests');
  if (hit) return JSON.parse(hit);

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var seen = {};
  var out = [];
  GUEST_TABS.forEach(function (tab) {
    readGuestColumn(ss.getSheetByName(tab)).forEach(function (v) {
      var n = String(v).trim().replace(/^@+/, '');
      var key = 'k:' + n.toLowerCase();
      if (!n || seen[key]) return;
      seen[key] = true;
      out.push(n);
    });
  });
  if (out.length) cache.put('guests', JSON.stringify(out), 300);
  return out;
}

// Only this column is read: the others hold private notes.
function readGuestColumn(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function (h) {
    return String(h).replace(/\s/g, '').toUpperCase();
  });
  var col = headers.indexOf(GUEST_COLUMN) + 1;
  if (!col) return [];
  return sheet.getRange(2, col, sheet.getLastRow() - 1, 1).getValues()
    .map(function (r) { return r[0]; });
}

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  // Added last, so the guest tabs keep their place.
  var sheet = ss.getSheetByName(ANSWER_TAB) || ss.insertSheet(ANSWER_TAB, ss.getSheets().length);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm:ss');
  }
  // Sheets made before the companion columns existed get their headers added.
  for (var col = 8; col <= HEADERS.length; col++) {
    var cell = sheet.getRange(1, col);
    if (!cell.getValue()) cell.setValue(HEADERS[col - 1]);
  }
  return sheet;
}

// Stop a name like "=HYPERLINK(...)" from being run as a formula.
function clean(s) {
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
