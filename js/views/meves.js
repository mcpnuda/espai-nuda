// Vista d'un professional: les seves reserves, què té pendent de pagar i les normes.
import { html, useState } from '../lib.js';
import {
  canCancel, contractLabel, creditFor, dateTime, eur, fmtDate, fmtDateNum, isPaid as paidIn, permanenceEnd, roomById, sum,
  todayISO,
} from '../domain.js';
import { Badge, Notice } from '../ui.js';
import { ContactBox, PayInfo, ProBookingDetail } from './bookingModals.js';

export function MevesReserves({ state, pro }) {
  const s = state.settings;
  const [detail, setDetail] = useState(null);
  const now = new Date();
  const mine = state.bookings
    .filter(b => b.proId === pro.id && b.kind === 'hora')
    .sort((a, b) => (a.date + a.start < b.date + b.start ? -1 : 1));
  const active = mine.filter(b => b.status !== 'cancelada');
  const upcoming = active.filter(b => dateTime(b.date, b.end) >= now);
  const past = active.filter(b => dateTime(b.date, b.end) < now).reverse();
  const isPaid = b => paidIn(state, b);
  const pending = sum(active.filter(b => !isPaid(b)), b => b.price);
  const credit = creditFor(state, pro.id);
  const contracts = state.contracts.filter(c => c.proId === pro.id && (!c.end || c.end >= todayISO()));

  const row = b => html`
    <li class="list-row clickable" onClick=${() => setDetail(b)}>
      <div class="list-main">
        <strong>${fmtDate(b.date)}</strong>
        <span>${b.start}–${b.end} · ${roomById(state, b.roomId)?.name}</span>
      </div>
      <div class="list-side">
        <span>${eur(b.price)}</span>
        ${isPaid(b)
          ? html`<${Badge} tone="ok">Pagada<//>`
          : html`<${Badge} tone="warn">Sense pagar<//>`}
      </div>
      ${!isPaid(b) && dateTime(b.date, b.start) > now && html`
        <div class="list-foot muted small">Encara no està confirmada: paga-la per confirmar-la${canCancel(state, b) ? '' : ' · ja no es pot cancel·lar'}</div>`}
    </li>`;

  return html`
    <section class="view narrow">
      <h1 class="view-title">Hola, ${pro.name}</h1>
      ${pending > 0 && html`<${Notice} tone="warn" title=${`Tens reserves sense pagar (${eur(pending)})`}>
        Les reserves s'han de pagar en el moment de fer-les. <strong>Fins que no les paguis, no queden confirmades.</strong>
        <${PayInfo} state=${state} proId=${pro.id} />
      <//>`}
      ${credit > 0 && !pending && html`<${Notice} tone="info" title=${`Tens ${eur(credit)} de saldo a favor`}>
        És d'una reserva que ja havies pagat i vas cancel·lar a temps. Si el vols fer servir per pagar una altra reserva, avisa ${s.centreName}.
      <//>`}

      ${contracts.length > 0 && html`
        <h2 class="section-title">Les teves franges fixes</h2>
        <ul class="list">
          ${contracts.map(c => html`
            <li class="list-row">
              <div class="list-main"><strong>${contractLabel(state, c)}</strong>
                <span>Des del ${fmtDateNum(c.start)} · permanència fins al ${fmtDateNum(permanenceEnd(c))}${c.end ? ` · fins al ${fmtDateNum(c.end)}` : ''}</span></div>
              <div class="list-side"><span>${eur(c.price)}/mes</span></div>
            </li>`)}
        </ul>`}

      <h2 class="section-title">Properes reserves</h2>
      ${upcoming.length
        ? html`<ul class="list">${upcoming.map(row)}</ul>`
        : html`<p class="empty">No tens cap reserva propera. Ves a <strong>Reserves</strong> per fer-ne una.</p>`}

      ${past.length > 0 && html`
        <details class="past">
          <summary>Reserves passades (${past.length})</summary>
          <ul class="list">${past.map(row)}</ul>
        </details>`}

      <h2 class="section-title">Com funciona</h2>
      <ul class="rules">
        <li>Reserva amb un mínim de <strong>${s.minNoticeHours} hores</strong> d'antelació. Per a menys temps, contacta directament.</li>
        <li>Pots <strong>cancel·lar</strong> una reserva fins a ${s.cancelHours} h abans (per canviar-la, cancel·la-la i fes-ne una de nova). Després ja es cobra.</li>
        <li>Si cancel·les a temps una reserva que ja havies pagat, tu tries: ${s.centreName} et torna els diners o te'ls deixa com a saldo per a una altra reserva.</li>
        <li>Les reserves es <strong>paguen en el moment de reservar</strong>. Fins que no es paguen, no queden confirmades.</li>
        <li>Horari del centre: de ${s.openTime} a ${s.closeTime}. Els festius és tancat.</li>
      </ul>
      <${ContactBox} state=${state} />

      ${detail && html`<${ProBookingDetail} state=${state} booking=${detail} onClose=${() => setDetail(null)} />`}
    </section>`;
}
