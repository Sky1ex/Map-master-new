// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { submitChoice, readReceipt, validateEndpoint } from './survey-api';

const endpoint = 'https://script.google.com/macros/s/example/exec';
const participant = { id: 'c6b0c9d1-7709-4e10-9875-e832689c920a', name: 'Анна' };
const choice = { vacancyId: 'kirov-vacancy-1', mode: 'bus' as const };
const receipt = { participantId: participant.id, ...choice, recordedAt: '2026-11-26T10:00:00Z' };

function respond(value: unknown) {
  const script = document.querySelector<HTMLScriptElement>('script[data-survey-receipt]')!;
  const url = new URL(script.src);
  const callback = url.searchParams.get('callback')!;
  (window as unknown as Record<string, (value: unknown) => void>)[callback](value);
}

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('direct Apps Script transport', () => {
  it.each(['', 'http://script.google.com/macros/s/id/exec', 'https://evil.test/exec', 'https://script.google.com.evil.test/macros/s/id/exec', 'https://script.google.com/macros/s/id/dev'])('rejects unsafe or non-deployed endpoints %j', (url) => {
    expect(() => validateEndpoint(url)).toThrow();
  });
  it('uses a simple POST and requires a separately verified receipt before succeeding', async () => {
    let sentBody: URLSearchParams | undefined;
    vi.stubGlobal('fetch', async (_url: string, options: RequestInit) => {
      expect(options.mode).toBe('no-cors');
      sentBody = options.body as URLSearchParams;
      return { type: 'opaque' };
    });
    const promise = submitChoice(endpoint, participant, choice);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(JSON.parse(sentBody!.get('payload')!)).toEqual({ participantId: participant.id, name: 'Анна', ...choice });
    const script = document.querySelector<HTMLScriptElement>('script[data-survey-receipt]')!;
    const url = new URL(script.src);
    expect(url.searchParams.get('participantId')).toBe(participant.id);
    expect(url.searchParams.has('name')).toBe(false);
    respond({ ok: true, receipt });
    await expect(promise).resolves.toEqual(receipt);
    expect(document.querySelector('script[data-survey-receipt]')).toBeNull();
  });
  it('rejects malformed receipts rather than treating an opaque POST as confirmation', async () => {
    const promise = readReceipt(endpoint, participant.id);
    respond({ ok: true, receipt: { ...receipt, participantId: 'someone-else' } });
    await expect(promise).rejects.toThrow();
  });
  it('returns no receipt when the record is not yet written', async () => {
    const promise = readReceipt(endpoint, participant.id);
    respond({ ok: true, receipt: null });
    await expect(promise).resolves.toBeNull();
  });
  it('times out and removes the script and callback', async () => {
    vi.useFakeTimers();
    const promise = readReceipt(endpoint, participant.id);
    const script = document.querySelector<HTMLScriptElement>('script[data-survey-receipt]')!;
    const callback = new URL(script.src).searchParams.get('callback')!;
    const assertion = expect(promise).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(10000);
    await assertion;
    expect(document.querySelector('script[data-survey-receipt]')).toBeNull();
    expect((window as unknown as Record<string, unknown>)[callback]).toBeUndefined();
  });
  it('still checks the receipt if the POST response is lost', async () => {
    vi.stubGlobal('fetch', async () => { throw new Error('network'); });
    const promise = submitChoice(endpoint, participant, choice);
    await new Promise((resolve) => setTimeout(resolve, 0));
    respond({ ok: true, receipt });
    await expect(promise).resolves.toEqual(receipt);
  });
  it('does not silently succeed when the record never appears', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', async () => ({ type: 'opaque' }));
    const promise = submitChoice(endpoint, participant, choice);
    const assertion = expect(promise).rejects.toThrow();
    for (let i = 0; i < 3; i++) {
      await vi.advanceTimersByTimeAsync(1500);
      respond({ ok: true, receipt: null });
    }
    await assertion;
  });
});
