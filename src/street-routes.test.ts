import { describe, expect, it } from 'vitest';
import { cities, locations, routes, vacancies } from './data';

const metres = (a: number[], b: number[]) => {
  const lat = (a[0] + b[0]) * Math.PI / 360;
  return Math.hypot((a[0] - b[0]) * 111_195, (a[1] - b[1]) * 111_195 * Math.cos(lat));
};

describe('static street routes', () => {
  it('has both transport modes for all nine vacancies', () => {
    expect(cities).toHaveLength(3);
    expect(vacancies).toHaveLength(9);
    expect(routes).toHaveLength(18);
    for (const vacancy of vacancies) {
      expect(routes.filter((route) => route.vacancyId === vacancy.id).map((route) => route.mode).sort()).toEqual(['bus', 'car']);
    }
  });

  it('stores provenance and a download date for every route', () => {
    for (const route of routes) {
      expect(route).toHaveProperty('source.url', expect.stringMatching(/^https:\/\//));
      expect(route).toHaveProperty('source.fetchedAt', expect.stringMatching(/^\d{4}-\d{2}-\d{2}/));
      expect(route).toHaveProperty('source.license', 'ODbL-1.0');
      if (route.mode === 'bus') {
        expect(route).toHaveProperty('busRef', expect.any(String));
        expect(route).toHaveProperty('source.relationId', expect.any(Number));
        expect(route.stops!.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('follows streets without synthetic jumps and reaches the displayed locations', () => {
    for (const route of routes) {
      const vacancy = vacancies.find((item) => item.id === route.vacancyId)!;
      const user = locations.find((item) => item.cityId === vacancy.cityId)!;
      expect(route.geometry.length, route.id).toBeGreaterThan(10);
      expect(metres(route.geometry[0], user.coordinates), route.id).toBeLessThan(60);
      expect(metres(route.geometry.at(-1)!, vacancy.coordinates), route.id).toBeLessThan(60);
      for (let i = 1; i < route.geometry.length; i++) {
        expect(metres(route.geometry[i - 1], route.geometry[i]), route.id).toBeLessThan(400);
      }
      expect(route.durationMinutes).toBeGreaterThan(0);
      expect(route.distanceKm).toBeGreaterThan(0);
    }
  });
});
