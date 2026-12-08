// Calendari de reserves: un dia, amb les sales disponibles en columnes i franges de mitja hora.
import { html, useState } from '../lib.js';
import {
  FORMATS, WD_SHORT, addDays, busyAt, closedReason, dayOccupancyRate, firstOpenDay, fmtDateLong, fromMin,
  hoursUntil, isOwnRoom, isPaid, listDays, maxISO, mondayOf, ownRoomCheck, occupancy, parseISO, proById, roomRef,
  sizeLabel, timeSlots, toMin, todayISO, visibleRooms, weekday,
} from '../domain.js';
import { Notice, proColorClass } from '../ui.js';
import { AdminBookingModal, ProBookingDetail, ProBookingModal } from './bookingModals.js';

const ROW = 24; // alçada en píxels de cada mitja hora

export function Reserves({ state, pro }) {
  const isAdmin = !pro;
  const s = state.settings;
  const [date, setDate] = useState(() => firstOpenDay(state, maxISO(todayISO(), s.startDate)));
  const [modal, setModal] = useState(null);
  const items = occupancy(state, date);
  const closed = closedReason(state, date);
  const slots = timeSlots(state);
  const rooms = visibleRooms(state);
  const openMin = toMin(s.openTime);
  const now = new Date();

  const monday = mondayOf(date);
  const week = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(monday, i)).filter(d => s.openDays.includes(weekday(d)));

  const ownRoomOpenToday = s.ownRoomRentDays.includes(weekday(date));

  // Què pot fer qui mira el calendari amb una casella buida.
  function cellState(room, m) {
    const t = fromMin(m);
    const h = hoursUntil(date, t, now);
    if (h < 0) return 'past';
    if (isOwnRoom(state, room.id)) {
      if (isAdmin) return ownRoomOpenToday ? 'free' : 'own';
      if (ownRoomCheck(state, date, t, fromMin(m + 30), items)) return 'off';
    }
    if (!isAdmin && h < s.minNoticeHours) return 'soon';
    return 'free';
  }

  function openCell(room, m, st) {
    if (st === 'off' || st === 'past') return;
    setModal({ type: 'new', roomId: room.id, start: fromMin(m) });
  }

  function eventContent(it) {
    if (isAdmin) {
      if (it.kind === 'bloqueig') return { title: 'Bloquejat', sub: it.booking.note || `${it.start}–${it.end}`, cls: 'ev-block' };
      const p = proById(state, it.proId);
      if (it.kind === 'contracte') {
        return { title: p?.name || '—', sub: `${FORMATS[it.contract.format].short} · ${it.start}–${it.end}`, cls: `ev-fixed ${proColorClass(p)}` };
      }
      const paid = isPaid(state, it.booking);
      return { title: p?.name || '—', sub: `${it.start}–${it.end}${paid ? '' : ' · sense pagar'}`, cls: `ev-hour ${proColorClass(p)}`, dot: paid ? 'ok' : 'warn' };
    }
    if (it.proId === pro.id) {
      const unpaid = it.kind === 'hora' && !isPaid(state, it.booking);
      return { title: 'La teva reserva', sub: `${it.start}–${it.end}${unpaid ? ' · falta pagar-la' : ''}`, cls: 'ev-mine', dot: unpaid ? 'warn' : undefined };
    }
    return { title: 'Ocupat', sub: '', cls: 'ev-busy' };
  }

  function openEvent(it) {
    if (isAdmin) {
      if (it.kind === 'contracte') setModal({ type: 'contract', item: it });
      else setModal({ type: 'edit', booking: it.booking });
    } else if (it.proId === pro.id && it.kind === 'hora') {
      setModal({ type: 'detail', booking: it.booking });
    }
  }

  return html`
    <section class="view">
      <div class="toolbar">
        <div class="week-strip" role="group" aria-label="Dies de la setmana">
          <button class="btn btn-ghost" onClick=${() => setDate(firstOpenDay(state, addDays(monday, -7)))} aria-label="Setmana anterior">‹</button>
          ${week.map(d => {
            const dClosed = closedReason(state, d);
            const rate = dClosed ? 0 : dayOccupancyRate(state, d);
            return html`
              <button class=${`day-chip ${d === date ? 'active' : ''} ${dClosed ? 'closed' : ''}`} onClick=${() => setDate(d)}
                aria-pressed=${d === date} title=${dClosed || `${Math.round(rate * 100)} % ocupat`}>
                <span class="day-wd">${WD_SHORT[weekday(d)]}</span>
                <span class="day-num">${parseISO(d).getDate()}</span>
                <span class="day-bar"><span style=${`width:${rate * 100}%`}></span></span>
              </button>`;
          })}
          <button class="btn btn-ghost" onClick=${() => setDate(firstOpenDay(state, addDays(monday, 7)))} aria-label="Setmana següent">›</button>
        </div>
        <div class="toolbar-right">
          <button class="btn btn-ghost" onClick=${() => setDate(firstOpenDay(state, maxISO(todayISO(), s.startDate)))}>Avui</button>
          <input type="date" value=${date} onInput=${e => e.target.value && setDate(e.target.value)} aria-label="Ves a una data" />
        </div>
      </div>

      <h2 class="day-title">${fmtDateLong(date)}</h2>

      ${!isAdmin && html`
        <p class="muted small help-line">
          Toca una franja lliure per reservar-la. Cal fer-ho amb ${s.minNoticeHours} h d'antelació com a mínim i pagar-la en el moment de reservar.${' '}${s.ownRoomRentDays.length ? `La ${roomRef(state, s.ownRoomId)} només es pot reservar ${listDays(s.ownRoomRentDays)}${s.ownRoomOnlyWhenFull ? ', quan totes les altres estan plenes' : ''}.` : ''}
        </p>`}

      ${closed
        ? html`<${Notice} tone="neutral" title="Tancat">${closed}.<//>`
        : html`
          <div class="cal-wrap">
            <div class="cal" style=${`--rows:${slots.length}; --row:${ROW}px; --cols:${rooms.length}`}>
              <div class="cal-corner"></div>
              ${rooms.map(r => html`
                <div class=${`cal-head ${isOwnRoom(state, r.id) ? 'own' : ''}`}>
                  <strong>${r.name}</strong>
                  <span>${isOwnRoom(state, r.id) ? (isAdmin ? 'La teva' : 'Només si cal') : sizeLabel(r.size)}</span>
                </div>`)}
              <div class="cal-times">
                ${slots.map(m => html`<div class="cal-time">${m % 60 === 0 ? fromMin(m) : ''}</div>`)}
              </div>
              ${rooms.map(r => html`
                <div class="cal-col">
                  ${slots.map(m => {
                    if (busyAt(items, r.id, m)) return html`<div class="cell cell-busy"></div>`;
                    const st = cellState(r, m);
                    const label = `${r.name}, ${fromMin(m)}`;
                    return html`<button class=${`cell cell-${st}`} onClick=${() => openCell(r, m, st)}
                      disabled=${st === 'off' || st === 'past'} aria-label=${st === 'soon' ? `${label}: cal contactar` : st === 'past' ? `${label}: ja ha passat` : st === 'off' ? `${label}: no disponible` : `Reserva ${label}`}
                      title=${st === 'soon' ? 'Menys de 48 h: cal contactar' : st === 'off' ? 'No disponible' : st === 'own' ? 'La teva sala' : ''}></button>`;
                  })}
                  ${items.filter(it => it.roomId === r.id).map(it => {
                    const c = eventContent(it);
                    const top = ((toMin(it.start) - openMin) / 30) * ROW;
                    const height = ((toMin(it.end) - toMin(it.start)) / 30) * ROW - 2;
                    return html`
                      <button class=${`ev ${c.cls}`} style=${`top:${top}px;height:${height}px`} onClick=${() => openEvent(it)}>
                        <span class="ev-title">${c.dot && html`<i class=${`dot dot-${c.dot}`} aria-label=${c.dot === 'ok' ? 'pagada' : 'pendent'}></i>`}${c.title}</span>
                        ${c.sub && height > 30 && html`<span class="ev-sub">${c.sub}</span>`}
                      </button>`;
                  })}
                </div>`)}
            </div>
          </div>
          <${Legend} isAdmin=${isAdmin} />`}

      ${modal?.type === 'new' && (isAdmin
        ? html`<${AdminBookingModal} state=${state} roomId=${modal.roomId} date=${date} start=${modal.start} onClose=${() => setModal(null)} />`
        : html`<${ProBookingModal} state=${state} pro=${pro} roomId=${modal.roomId} date=${date} start=${modal.start} onClose=${() => setModal(null)} />`)}
      ${modal?.type === 'edit' && html`<${AdminBookingModal} state=${state} booking=${modal.booking} onClose=${() => setModal(null)} />`}
      ${modal?.type === 'detail' && html`<${ProBookingDetail} state=${state} booking=${modal.booking} onClose=${() => setModal(null)} />`}
      ${modal?.type === 'contract' && html`<${ContractInfo} state=${state} item=${modal.item} onClose=${() => setModal(null)} />`}
    </section>`;
}

function Legend({ isAdmin }) {
  return html`
    <div class="legend">
      ${isAdmin
        ? html`
          <span><i class="sw sw-fixed"></i>Franja fixa</span>
          <span><i class="sw sw-hour"></i>Hores soltes</span>
          <span><i class="dot dot-ok"></i>Pagada</span>
          <span><i class="dot dot-warn"></i>Sense pagar (no confirmada)</span>
          <span><i class="sw sw-block"></i>Bloquejat</span>`
        : html`
          <span><i class="sw sw-free"></i>Lliure</span>
          <span><i class="sw sw-mine"></i>Les teves</span>
          <span><i class="dot dot-warn"></i>Falta pagar-la</span>
          <span><i class="sw sw-busy"></i>Ocupat</span>
          <span><i class="sw sw-soon"></i>Menys de 48 h: cal contactar</span>
          <span><i class="sw sw-off"></i>No disponible</span>`}
    </div>`;
}

function ContractInfo({ state, item, onClose }) {
  const c = item.contract;
  const p = proById(state, c.proId);
  return html`
    <div class="overlay" onMouseDown=${e => e.target === e.currentTarget && onClose()}>
      <div class="modal" role="dialog" aria-modal="true" aria-label="Franja fixa">
        <header class="modal-head"><h2>Franja fixa</h2><button class="icon-btn" onClick=${onClose} aria-label="Tanca">×</button></header>
        <div class="modal-body">
          <p class="modal-lead">${p?.name} · ${FORMATS[c.format].label} · ${item.start}–${item.end}</p>
          <p class="muted">Les franges fixes es gestionen a la pestanya <strong>Professionals</strong>.</p>
        </div>
        <footer class="modal-foot"><button class="btn btn-primary" onClick=${onClose}>D'acord</button></footer>
      </div>
    </div>`;
}
