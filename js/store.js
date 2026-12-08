// Estat de l'eina i on es guarda.
//  · Mode real: si js/supabase-config.js té les dades de connexió, cadascú entra amb el seu usuari
//    i tot es desa a la base de dades compartida (Supabase).
//  · Mode de prova: si no n'hi ha, o si l'adreça acaba amb ?prova, les dades es guarden només
//    en aquest navegador, amb dades d'exemple i un selector per veure l'eina com a professional.
import { uid } from './domain.js';
import * as remote from './remote.js';
import { toast } from './ui.js';

const KEY = 'espai-nuda:v1';

function baseConfig() {
  return {
    settings: {
      centreName: 'Espai Nuda',
      address: 'Carrer París 162, 1r · Barcelona',
      contactPhone: '',
      contactEmail: '',
      payInfo: '', // com s'han de pagar les reserves (Bizum, transferència…); només ho veuen els professionals
      noticeUrl: '', // adreça de l'script de Gmail que t'envia un correu quan algú reserva o cancel·la
      startDate: '2026-11-01',
      openDays: [1, 2, 3, 4, 5],
      openTime: '09:00',
      closeTime: '21:00',
      franges: { mati: ['09:00', '14:00'], tarda: ['16:00', '21:00'], dia: ['09:00', '21:00'] },
      minNoticeHours: 48,
      cancelHours: 24,
      halfHourSteps: false,
      allow90: true,
      ownRoomId: 'D4',
      ownRoomRentDays: [3, 4],
      ownRoomOnlyWhenFull: true,
      vatRate: 0.21,
      cardFeePct: 1.5,
      rent: { base: 1630, vatApplies: false, retentionPct: 19 },
      closures: [],
      holidaysOpen: [],
      isExample: false,
    },
    // «available: false» = encara no es pot llogar (no surt al calendari).
    rooms: [
      { id: 'D1', name: 'Sala 1', size: 'petit', available: false, note: 'Dona a pati interior, amb finestra' },
      { id: 'D2', name: 'Sala 2', size: 'gran', available: true, note: 'Mitjana-gran, amb llum natural' },
      { id: 'D3', name: 'Sala 3', size: 'gran', available: true, note: 'Mitjana-gran, amb llum natural' },
      { id: 'D4', name: 'Sala 4', size: 'gran', available: true, note: 'La teva sala · gran, finestra al carrer' },
      { id: 'D5', name: 'Sala 5', size: 'gran', available: true, note: 'Mitjana-gran, amb llum natural' },
      { id: 'D6', name: 'Sala 6', size: 'petit', available: false, note: 'Dona a pati interior, amb finestra' },
    ],
    // Preus amb IVA inclòs.
    tariffs: {
      petit: { halfHour: 8, hour: 14, ninety: 21, mati: 150, tarda: 170, dia: 240, exclusiu: 750 },
      gran: { halfHour: 9, hour: 16, ninety: 24, mati: 175, tarda: 195, dia: 275, exclusiu: 920 },
    },
    // Despeses previstes. L'import és el de cada pagament, IVA inclòs.
    expenses: [
      { id: 'wifi', name: 'Internet (wifi)', group: 'centre', amount: 30, freq: 'mensual', month: 11, vat: 0.21, start: '2026-11-01' },
      { id: 'llum', name: 'Llum', group: 'centre', amount: 80, freq: 'mensual', month: 11, vat: 0.21, start: '2026-11-01', note: "Mitjana de l'any: més a l'estiu i a l'hivern" },
      { id: 'aigua', name: 'Aigua', group: 'centre', amount: 30, freq: 'mensual', month: 11, vat: 0.1, start: '2026-11-01' },
      { id: 'neteja', name: 'Productes de neteja i paper', group: 'centre', amount: 25, freq: 'mensual', month: 11, vat: 0.21, start: '2026-11-01' },
      { id: 'material', name: "Material d'oficina i cafè", group: 'centre', amount: 35, freq: 'mensual', month: 11, vat: 0.21, start: '2026-11-01' },
      { id: 'asseg', name: 'Assegurança del local', group: 'centre', amount: 300, freq: 'anual', month: 11, vat: 0, start: '2026-11-01' },
      { id: 'autonom', name: "Quota d'autònom", group: 'consulta', amount: 340, freq: 'mensual', month: 11, vat: 0, start: '2026-11-01' },
      { id: 'copc', name: 'Quota del COPC', group: 'consulta', amount: 134.99, freq: 'semestral', month: 1, vat: 0, start: '2026-11-01' },
      { id: 'rc', name: 'Assegurança de responsabilitat civil', group: 'consulta', amount: 11, freq: 'anual', month: 11, vat: 0, start: '2026-11-01' },
      { id: 'gestoria', name: 'Gestoria', group: 'consulta', amount: 150, freq: 'mensual', month: 11, vat: 0.21, start: '2026-11-01' },
    ],
    investments: [
      { id: 'inv-honoraris', name: 'Honoraris', amount: 2000, date: '2026-10-01', kind: 'inversio' },
      { id: 'inv-robot', name: 'Robot de neteja (preu estimat)', amount: 400, date: '2026-11-01', kind: 'inversio' },
    ],
  };
}

function emptyActivity() {
  return { professionals: [], contracts: [], bookings: [], payments: {}, sessions: [], monthlyTotals: {}, transactions: [] };
}

export function exampleData() {
  const data = { ...baseConfig(), ...emptyActivity() };
  data.settings.isExample = true;
  data.professionals = [
    { id: 'mar', name: 'Mar', email: '', phone: '', copc: '', rcOk: false, notes: 'Interessada en hores soltes', active: true, color: 0 },
  ];
  const hora = (id, date, roomId, start, end, price) => ({
    id, kind: 'hora', proId: 'mar', roomId, date, start, end, price,
    status: 'confirmada', createdAt: '2026-10-24T18:00:00', createdBy: 'pro', note: '',
  });
  data.bookings = [
    hora('ex-1', '2026-11-04', 'D2', '10:00', '12:00', 32),
    hora('ex-2', '2026-11-06', 'D3', '16:00', '17:00', 16),
    hora('ex-3', '2026-11-11', 'D2', '10:00', '12:00', 32),
    hora('ex-4', '2026-11-13', 'D5', '18:00', '18:30', 9),
    hora('ex-5', '2026-11-18', 'D2', '10:00', '12:00', 32),
  ];
  data.payments = { 'b:ex-1': { date: '2026-10-25', method: 'bizum', invoice: '', amount: 32 } };
  data.monthlyTotals = { '2026-11': { inspira: 1200, privada: 650, inspiraFee: 360 } };
  return data;
}

// Omple camps que puguin faltar si l'estructura canvia entre versions.
function migrate(data) {
  const base = baseConfig();
  const baseRoom = id => base.rooms.find(r => r.id === id) || {};
  return {
    ...base,
    ...emptyActivity(),
    ...data,
    settings: { ...base.settings, ...data.settings, rent: { ...base.settings.rent, ...(data.settings?.rent || {}) } },
    tariffs: Object.fromEntries(Object.keys(base.tariffs).map(k => [k, { ...base.tariffs[k], ...(data.tariffs?.[k] || {}) }])),
    // Abans es deien «Despatx 1»… i al calendari sortien com a «D.1», que semblava un dia.
    rooms: (data.rooms || base.rooms).map(r => ({
      ...r,
      name: (r.name || '').replace(/^Despatx (\d+)$/, 'Sala $1'),
      available: r.available ?? baseRoom(r.id).available ?? true,
    })),
  };
}

export const MODE = remote.remoteConfigured && !new URLSearchParams(location.search).has('prova') ? 'remote' : 'demo';
export const errorText = remote.errorText;

function loadLocal() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? migrate(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function persistLocal() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Sense espai o navegació privada: l'eina continua funcionant, però no es guarda.
  }
}

let state = MODE === 'demo' ? loadLocal() || exampleData() : migrate({});
// status: loading | login | ready | noaccess | inactive | error · role: demo | admin | pro
let session = MODE === 'demo' ? { status: 'ready', role: 'demo' } : { status: 'loading' };
const listeners = new Set();

function emit() {
  listeners.forEach(l => l());
}

export const getState = () => state;
export const getSession = () => session;
export const subscribe = l => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function setSession(patch) {
  session = { ...session, ...patch };
  emit();
}

// Canvia l'estat a partir d'una còpia, perquè les vistes es tornin a pintar.
export function update(fn) {
  const draft = structuredClone(state);
  fn(draft);
  state = draft;
  lastLocalChange = Date.now();
  emit();
  if (MODE === 'demo') persistLocal();
  else if (session.role === 'admin') scheduleFlush();
}

export function replaceAll(next) {
  state = migrate(next);
  lastLocalChange = Date.now();
  emit();
  if (MODE === 'demo') persistLocal();
  else if (session.role === 'admin') flush();
}

export function resetToExample() {
  replaceAll(exampleData());
}

// Esborra professionals, reserves, cobraments i ingressos, però manté la configuració, les despeses i la inversió.
export function startClean() {
  update(d => {
    const { expenses, investments } = d;
    Object.assign(d, emptyActivity(), { expenses, investments });
    d.settings.isExample = false;
  });
}

export const exportJSON = () => JSON.stringify(state, null, 2);

// ---------- Desar a la base de dades ----------

let synced = null; // el que hi ha a la base de dades, segons l'últim cop que s'ha llegit o desat
let flushTimer = null;
let chain = Promise.resolve();
let lastLocalChange = 0;

function scheduleFlush() {
  clearTimeout(flushTimer);
  setSession({ saving: true });
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flush();
  }, 600);
}

function flush() {
  chain = chain.then(async () => {
    if (!synced || session.role !== 'admin') return;
    const next = remote.snapshot(state);
    setSession({ saving: true });
    try {
      await remote.pushChanges(synced, next);
      synced = next;
    } catch (e) {
      toast(`No s'ha pogut desar: ${remote.errorText(e)}`);
      try {
        await loadData();
      } catch {
        // Sense connexió: es tornarà a provar en la propera lectura.
      }
    }
    if (!flushTimer) setSession({ saving: false });
  });
  return chain;
}

function flushNow() {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
    flush();
  }
  return chain;
}

const byKey = key => (a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);

// Llegeix les dades de la base de dades i substitueix les d'aquest navegador.
async function loadData() {
  if (session.role === 'admin') {
    let data = await remote.fetchAdminData();
    if (!data) {
      // Primera vegada: hi desa la configuració inicial (horaris, tarifes, despeses previstes…).
      await remote.pushChanges(remote.emptySnapshot(), remote.snapshot(migrate({})));
      data = await remote.fetchAdminData();
    }
    const order = baseConfig().expenses.map(e => e.id);
    const pos = id => (order.includes(id) ? order.indexOf(id) : order.length);
    data.expenses.sort((a, b) => pos(a.id) - pos(b.id) || byKey(x => x.id)(a, b));
    data.investments.sort(byKey(x => x.date || ''));
    data.professionals.sort(byKey(x => (x.name || '').toLowerCase()));
    synced = remote.snapshot(data);
    state = migrate(data);
    emit();
    flush(); // si l'eina ha afegit opcions noves amb valors per defecte, les desa
  } else if (session.role === 'pro') {
    state = migrate(await remote.fetchProData());
    emit();
  }
}

// Torna a llegir les dades (cada minut i quan tornes a la pestanya), si no estàs escrivint.
async function refresh() {
  if (session.status !== 'ready' || flushTimer || Date.now() - lastLocalChange < 5000) return;
  await chain;
  try {
    await loadData();
  } catch {
    // Sense connexió: ja es tornarà a provar.
  }
}

let polling = false;
function startPolling() {
  if (polling) return;
  polling = true;
  setInterval(() => document.visibilityState === 'visible' && refresh(), 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh();
    else flushNow();
  });
  window.addEventListener('beforeunload', e => {
    if (flushTimer || session.saving) {
      flushNow();
      e.preventDefault();
      e.returnValue = '';
    }
  });
}

// ---------- Entrar i sortir ----------

async function afterLogin(email) {
  setSession({ status: 'loading', email, error: null });
  const who = await remote.whoami();
  if (who.role === 'admin' || who.role === 'pro') {
    session = { ...session, role: who.role, proId: who.proId || null };
    await loadData();
    setSession({ status: 'ready' });
    startPolling();
  } else {
    setSession({ status: who.role === 'inactive' ? 'inactive' : 'noaccess', needsAdmin: !!who.needsAdmin });
  }
}

export async function start() {
  if (MODE === 'demo') return;
  try {
    const email = await remote.currentEmail();
    if (!email) setSession({ status: 'login' });
    else await afterLogin(email);
  } catch (e) {
    setSession({ status: 'error', error: remote.errorText(e) });
  }
}

export async function login(email, password) {
  await remote.signIn(email, password);
  try {
    await afterLogin(email.trim());
  } catch (e) {
    setSession({ status: 'error', error: remote.errorText(e) });
  }
}

export async function logout() {
  await flushNow();
  try {
    await remote.signOut();
  } catch {
    // Encara que falli la connexió, aquí es tanca la sessió igualment.
  }
  state = migrate({});
  synced = null;
  session = { status: 'login' };
  emit();
}

export const changePassword = pw => remote.changePassword(pw);
// Envia un correu de prova a través de l'script de Gmail (ho fa la base de dades).
export const sendTestNotice = url => remote.testNotice(url);

// ---------- Accions dels professionals (en mode real, les comprova la base de dades) ----------

export async function bookHour(pro, { roomId, date, start, end, price }) {
  if (MODE === 'demo') {
    update(d => {
      d.bookings.push({
        id: uid(), kind: 'hora', proId: pro.id, roomId, date, start, end, price,
        status: 'confirmada', createdAt: new Date().toISOString(), createdBy: 'pro', note: '',
      });
    });
    return;
  }
  await remote.bookHourRemote({ roomId, date, start, end });
  await loadData();
}

export async function cancelOwnBooking(id) {
  if (MODE === 'demo') {
    update(d => {
      const b = d.bookings.find(x => x.id === id);
      b.status = 'cancelada';
      b.cancelledAt = new Date().toISOString();
      b.lateCancel = false;
    });
    return;
  }
  await remote.cancelBookingRemote(id);
  await loadData();
}
