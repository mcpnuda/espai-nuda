// Regles del centre: dates, festius, preus, disponibilitat i càlculs de finances.
// Tot és funció pura de l'estat: les vistes només criden aquestes funcions.

// ---------- Dates i hores ----------
// Les dates es guarden com a 'AAAA-MM-DD' i les hores com a 'HH:MM' (hora local).

export const pad = n => String(n).padStart(2, '0');
export const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseISO = s => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const todayISO = () => toISO(new Date());
export const addDays = (s, n) => {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const weekday = s => parseISO(s).getDay(); // 0 = diumenge … 6 = dissabte
export const toMin = t => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
export const fromMin = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export const monthKey = s => s.slice(0, 7);
export const daysInMonth = ym => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};
export const monthFirst = ym => `${ym}-01`;
export const monthLast = ym => `${ym}-${pad(daysInMonth(ym))}`;
export const addMonths = (ym, n) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
export function addMonthsToDate(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  const ym = addMonths(`${y}-${pad(m)}`, n);
  return `${ym}-${pad(Math.min(d, daysInMonth(ym)))}`;
}
export const monthDates = ym =>
  Array.from({ length: daysInMonth(ym) }, (_, i) => `${ym}-${pad(i + 1)}`);
export const dateTime = (date, time) => {
  const d = parseISO(date);
  const m = toMin(time);
  d.setHours(Math.floor(m / 60), m % 60, 0, 0);
  return d;
};
export const hoursUntil = (date, time, now = new Date()) => (dateTime(date, time) - now) / 36e5;
export const mondayOf = s => {
  const wd = weekday(s);
  return addDays(s, wd === 0 ? -6 : 1 - wd);
};
export const maxISO = (a, b) => (a > b ? a : b);

export const sum = (arr, f = x => x) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
export const round2 = n => Math.round(n * 100) / 100;
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- Format en català ----------

const MONTHS = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'];
export const WEEKDAYS = ['diumenge', 'dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres', 'dissabte'];
export const WD_SHORT = ['dg', 'dl', 'dt', 'dc', 'dj', 'dv', 'ds'];
const de = name => (/^[aeiouàèéíòóú]/i.test(name) ? `d'${name}` : `de ${name}`);

export const monthName = m => MONTHS[m - 1];
export const fmtMonth = ym => {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};
export const fmtDate = s => {
  const d = parseISO(s);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${de(MONTHS[d.getMonth()])}`;
};
export const fmtDateLong = s => `${fmtDate(s)} de ${s.slice(0, 4)}`;
export const fmtDateShort = s => {
  const d = parseISO(s);
  return `${WD_SHORT[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
};
export const fmtDateNum = s => {
  const d = parseISO(s);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
};
const eurFmt = new Intl.NumberFormat('ca-ES', { style: 'currency', currency: 'EUR' });
export const eur = n => eurFmt.format(round2(n || 0));
export const pct = n => `${Math.round((n || 0) * 100)} %`;
export const fmtDuration = mins => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
};
export const joinCa = list =>
  list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} i ${list[list.length - 1]}`;
const mondayFirst = d => (d === 0 ? 7 : d);
export const listDays = days =>
  joinCa(days.slice().sort((a, b) => mondayFirst(a) - mondayFirst(b)).map(d => WEEKDAYS[d]));

// ---------- Festius (Catalunya + locals de Barcelona) ----------

function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${y}-${pad(month)}-${pad(day)}`;
}

export function autoHolidays(y) {
  const e = easter(y);
  return [
    [`${y}-01-01`, "Cap d'Any"],
    [`${y}-01-06`, 'Reis'],
    [addDays(e, -2), 'Divendres Sant'],
    [addDays(e, 1), 'Dilluns de Pasqua'],
    [`${y}-05-01`, 'Festa del Treball'],
    [addDays(e, 50), 'Segona Pasqua (Barcelona)'],
    [`${y}-06-24`, 'Sant Joan'],
    [`${y}-08-15`, "L'Assumpció"],
    [`${y}-09-11`, 'Diada'],
    [`${y}-09-24`, 'La Mercè (Barcelona)'],
    [`${y}-10-12`, 'Festa Nacional'],
    [`${y}-11-01`, 'Tots Sants'],
    [`${y}-12-06`, 'Dia de la Constitució'],
    [`${y}-12-08`, 'La Immaculada'],
    [`${y}-12-25`, 'Nadal'],
    [`${y}-12-26`, 'Sant Esteve'],
  ].map(([date, name]) => ({ date, name }));
}

// Retorna el motiu pel qual el centre és tancat aquell dia, o null si obre.
export function closedReason(state, date) {
  const s = state.settings;
  if (!s.openDays.includes(weekday(date))) return 'El centre no obre aquest dia';
  const extra = (s.closures || []).find(c => c.date === date);
  if (extra) return extra.name || 'Tancat';
  const h = autoHolidays(Number(date.slice(0, 4))).find(x => x.date === date);
  if (h && !(s.holidaysOpen || []).includes(date)) return `Festiu: ${h.name}`;
  return null;
}

export function firstOpenDay(state, from) {
  let d = from;
  for (let i = 0; i < 60 && closedReason(state, d); i++) d = addDays(d, 1);
  return d;
}

// ---------- Sales i preus ----------

export const roomById = (state, id) => state.rooms.find(r => r.id === id);
// Una sala «no disponible» (per exemple, encara sense mobles) no surt al calendari i no es pot reservar.
export const roomAvailable = r => !!r && r.available !== false;
export const visibleRooms = state => state.rooms.filter(roomAvailable);
// «petita» o «gran»
export const sizeLabel = size => (size === 'petit' ? 'petita' : 'gran');
// «la sala 4», per posar-ho enmig d'una frase.
export const roomRef = (state, id) => (roomById(state, id)?.name || id).toLowerCase();
export const proById = (state, id) => state.professionals.find(p => p.id === id);
export const tariffFor = (state, roomId) => state.tariffs[roomById(state, roomId)?.size || 'gran'];
export const netOf = (gross, vat) => gross / (1 + vat);
export const isOwnRoom = (state, roomId) => roomId === state.settings.ownRoomId;
export const rentableRooms = state => state.rooms.filter(r => roomAvailable(r) && !isOwnRoom(state, r.id));

// Preu d'una hora solta (IVA inclòs). La mitja hora sola i l'hora i mitja tenen preu propi; la resta, proporcional a l'hora.
export function hourlyPrice(state, roomId, minutes) {
  const t = tariffFor(state, roomId);
  if (minutes <= 0) return 0;
  if (minutes === 30) return t.halfHour;
  if (minutes === 90 && t.ninety) return t.ninety;
  return round2((minutes / 60) * t.hour);
}

// Durades que pot triar un professional: mitja hora sola, hora i mitja (si s'activa) i hores senceres
// (o totes les mitges hores si s'activa).
export function allowedDurations(state, start) {
  const s = state.settings;
  const max = toMin(s.closeTime) - toMin(start);
  const out = [];
  if (max >= 30) out.push(30);
  for (let d = 60; d <= max; d += s.halfHourSteps ? 30 : 60) out.push(d);
  if (s.allow90 && max >= 90 && !out.includes(90)) out.push(90);
  return out.sort((a, b) => a - b);
}

export function timeSlots(state) {
  const out = [];
  for (let m = toMin(state.settings.openTime); m < toMin(state.settings.closeTime); m += 30) out.push(m);
  return out;
}

// ---------- Contractes fixos ----------

export const FORMATS = {
  mati: { label: 'Matí fix', short: 'Matí' },
  tarda: { label: 'Tarda fixa', short: 'Tarda' },
  dia: { label: 'Dia complet', short: 'Dia complet' },
  exclusiu: { label: 'Ús exclusiu', short: 'Exclusiu' },
};

export function contractHours(state, c) {
  const s = state.settings;
  if (c.format === 'exclusiu') return [s.openTime, s.closeTime];
  return s.franges[c.format];
}
export const contractActiveOn = (c, date) => c.start <= date && (!c.end || date <= c.end);
export const contractActiveInMonth = (c, ym) => c.start <= monthLast(ym) && (!c.end || c.end >= monthFirst(ym));
export const permanenceEnd = c => addDays(addMonthsToDate(c.start, 3), -1);
export function contractLabel(state, c) {
  const day = c.format === 'exclusiu' ? 'tots els dies' : WEEKDAYS[c.weekday];
  return `${FORMATS[c.format].label} · ${day} · ${roomById(state, c.roomId)?.name || c.roomId}`;
}

// Dues franges fixes xoquen si comparteixen sala, dates i hores.
export function contractConflicts(state, draft) {
  const [ds, de2] = contractHours(state, draft);
  return state.contracts.filter(c => {
    if (c.id === draft.id || c.roomId !== draft.roomId) return false;
    const datesOverlap = c.start <= (draft.end || '9999-12-31') && (!c.end || c.end >= draft.start);
    if (!datesOverlap) return false;
    const sameDay = c.format === 'exclusiu' || draft.format === 'exclusiu' || c.weekday === draft.weekday;
    if (!sameDay) return false;
    const [cs, ce] = contractHours(state, c);
    return toMin(cs) < toMin(de2) && toMin(ds) < toMin(ce);
  });
}

// ---------- Ocupació d'un dia ----------

// Tot el que ocupa alguna sala en una data: franges fixes, hores soltes i bloquejos.
export function occupancy(state, date) {
  if (closedReason(state, date)) return [];
  const wd = weekday(date);
  const out = [];
  for (const c of state.contracts) {
    if (!contractActiveOn(c, date)) continue;
    if (c.format !== 'exclusiu' && c.weekday !== wd) continue;
    const [start, end] = contractHours(state, c);
    out.push({ id: `c:${c.id}`, kind: 'contracte', roomId: c.roomId, proId: c.proId, start, end, contract: c });
  }
  for (const b of state.bookings) {
    if (b.date !== date || b.status === 'cancelada') continue;
    out.push({ id: `b:${b.id}`, kind: b.kind, roomId: b.roomId, proId: b.proId, start: b.start, end: b.end, booking: b });
  }
  return out;
}

export const overlapping = (items, roomId, start, end, ignoreId) =>
  items.filter(
    it => it.roomId === roomId && it.id !== ignoreId && toMin(it.start) < toMin(end) && toMin(start) < toMin(it.end),
  );
export const busyAt = (items, roomId, m) =>
  items.some(it => it.roomId === roomId && toMin(it.start) <= m && m < toMin(it.end));

// La sala 4 (la teva) només es lloga els dies marcats i, si està activat, quan totes les altres
// sales disponibles són plenes.
export function ownRoomCheck(state, date, start, end, items) {
  const s = state.settings;
  const own = roomRef(state, s.ownRoomId);
  if (!s.ownRoomRentDays.includes(weekday(date))) {
    return s.ownRoomRentDays.length ? `La ${own} només es lloga ${listDays(s.ownRoomRentDays)}.` : `La ${own} no es lloga.`;
  }
  if (s.ownRoomOnlyWhenFull) {
    const others = rentableRooms(state);
    for (let m = toMin(start); m < toMin(end); m += 30) {
      if (others.some(r => !busyAt(items, r.id, m))) {
        return `La ${own} només s'ofereix quan totes les altres sales estan ocupades.`;
      }
    }
  }
  return null;
}

// Comprova una reserva d'hores soltes. Com a administració, les regles de temps, de la sala 4 i de les
// sales no disponibles són avisos (les pots saltar); el solapament i l'horari sempre bloquegen.
export function checkBooking(state, b, { asAdmin = false, now = new Date(), ignoreId } = {}) {
  const s = state.settings;
  const errors = [];
  const warnings = [];
  let needsContact = false;
  const closed = closedReason(state, b.date);
  if (closed) errors.push(`El centre està tancat aquest dia (${closed.toLowerCase()}).`);
  if (toMin(b.end) <= toMin(b.start)) errors.push("L'hora de final ha de ser posterior a la d'inici.");
  if (toMin(b.start) < toMin(s.openTime) || toMin(b.end) > toMin(s.closeTime)) {
    errors.push(`L'horari del centre és de ${s.openTime} a ${s.closeTime}.`);
  }
  if (!roomAvailable(roomById(state, b.roomId))) {
    (asAdmin ? warnings : errors).push('Aquesta sala ara mateix no està disponible.');
  }
  const items = occupancy(state, b.date).filter(it => it.id !== ignoreId);
  if (overlapping(items, b.roomId, b.start, b.end).length) errors.push('Aquesta sala ja està ocupada en aquesta franja.');
  const h = hoursUntil(b.date, b.start, now);
  if (h < 0) {
    (asAdmin ? warnings : errors).push('Aquesta hora ja ha passat.');
  } else if (h < s.minNoticeHours) {
    if (asAdmin) {
      warnings.push(`Falten menys de ${s.minNoticeHours} h: un professional no ho podria reservar sol.`);
    } else {
      errors.push(`Les reserves s'han de fer amb ${s.minNoticeHours} h d'antelació com a mínim.`);
      needsContact = true;
    }
  }
  if (isOwnRoom(state, b.roomId)) {
    const r = ownRoomCheck(state, b.date, b.start, b.end, items);
    if (r) (asAdmin ? warnings : errors).push(r);
  }
  if (!asAdmin) {
    const d = toMin(b.end) - toMin(b.start);
    const step = s.halfHourSteps ? 30 : 60;
    if (!(d === 30 || (d === 90 && s.allow90) || d % step === 0)) {
      errors.push(s.allow90 ? "La durada ha de ser de mitja hora, d'hora i mitja o d'hores senceres." : "La durada ha de ser de mitja hora o d'hores senceres.");
    }
  }
  return { errors, warnings, needsContact, ok: errors.length === 0 };
}

export const canCancel = (state, b, now = new Date()) => hoursUntil(b.date, b.start, now) >= state.settings.cancelHours;
// Les hores soltes es paguen en el moment de reservar: fins que no estan pagades, no queden confirmades.
export const isPaid = (state, b) => !!state.payments[`b:${b.id}`];

export function bookingLabel(state, b) {
  return `${fmtDateShort(b.date)} · ${b.start}–${b.end} · ${roomById(state, b.roomId)?.name || b.roomId}`;
}

// ---------- Cobraments ----------

// Tot el que s'ha de cobrar als professionals un mes: quotes de franges fixes i hores soltes.
// Una hora cancel·lada a temps no es cobra; una cancel·lada tard, sí.
export function chargesForMonth(state, ym) {
  const charges = [];
  for (const c of state.contracts) {
    if (!contractActiveInMonth(c, ym)) continue;
    charges.push({
      id: `c:${c.id}:${ym}`,
      proId: c.proId,
      kind: 'contracte',
      amount: c.price,
      date: maxISO(monthFirst(ym), c.start),
      label: `${contractLabel(state, c)} · ${fmtMonth(ym)}`,
      contract: c,
    });
  }
  for (const b of state.bookings) {
    if (b.kind !== 'hora' || monthKey(b.date) !== ym) continue;
    if (b.status === 'cancelada' && !b.lateCancel) continue;
    charges.push({
      id: `b:${b.id}`,
      proId: b.proId,
      kind: 'hora',
      amount: b.price,
      date: b.date,
      label: `Hora solta · ${bookingLabel(state, b)}${b.status === 'cancelada' ? ' (cancel·lada tard)' : ''}`,
      booking: b,
    });
  }
  return charges
    .map(ch => ({ ...ch, payment: state.payments[ch.id] || null }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

// ---------- Saldo a favor ----------

// De qui és un cobrament ('b:<reserva>' o 'c:<franja fixa>:<aaaa-mm>').
export function chargeProId(state, chargeId) {
  const [type, ref] = chargeId.split(':');
  if (type === 'b') return state.bookings.find(b => b.id === ref)?.proId || null;
  if (type === 'c') return state.contracts.find(c => c.id === ref)?.proId || null;
  return null;
}

// Reserves cancel·lades a temps que ja s'havien pagat. Cada professional tria si vol els diners
// o deixar-ho com a saldo per a una altra reserva; tu ho apuntes a Cobraments («settled»).
export const paidCancellations = state => state.bookings
  .filter(b => b.status === 'cancelada' && !b.lateCancel && state.payments[`b:${b.id}`])
  .map(b => ({ booking: b, payment: state.payments[`b:${b.id}`] }))
  .sort((a, b) => (a.booking.date < b.booking.date ? -1 : 1));

// Saldo a favor d'una professional: el que ha deixat com a saldo menys el que ja ha fet servir.
export function creditFor(state, proId) {
  let credit = 0;
  for (const [id, p] of Object.entries(state.payments)) {
    if (chargeProId(state, id) !== proId) continue;
    if (p.settled === 'saldo') credit += p.amount || 0;
    if (p.method === 'saldo') credit -= p.amount || 0;
  }
  return Math.round(credit * 100) / 100;
}

// ---------- Finances ----------

export function subletForMonth(state, ym) {
  const vat = state.settings.vatRate;
  const charges = chargesForMonth(state, ym);
  const gross = sum(charges, c => c.amount);
  const fixedGross = sum(charges.filter(c => c.kind === 'contracte'), c => c.amount);
  const base = gross / (1 + vat);
  return {
    charges,
    gross,
    base,
    iva: gross - base,
    fixedGross,
    hoursGross: gross - fixedGross,
    paid: sum(charges.filter(c => c.payment), c => c.amount),
    pending: sum(charges.filter(c => !c.payment), c => c.amount),
  };
}

// Els teus ingressos com a psicòloga: un total al mes per a cada lloc on treballes.
export const INCOME_SOURCES = [
  ['inspira', 'Centre Inspira'],
  ['privada', 'Consulta privada'],
];
// A part, la factura que et fa Inspira pel lloguer d'espais (IVA inclòs): és una despesa de la teva consulta.
export const INSPIRA_FEE = 'inspiraFee';
export function therapyForMonth(state, ym) {
  const m = state.monthlyTotals[ym] || {};
  const by = Object.fromEntries(INCOME_SOURCES.map(([k]) => [k, Number(m[k]) || 0]));
  // Les versions anteriors guardaven un sol total («amount»): es compta com a consulta privada.
  if (m.amount !== undefined && m.amount !== '' && m.inspira === undefined && m.privada === undefined) by.privada = Number(m.amount) || 0;
  return { ...by, amount: sum(Object.values(by)), fee: Number(m[INSPIRA_FEE]) || 0 };
}

// Percentatge de l'IVA de les despeses que pots recuperar (prorrata provisional, any fins al mes).
export function prorrataUpTo(state, ym) {
  const y = ym.slice(0, 4);
  let taxed = 0;
  let exempt = 0;
  for (let m = 1; m <= Number(ym.slice(5)); m++) {
    const k = `${y}-${pad(m)}`;
    taxed += subletForMonth(state, k).base;
    exempt += therapyForMonth(state, k).amount;
  }
  if (taxed + exempt === 0) return 0;
  return Math.ceil((taxed / (taxed + exempt)) * 100) / 100;
}

export const FREQS = {
  mensual: { label: 'Mensual', step: 1 },
  trimestral: { label: 'Trimestral', step: 3 },
  semestral: { label: 'Semestral', step: 6 },
  anual: { label: 'Anual', step: 12 },
};
export function dueMonths(item) {
  const step = FREQS[item.freq].step;
  const out = [];
  for (let i = 0; i < 12; i += step) out.push(((item.month - 1 + i) % 12) + 1);
  return out;
}
export const monthlyEquivalent = item => item.amount / FREQS[item.freq].step;

export function cardFeesForMonth(state, ym) {
  const rate = (state.settings.cardFeePct || 0) / 100;
  let total = 0;
  for (const p of Object.values(state.payments)) {
    if (p.method === 'targeta' && monthKey(p.date) === ym) total += (p.amount || 0) * rate;
  }
  return total;
}

const splitVat = (amount, rate) => {
  const base = amount / (1 + (rate || 0));
  return { base, iva: amount - base };
};

// Despeses d'un mes. Si has apuntat l'import real d'una despesa prevista, mana el real;
// si no, es fa servir la previsió (marcada com a estimada).
export function expensesForMonth(state, ym, prorrata) {
  const s = state.settings;
  const rows = [];
  if (ym >= monthKey(s.startDate)) {
    const r = s.rent;
    const iva = r.vatApplies ? r.base * s.vatRate : 0;
    rows.push({ id: 'rent', name: 'Lloguer', group: 'centre', amount: r.base + iva, base: r.base, iva, planned: r.base + iva, estimated: false, kind: 'lloguer' });
  }
  const m = Number(ym.slice(5));
  for (const it of state.expenses) {
    if (it.start && monthKey(it.start) > ym) continue;
    if (it.end && monthKey(it.end) < ym) continue;
    const txs = state.transactions.filter(t => t.itemId === it.id && monthKey(t.date) === ym);
    const due = dueMonths(it).includes(m);
    if (!due && !txs.length) continue;
    const real = txs.length ? sum(txs, t => t.amount) : null;
    const amount = real ?? it.amount;
    rows.push({ id: it.id, name: it.name, group: it.group, amount, ...splitVat(amount, it.vat), planned: due ? it.amount : 0, real, estimated: real === null, kind: 'previst', item: it });
  }
  for (const t of state.transactions) {
    if (t.itemId || monthKey(t.date) !== ym) continue;
    rows.push({ id: t.id, name: t.name, group: t.group, amount: t.amount, ...splitVat(t.amount, t.vat), planned: 0, real: t.amount, estimated: false, kind: 'puntual', tx: t });
  }
  const inspira = therapyForMonth(state, ym).fee;
  if (inspira > 0) rows.push({ id: 'inspira', name: "Factura del Centre Inspira", group: 'consulta', amount: inspira, ...splitVat(inspira, s.vatRate), planned: 0, real: inspira, estimated: false, kind: 'inspira' });
  const fees = cardFeesForMonth(state, ym);
  if (fees > 0) rows.push({ id: 'card', name: 'Comissions de targeta', group: 'centre', amount: fees, base: fees, iva: 0, planned: 0, real: fees, estimated: false, kind: 'auto' });
  return rows.map(r => ({ ...r, deductible: r.iva * prorrata, cost: r.amount - r.iva * prorrata }));
}

export function monthSummary(state, ym) {
  const sublet = subletForMonth(state, ym);
  const therapy = therapyForMonth(state, ym);
  const prorrata = prorrataUpTo(state, ym);
  const expenses = expensesForMonth(state, ym, prorrata);
  const cost = sum(expenses, e => e.cost);
  const centreCost = sum(expenses.filter(e => e.group === 'centre'), e => e.cost);
  const income = sublet.base + therapy.amount;
  return {
    ym,
    sublet,
    therapy,
    prorrata,
    expenses,
    cost,
    centreCost,
    consultaCost: cost - centreCost,
    income,
    result: income - cost,
    ivaRep: sublet.iva,
    ivaDed: sum(expenses, e => e.deductible),
    started: ym >= monthKey(state.settings.startDate),
  };
}

// Cost mensual "normal" del centre (repartint les despeses anuals), per calcular el punt d'equilibri.
export function structuralCosts(state) {
  const r = state.settings.rent;
  const rent = r.base + (r.vatApplies ? r.base * state.settings.vatRate : 0);
  const by = g => sum(state.expenses.filter(e => e.group === g && !e.end), monthlyEquivalent);
  return { centre: rent + by('centre'), consulta: by('consulta') };
}

export function breakEven(state, subletBase) {
  const vat = state.settings.vatRate;
  const rooms = rentableRooms(state);
  const avgFranja = sum(rooms, r => (state.tariffs[r.size].mati + state.tariffs[r.size].tarda) / 2) / rooms.length / (1 + vat);
  const avgHour = sum(rooms, r => state.tariffs[r.size].hour) / rooms.length / (1 + vat);
  const costs = structuralCosts(state);
  const weeklySlots = rooms.length * state.settings.openDays.length * 2;
  return {
    costs,
    avgFranja,
    avgHour,
    weeklySlots,
    franges: Math.ceil(costs.centre / avgFranja),
    hours: Math.ceil(costs.centre / avgHour),
    current: subletBase / avgFranja,
    progress: costs.centre ? subletBase / costs.centre : 0,
  };
}

export function occupancyForMonth(state, ym) {
  const s = state.settings;
  const rooms = rentableRooms(state);
  const dayMins = toMin(s.closeTime) - toMin(s.openTime);
  let avail = 0;
  let used = 0;
  let ownUsed = 0;
  for (const d of monthDates(ym)) {
    if (d < s.startDate || closedReason(state, d)) continue;
    avail += rooms.length * dayMins;
    for (const it of occupancy(state, d)) {
      if (it.kind === 'bloqueig') continue;
      const mins = toMin(it.end) - toMin(it.start);
      if (isOwnRoom(state, it.roomId)) ownUsed += mins;
      else used += mins;
    }
  }
  return { avail, used, ownUsed, rate: avail ? used / avail : 0 };
}

export function dayOccupancyRate(state, date) {
  const rooms = rentableRooms(state);
  const s = state.settings;
  const dayMins = (toMin(s.closeTime) - toMin(s.openTime)) * rooms.length;
  const used = sum(
    occupancy(state, date).filter(it => !isOwnRoom(state, it.roomId) && it.kind !== 'bloqueig'),
    it => toMin(it.end) - toMin(it.start),
  );
  return dayMins ? used / dayMins : 0;
}

// Estimació dels impostos de cada trimestre: 303 (IVA), 130 (IRPF a compte) i 115 (retenció del lloguer).
export function taxesForYear(state, year) {
  const s = state.settings;
  const quarters = [];
  let cumProfit = 0;
  let paid130 = 0;
  for (let q = 1; q <= 4; q++) {
    const months = [1, 2, 3].map(i => `${year}-${pad((q - 1) * 3 + i)}`);
    const sums = months.map(ym => monthSummary(state, ym));
    const ivaRep = sum(sums, x => x.ivaRep);
    const ivaDed = sum(sums, x => x.ivaDed);
    cumProfit += sum(sums, x => x.result);
    const m130 = Math.max(0, cumProfit * 0.2 - paid130);
    paid130 += m130;
    const activeMonths = months.filter(ym => ym >= monthKey(s.startDate));
    const m115 = activeMonths.length * s.rent.base * (s.rent.retentionPct / 100);
    quarters.push({
      q,
      months,
      ivaRep,
      ivaDed,
      m303: ivaRep - ivaDed,
      m130,
      m115,
      cumProfit,
      deadline: q === 4 ? `${year + 1}-01-30` : `${year}-${pad(q * 3 + 1)}-20`,
      active: activeMonths.length > 0,
    });
  }
  return quarters;
}

export function paybackInfo(state, uptoYm) {
  const invested = sum(state.investments.filter(i => i.kind !== 'fianca'), i => i.amount);
  const deposit = sum(state.investments.filter(i => i.kind === 'fianca'), i => i.amount);
  const start = monthKey(state.settings.startDate);
  const months = [];
  let cum = 0;
  for (let ym = start; ym <= uptoYm; ym = addMonths(ym, 1)) {
    const r = monthSummary(state, ym).result;
    cum += r;
    months.push({ ym, result: r, cum });
  }
  const last = months.slice(-3);
  const avg = last.length ? sum(last, m => m.result) / last.length : 0;
  const remaining = invested - cum;
  return {
    invested,
    deposit,
    cum,
    avg,
    recovered: invested ? Math.min(1, Math.max(0, cum / invested)) : 1,
    monthsLeft: remaining <= 0 ? 0 : avg > 0 ? Math.ceil(remaining / avg) : null,
  };
}

export const currentMonth = state => maxISO(monthKey(todayISO()), monthKey(state.settings.startDate));
