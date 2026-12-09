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
 * Guest-list autocomplete: add a tab named "รายชื่อ" (see GUEST_SHEET below)
 * with one guest name per row in column A. The card fetches it via
 * GET …/exec?action=guests. No tab yet → the card keeps its built-in list.
 */

var HEADERS = ['เวลา', 'ชื่อ', 'เข้าร่วม', 'จำนวน', 'ข้อความ'];
var ATTENDING = ['เข้าร่วม', 'ไม่สามารถเข้าร่วม'];
var GUEST_SHEET = 'รายชื่อ'; // tab holding the guest list for autocomplete

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var p = (e && e.parameter) || {};
    var name = String(p.name || '').trim().slice(0, 100);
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

// GET …/exec           → liveness check
// GET …/exec?action=guests → guest list (JSON) for the name autocomplete
function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'guests') {
    return json({ ok: true, guests: getGuests() });
  }
  return json({ ok: true, service: 'wedding-rsvp' });
}

function getGuests() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GUEST_SHEET);
  if (!sheet || sheet.getLastRow() === 0) return [];
  return sheet.getRange(1, 1, sheet.getLastRow(), 1).getValues()
    .map(function (row) { return String(row[0]).trim(); })
    .filter(function (s, i) {
      return s && !(i === 0 && (s === 'ชื่อ' || s.toLowerCase() === 'name')); // skip a header row
    });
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
