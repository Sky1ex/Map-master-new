// Copy this file into a Google Apps Script project. See docs/google-sheets-setup.md.
const SHEET_NAME = 'Ответы';
const HEADERS = ['Дата и время (UTC)', 'Имя', 'Город', 'ID вакансии', 'Вакансия', 'Компания', 'Транспорт', 'Время в пути, мин', 'Расстояние, км', 'ID участника'];
const UUID_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const POSITIONS = [
  ['Frontend-разработчик', 'Технологии Севера'],
  ['Менеджер проектов', 'Городские решения'],
  ['Дизайнер интерфейсов', 'Новая среда'],
];
// [car minutes, car km, bus minutes, bus km]; keep aligned with street-routes.json.
const CITY_DATA = {
  kirov: { name: 'Киров', routes: [[2, 1.04, 10, 1.04], [3, 1.95, 13, 1.92], [4, 2.8, 17, 2.86]] },
  moscow: { name: 'Москва', routes: [[2, 1.12, 10, 1.12], [4, 2.02, 14, 2.02], [5, 2.82, 17, 2.81]] },
  kazan: { name: 'Казань', routes: [[2, 1.18, 11, 1.18], [4, 2.18, 15, 2.18], [5, 2.63, 16, 2.62]] },
};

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
  if (!mode || !/^(kirov|moscow|kazan)-vacancy-[123]$/.test(row[3])) throw new Error('Invalid saved response.');
  return { participantId: participantId, vacancyId: row[3], mode: mode, recordedAt: recordedAt };
}

function parseSubmission_(event) {
  const raw = event && event.parameter && event.parameter.payload;
  if (typeof raw !== 'string' || raw.length > 2048) throw new Error('Invalid payload.');
  const value = JSON.parse(raw);
  if (!value || typeof value !== 'object' || typeof value.participantId !== 'string' || !UUID_RE.test(value.participantId)
    || typeof value.name !== 'string' || !value.name.trim() || value.name.trim().length > 80
    || /[\u0000-\u001f\u007f]/.test(value.name)
    || typeof value.vacancyId !== 'string' || !/^(kirov|moscow|kazan)-vacancy-[123]$/.test(value.vacancyId)
    || (value.mode !== 'car' && value.mode !== 'bus')) throw new Error('Invalid submission.');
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
    const parts = data.vacancyId.split('-vacancy-');
    const index = Number(parts[1]) - 1;
    const city = CITY_DATA[parts[0]];
    const position = POSITIONS[index];
    const metrics = city.routes[index];
    const offset = data.mode === 'car' ? 0 : 2;
    const recordedAt = new Date().toISOString();
    // Prefix untrusted text so Google Sheets cannot evaluate a name as a formula.
    sheet.appendRow([recordedAt, "'" + data.name, city.name, data.vacancyId, position[0], position[1],
      data.mode === 'car' ? 'Автомобиль' : 'Автобус', metrics[offset], metrics[offset + 1], data.participantId]);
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
