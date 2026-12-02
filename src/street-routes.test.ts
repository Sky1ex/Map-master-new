import { describe, expect, it } from 'vitest';
import { cities, locations, routes, vacancies } from './data';

const metres = (a: number[], b: number[]) => {
  const lat = (a[0] + b[0]) * Math.PI / 360;
  return Math.hypot((a[0] - b[0]) * 111_195, (a[1] - b[1]) * 111_195 * Math.cos(lat));
};

describe('static street routes', () => {
  it('has 4/3/3 offers and no departure point or routes in Pechora', () => {
    expect(cities.map((city) => [city.name, vacancies.filter((vacancy) => vacancy.cityId === city.id).length])).toEqual([
      ['Киров', 4], ['Кирово-Чепецк', 3], ['Печора', 3],
    ]);
    expect(vacancies.map(({ cityId, title }) => [cityId, title])).toEqual([
      ['kirov', 'Вакансия 1'], ['kirov', 'Вакансия 2'], ['kirov', 'Вакансия 3'], ['kirov', 'Вакансия 4'],
      ['kirovo-chepetsk', 'Вакансия 1'], ['kirovo-chepetsk', 'Вакансия 2'], ['kirovo-chepetsk', 'Вакансия 3'],
      ['pechora', 'Вакансия 1'], ['pechora', 'Вакансия 2'], ['pechora', 'Вакансия 3'],
    ]);
    expect(locations.some((location) => location.cityId === 'pechora')).toBe(false);
    for (const vacancy of vacancies) {
      const modes = routes.filter((route) => route.vacancyId === vacancy.id).map((route) => route.mode).sort();
      expect(modes).toEqual(vacancy.cityId === 'pechora' ? [] : ['bus', 'car']);
    }
    expect(locations[0].coordinates).toEqual(locations[1].coordinates);
    const distances = ['kirov-offer-1', 'kirov-offer-3', 'kirovo-chepetsk-offer-1'].map(
      (id) => routes.find((route) => route.vacancyId === id && route.mode === 'car')!.distanceKm!,
    );
    expect(distances[1]).toBeGreaterThan(distances[0]);
    expect(distances[2]).toBeGreaterThan(distances[1]);
  });

  it('places the shared start and each offer at the requested coordinates', () => {
    expect(locations.map(({ coordinates }) => coordinates)).toEqual([[58.582086, 49.651626], [58.582086, 49.651626]]);
    expect(vacancies.map(({ coordinates }) => coordinates)).toEqual([
      [58.58898, 49.64471], [58.602230, 49.677869], [58.61688, 49.65574], [58.605813, 49.603904],
      [58.553686, 50.032060], [58.547814, 50.050106], [58.53692, 50.02906],
      [65.12824, 57.15646], [65.15056, 57.23720], [65.14103, 57.22021],
    ]);
  });

  it('gives every offer its own map coordinates and address', () => {
    expect(new Set(vacancies.map(({ coordinates }) => coordinates.join(','))).size).toBe(vacancies.length);
    expect(new Set(vacancies.map(({ address }) => address)).size).toBe(vacancies.length);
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

  it('lists bus 103 stops and calculated travel metrics without a continuous map line', () => {
    const trips = routes.filter(({ vacancyId, mode }) => vacancyId.startsWith('kirovo-chepetsk-') && mode === 'bus');
    expect(trips.map(({ stops }) => stops?.at(-1))).toEqual(['Рынок', 'Рынок', '7-й микрорайон']);
    for (const trip of trips) {
      expect(trip.busRef).toBe('103');
      expect(trip.stops?.[0]).toBe('Областная больница');
      expect(trip.geometry).toEqual([]);
      expect(trip.durationMinutes).toBeGreaterThan(0);
      expect(trip.distanceKm).toBeGreaterThan(0);
    }
  });

  it('follows streets without synthetic jumps and reaches the displayed locations', () => {
    for (const route of routes.filter(({ mode }) => mode === 'car')) {
      const vacancy = vacancies.find((item) => item.id === route.vacancyId)!;
      const user = locations.find((item) => item.cityId === vacancy.cityId)!;
      expect(route.geometry.length, route.id).toBeGreaterThan(10);
      expect(metres(route.geometry[0], user.coordinates), route.id).toBeLessThan(60);
      expect(metres(route.geometry.at(-1)!, vacancy.coordinates), route.id).toBeLessThan(60);
      // Full OSRM geometry can have longer straight segments than city bus paths.
      // The source ways across the bridge to Dymkovo include a ~538 m edge.
      const maxSegmentMetres = route.mode === 'car' ? 1_000 : vacancy.id === 'kirov-offer-4' ? 600 : 400;
      for (let i = 1; i < route.geometry.length; i++) {
        expect(metres(route.geometry[i - 1], route.geometry[i]), route.id).toBeLessThan(maxSegmentMetres);
      }
      expect(route.durationMinutes).toBeGreaterThan(0);
      expect(route.distanceKm).toBeGreaterThan(0);
    }
  });
});
