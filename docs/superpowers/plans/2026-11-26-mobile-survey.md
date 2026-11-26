# Mobile Survey Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Мобильная панель вакансий и единственный подтверждённый ответ участника в Google Таблице.

**Architecture:** React хранит участника и pending/confirmed состояние локально. Same-origin serverless endpoint пересылает проверенный ответ в Apps Script, который атомарно записывает первый выбор. Предложение Vercel требует подтверждения до реализации серверного адаптера.

**Tech Stack:** React 19, TypeScript, CSS, Vitest/jsdom, Google Apps Script; предварительно Vercel Functions.

**Spec:** docs/superpowers/specs/2026-11-26-mobile-survey-design.md

## Global Constraints
- Один участник использует один телефон; одна неизменяемая вакансия на participantId.
- Нет сброса в интерфейсе; успех только после ответа сервера.
- Сохранять pending до отправки; повторять только исходный выбор.
- Не изменять маршрутный снимок и существующие пользовательские правки PROJECT_OVERVIEW.md.
- Не публиковать и не обращаться к реальной таблице без разрешения.
- Не размещать серверный секрет в клиентском коде.

## Review Focus
- Потеря ответа после успешной записи: повтор не создаёт вторую строку.
- Недоступное или испорченное localStorage: понятное сообщение, отсутствие молчаливого сброса.
- Одновременные запросы: первый ответ неизменяем, запись под ScriptLock.
- Имя начинается с =, +, -, @: таблица хранит текст, а не формулу.
- Узкий экран/клавиатура: элементы достижимы, панели не перекрываются.

### Task 1: Состояние участия
**Files:** Create src/survey.ts, src/survey.test.ts.
**Interfaces:** Participant { id: string; name: string }; Choice { vacancyId: string; mode: TransportMode }; SurveyState с version: 1, participant, pending и confirmed. loadSurvey(storage), saveSurvey(storage, state), submitChoice(endpoint, participant, choice): Promise<ConfirmedChoice>.
- [ ] Написать тесты: trim имени, запрет пустого/слишком длинного имени, восстановление после reload, повреждённое хранилище, исключение storage, HTTP/JSON ошибка, отсутствие подтверждения при ошибке.
- [ ] Запустить npm test -- src/survey.test.ts, убедиться в ожидаемых падениях.
- [ ] Реализовать типы, строгую проверку сохранённого состояния и fetch с таймаутом и проверкой ответа.
- [ ] Запустить тесты; PASS.

### Task 2: Мобильный список и поток опроса
**Files:** Modify src/VacancyList.tsx, src/VacancyList.test.ts, src/App.tsx, src/styles.css. Create src/SurveyEntry.tsx, src/SurveyEntry.test.tsx, src/survey-flow.test.tsx.
**Interfaces:** Использует survey.ts. VacancyList сохраняет существующий props-контракт; SurveyEntry принимает onSubmit(name: string).
- [ ] Написать тесты раскрытия списка, выбора/возврата, обязательного имени, повторных кликов, подтверждения и восстановления pending/confirmed; замокать карту и сеть.
- [ ] Запустить соответствующие тесты, зафиксировать ожидаемые падения.
- [ ] Реализовать нижнюю панель с aria-expanded, вертикальными карточками; детали и список взаимоисключающие. Встроить форму имени, состояние отправки/ошибки/подтверждения; при pending блокировать другой выбор и повторять исходный. После подтверждения восстановить выбранный город, вакансию и транспорт. Учесть панель в MapViewport и вернуть атрибуцию карты.
- [ ] Проверить тесты, build; вручную проверить 320/390/700/1280 px, landscape, клавиатуру и доступность кнопок.

### Task 3: Приём ответа и Google Sheets
**Files:** Create api/submit.ts, api/submit.test.ts, google-apps-script/Code.gs, google-apps-script/Code.test.ts, .env.example, docs/google-sheets-setup.md; при необходимости обновить package.json/lock и dev proxy.
**Interfaces:** POST /api/submit получает participantId, name, vacancyId, mode; возвращает { ok: true, choice: ConfirmedChoice } либо типизированную ошибку. APPS_SCRIPT_URL и APPS_SCRIPT_SECRET доступны только серверу. Script Properties: SPREADSHEET_ID и SUBMISSION_SECRET.
- [ ] Написать тесты недопустимых методов/полей/размера, неизвестной вакансии, таймаута upstream и поддельного успеха. Для Apps Script использовать VM/mocks таблицы и LockService: повтор ID, конфликт выбора, две конкурентные записи, формула в имени, неверный секрет.
- [ ] Запустить тесты и проверить ожидаемые падения.
- [ ] Реализовать endpoint с каноническими данными из каталога, Apps Script с блокировкой и неизменяемым ответом, фиксацией времени сервером; секрет проверять до доступа к таблице. Не использовать no-cors.
- [ ] Написать инструкцию создания закрытой таблицы, Script Properties, deployment, настройки server env и локального/production same-origin маршрута; перечислить квоты, публичность endpoint и ограничение уникальности браузером. Реальный endpoint по умолчанию не настроен, UI сообщает об этом без ложного успеха.
- [ ] Прогнать npm test, npm run build, npm run lint. Отдельно отметить исходные падения RouteDetails, если сохранились. Проверка реальной записи и дубля — после разрешения и развёртывания пользователем.
