import { describe, expect, it } from 'vitest';
import { getCityVacancies, getRouteForMode } from './data/selectors';
import { vacancies, routes } from './data';

describe('vacancy map data selectors', () => {
  it('contains a street-network car geometry for every vacancy outside Pechora', () => {
    for (const vacancy of vacancies.filter(({ cityId }) => cityId !== 'pechora')) {
      const route = getRouteForMode(routes, vacancy.id, 'car');
      expect(route?.geometry.length).toBeGreaterThan(3);
    }
  });
  it('returns only vacancies belonging to the selected city', () => {
    const result = getCityVacancies(vacancies, 'kirov');

    expect(result.length).toBeGreaterThan(0);
    expect(result.every((vacancy) => vacancy.cityId === 'kirov')).toBe(true);
  });

  it('returns the requested transport route for a vacancy', () => {
    const result = getRouteForMode(routes, 'kirov-offer-1', 'bus');

    expect(result?.mode).toBe('bus');
    expect(result?.stops?.length).toBeGreaterThan(1);
    expect(result?.busRef).toBe('40');
  });

  it('returns no route when the vacancy has no route for that mode', () => {
    expect(getRouteForMode(routes, 'kirov-offer-1', 'bike')).toBeUndefined();
  });
});
