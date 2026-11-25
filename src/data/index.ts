import snapshot from './street-routes.json';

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
  durationMinutes: number;
  distanceKm?: number;
  summary: string;
  geometry: Coordinates[];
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

export const cities: City[] = [
  { id: 'kirov', name: 'Киров', center: [58.6036, 49.668], defaultZoom: 13 },
  { id: 'moscow', name: 'Москва', center: [55.7558, 37.6173], defaultZoom: 11 },
  { id: 'kazan', name: 'Казань', center: [55.7879, 49.1233], defaultZoom: 12 },
];

export const locations: UserLocation[] = snapshot.locations.map((location) => ({
  ...location, coordinates: location.coordinates as Coordinates,
}));

const vacancySeed: Array<Omit<Vacancy, 'id' | 'cityId' | 'coordinates'>> = [
  {
    title: 'Frontend-разработчик', company: 'Технологии Севера', address: 'ул. Московская, 12', salary: 'от 100 000 ₽', employmentType: 'Полная занятость', schedule: 'Гибкий график', experience: 'От 1 года',
    description: 'Разрабатывать интерфейсы сервисов для городских команд и поддерживать дизайн-систему продукта.', requirements: ['React и TypeScript', 'Понимание адаптивной вёрстки', 'Внимание к деталям'],
  },
  {
    title: 'Менеджер проектов', company: 'Городские решения', address: 'ул. Ленина, 84', salary: 'от 85 000 ₽', employmentType: 'Полная занятость', schedule: '5/2', experience: 'От 2 лет',
    description: 'Координировать цифровые проекты, держать связь с заказчиками и помогать команде выпускать результат вовремя.', requirements: ['Опыт ведения проектов', 'Сильные коммуникации', 'Умение работать с задачами'],
  },
  {
    title: 'Дизайнер интерфейсов', company: 'Новая среда', address: 'ул. Воровского, 43', salary: 'от 75 000 ₽', employmentType: 'Полная занятость', schedule: 'Гибкий график', experience: 'От 1 года',
    description: 'Создавать понятные мобильные сценарии и развивать визуальный язык продуктов компании.', requirements: ['Figma', 'Основы UX', 'Портфолио'],
  },
];

export const vacancies: Vacancy[] = cities.flatMap((city) => vacancySeed.map((vacancy, index) => {
  const destination = snapshot.destinations.find((item) => item.vacancyId === `${city.id}-vacancy-${index + 1}`)!;
  return {
    ...vacancy,
    id: destination.vacancyId,
    cityId: city.id,
    coordinates: destination.coordinates as Coordinates,
    address: `${city.name}, у остановки «${destination.stopName}» (демо-офис)`,
  };
}));

export const routes = snapshot.routes as Route[];
