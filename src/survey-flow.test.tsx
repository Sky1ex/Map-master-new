// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { SURVEY_KEY } from './survey';

const leafletMap = vi.hoisted(() => ({
  invalidateSize: vi.fn(), setView: vi.fn(), fitBounds: vi.fn(), getContainer: () => document.body,
}));

vi.mock('react-leaflet', async () => {
  const { createElement } = await import('react');
  return {
    MapContainer: ({ children }: { children: React.ReactNode }) => createElement('div', { className: 'map' }, children),
    TileLayer: () => null, Tooltip: () => null, Polyline: () => null,
    Marker: ({ title }: { title: string }) => createElement('div', { className: 'map-marker', 'data-title': title }), useMap: () => leafletMap,
  };
});

let root: Root;
let container: HTMLDivElement;
const id = 'c6b0c9d1-7709-4e10-9875-e832689c920a';
const draft = { version: 1, participant: { id, name: 'Анна' } };
const choice = { vacancyId: 'kirov-offer-1', mode: 'car' };
function render() { act(() => root.render(createElement(App))); }
function click(selector: string) { act(() => container.querySelector<HTMLButtonElement>(selector)!.click()); }
function setName(value: string) {
  const input = container.querySelector<HTMLInputElement>('#participant-name')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
function submitName() { act(() => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))); }
async function flush() { await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); }); }
function answerStatus() {
  const script = document.querySelector<HTMLScriptElement>('script[data-survey-receipt]')!;
  const callback = new URL(script.src).searchParams.get('callback')!;
  const stored = JSON.parse(localStorage.getItem(SURVEY_KEY)!);
  (window as unknown as Record<string, (value: unknown) => void>)[callback]({ ok: true, receipt: {
    participantId: stored.participant.id, ...stored.choice, recordedAt: '2026-11-26T10:00:00Z',
  } });
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.clearAllMocks();
  localStorage.clear();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubEnv('VITE_GOOGLE_SCRIPT_URL', 'https://script.google.com/macros/s/example/exec');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('mobile survey flow', () => {
  it('requires a name before exposing vacancies and persists it for reload', () => {
    render();
    expect(container.querySelector('.map')).toBeNull();
    expect(container.querySelector('label')?.textContent).toContain('имя');
    setName('   ');
    submitName();
    expect(container.querySelector('.map')).toBeNull();
    setName('  Анна  ');
    submitName();
    expect(container.querySelector('.map')).not.toBeNull();
    expect(JSON.parse(localStorage.getItem(SURVEY_KEY)!).participant.name).toBe('Анна');
  });
  it('starts on Kirov and fits its vacancies without showing the full catalog map', () => {
    localStorage.setItem(SURVEY_KEY, JSON.stringify(draft));
    render();
    expect(container.querySelector('.city-tab--active')?.textContent).toBe('Киров');
    expect(leafletMap.fitBounds).toHaveBeenCalledWith([
      [58.58898, 49.64471], [58.602230, 49.677869], [58.61688, 49.65574], [58.605813, 49.603904],
    ], expect.objectContaining({ maxZoom: 12 }));
  });
  it('zooms to every vacancy in the selected city after a city change', () => {
    localStorage.setItem(SURVEY_KEY, JSON.stringify(draft));
    render();
    click('.city-tab:nth-child(2)');
    expect(leafletMap.fitBounds).toHaveBeenLastCalledWith([
      [58.553686, 50.032060], [58.547814, 50.050106], [58.53692, 50.02906],
    ], expect.objectContaining({ maxZoom: 14 }));
  });
  it('shows every vacancy in the list and on the map regardless of the selected city', () => {
    localStorage.setItem(SURVEY_KEY, JSON.stringify(draft));
    render();
    click('.vacancy-list-toggle');
    expect(container.querySelectorAll('.vacancy-list-item')).toHaveLength(10);
    expect(container.querySelectorAll('.map-marker')).toHaveLength(11);
  });
  it('moves a vacancy sheet between collapsed, default and full states', () => {
    localStorage.setItem(SURVEY_KEY, JSON.stringify(draft));
    render();
    click('.vacancy-list-toggle');
    click('.vacancy-list-item');
    const grabber = container.querySelector<HTMLButtonElement>('.vacancy-sheet .sheet-handle')!;
    const swipe = (from: number, to: number) => act(() => {
      const dispatch = (type: string, clientY: number) => grabber.dispatchEvent(Object.assign(
        new MouseEvent(type, { bubbles: true, clientY }), { pointerId: 1 },
      ));
      dispatch('pointerdown', from);
      dispatch('pointerup', to);
    });
    swipe(100, 180);
    expect(container.querySelector('.vacancy-sheet--collapsed')).not.toBeNull();
    swipe(180, 100);
    expect(container.querySelector('.vacancy-sheet--collapsed')).toBeNull();
    expect(container.querySelector('.vacancy-sheet.mobile-sheet--full')).toBeNull();
  });

  it('opens a bottom list, shows route metrics and returns to the list from details', () => {
    localStorage.setItem(SURVEY_KEY, JSON.stringify(draft));
    render();
    click('.vacancy-list-toggle');
    expect(container.querySelector<HTMLElement>('.vacancy-list-content')!.hidden).toBe(false);
    expect(container.querySelector('.vacancy-list-item')!.textContent).toContain('мин');
    click('.vacancy-list-item');
    expect(container.querySelector('.vacancy-sheet')).not.toBeNull();
    expect(container.querySelector('.vacancy-list')).toBeNull();
    click('[aria-label="Вернуться к списку вакансий"]');
    expect(container.querySelector('.vacancy-sheet')).toBeNull();
    expect(container.querySelector<HTMLElement>('.vacancy-list-content')!.hidden).toBe(true);
  });
  it.each(['.vacancy-list', '.vacancy-sheet'])('expands %s by swipe and restores its previous height', (panel) => {
    localStorage.setItem(SURVEY_KEY, JSON.stringify(draft));
    render();
    if (panel === '.vacancy-sheet') {
      click('.vacancy-list-toggle');
      click('.vacancy-list-item');
    }
    const grabber = container.querySelector<HTMLButtonElement>(`${panel} .sheet-handle`);
    expect(grabber).not.toBeNull();
    const swipe = (from: number, to: number) => act(() => {
      const dispatch = (type: string, clientY: number) => grabber!.dispatchEvent(Object.assign(
        new MouseEvent(type, { bubbles: true, clientY }), { pointerId: 1 },
      ));
      dispatch('pointerdown', from);
      dispatch('pointerup', to);
    });
    swipe(260, 140);
    expect(container.querySelector(`${panel}.mobile-sheet--full`)).not.toBeNull();
    if (panel === '.vacancy-list') expect(container.querySelector<HTMLElement>('.vacancy-list-content')!.hidden).toBe(false);
    swipe(50, 150);
    expect(container.querySelector(`${panel}.mobile-sheet--full`)).toBeNull();
    if (panel === '.vacancy-list') expect(container.querySelector<HTMLElement>('.vacancy-list-content')!.hidden).toBe(true);
    click(`${panel} .sheet-handle`);
    expect(container.querySelector(`${panel}.mobile-sheet--full`)).not.toBeNull();
  });
  it('locks pending choice before posting, prevents double submit and confirms only after receipt', async () => {
    localStorage.setItem(SURVEY_KEY, JSON.stringify(draft));
    let posts = 0;
    vi.stubGlobal('fetch', async () => { posts++; return { type: 'opaque' }; });
    render();
    click('.vacancy-list-toggle');
    click('.vacancy-list-item');
    click('.choice-submit');
    click('.choice-submit');
    expect(JSON.parse(localStorage.getItem(SURVEY_KEY)!).choice).toEqual(choice);
    expect(container.textContent).not.toContain('Ваш выбор записан');
    expect(container.querySelector<HTMLButtonElement>('.city-tab')!.disabled).toBe(true);
    await flush();
    expect(posts).toBe(1);
    await act(async () => answerStatus());
    expect(container.textContent).toContain('Ваш выбор записан');
    expect(JSON.parse(localStorage.getItem(SURVEY_KEY)!).receipt.recordedAt).toBe('2026-11-26T10:00:00Z');
    expect(container.querySelector('.choice-submit')).toBeNull();
  });
  it('restores an unconfirmed response and retries that same choice, not another one', async () => {
    localStorage.setItem(SURVEY_KEY, JSON.stringify({ ...draft, choice }));
    vi.stubGlobal('fetch', async () => ({ type: 'opaque' }));
    render();
    expect(container.querySelector('.choice-submit')?.textContent).toContain('Проверить запись');
    expect(container.querySelector('.vacancy-list')).toBeNull();
    click('.choice-submit');
    await flush();
    await act(async () => answerStatus());
    expect(container.textContent).toContain('Ваш выбор записан');
  });
  it('restores a final response without allowing a second choice or name entry', () => {
    const finalChoice = { vacancyId: 'kirovo-chepetsk-offer-2', mode: 'car' };
    localStorage.setItem(SURVEY_KEY, JSON.stringify({ ...draft, choice: finalChoice,
      receipt: { participantId: id, ...finalChoice, recordedAt: '2026-11-26T10:00:00Z' } }));
    render();
    expect(container.textContent).toContain('Ваш выбор записан');
    expect(container.querySelector('.survey-result')!.textContent).toContain('Выше оплата, обычный график');
    expect(container.querySelector('.survey-result')!.textContent).toContain('Кирово-Чепецк');
    expect(container.querySelector('.survey-result')!.textContent).toContain('Автомобиль');
    expect(container.querySelector('form')).toBeNull();
    expect(container.querySelector('.choice-submit')).toBeNull();
  });
  it('leaves choice editable if the Google endpoint has not been configured', () => {
    vi.stubEnv('VITE_GOOGLE_SCRIPT_URL', '');
    localStorage.setItem(SURVEY_KEY, JSON.stringify(draft));
    render();
    click('.vacancy-list-toggle'); click('.vacancy-list-item'); click('.choice-submit');
    expect(JSON.parse(localStorage.getItem(SURVEY_KEY)!).choice).toBeUndefined();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('не подключён');
  });
  it('does not silently start over if saved state is corrupted', () => {
    localStorage.setItem(SURVEY_KEY, 'broken');
    render();
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(container.querySelector('form')).toBeNull();
    expect(container.querySelector('.map')).toBeNull();
  });
  it('blocks submission if local persistence fails', () => {
    localStorage.setItem(SURVEY_KEY, JSON.stringify(draft));
    render();
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    click('.vacancy-list-toggle'); click('.vacancy-list-item'); click('.choice-submit');
    expect(fetcher).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    spy.mockRestore();
  });
});
