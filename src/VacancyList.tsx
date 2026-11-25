import { useId } from 'react';
import type { Vacancy } from './data';

interface VacancyListProps {
  cityName: string;
  vacancies: Vacancy[];
  selectedVacancyId?: string;
  open: boolean;
  onToggle: () => void;
  onSelect: (vacancy: Vacancy) => void;
}

export function VacancyList({ cityName, vacancies, selectedVacancyId, open, onToggle, onSelect }: VacancyListProps) {
  const listId = useId();
  const count = vacancies.length;
  const word = count % 10 === 1 && count % 100 !== 11
    ? 'вакансия'
    : count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14)
      ? 'вакансии' : 'вакансий';

  return (
    <section className="map-count vacancy-list" aria-label={`Вакансии: ${cityName}`}>
      <button
        type="button"
        className="vacancy-list-toggle"
        aria-expanded={open}
        aria-controls={listId}
        onClick={onToggle}
      >
        <span>{count} {word} в городе</span>
        <span className="vacancy-list-chevron" aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      <div id={listId} className="vacancy-list-content" hidden={!open}>
        <p className="vacancy-list-city">{cityName}</p>
        {count === 0 ? <p className="vacancy-list-empty">Пока нет вакансий</p> : (
          <ul>
            {vacancies.map((vacancy) => (
              <li key={vacancy.id}>
                <button
                  type="button"
                  className="vacancy-list-item"
                  aria-pressed={vacancy.id === selectedVacancyId}
                  onClick={() => onSelect(vacancy)}
                >
                  <strong>{vacancy.title}</strong>
                  <span>{vacancy.company}</span>
                  <b>{vacancy.salary}</b>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
