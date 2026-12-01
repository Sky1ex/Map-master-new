import { useState, type FormEvent } from 'react';
import { BriefcaseBusiness, UserRound } from 'lucide-react';
import type { Route, Vacancy } from './data';
import type { SurveyState } from './survey';

export function SurveyEntry({ onSubmit, error }: { onSubmit: (name: string) => void; error: string }) {
  const [name, setName] = useState('');
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); onSubmit(name); };
  return (
    <main className="survey-entry">
      <section className="survey-welcome" aria-labelledby="welcome-title">
        <div className="welcome-map" aria-hidden="true"><span className="welcome-home"><UserRound /></span><span className="welcome-path" /><span className="welcome-work"><BriefcaseBusiness /></span></div>
        <p className="welcome-brand">Работа рядом</p>
        <h1 id="welcome-title">Какую работу<br />вы выберете?</h1>
        <p className="welcome-description">Посмотрите вакансии на карте, сравните условия и дорогу до работы. Выберите ту, которая подходит вам больше всего.</p>
        <form onSubmit={submit}>
          <label htmlFor="participant-name">Ваше имя</label>
          <input id="participant-name" name="name" autoComplete="given-name" enterKeyHint="go" maxLength={80} required
            value={name} onChange={(event) => setName(event.target.value)} placeholder="Как к вам обращаться?"
            aria-describedby={error ? 'entry-error entry-privacy' : 'entry-privacy'} aria-invalid={!!error} />
          {error && <p id="entry-error" className="survey-error" role="alert">{error}</p>}
          <button className="primary-button" type="submit">Перейти к вакансиям</button>
        </form>
        <p id="entry-privacy" className="survey-privacy">Это демонстрация для опроса о выборе места работы. Имя сохраняется в этом браузере. Нажимая «Выбрать вакансию», вы передаёте имя и свой выбор организатору через Google Таблицу.</p>
      </section>
    </main>
  );
}

export function SurveyResult({ state, vacancy, cityName, route }: { state: SurveyState; vacancy: Vacancy; cityName: string; route?: Route }) {
  return (
    <section className="vacancy-sheet survey-result" aria-labelledby="result-title" role="status">
      <span className="result-check" aria-hidden="true">✓</span>
      <h2 id="result-title">Ваш выбор записан</h2>
      <p className="result-thanks">{state.participant.name}, спасибо за участие в опросе!</p>
      <div className="result-vacancy">
        <h3>{vacancy.title}</h3><p>{vacancy.variant}</p><strong>{vacancy.salary}</strong><p>{cityName}</p>
        {route && <p>{route.durationMinutes === undefined ? route.summary : `${route.mode === 'car' ? 'Автомобиль' : 'Автобус'}: ≈ ${route.durationMinutes} мин`}{route.distanceKm !== undefined && ` · ${route.distanceKm.toFixed(1)} км`}</p>}
      </div>
      <p className="result-note">Ответ сохранён. Выбрать другую вакансию или изменить ответ нельзя. Эту страницу можно закрыть.</p>
    </section>
  );
}
