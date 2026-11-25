import type { Route, Vacancy } from './index';

export const getCityVacancies = (allVacancies: Vacancy[], cityId: string) =>
  allVacancies.filter((vacancy) => vacancy.cityId === cityId);

export const getRouteForMode = (allRoutes: Route[], vacancyId: string, mode: string) =>
  allRoutes.find((route) => route.vacancyId === vacancyId && route.mode === mode);
