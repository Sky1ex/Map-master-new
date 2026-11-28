import { useEffect, useRef, useState } from 'react';
import { confirmChoice, createParticipant, loadSurvey, lockChoice, saveSurvey, SURVEY_KEY, type Choice, type SurveyState } from './survey';
import { submitChoice, validateEndpoint } from './survey-api';

const storageMessage = 'Не удалось прочитать или сохранить данные на телефоне. Разрешите сохранение данных сайта и перезагрузите страницу. Не очищайте уже сохранённый ответ.';
function readInitial(): { state: SurveyState | null; fatal: string } {
  try { return { state: loadSurvey(window.localStorage), fatal: '' }; }
  catch { return { state: null, fatal: storageMessage }; }
}

export function useSurvey() {
  const [initial] = useState(readInitial);
  const [state, setState] = useState(initial.state);
  const [fatal, setFatal] = useState(initial.fatal);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== SURVEY_KEY && event.key !== null) return;
      try {
        const saved = loadSurvey(window.localStorage);
        if (!saved) { setFatal('Данные опроса удалены в другой вкладке. Обратитесь к организатору.'); return; }
        setState(saved);
      } catch { setFatal(storageMessage); }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const enter = (name: string) => {
    setError('');
    try {
      const existing = loadSurvey(window.localStorage);
      const next: SurveyState = existing ?? { version: 1, participant: createParticipant(name) };
      saveSurvey(window.localStorage, next);
      setState(next);
    } catch (cause) { setError(cause instanceof Error ? cause.message : storageMessage); }
  };

  const submit = async (choice: Choice) => {
    if (!state || fatal || inFlight.current || state.receipt) return;
    setError('');
    const endpoint = import.meta.env.VITE_GOOGLE_SCRIPT_URL ?? '';
    try { validateEndpoint(endpoint); }
    catch (cause) { setError((cause as Error).message); return; }
    let pending: SurveyState;
    try {
      pending = lockChoice(window.localStorage, state, choice);
      setState(pending);
    } catch { setError(storageMessage); return; }
    if (pending.receipt) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const receipt = await submitChoice(endpoint, pending.participant, pending.choice!);
      setState(confirmChoice(window.localStorage, pending, receipt));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось проверить запись. Повторите проверку.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  return { state, fatal, error, busy, enter, submit };
}
