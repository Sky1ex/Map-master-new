// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VacancyList } from './VacancyList';
import { vacancies } from './data';

let container: HTMLDivElement;
let root: Root;
const onSelect = vi.fn();
const onToggle = vi.fn();

function renderList(open = true, selectedVacancyId?: string) {
  act(() => root.render(createElement(VacancyList, {
    vacancies,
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
    renderList(false);
    const toggle = container.querySelector<HTMLButtonElement>('.vacancy-list-toggle')!;
    expect(toggle.textContent).toContain('10 вакансий');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector<HTMLElement>('.vacancy-list-content')!.hidden).toBe(true);
    act(() => toggle.click());
    expect(onToggle).toHaveBeenCalledOnce();
    renderList();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelector<HTMLElement>('.vacancy-list-content')!.hidden).toBe(false);
  });

  it('selects the clicked vacancy and marks the selected item', () => {
    const vacancy = vacancies[1];
    renderList(true, vacancy.id);
    const buttons = container.querySelectorAll<HTMLButtonElement>('.vacancy-list-item');
    expect(buttons).toHaveLength(10);
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[1].textContent).toContain(vacancy.variant);
    expect(buttons[1].textContent).toContain(vacancy.salary);
    act(() => buttons[1].click());
    expect(onSelect).toHaveBeenCalledWith(vacancy);
  });

  it('groups all vacancies under their city headings', () => {
    renderList();
    const groups = container.querySelectorAll<HTMLElement>('.vacancy-list-group');
    expect([...groups].map((group) => group.querySelector('h3')?.textContent)).toEqual(['Киров', 'Кирово-Чепецк', 'Печора']);
    expect([...groups].map((group) => group.querySelectorAll('.vacancy-list-item').length)).toEqual([4, 3, 3]);
  });

  it('keeps all vacancies visible when another city is selected on the map', () => {
    renderList();
    expect(container.querySelectorAll<HTMLButtonElement>('.vacancy-list-item')).toHaveLength(10);
    act(() => container.querySelectorAll<HTMLButtonElement>('.vacancy-list-item')[4].click());
    expect(onSelect).toHaveBeenCalledWith(vacancies[4]);
    expect(onSelect.mock.calls[0][0].cityId).toBe('kirovo-chepetsk');
  });
});
