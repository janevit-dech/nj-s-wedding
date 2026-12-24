/**
 * RSVP receiver for the NeenNeen & JameJame wedding card.
 *
 * Setup (one time), on the RSVP sheet
 * https://docs.google.com/spreadsheets/d/1sZ5Mk2kQEWGntLENqeEjuI-sNw2-wLjsAEJG939-ORo/edit :
 *  1. Extensions → Apps Script.
 *  2. Paste this whole file into Code.gs and save.
 *  3. Deploy → New deployment → type "Web app"
 *       Execute as:      Me
 *       Who has access:  Anyone
 *  4. Copy the Web app URL (ends with /exec) into RSVP_ENDPOINT in index.html.
 *
 * Writes to the FIRST tab of the sheet, columns:
 *   เวลา | ชื่อ | เข้าร่วม | จำนวน | ข้อความ
 * (same columns as the earlier rsvp.html script, so an existing Sheet keeps working).
 * Every submission adds a row. If a guest edits their answer, a new row is
 * added; the newest row for a name is their current answer.
 *
 * Name autocomplete: searches ONLY the column headed "IG/FB" (see GUEST_COLUMN) in
 * the tabs in GUEST_TABS, in the separate guest-list spreadsheet. Its ID is NOT
 * written here because this repo is public: set it in Apps Script → Project
 * Settings → Script Properties as GUEST_SHEET_ID. The card asks for
 * GET …/exec?action=guests&q=<typed text> and gets back a few matches, never the
 * whole list.
 */

var HEADERS = ['เวลา', 'ชื่อ', 'เข้าร่วม', 'จำนวน', 'ข้อความ'];
var ATTENDING = ['เข้าร่วม', 'ไม่สามารถเข้าร่วม'];
var GUEST_TABS = ['Jame', 'Neens'];
var GUEST_COLUMN = 'IG/FB';
var MIN_QUERY = 3;
var MAX_MATCHES = 6;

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

    getSheet().appendRow([new Date(), clean(name), attending, guests, clean(message)]);
    return json({ ok: true });
  } finally {
    lock.releaseLock();
  }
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

// Run this once by hand to grant access to the guest-list spreadsheet.
// The list is cached, so an edit in the sheet can take 5 minutes to show up.
function getGuests() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('guests');
  if (hit) return JSON.parse(hit);

  var id = PropertiesService.getScriptProperties().getProperty('GUEST_SHEET_ID');
  if (!id) return [];
  var ss = SpreadsheetApp.openById(id.trim());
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
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm:ss');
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
