import { describe, expect, it } from 'vitest';
import { createParticipant, loadSurvey, saveSurvey, lockChoice, confirmChoice, SURVEY_KEY } from './survey';

function memoryStorage() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } };
}
const participant = { id: 'c6b0c9d1-7709-4e10-9875-e832689c920a', name: 'Анна' };
const draft = { version: 1 as const, participant };
const choice = { vacancyId: 'kirov-offer-1', mode: 'bus' as const };

describe('survey persistence', () => {
  it('normalizes the participant name and creates an unguessable identity', () => {
    const result = createParticipant('  Анна  ');
    expect(result.name).toBe('Анна');
    expect(result.id).toMatch(/^[a-f0-9-]{36}$/);
    expect(createParticipant('Анна').id).not.toBe(result.id);
  });
  it.each(['   ', 'a'.repeat(81), 'Анна\nИванова'])('rejects an invalid name %j', (name) => {
    expect(() => createParticipant(name)).toThrow();
  });
  it('restores the same participant and pending choice after reload', () => {
    const storage = memoryStorage();
    expect(loadSurvey(storage)).toBeNull();
    saveSurvey(storage, draft);
    lockChoice(storage, draft, choice);
    expect(loadSurvey(storage)).toEqual({ ...draft, choice });
  });
  it('never replaces the first choice, even from a stale tab', () => {
    const storage = memoryStorage();
    saveSurvey(storage, draft);
    lockChoice(storage, draft, choice);
    const result = lockChoice(storage, draft, { vacancyId: 'kirovo-chepetsk-offer-2', mode: 'car' });
    expect(result.choice).toEqual(choice);
  });
  it('only persists a confirmed choice with a valid receipt for the participant', () => {
    const storage = memoryStorage();
    saveSurvey(storage, { ...draft, choice });
    const receipt = { participantId: participant.id, ...choice, recordedAt: '2026-11-26T10:00:00.000Z' };
    confirmChoice(storage, { ...draft, choice }, receipt);
    expect(loadSurvey(storage)?.receipt).toEqual(receipt);
    expect(() => confirmChoice(storage, { ...draft, choice }, { ...receipt, participantId: 'other' })).toThrow();
  });
  it('uses the authoritative saved choice when another tab won the race', () => {
    const storage = memoryStorage();
    saveSurvey(storage, { ...draft, choice });
    const receipt = { participantId: participant.id, vacancyId: 'kirovo-chepetsk-offer-2', mode: 'car' as const, recordedAt: '2026-11-26T10:00:00.000Z' };
    expect(confirmChoice(storage, { ...draft, choice }, receipt).choice).toEqual({ vacancyId: 'kirovo-chepetsk-offer-2', mode: 'car' });
  });
  it.each(['not json', '{"version":9}', JSON.stringify({ ...draft, choice: { vacancyId: 'missing', mode: 'bus' } }), JSON.stringify({ ...draft, receipt: {} })])('does not silently reset corrupt state', (raw) => {
    const storage = memoryStorage();
    storage.setItem(SURVEY_KEY, raw);
    expect(() => loadSurvey(storage)).toThrow();
  });
  it('surfaces unavailable storage rather than allowing an unsaved submission', () => {
    const storage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
    expect(() => loadSurvey(storage)).toThrow();
    expect(() => saveSurvey(storage, draft)).toThrow();
  });
});
