// Cobraments: què et deu cada professional cada mes, qui ha pagat i amb quina factura.
import { html, useState } from '../lib.js';
import { update } from '../store.js';
import {
  bookingLabel, chargesForMonth, currentMonth, dateTime, eur, fmtDateNum, fmtDateShort, isPaid, monthKey, proById,
  sum, todayISO,
} from '../domain.js';
import { Badge, ConfirmButton, Field, METHODS, Modal, MonthNav, Notice, Stat, proColorClass, toast } from '../ui.js';

export function Cobraments({ state }) {
  const [ym, setYm] = useState(() => currentMonth(state));
  const [paying, setPaying] = useState(null);
  const charges = chargesForMonth(state, ym);
  const total = sum(charges, c => c.amount);
  const paid = sum(charges.filter(c => c.payment), c => c.amount);
  const now = new Date();

  // Hores soltes sense pagar (s'havien de pagar en el moment de reservar), de l'últim mes i les properes.
  const urgent = state.bookings
    .filter(b => b.kind === 'hora' && b.status === 'confirmada' && !isPaid(state, b))
    .filter(b => dateTime(b.date, b.end) > new Date(now - 30 * 864e5))
    .sort((a, b) => (a.date + a.start < b.date + b.start ? -1 : 1));

  // Cancel·lades a temps però que ja s'havien pagat: cal retornar o compensar.
  const refunds = state.bookings.filter(
    b => b.status === 'cancelada' && !b.lateCancel && state.payments[`b:${b.id}`] && monthKey(b.date) === ym,
  );

  const byPro = new Map();
  for (const c of charges) {
    if (!byPro.has(c.proId)) byPro.set(c.proId, []);
    byPro.get(c.proId).push(c);
  }

  const unpay = ch => {
    update(d => { delete d.payments[ch.id]; });
    toast('Pagament desfet');
  };

  return html`
    <section class="view">
      <div class="view-head">
        <h1 class="view-title">Cobraments</h1>
        <${MonthNav} ym=${ym} onChange=${setYm} />
      </div>

      <div class="stats">
        <${Stat} label="A cobrar aquest mes" value=${eur(total)} sub=${`${charges.length} conceptes · IVA inclòs`} />
        <${Stat} label="Cobrat" value=${eur(paid)} tone="ok" />
        <${Stat} label="Pendent" value=${eur(total - paid)} tone=${total - paid > 0 ? 'warn' : undefined} />
      </div>

      ${urgent.length > 0 && html`
        <${Notice} tone="warn" title="Reserves sense pagar (encara no confirmades)">
          <ul class="plain">
            ${urgent.map(b => html`<li>
              <strong>${proById(state, b.proId)?.name}</strong> · ${bookingLabel(state, b)} · ${eur(b.price)}
              ${b.createdAt && html`<span class="muted"> (reservada ${fmtDateShort(b.createdAt.slice(0, 10))})</span>`}
            </li>`)}
          </ul>
          <p class="muted small">Si una no es paga, la pots cancel·lar des del calendari perquè la franja torni a quedar lliure.</p>
        <//>`}

      ${refunds.length > 0 && html`
        <${Notice} tone="info" title="Reserves cancel·lades a temps que ja estaven pagades">
          Cal retornar l'import o descomptar-lo de la propera reserva:
          <ul class="plain">${refunds.map(b => html`<li>${proById(state, b.proId)?.name} · ${bookingLabel(state, b)} · ${eur(b.price)}</li>`)}</ul>
        <//>`}

      ${charges.length === 0
        ? html`<p class="empty">Aquest mes no hi ha res per cobrar.</p>`
        : [...byPro.entries()].map(([proId, list]) => {
            const p = proById(state, proId);
            const owed = sum(list.filter(c => !c.payment), c => c.amount);
            return html`
              <div class="card">
                <div class="card-head">
                  <h2><i class=${`pro-dot ${proColorClass(p)}`}></i>${p?.name || 'Professional eliminat'}</h2>
                  <span>${owed > 0 ? html`<${Badge} tone="warn">Deu ${eur(owed)}<//>` : html`<${Badge} tone="ok">Tot pagat<//>`}</span>
                </div>
                <div class="table-wrap">
                  <table class="table">
                    <thead><tr><th>Concepte</th><th class="num">Import</th><th>Estat</th><th>Factura</th><th></th></tr></thead>
                    <tbody>
                      ${list.map(ch => html`
                        <tr>
                          <td>${ch.label}</td>
                          <td class="num">${eur(ch.amount)}</td>
                          <td>${ch.payment
                            ? html`<${Badge} tone="ok">Pagat<//> <span class="muted small">${METHODS[ch.payment.method]} · ${fmtDateNum(ch.payment.date)}</span>`
                            : html`<${Badge} tone="warn">Pendent<//>`}</td>
                          <td>${ch.payment?.invoice || html`<span class="muted">—</span>`}</td>
                          <td class="actions">
                            <button class=${`btn btn-small ${ch.payment ? 'btn-ghost' : 'btn-primary'}`} onClick=${() => setPaying(ch)}>
                              ${ch.payment ? 'Edita' : 'Marca com a pagat'}
                            </button>
                            ${ch.payment && html`<${ConfirmButton} label="Desfés" confirmLabel="Desfés" onConfirm=${() => unpay(ch)} />`}
                          </td>
                        </tr>`)}
                    </tbody>
                  </table>
                </div>
              </div>`;
          })}

      <p class="muted small">Les factures les fas amb la gestoria; aquí només n'apuntes el número per tenir-ho tot lligat.</p>
      ${paying && html`<${PaymentModal} state=${state} charge=${paying} onClose=${() => setPaying(null)} />`}
    </section>`;
}

function PaymentModal({ state, charge, onClose }) {
  const prev = charge.payment;
  const [f, setF] = useState({ date: prev?.date || todayISO(), method: prev?.method || 'bizum', invoice: prev?.invoice || '' });
  const set = patch => setF(x => ({ ...x, ...patch }));
  const fee = f.method === 'targeta' ? charge.amount * (state.settings.cardFeePct / 100) : 0;
  const save = () => {
    update(d => { d.payments[charge.id] = { ...f, amount: charge.amount }; });
    toast('Pagament desat');
    onClose();
  };
  return html`
    <${Modal} title="Pagament" onClose=${onClose}
      footer=${html`<button class="btn btn-ghost" onClick=${onClose}>Tanca</button><button class="btn btn-primary" onClick=${save}>Desa</button>`}>
      <p class="modal-lead">${proById(state, charge.proId)?.name} · ${charge.label}</p>
      <p class="price-line"><span>Import</span><strong>${eur(charge.amount)}</strong></p>
      <div class="form-grid">
        <${Field} label="Data del pagament"><input type="date" value=${f.date} onInput=${e => set({ date: e.target.value })} /><//>
        <${Field} label="Com ha pagat">
          <select value=${f.method} onChange=${e => set({ method: e.target.value })}>
            ${['targeta', 'transferencia', 'bizum'].map(m => html`<option value=${m}>${METHODS[m]}</option>`)}
          </select>
        <//>
        <${Field} label="Número de factura" hint="Opcional. El de la factura que faràs amb la gestoria." wide>
          <input type="text" value=${f.invoice} placeholder="2026-001" onInput=${e => set({ invoice: e.target.value })} />
        <//>
      </div>
      ${fee > 0 && html`<p class="muted small">Comissió estimada de la targeta: ${eur(fee)} (${state.settings.cardFeePct} %). Es compta com a despesa.</p>`}
    <//>`;
}
