// Copy this file into a Google Apps Script project. See docs/google-sheets-setup.md.
const SHEET_NAME = 'Ответы';
const HEADERS = ['Дата и время (UTC)', 'Имя', 'Город', 'ID вакансии', 'Вакансия', 'Компания', 'Транспорт', 'Время в пути, мин', 'Расстояние, км', 'ID участника'];
const UUID_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
// [car minutes, car km, bus minutes, bus km]; tested against the site catalog.
const CITY_DATA = {
  kirov: { name: 'Киров', routes: [[3, 1.32, '', ''], [6, 3.95, '', ''], [5, 4.46, '', ''], [8, 5.42, '', '']] },
  'kirovo-chepetsk': { name: 'Кирово-Чепецк', routes: [[47, 44.99, '', ''], [48, 45.79, '', ''], [46, 43.58, '', '']] },
  pechora: { name: 'Печора', routes: [null, null, null] },
};

function offer_(id, mode) {
  const match = typeof id === 'string' && /^(kirov|kirovo-chepetsk|pechora)-offer-([1-4])$/.exec(id);
  if (!match) return null;
  const city = CITY_DATA[match[1]];
  const metrics = city.routes[Number(match[2]) - 1];
  if (metrics === undefined) return null;
  if (metrics === null) return mode === null ? { city: city.name, travel: ['', '', ''] } : null;
  if (mode === 'car') return { city: city.name, travel: ['Автомобиль', metrics[0], metrics[1]] };
  if (mode === 'bus' && metrics.length === 4) return { city: city.name, travel: ['Автобус', metrics[2], metrics[3]] };
  return null;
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
    sheet.setFrozenRows(1);
  } finally { lock.releaseLock(); }
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function receiptFor_(sheet, participantId) {
  const rows = sheet.getDataRange().getValues();
  const row = rows.slice(1).find(function (item) { return item[9] === participantId; });
  if (!row) return null;
  const recordedAt = new Date(row[0]).toISOString();
  const mode = row[6] === 'Автомобиль' ? 'car' : row[6] === 'Автобус' ? 'bus' : null;
  if (!offer_(row[3], mode) || (mode === null && row[6] !== '')) throw new Error('Invalid saved response.');
  return { participantId: participantId, vacancyId: row[3], mode: mode, recordedAt: recordedAt };
}

function parseSubmission_(event) {
  const raw = event && event.parameter && event.parameter.payload;
  if (typeof raw !== 'string' || raw.length > 2048) throw new Error('Invalid payload.');
  const value = JSON.parse(raw);
  if (!value || typeof value !== 'object' || typeof value.participantId !== 'string' || !UUID_RE.test(value.participantId)
    || typeof value.name !== 'string' || !value.name.trim() || value.name.trim().length > 80
    || /[\u0000-\u001f\u007f]/.test(value.name)
    || !offer_(value.vacancyId, value.mode)) throw new Error('Invalid submission.');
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
    // The first answer wins, including a different answer racing from another tab.
    if (existing) return json_({ ok: true, receipt: existing });
    const offer = offer_(data.vacancyId, data.mode);
    const recordedAt = new Date().toISOString();
    // Prefix untrusted text so Google Sheets cannot evaluate a name as a formula.
    sheet.appendRow([recordedAt, "'" + data.name, offer.city, data.vacancyId, 'Ваша специальность', 'Демо-работодатель',
      ...offer.travel, data.participantId]);
    SpreadsheetApp.flush();
    return json_({ ok: true, receipt: { participantId: data.participantId, vacancyId: data.vacancyId, mode: data.mode, recordedAt: recordedAt } });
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
    // The random participant ID is a receipt capability. Never return a name or list of responses.
    result = { ok: true, receipt: receiptFor_(sheet_(), params.participantId) };
  } catch (error) {
    result = { ok: false, error: 'Unable to verify response.' };
  }
  return ContentService.createTextOutput(callback + '(' + JSON.stringify(result) + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
}
