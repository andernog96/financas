// Lembretes de vencimento no Google Agenda de quem estiver usando o app neste aparelho.
// Cada conta a pagar vira um evento (recorrente quando a conta é mensal/semanal) às 9h do
// dia do vencimento, com aviso no celular na véspera e no próprio dia.
import { CONFIG } from './config.js';

const SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const APP_URL = 'https://andernog96.github.io/financas/#pagar';
let token = null;

export const calendarOn = () => localStorage.getItem('calendarOn') === '1';

async function loadGis() {
  if (window.google?.accounts?.oauth2) return;
  await new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = res; s.onerror = () => rej(new Error('Não foi possível carregar o login do Google'));
    document.head.appendChild(s);
  });
}

export async function authorize(interactive = true) {
  try {
    const saved = JSON.parse(sessionStorage.getItem('ctoken') || 'null');
    if (saved && saved.exp > Date.now() + 60000) { token = saved; return token; }
  } catch {}
  if (!interactive) throw new Error('Autorize o Google Agenda');
  await loadGis();
  return new Promise((resolve, reject) => {
    const tc = google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.GOOGLE_CLIENT_ID,
      scope: SCOPE,
      callback: r => {
        if (r.error) return reject(new Error(r.error_description || r.error));
        token = { access_token: r.access_token, exp: Date.now() + (r.expires_in - 60) * 1000 };
        sessionStorage.setItem('ctoken', JSON.stringify(token));
        localStorage.setItem('calendarOn', '1');
        resolve(token);
      },
      error_callback: e => reject(new Error(e.message || e.type || 'Autorização cancelada')),
    });
    tc.requestAccessToken({ prompt: localStorage.getItem('calendarOn') ? '' : 'consent' });
  });
}

async function call(method, url, body) {
  const r = await fetch(url, {
    method, cache: 'no-store',
    headers: { Authorization: `Bearer ${token.access_token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) { sessionStorage.removeItem('ctoken'); token = null; throw new Error('Autorização do Google Agenda expirou — tente de novo'); }
  return r;
}

// id fixo por conta (base32hex: 0-9 a-v) para criar/atualizar sem duplicar
const eventId = recId => 'fin' + [...new TextEncoder().encode(recId)].map(b => b.toString(16).padStart(2, '0')).join('');
const pad = n => String(n).padStart(2, '0');
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const brl = v => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

function firstDate(r, today) {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (r.mode === 'unica') return r.date;
  if (r.mode === 'mensal') {
    const day = r.day || 1;
    let d = new Date(t.getFullYear(), t.getMonth(), Math.min(day, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
    if (d < t) d = new Date(t.getFullYear(), t.getMonth() + 1, Math.min(day, new Date(t.getFullYear(), t.getMonth() + 2, 0).getDate()));
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  if (r.mode === 'semanal') {
    const d = new Date(t); while (d.getDay() !== (r.weekday ?? 5)) d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  return null;
}

function buildEvent(r, today) {
  const start = firstDate(r, today);
  if (!start) return null;
  const dt = h => `${start}T${h}:00`;
  const ev = {
    summary: `💸 Vence: ${r.name}${r.amount ? ` (${brl(r.amount)})` : ''}`,
    description: `Conta a pagar cadastrada no app Finanças da Família.\nValor previsto: ${brl(r.amount)}${r.payWith && r.payWith !== 'conta' ? '\nPaga no cartão de crédito.' : ''}\n\nMarque como paga: ${APP_URL}`,
    start: { dateTime: dt('09:00'), timeZone: 'America/Sao_Paulo' },
    end: { dateTime: dt('09:15'), timeZone: 'America/Sao_Paulo' },
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 24 * 60 }, { method: 'popup', minutes: 0 }] },
    colorId: '11',
    transparency: 'transparent',
    status: 'confirmed',
  };
  const until = r.end ? `;UNTIL=${r.end.replace('-', '')}${pad(new Date(+r.end.slice(0, 4), +r.end.slice(5, 7), 0).getDate())}T235959Z` : '';
  if (r.mode === 'mensal') ev.recurrence = [`RRULE:FREQ=MONTHLY;BYMONTHDAY=${r.day >= 29 ? -1 : r.day}${until}`];
  if (r.mode === 'semanal') ev.recurrence = [`RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[r.weekday ?? 5]}${until}`];
  return ev;
}

async function upsert(id, ev) {
  let r = await call('PUT', `${API}/${id}`, ev);
  if (r.status === 404) r = await call('POST', API, { id, ...ev });
  if (!r.ok) throw new Error(`Google Agenda: ${r.status} ${await r.text()}`);
}
async function remove(id) {
  const r = await call('DELETE', `${API}/${id}`);
  if (!r.ok && r.status !== 404 && r.status !== 410) throw new Error(`Google Agenda: ${r.status}`);
}

// Cria/atualiza os lembretes de todas as contas a pagar e apaga os de contas excluídas.
export async function syncReminders(recurring, interactive = true) {
  await authorize(interactive);
  const today = new Date();
  let n = 0;
  for (const r of recurring.filter(r => r.kind === 'despesa')) {
    const id = eventId(r.id);
    const ended = r.deleted || (r.mode === 'unica' && r.date && r.date < today.toISOString().slice(0, 10)) || r.remind === false;
    if (ended) { await remove(id); continue; }
    const ev = buildEvent(r, today);
    if (!ev) continue;
    await upsert(id, ev); n++;
  }
  localStorage.setItem('calendarSyncedAt', new Date().toISOString());
  return n;
}
