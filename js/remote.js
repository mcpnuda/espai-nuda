// Comunicació amb Supabase: entrar, llegir les dades i desar els canvis.
// Les vistes no en saben res: només parlen amb store.js.
import { SUPABASE_KEY, SUPABASE_URL } from './supabase-config.js';

const CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
export const remoteConfigured = !!(SUPABASE_URL && SUPABASE_KEY);

let clientPromise = null;
function getClient() {
  if (!clientPromise) {
    clientPromise = import(CDN).then(({ createClient }) =>
      createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'espai-nuda:sessio' },
      }));
  }
  return clientPromise;
}

// Missatges d'error entenedors.
export function errorText(error) {
  const msg = error?.message || String(error || '');
  if (/invalid login credentials/i.test(msg)) return 'El correu o la contrasenya no són correctes.';
  if (/email not confirmed/i.test(msg)) return 'Aquest usuari encara no està confirmat.';
  if (/bookings_no_overlap/i.test(msg)) return 'Aquesta sala ja està ocupada en aquesta franja.';
  if (/password should be at least|weak password/i.test(msg)) return 'La contrasenya ha de tenir com a mínim 6 caràcters.';
  if (/different from the old password/i.test(msg)) return "La contrasenya nova ha de ser diferent de l'actual.";
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg)) {
    return "No hi ha connexió amb la base de dades. Comprova que tens internet i torna-ho a provar.";
  }
  if (/jwt|refresh token|not authenticated/i.test(msg)) return 'La sessió ha caducat. Torna a entrar.';
  if (/could not find the function/i.test(msg)) return "Falta posar al dia la base de dades: torna a executar supabase/schema.sql a Supabase.";
  return msg || 'Error desconegut';
}

// ---------- Entrar i sortir ----------

export async function currentEmail() {
  const sb = await getClient();
  const { data } = await sb.auth.getSession();
  return data.session?.user?.email || null;
}

export async function signIn(email, password) {
  const sb = await getClient();
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}

export async function signOut() {
  const sb = await getClient();
  await sb.auth.signOut();
}

export async function changePassword(password) {
  const sb = await getClient();
  const { error } = await sb.auth.updateUser({ password });
  if (error) throw error;
}

async function rpc(name, args) {
  const sb = await getClient();
  const { data, error } = await sb.rpc(name, args);
  if (error) throw error;
  return data;
}

export const whoami = () => rpc('whoami');
export const bookHourRemote = ({ roomId, date, start, end }) =>
  rpc('book_hour', { p_room: roomId, p_day: date, p_start: start, p_end: end });
export const cancelBookingRemote = id => rpc('cancel_booking', { p_id: id });
export const testNotice = url => rpc('test_notice', { p_url: url });

// ---------- De l'estat de l'eina a files de la base de dades ----------

// Xifres teves que no veuen els professionals.
const PRIVATE_SETTINGS = ['rent', 'cardFeePct', 'defaultSessionPrice', 'isExample', 'noticeUrl'];
const ITEM_LISTS = ['sessions', 'transactions', 'expenses', 'investments'];
const ITEM_MAPS = ['monthlyTotals'];
const TABLES = ['config', 'professionals', 'contracts', 'bookings', 'payments', 'admin_items'];

const pickBy = (o, keep) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => keep(k, v)));
const clean = o => pickBy(o, (k, v) => v !== undefined && !k.startsWith('_'));

function chargePro(s, chargeId) {
  const [type, ref] = chargeId.split(':');
  if (type === 'b') return s.bookings.find(b => b.id === ref)?.proId || null;
  if (type === 'c') return s.contracts.find(c => c.id === ref)?.proId || null;
  return null;
}

const toRows = {
  config: s => [
    { id: 'public', data: { settings: pickBy(s.settings, k => !PRIVATE_SETTINGS.includes(k)), rooms: s.rooms, tariffs: s.tariffs } },
    { id: 'private', data: { settings: pickBy(s.settings, k => PRIVATE_SETTINGS.includes(k)) } },
  ],
  professionals: s => s.professionals.map(({ id, ...rest }) => ({ id, data: clean(rest) })),
  contracts: s => s.contracts.map(({ id, proId, roomId, format, weekday, start, end, ...rest }) => ({
    id, pro_id: proId, room_id: roomId, format, weekday: weekday ?? null,
    start_date: start, end_date: end || null, data: clean(rest),
  })),
  bookings: s => s.bookings.map(({ id, kind, proId, roomId, date, start, end, status, ...rest }) => ({
    id, kind, pro_id: proId || null, room_id: roomId, day: date, start_time: start, end_time: end,
    status: status || 'confirmada', data: clean(rest),
  })),
  payments: s => Object.entries(s.payments).map(([id, data]) => ({ id, pro_id: chargePro(s, id), data: clean(data) })),
  admin_items: s => [
    ...ITEM_LISTS.flatMap(kind => (s[kind] || []).map(item => ({ kind, id: item.id, data: clean(item) }))),
    ...ITEM_MAPS.flatMap(kind => Object.entries(s[kind] || {}).map(([id, data]) => ({ kind, id, data: clean(data) }))),
  ],
};

const rowKey = (table, r) => (table === 'admin_items' ? `${r.kind}/${r.id}` : r.id);

// JSON amb les claus ordenades, per comparar files sense que l'ordre importi.
function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}

// Fotografia de l'estat en forma de files, per saber què ha canviat des de l'últim cop que es va desar.
export function snapshot(state) {
  const snap = {};
  for (const t of TABLES) {
    const m = new Map();
    for (const row of toRows[t](state)) m.set(rowKey(t, row), { row, json: stable(row) });
    snap[t] = m;
  }
  return snap;
}

export const emptySnapshot = () => Object.fromEntries(TABLES.map(t => [t, new Map()]));

// Desa a la base de dades només el que ha canviat entre dues fotografies.
export async function pushChanges(prev, next) {
  const sb = await getClient();
  let count = 0;
  for (const t of TABLES) {
    const rows = [...next[t].entries()].filter(([k, v]) => prev[t].get(k)?.json !== v.json).map(([, v]) => v.row);
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await sb.from(t).upsert(rows.slice(i, i + 500), { onConflict: t === 'admin_items' ? 'kind,id' : 'id' });
      if (error) throw error;
    }
    count += rows.length;
  }
  for (const t of [...TABLES].reverse()) {
    const gone = [...prev[t].keys()].filter(k => !next[t].has(k));
    if (!gone.length) continue;
    if (t === 'admin_items') {
      const byKind = {};
      for (const k of gone) {
        const [kind, ...rest] = k.split('/');
        (byKind[kind] ||= []).push(rest.join('/'));
      }
      for (const [kind, ids] of Object.entries(byKind)) {
        const { error } = await sb.from(t).delete().eq('kind', kind).in('id', ids);
        if (error) throw error;
      }
    } else {
      const { error } = await sb.from(t).delete().in('id', gone);
      if (error) throw error;
    }
    count += gone.length;
  }
  return count;
}

// ---------- Llegir ----------

async function fetchAll(table, columns = '*') {
  const sb = await getClient();
  const out = [];
  for (let from = 0; ; from += 1000) {
    let q = sb.from(table).select(columns);
    q = table === 'admin_items' ? q.order('kind').order('id') : q.order('id');
    const { data, error } = await q.range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

// Tot, per a l'administració. Retorna null si la base de dades encara és buida.
export async function fetchAdminData() {
  const [config, professionals, contracts, bookings, payments, items] = await Promise.all([
    fetchAll('config'),
    fetchAll('professionals', 'id, user_id, data'),
    fetchAll('contracts'),
    fetchAll('bookings'),
    fetchAll('payments'),
    fetchAll('admin_items'),
  ]);
  return rowsToData({ config, professionals, contracts, bookings, payments, admin_items: items });
}

// De les files de la base de dades a l'estat de l'eina.
export function rowsToData({ config, professionals: pros, contracts, bookings, payments, admin_items: items }) {
  const pub = config.find(c => c.id === 'public')?.data;
  if (!pub) return null;
  const priv = config.find(c => c.id === 'private')?.data || {};
  const data = {
    settings: { ...pub.settings, ...priv.settings },
    rooms: pub.rooms,
    tariffs: pub.tariffs,
    professionals: pros.map(r => ({ ...r.data, id: r.id, _linked: !!r.user_id })),
    contracts: contracts.map(r => ({
      ...r.data, id: r.id, proId: r.pro_id, roomId: r.room_id, format: r.format, weekday: r.weekday,
      start: r.start_date, end: r.end_date,
    })),
    bookings: bookings.map(r => ({
      ...r.data, id: r.id, kind: r.kind, proId: r.pro_id, roomId: r.room_id, date: r.day,
      start: r.start_time.slice(0, 5), end: r.end_time.slice(0, 5), status: r.status,
    })),
    payments: Object.fromEntries(payments.map(r => [r.id, r.data])),
  };
  for (const k of ITEM_LISTS) data[k] = items.filter(i => i.kind === k).map(i => i.data);
  for (const k of ITEM_MAPS) data[k] = Object.fromEntries(items.filter(i => i.kind === k).map(i => [i.id, i.data]));
  return data;
}

// El que veu un professional (les reserves de les altres arriben sense nom ni preu).
export async function fetchProData() {
  const d = await rpc('pro_state');
  const cfg = d.config || {};
  const out = {
    settings: cfg.settings || {},
    professionals: d.me ? [d.me] : [],
    contracts: d.contracts || [],
    bookings: d.bookings || [],
    payments: d.payments || {},
  };
  if (cfg.rooms) out.rooms = cfg.rooms;
  if (cfg.tariffs) out.tariffs = cfg.tariffs;
  return out;
}
