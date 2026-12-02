/**
 * RSVP receiver for the NeenNeen & JameJame wedding card.
 *
 * Setup (one time):
 *  1. Create a Google Sheet, then Extensions → Apps Script.
 *  2. Paste this whole file into Code.gs and save.
 *  3. Deploy → New deployment → type "Web app"
 *       Execute as:      Me
 *       Who has access:  Anyone
 *  4. Copy the Web app URL (ends with /exec) into RSVP_ENDPOINT in index.html.
 *
 * Every submission adds a row. If a guest edits their answer, a new row is
 * added; the newest row for a name is their current answer.
 */

var SHEET_NAME = 'RSVP';
var HEADERS = ['เวลา', 'ชื่อ', 'มาได้มั้ย', 'answer'];

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var p = (e && e.parameter) || {};
    var name = String(p.name || '').trim().slice(0, 100);
    var answer = p.answer === 'yes' ? 'yes' : p.answer === 'no' ? 'no' : '';
    if (!name || !answer) return json({ ok: false, error: 'missing name or answer' });

    var sheet = getSheet();
    sheet.appendRow([
      new Date(),
      clean(name),
      answer === 'yes' ? 'มาได้' : 'มาไม่ได้',
      answer
    ]);
    return json({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

// Visiting the /exec URL in a browser just confirms the script is live.
function doGet() {
  return json({ ok: true, service: 'wedding-rsvp' });
}

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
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
