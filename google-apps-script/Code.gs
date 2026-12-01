// Copy this file into a Google Apps Script project. See docs/google-sheets-setup.md.
const SHEET_NAME = 'Ответы';
const HEADERS = ['Имя пользователя', 'Город', 'Вакансия', 'Примерное время на автобусе, мин', 'Примерное время на автомобиле, мин'];
const UUID_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

const CITY_DATA = {
  kirov: { name: 'Киров', routes: [[3, 20], [6, 21], [5, 18], [8, 41]] },
  'kirovo-chepetsk': { name: 'Кирово-Чепецк', routes: [[47, 134], [48, 134], [46, 129]] },
  pechora: { name: 'Печора', routes: [null, null, null] },
};

function offer_(id, mode) {
  const match = typeof id === 'string' && /^(kirov|kirovo-chepetsk|pechora)-offer-([1-4])$/.exec(id);
  if (!match) return null;
  const city = CITY_DATA[match[1]];
  const route = city.routes[Number(match[2]) - 1];
  if (route === undefined || (route === null && mode !== null) || (route !== null && mode !== 'car' && mode !== 'bus')) return null;
  return {
    city: city.name,
    title: 'Вакансия ' + match[2],
    travelTimes: route === null ? ['', ''] : [route[1], route[0]],
  };
}

function spreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Set SPREADSHEET_ID in Script Properties.');
  return SpreadsheetApp.openById(id);
}

function sheet_() {
  const sheet = spreadsheet_().getSheetByName(SHEET_NAME);
  if (!sheet || sheet.getLastRow() === 0) throw new Error('Run setupSurvey first.');
  return sheet;
}

function setupSurvey() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('Sheet is busy. Try again.');
  try {
    const spreadsheet = spreadsheet_();
    const sheet = spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
    if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
    else if (sheet.getLastRow() === 1) {
      sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
      if (sheet.getMaxColumns() > HEADERS.length) sheet.getRange(1, HEADERS.length + 1, 1, sheet.getMaxColumns() - HEADERS.length).clearContent();
    }
    sheet.setFrozenRows(1);
  } finally { lock.releaseLock(); }
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function receiptFor_(sheet, participantId) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  const notes = sheet.getRange(2, 1, lastRow - 1, 1).getNotes();
  for (const [index, [note]] of notes.entries()) {
    try {
      const receipt = JSON.parse(note);
      if (receipt.participantId !== participantId || !offer_(receipt.vacancyId, receipt.mode)) continue;
      return receipt;
    } catch (error) {
      // Ignore records written before the current five-column survey layout.
    }
  }
  return null;
}

function parseSubmission_(event) {
  const raw = event && event.parameter && event.parameter.payload;
  if (typeof raw !== 'string' || raw.length > 2048) throw new Error('Invalid payload.');
  const value = JSON.parse(raw);
  if (!value || typeof value !== 'object' || typeof value.participantId !== 'string' || !UUID_RE.test(value.participantId)
    || typeof value.name !== 'string' || !value.name.trim() || value.name.trim().length > 80
    || /[\u0000-\u001f\u007f]/.test(value.name) || !offer_(value.vacancyId, value.mode)) throw new Error('Invalid submission.');
  return { participantId: value.participantId, name: value.name.trim(), vacancyId: value.vacancyId, mode: value.mode };
}

function doPost(event) {
  let lock;
  let acquired = false;
  try {
    const data = parseSubmission_(event);
    lock = LockService.getScriptLock();
    acquired = lock.tryLock(10000);
    if (!acquired) throw new Error('Busy.');
    const sheet = sheet_();
    const existing = receiptFor_(sheet, data.participantId);
    if (existing) return json_({ ok: true, receipt: existing });
    const offer = offer_(data.vacancyId, data.mode);
    const recordedAt = new Date().toISOString();
    const receipt = { participantId: data.participantId, vacancyId: data.vacancyId, mode: data.mode, recordedAt: recordedAt };
    sheet.appendRow(["'" + data.name, offer.city, offer.title, ...offer.travelTimes]);
    sheet.getRange(sheet.getLastRow(), 1).setNote(JSON.stringify(receipt));
    SpreadsheetApp.flush();
    return json_({ ok: true, receipt: receipt });
  } catch (error) {
    return json_({ ok: false, error: 'Unable to record response. Check deployment and sheet settings.' });
  } finally { if (acquired) lock.releaseLock(); }
}

function doGet(event) {
  const params = event && event.parameter || {};
  const callback = params.callback;
  if (typeof callback !== 'string' || !/^surveyReceipt_[a-f0-9_]{1,80}$/.test(callback)) {
    return ContentService.createTextOutput('/* Invalid callback */').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  let result;
  try {
    if (params.action !== 'status' || typeof params.participantId !== 'string' || !UUID_RE.test(params.participantId)) throw new Error('Invalid request.');
    result = { ok: true, receipt: receiptFor_(sheet_(), params.participantId) };
  } catch (error) {
    result = { ok: false, error: 'Unable to verify response.' };
  }
  return ContentService.createTextOutput(callback + '(' + JSON.stringify(result) + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
}
