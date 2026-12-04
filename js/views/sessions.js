// Les teves sessions de teràpia, una per una (sense noms de pacients), i el total manual del mes.
import { html, useState } from '../lib.js';
import { update } from '../store.js';
import {
  currentMonth, eur, fmtDateShort, monthKey, nextPatientCode, therapyForMonth, todayISO, uid, monthFirst, fmtMonth,
} from '../domain.js';
import { Badge, ConfirmButton, Field, METHODS, MoneyInput, MonthNav, Stat, toast } from '../ui.js';

const TYPES = { individual: 'Individual', parella: 'Parella', familia: 'Família', grup: 'Grup', altres: 'Altres' };
const MODALITIES = { presencial: 'Presencial', online: 'Online' };
const STATUSES = { feta: 'Feta', cancelada: 'Cancel·lada tard', absencia: 'No s’ha presentat' };

export function Sessions({ state }) {
  const s = state.settings;
  const [ym, setYm] = useState(() => currentMonth(state));
  const t = therapyForMonth(state, ym);
  const defaultDate = monthKey(todayISO()) === ym ? todayISO() : monthFirst(ym);
  const blank = () => ({ date: defaultDate, price: s.defaultSessionPrice, paid: true, method: '', modality: 'presencial', type: 'individual', patient: '', status: 'feta', charged: false });
  const [f, setF] = useState(blank);
  const [more, setMore] = useState(false);
  const set = patch => setF(x => ({ ...x, ...patch }));
  const codes = [...new Set(state.sessions.map(x => x.patient).filter(Boolean))].sort();

  const changeMonth = next => {
    setYm(next);
    setF(x => ({ ...x, date: monthKey(todayISO()) === next ? todayISO() : monthFirst(next) }));
  };

  const add = e => {
    e.preventDefault();
    if (!f.date || f.price === '') return;
    update(d => { d.sessions.push({ id: uid(), ...f, price: Number(f.price) }); });
    toast('Sessió apuntada');
    if (monthKey(f.date) !== ym) setYm(monthKey(f.date));
    setF(x => ({ ...blank(), date: x.date }));
  };

  const patch = (id, p) => update(d => Object.assign(d.sessions.find(x => x.id === id), p));
  const remove = id => update(d => { d.sessions = d.sessions.filter(x => x.id !== id); });

  const list = t.list.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const manual = state.monthlyTotals[ym] || { amount: '', count: '' };
  const setManual = p => update(d => {
    const next = { ...(d.monthlyTotals[ym] || { amount: '', count: '' }), ...p };
    if (next.amount === '' && next.count === '') delete d.monthlyTotals[ym];
    else d.monthlyTotals[ym] = next;
  });

  return html`
    <section class="view">
      <div class="view-head">
        <h1 class="view-title">Les meves sessions</h1>
        <${MonthNav} ym=${ym} onChange=${changeMonth} />
      </div>

      <div class="stats">
        <${Stat} label="Ingressos de teràpia" value=${eur(t.amount)} sub=${t.source === 'manual' ? 'segons el total manual' : `${t.counted.length} sessions cobrades`} />
        <${Stat} label="Sessions fetes" value=${t.done} sub=${t.missed ? `${t.missed} cancel·lacions o absències` : 'cap cancel·lació'} />
        <${Stat} label="Pacients actius" value=${t.patients} sub="codis diferents aquest mes" />
        <${Stat} label="Pendent de cobrar" value=${eur(t.pending)} tone=${t.pending > 0 ? 'warn' : undefined} />
      </div>

      <form class="card quick-add" onSubmit=${add}>
        <h2 class="card-title">Apunta una sessió</h2>
        <div class="form-row">
          <${Field} label="Data"><input type="date" value=${f.date} required onInput=${e => set({ date: e.target.value })} /><//>
          <${Field} label="Preu"><${MoneyInput} value=${f.price} required onChange=${v => set({ price: v })} /><//>
          <${Field} label="Pacient (codi)">
            <div class="input-with-btn">
              <input type="text" list="patient-codes" value=${f.patient} placeholder="P-001" onInput=${e => set({ patient: e.target.value.toUpperCase() })} />
              <button type="button" class="btn btn-ghost btn-small" onClick=${() => set({ patient: nextPatientCode(state) })}>Nou</button>
            </div>
            <datalist id="patient-codes">${codes.map(c => html`<option value=${c} />`)}</datalist>
          <//>
          <label class="check"><input type="checkbox" checked=${f.paid} onChange=${e => set({ paid: e.target.checked })} /> Pagada</label>
          <button class="btn btn-primary" type="submit">Afegeix</button>
        </div>
        <button type="button" class="link-btn" onClick=${() => setMore(!more)} aria-expanded=${more}>${more ? 'Menys detalls' : 'Més detalls'}</button>
        ${more && html`
          <div class="form-row">
            <${Field} label="Com ha pagat">
              <select value=${f.method} onChange=${e => set({ method: e.target.value })}>
                <option value="">—</option>
                ${Object.entries(METHODS).map(([k, v]) => html`<option value=${k}>${v}</option>`)}
              </select>
            <//>
            <${Field} label="Modalitat">
              <select value=${f.modality} onChange=${e => set({ modality: e.target.value })}>
                ${Object.entries(MODALITIES).map(([k, v]) => html`<option value=${k}>${v}</option>`)}
              </select>
            <//>
            <${Field} label="Tipus">
              <select value=${f.type} onChange=${e => set({ type: e.target.value })}>
                ${Object.entries(TYPES).map(([k, v]) => html`<option value=${k}>${v}</option>`)}
              </select>
            <//>
            <${Field} label="Estat">
              <select value=${f.status} onChange=${e => set({ status: e.target.value })}>
                ${Object.entries(STATUSES).map(([k, v]) => html`<option value=${k}>${v}</option>`)}
              </select>
            <//>
            ${f.status !== 'feta' && html`<label class="check"><input type="checkbox" checked=${f.charged} onChange=${e => set({ charged: e.target.checked })} /> La cobro igualment</label>`}
          </div>`}
        <p class="muted small">No hi posis noms: el codi del pacient el relaciones amb la persona només a la teva agenda.</p>
      </form>

      <div class="card">
        <h2 class="card-title">Sessions de ${fmtMonth(ym)}</h2>
        ${list.length === 0
          ? html`<p class="empty">Encara no hi ha cap sessió apuntada aquest mes.</p>`
          : html`
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Data</th><th>Pacient</th><th>Tipus</th><th>Estat</th><th class="num">Preu</th><th>Pagament</th><th></th></tr></thead>
                <tbody>
                  ${list.map(x => html`
                    <tr class=${x.status !== 'feta' && !x.charged ? 'dim' : ''}>
                      <td>${fmtDateShort(x.date)}</td>
                      <td>${x.patient || html`<span class="muted">—</span>`}</td>
                      <td>${TYPES[x.type] || '—'}${x.modality === 'online' ? ' · online' : ''}</td>
                      <td>${x.status === 'feta' ? 'Feta' : html`${STATUSES[x.status]}${x.charged ? ' · cobrada' : ''}`}</td>
                      <td class="num">${eur(x.price)}</td>
                      <td>
                        <button class="badge-btn" onClick=${() => patch(x.id, { paid: !x.paid })} title="Canvia l'estat del pagament">
                          ${x.paid ? html`<${Badge} tone="ok">Pagada${x.method ? ` · ${METHODS[x.method]}` : ''}<//>` : html`<${Badge} tone="warn">Pendent<//>`}
                        </button>
                      </td>
                      <td class="actions"><${ConfirmButton} label="Esborra" confirmLabel="Esborra" onConfirm=${() => remove(x.id)} /></td>
                    </tr>`)}
                </tbody>
              </table>
            </div>`}
      </div>

      <div class="card">
        <h2 class="card-title">Total del mes segons la teva agenda</h2>
        <p class="muted small">Opcional. Si un mes no apuntes les sessions una per una, les finances faran servir aquest total. Si les apuntes, et serveix per comparar.</p>
        <div class="form-row">
          <${Field} label="Ingressos del mes"><${MoneyInput} value=${manual.amount} onChange=${v => setManual({ amount: v })} /><//>
          <${Field} label="Nombre de sessions"><input type="number" min="0" value=${manual.count} onInput=${e => setManual({ count: e.target.value === '' ? '' : Number(e.target.value) })} /><//>
        </div>
        ${t.list.length > 0 && manual.amount !== '' && html`
          <p class=${Math.abs(Number(manual.amount) - t.fromSessions) < 0.01 ? 'tone-ok' : 'tone-warn'}>
            ${Math.abs(Number(manual.amount) - t.fromSessions) < 0.01
              ? 'Quadra amb les sessions apuntades.'
              : `Diferència amb les sessions apuntades: ${eur(Number(manual.amount) - t.fromSessions)}.`}
          </p>`}
      </div>
    </section>`;
}
