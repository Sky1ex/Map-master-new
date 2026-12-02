import { useId } from 'react';
import { SheetHandle } from './SheetHandle';
import type { Vacancy } from './data';
import { cities, routes } from './data';
import { getRouteForMode } from './data/selectors';
import { ArrowUpRight, ChevronDown } from 'lucide-react';

interface VacancyListProps {
  vacancies: Vacancy[];
  selectedVacancyId?: string;
  open: boolean;
  onToggle: () => void;
  onSelect: (vacancy: Vacancy) => void;
}

export function VacancyList({ vacancies, selectedVacancyId, open, onToggle, onSelect }: VacancyListProps) {
  const listId = useId();
  const count = vacancies.length;
  const word = count % 10 === 1 && count % 100 !== 11
    ? 'вакансия'
    : count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14)
      ? 'вакансии' : 'вакансий';

  return (
    <section className={`vacancy-list${open ? ' vacancy-list--open mobile-sheet--full' : ''}`} aria-label="Вакансии"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') { event.stopPropagation(); onToggle(); }
      }}>
      <SheetHandle full={open} onChange={(nextOpen) => { if (nextOpen !== open) onToggle(); }} controls={listId} />
      <button
        type="button"
        className="vacancy-list-toggle"
        aria-expanded={open}
        aria-controls={listId}
        onClick={onToggle}
      >
        <span className="vacancy-list-heading"><strong>Вакансии</strong><span>{count} {word}</span></span>
        <ChevronDown className={`vacancy-list-chevron${open ? ' vacancy-list-chevron--open' : ''}`} aria-hidden="true" />
      </button>
      <div id={listId} className="vacancy-list-content" hidden={!open}>
        {count === 0 ? <p className="vacancy-list-empty">Пока нет вакансий</p> : cities.map((city) => {
          const cityVacancies = vacancies.filter((vacancy) => vacancy.cityId === city.id);
          if (cityVacancies.length === 0) return null;
          return (
            <section className="vacancy-list-group" key={city.id} aria-labelledby={`${listId}-${city.id}`}>
              <h3 id={`${listId}-${city.id}`}>{city.name}</h3>
              <ul>
                {cityVacancies.map((vacancy) => (
                  <li key={vacancy.id}>
                    <button
                      type="button"
                      className="vacancy-list-item"
                      aria-pressed={vacancy.id === selectedVacancyId}
                      onClick={() => onSelect(vacancy)}
                    >
                      <span className="vacancy-list-position"><strong>{vacancy.title}</strong><span aria-hidden="true"><ArrowUpRight /></span></span>
                      <span>{vacancy.variant}</span>
                      <b>{vacancy.salary}</b>
                      {routes.some((route) => route.vacancyId === vacancy.id) && <span className="vacancy-list-commute">
                        {(['car', 'bus'] as const).map((mode) => {
                          const route = getRouteForMode(routes, vacancy.id, mode);
                          return route && <span key={mode}>{route.durationMinutes === undefined ? `Автобус №${route.busRef}` : `${mode === 'car' ? 'Авто' : 'Автобус'} ≈ ${route.durationMinutes} мин`}{route.distanceKm !== undefined && ` · ${route.distanceKm.toFixed(1)} км`}</span>;
                        })}
                      </span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </section>
  );
}
