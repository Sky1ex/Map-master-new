import { isReceipt, type Choice, type Participant, type Receipt } from './survey';

const unconfirmedMessage = 'Подтверждение пока не получено. Выбор сохранён на телефоне. Проверьте интернет и нажмите «Проверить запись» — другой ответ отправлен не будет.';

export function validateEndpoint(endpoint: string): string {
  let url: URL;
  try { url = new URL(endpoint); } catch { throw new Error('Опрос ещё не подключён к Google Таблице. Сообщите организатору.'); }
  if (url.origin !== 'https://script.google.com' || !/^\/macros\/s\/[\w-]+\/exec$/.test(url.pathname)
    || url.search || url.hash || url.username || url.password) {
    throw new Error('Некорректный адрес Google Apps Script. Сообщите организатору.');
  }
  return url.href;
}

export function readReceipt(endpoint: string, participantId: string): Promise<Receipt | null> {
  const url = new URL(validateEndpoint(endpoint));
  return new Promise((resolve, reject) => {
    const callback = `surveyReceipt_${crypto.randomUUID().replaceAll('-', '_')}`;
    const globals = window as unknown as Record<string, unknown>;
    const script = document.createElement('script');
    script.dataset.surveyReceipt = '';
    script.referrerPolicy = 'no-referrer';
    const cleanup = () => { window.clearTimeout(timer); script.remove(); delete globals[callback]; };
    const fail = () => { cleanup(); reject(new Error(unconfirmedMessage)); };
    const timer = window.setTimeout(fail, 10000);
    globals[callback] = (value: unknown) => {
      cleanup();
      if (typeof value !== 'object' || value === null || !('ok' in value) || value.ok !== true || !('receipt' in value)) {
        reject(new Error(unconfirmedMessage));
      } else if (value.receipt === null || isReceipt(value.receipt, participantId)) {
        resolve(value.receipt);
      } else {
        reject(new Error('Не удалось проверить подтверждение записи. Обратитесь к организатору.'));
      }
    };
    script.onerror = fail;
    url.searchParams.set('action', 'status');
    url.searchParams.set('participantId', participantId);
    url.searchParams.set('callback', callback);
    url.searchParams.set('_', String(Date.now()));
    script.src = url.href;
    document.head.append(script);
  });
}

export async function submitChoice(endpoint: string, participant: Participant, choice: Choice): Promise<Receipt> {
  const url = validateEndpoint(endpoint);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10000);
  try {
    // Opaque POST completion is NOT proof that the sheet was updated.
    await fetch(url, {
      method: 'POST', mode: 'no-cors', credentials: 'omit', redirect: 'follow',
      referrerPolicy: 'no-referrer', signal: controller.signal,
      body: new URLSearchParams({ payload: JSON.stringify({ participantId: participant.id, name: participant.name, ...choice }) }),
    });
  } catch {
    // The write may already have succeeded; verify the receipt even after a network error.
  } finally {
    window.clearTimeout(timer);
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((resolve) => window.setTimeout(resolve, 1200));
    const receipt = await readReceipt(url, participant.id);
    if (receipt) return receipt;
  }
  throw new Error(unconfirmedMessage);
}
