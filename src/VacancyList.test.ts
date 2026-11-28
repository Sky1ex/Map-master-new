// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VacancyList } from './VacancyList';
import { vacancies } from './data';
import { getCityVacancies } from './data/selectors';

let container: HTMLDivElement;
let root: Root;
const onSelect = vi.fn();
const onToggle = vi.fn();

function renderList(cityId = 'kirov', open = true, selectedVacancyId?: string) {
  act(() => root.render(createElement(VacancyList, {
    cityName: cityId === 'kirov' ? 'Киров' : 'Кирово-Чепецк',
    vacancies: getCityVacancies(vacancies, cityId),
    open,
    selectedVacancyId,
    onSelect,
    onToggle,
  })));
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  vi.clearAllMocks();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('city vacancy list', () => {
  it('provides a collapsible list controlled by its toggle', () => {
    renderList('kirov', false);
    const toggle = container.querySelector<HTMLButtonElement>('.vacancy-list-toggle')!;
    expect(toggle.textContent).toContain('4 вакансии в городе');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector<HTMLElement>('.vacancy-list-content')!.hidden).toBe(true);
    act(() => toggle.click());
    expect(onToggle).toHaveBeenCalledOnce();
    renderList();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelector<HTMLElement>('.vacancy-list-content')!.hidden).toBe(false);
  });

  it('selects the clicked vacancy and marks the selected item', () => {
    const vacancy = getCityVacancies(vacancies, 'kirov')[1];
    renderList('kirov', true, vacancy.id);
    const buttons = container.querySelectorAll<HTMLButtonElement>('.vacancy-list-item');
    expect(buttons).toHaveLength(4);
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[1].textContent).toContain(vacancy.variant);
    expect(buttons[1].textContent).toContain(vacancy.salary);
    act(() => buttons[1].click());
    expect(onSelect).toHaveBeenCalledWith(vacancy);
  });

  it('replaces city vacancies and click targets when the city changes', () => {
    renderList();
    renderList('kirovo-chepetsk');
    expect(container.querySelector('.vacancy-list-city')!.textContent).toBe('Кирово-Чепецк');
    const buttons = container.querySelectorAll<HTMLButtonElement>('.vacancy-list-item');
    expect(buttons).toHaveLength(3);
    act(() => buttons[0].click());
    expect(onSelect).toHaveBeenCalledWith(getCityVacancies(vacancies, 'kirovo-chepetsk')[0]);
    expect(onSelect.mock.calls[0][0].cityId).toBe('kirovo-chepetsk');
  });
});
