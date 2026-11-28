import { vacancies, routes, type TransportMode } from './data';

export const SURVEY_KEY = 'rabota-ryadom.survey.catalog-2';
export interface Participant { id: string; name: string }
export interface Choice { vacancyId: string; mode: TransportMode | null }
export interface Receipt extends Choice { participantId: string; recordedAt: string }
export interface SurveyState { version: 1; participant: Participant; choice?: Choice; receipt?: Receipt }
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;
const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

export function normalizeName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 80 || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new Error('Введите имя: от 1 до 80 символов, без переносов строк.');
  }
  return trimmed;
}

export function createParticipant(name: string): Participant {
  return { id: crypto.randomUUID(), name: normalizeName(name) };
}

export function isChoice(value: unknown): value is Choice {
  if (!isRecord(value) || !vacancies.some((vacancy) => vacancy.id === value.vacancyId)) return false;
  const available = routes.filter((route) => route.vacancyId === value.vacancyId);
  return available.length ? available.some((route) => route.mode === value.mode) : value.mode === null;
}

export function isReceipt(value: unknown, participantId: string): value is Receipt {
  return isRecord(value) && isChoice(value) && value.participantId === participantId
    && typeof value.recordedAt === 'string' && Number.isFinite(Date.parse(value.recordedAt));
}

function validateState(value: unknown): asserts value is SurveyState {
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.participant)
    || typeof value.participant.id !== 'string' || !uuidPattern.test(value.participant.id)
    || typeof value.participant.name !== 'string' || normalizeName(value.participant.name) !== value.participant.name
    || (value.choice !== undefined && !isChoice(value.choice))
    || (value.receipt !== undefined && (!isReceipt(value.receipt, value.participant.id) || !isChoice(value.choice)
      || value.receipt.vacancyId !== value.choice.vacancyId || value.receipt.mode !== value.choice.mode))) {
    throw new Error('Сохранённые данные опроса повреждены. Обратитесь к организатору, не очищая данные браузера.');
  }
}

export function loadSurvey(storage: StoragePort): SurveyState | null {
  const raw = storage.getItem(SURVEY_KEY);
  if (raw === null) return null;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error('Не удалось прочитать сохранённый ответ. Обратитесь к организатору.'); }
  validateState(value);
  return value;
}

export function saveSurvey(storage: StoragePort, state: SurveyState): void {
  validateState(state);
  storage.setItem(SURVEY_KEY, JSON.stringify(state));
}

export function lockChoice(storage: StoragePort, state: SurveyState, choice: Choice): SurveyState {
  const current = loadSurvey(storage) ?? state;
  if (current.choice) return current;
  const next = { ...current, choice };
  saveSurvey(storage, next);
  return next;
}

export function confirmChoice(storage: StoragePort, state: SurveyState, receipt: Receipt): SurveyState {
  if (!state.choice || !isReceipt(receipt, state.participant.id)) throw new Error('Не удалось проверить запись ответа.');
  const next: SurveyState = { ...state, choice: { vacancyId: receipt.vacancyId, mode: receipt.mode }, receipt };
  saveSurvey(storage, next);
  return next;
}
