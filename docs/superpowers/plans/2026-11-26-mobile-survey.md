# Mobile Survey Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Мобильная панель вакансий и единственный подтверждённый ответ участника в Google Таблице.

**Architecture:** React хранит участника и pending/confirmed состояние локально. По уточнению пользователя собственного сервера нет: простой POST напрямую в Apps Script и read-only JSONP-проверка подтверждения. Скрипт атомарно записывает первый ответ под ScriptLock.

**Tech Stack:** React 19, TypeScript, CSS, Vitest/jsdom, Google Apps Script, статический хостинг.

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

### Task 3: Приём ответа и Google Sheets — без собственного сервера
**Files:** Create src/survey-api.ts, src/survey-api.test.ts, google-apps-script/Code.gs, google-apps-script/Code.test.ts, .env.example, docs/google-sheets-setup.md; обновить README и исключения локальных env.
**Interfaces:** submitChoice(endpoint, participant, choice): Promise<Receipt>; readReceipt(endpoint, participantId): Promise<Receipt | null>. Простой POST отправляет participantId/name/vacancyId/mode. doGet action=status возвращает JSONP { ok: true, receipt: Receipt | null }, без имени. Script Properties: SPREADSHEET_ID. Публичный VITE_GOOGLE_SCRIPT_URL подставляется при сборке.
- [ ] Написать тесты валидации endpoint, opaque POST без ложного успеха, потерянного ответа, таймаута/очистки callback, неправильного ID в подтверждении. VM/mocks Google API: первый ответ побеждает, повтор не добавляет строку, недоступная блокировка не допускает запись, формула в имени, некорректные поля, отсутствие имени в статусе, недоверенный callback и согласованность каталога.
- [ ] Запустить тесты и проверить ожидаемые падения.
- [ ] Реализовать транспорт, Apps Script с проверкой полей и каноническим каталогом, ScriptLock, временем Google и защитой от формул. Не считать no-cors ответ подтверждением. Не публиковать скрипт автоматически.
- [ ] Написать инструкцию закрытой таблицы, Script Properties, анонимного Apps Script deployment, настройки env при сборке. Описать CORS/JSONP, квоты, публичность endpoint и ограничение уникальности браузером.
- [ ] Прогнать npm test, npm run build, npm run lint. Отдельно отметить исходные падения RouteDetails, если сохранились. Проверка реальной записи и дубля — после разрешения и развёртывания пользователем.
