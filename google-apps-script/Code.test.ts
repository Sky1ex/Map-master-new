import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it } from 'vitest';
import { cities, routes, vacancies } from '../src/data';

const participantId = 'c6b0c9d1-7709-4e10-9875-e832689c920a';
let rows: unknown[][];
let locked: boolean;
let canLock: boolean;
let api: { doPost: (event: unknown) => { text: string }; doGet: (event: unknown) => { text: string }; setupSurvey: () => void };
function post(overrides = {}) {
  return JSON.parse(api.doPost({ parameter: { payload: JSON.stringify({ participantId, name: 'Анна', vacancyId: 'kirov-offer-1', mode: 'bus', ...overrides }) } }).text);
}
function status(id = participantId, callback = 'surveyReceipt_abc') {
  return api.doGet({ parameter: { action: 'status', participantId: id, callback } }).text;
}

beforeEach(() => {
  rows = [['Дата', 'Имя', 'Город', 'ID вакансии', 'Вакансия', 'Компания', 'Транспорт', 'Минуты', 'Км', 'ID участника']];
  locked = false; canLock = true;
  const sheet = {
    getDataRange: () => ({ getValues: () => rows.map((row) => [...row]) }),
    appendRow: (row: unknown[]) => { if (!locked) throw new Error('write outside lock'); rows.push(row); },
    setFrozenRows() {}, getLastRow: () => rows.length,
  };
  const context = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: (key: string) => key === 'SPREADSHEET_ID' ? 'private-sheet' : null }) },
    SpreadsheetApp: { openById: () => ({ getSheetByName: () => sheet }), flush() {} },
    LockService: { getScriptLock: () => ({ tryLock: () => { locked = canLock; return canLock; }, releaseLock: () => { locked = false; } }) },
    ContentService: { MimeType: { JSON: 'json', JAVASCRIPT: 'js' }, createTextOutput: (text: string) => ({ text, setMimeType() { return this; } }) },
  };
  api = runInNewContext(`${readFileSync(new URL('./Code.gs', import.meta.url), 'utf8')}\n({ doPost, doGet, setupSurvey });`, context);
});

describe('Google Apps Script sheet receiver', () => {
  it('records canonical vacancy/route values under a lock and returns a receipt', () => {
    const result = post({ company: 'Injected company', durationMinutes: 999 });
    expect(result.ok).toBe(true);
    expect(rows).toHaveLength(2);
    expect(rows[1].slice(1)).toEqual(["'Анна", 'Киров', 'kirov-offer-1', 'Ваша специальность', 'Демо-работодатель', 'Автобус', '', '', participantId]);
    expect(locked).toBe(false);
    expect(result.receipt.participantId).toBe(participantId);
    expect(result.receipt.recordedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
  it('returns the first choice for repeated requests, even if the later choice differs', () => {
    const first = post();
    const second = post({ vacancyId: 'kirovo-chepetsk-offer-2', mode: 'car', name: 'Другое имя' });
    expect(second.receipt).toEqual(first.receipt);
    expect(rows).toHaveLength(2);
  });
  it('does not write if another execution holds the lock', () => {
    canLock = false;
    expect(post().ok).toBe(false);
    expect(rows).toHaveLength(1);
  });
  it.each([
    { participantId: 'guessable' }, { name: '  ' }, { name: 'a'.repeat(81) }, { name: 'Анна\nИванова' },
    { vacancyId: 'unknown' }, { mode: 'bike' }, { name: 'a'.repeat(3000) },
  ])('rejects invalid input %j without a sheet row', (input) => {
    expect(post(input).ok).toBe(false);
    expect(rows).toHaveLength(1);
  });
  it.each(['=IMPORTXML("evil")', '+SUM(1,2)', '-10', '@SUM(1,2)'])('stores formula-like names as text %j', (name) => {
    expect(post({ name }).ok).toBe(true);
    expect(rows[1][1]).toBe(`'${name}`);
  });
  it('exposes a read-only receipt without name, company or other sheet rows', () => {
    post();
    const response = status();
    expect(response).toMatch(/^surveyReceipt_abc\(/);
    expect(response).not.toContain('Анна');
    expect(response).not.toContain('Демо-работодатель');
    const body = JSON.parse(response.slice('surveyReceipt_abc('.length, -2));
    expect(body.receipt.vacancyId).toBe('kirov-offer-1');
    expect(rows).toHaveLength(2);
  });
  it('does not reveal anyone else’s receipt for a missing identifier', () => {
    post();
    expect(status('de387cbe-744a-4152-a69a-94ca97817492')).toBe('surveyReceipt_abc({"ok":true,"receipt":null});');
  });
  it('does not echo untrusted callback code', () => {
    post();
    const response = status(participantId, 'alert(document.cookie)//');
    expect(response).not.toContain('alert');
    expect(response).not.toContain(participantId);
  });
  it('keeps the server catalog aligned with every frontend vacancy and mode', () => {
    for (const [index, vacancy] of vacancies.entries()) {
      const available = routes.filter((item) => item.vacancyId === vacancy.id);
      const modes = available.length ? available.map(({ mode }) => mode) : [null];
      for (const [modeIndex, mode] of modes.entries()) {
        const id = `c6b0c9d1-7709-4e10-9875-${String(index * 2 + modeIndex).padStart(12, '0')}`;
        const result = post({ participantId: id, vacancyId: vacancy.id, mode });
        expect(result.ok).toBe(true);
        const row = rows[rows.length - 1];
        const route = available.find((item) => item.mode === mode);
        expect(row.slice(2, 6)).toEqual([cities.find((city) => city.id === vacancy.cityId)!.name, vacancy.id, vacancy.title, vacancy.company]);
        expect(row.slice(7, 9)).toEqual([route?.durationMinutes ?? '', route?.distanceKm ?? '']);
        expect(JSON.parse(status(id).slice('surveyReceipt_abc('.length, -2)).receipt.mode).toBe(mode);
      }
    }
  });
});
