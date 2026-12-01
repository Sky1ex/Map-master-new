import additionalRoutes from './additional-routes.json';

export type Coordinates = [number, number];
export type TransportMode = 'car' | 'bus';

export interface City {
  id: string;
  name: string;
  center: Coordinates;
  defaultZoom: number;
}

export interface UserLocation {
  cityId: string;
  coordinates: Coordinates;
  label: string;
}

export interface Vacancy {
  id: string;
  cityId: string;
  title: string;
  company: string;
  variant: string;
  address: string;
  coordinates: Coordinates;
  salary: string;
  employmentType: string;
  schedule: string;
  experience: string;
  description: string;
  requirements: string[];
  applyUrl?: string;
}

export interface Route {
  id: string;
  vacancyId: string;
  mode: TransportMode;
  durationMinutes?: number;
  distanceKm?: number;
  summary: string;
  geometry: Coordinates[];
  geometrySegments?: Coordinates[][];
  stops?: string[];
  busRef?: string;
  durationNote: string;
  source: {
    name: string;
    url: string;
    fetchedAt: string;
    license: string;
    attribution: string;
    relationId?: number;
  };
}

const kirov: City = { id: 'kirov', name: 'Киров', center: [58.600, 49.641], defaultZoom: 12 };
const chepetsk: City = { id: 'kirovo-chepetsk', name: 'Кирово-Чепецк', center: [58.578, 49.849], defaultZoom: 10 };
const pechora: City = { id: 'pechora', name: 'Печора', center: [65.1394, 57.1968], defaultZoom: 12 };
export const cities = [kirov, chepetsk, pechora];

const start: Coordinates = [58.582086, 49.651626];
export const locations: UserLocation[] = [kirov, chepetsk].map(({ id }) => ({
  cityId: id, label: 'Демо-точка отправления в Кирове', coordinates: start,
}));

const kirovSites: Coordinates[] = [[58.58898, 49.64471], [58.602230, 49.677869], [58.61688, 49.65574], [58.605813, 49.603904]];
const chepetskSites: Coordinates[] = [[58.553686, 50.032060], [58.547814, 50.050106], [58.53692, 50.02906]];
const pechoraSites: Coordinates[] = [[65.12824, 57.15646], [65.15056, 57.23720], [65.14103, 57.22021]];
const office = 'Пн–пт, 9:00–18:00';
const evening = 'Пн–пт, 12:00–21:00';
const flexible = 'Пн–пт, начало с 8:00 до 10:00 на выбор, длительность рабочего дня не меняется';

const offers: [City, Coordinates, string, number, string, boolean?][] = [
  [kirov, kirovSites[0], 'Ближайший офис', 70, office],
  [kirov, kirovSites[1], 'Гибкое начало дня', 65, flexible],
  [kirov, kirovSites[2], 'Офис в другом районе', 80, office],
  [kirov, kirovSites[3], 'Выше оплата, позже окончание', 90, evening],
  [chepetsk, chepetskSites[0], 'Два дня из дома', 85, office, true],
  [chepetsk, chepetskSites[1], 'Выше оплата, обычный график', 100, office],
  [chepetsk, chepetskSites[2], 'Максимальная зарплата в городе', 115, evening],
  [pechora, pechoraSites[0], 'Высокая оплата, сменный график', 130, '2/2, смены по 12 часов, в том числе в выходные по графику'],
  [pechora, pechoraSites[1], 'Высокая оплата, обычная пятидневка', 110, office],
  [pechora, pechoraSites[2], 'Гибкое начало дня', 95, flexible],
];

export const vacancies: Vacancy[] = cities.flatMap((city) => offers.filter(([offerCity]) => offerCity === city)
  .map(([, coordinates, variant, salary, schedule, hybrid], index): Vacancy => ({
      id: `${city.id}-offer-${index + 1}`, cityId: city.id, coordinates, variant,
      title: `Вакансия ${index + 1}`, company: 'Демо-работодатель', address: `${city.name}, демо-площадка №${index + 1}`,
      salary: `${salary} 000 ₽ на руки`, schedule, employmentType: 'Полная занятость', experience: 'По вашей специальности',
      description: `Обязанности и уровень должности соответствуют вашей специальности и опыту. ${hybrid ? 'Три дня в офисе, два дня из дома.' : 'Работа на месте.'}`,
      requirements: ['Официальное оформление по ТК РФ', 'Полная занятость'],
  })));

export const routes = Object.values(additionalRoutes) as Route[];
