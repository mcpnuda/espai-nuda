// Finestres per crear, veure i cancel·lar reserves d'hores soltes i bloquejos.
import { html, useState } from '../lib.js';
import { bookHour, cancelOwnBooking, errorText, update } from '../store.js';
import {
  allowedDurations, canCancel, checkBooking, fmtDateLong, fmtDeadline, fmtDuration, fromMin, hourlyPrice,
  hoursUntil, payDeadline, proById, roomById, timeSlots, toMin, uid, eur,
} from '../domain.js';
import { Badge, ConfirmButton, Field, METHODS, Modal, MoneyInput, Notice, TimeSelect, priceWithNet, toast } from '../ui.js';

export function ContactBox({ state }) {
  const s = state.settings;
  const digits = (s.contactPhone || '').replace(/\D/g, '');
  return html`
    <div class="contact-box">
      <strong>Contacta amb ${s.centreName}</strong>
      ${s.contactPhone || s.contactEmail
        ? html`<div class="contact-links">
            ${s.contactPhone && html`<a class="btn btn-primary" href=${`https://wa.me/${digits.length === 9 ? `34${digits}` : digits}`} target="_blank" rel="noopener">WhatsApp ${s.contactPhone}</a>`}
            ${s.contactPhone && html`<a class="btn btn-ghost" href=${`tel:${digits}`}>Truca</a>`}
            ${s.contactEmail && html`<a class="btn btn-ghost" href=${`mailto:${s.contactEmail}`}>${s.contactEmail}</a>`}
          </div>`
        : html`<p class="muted">Encara no hi ha cap telèfon de contacte. Afegeix-lo a Configuració → Centre.</p>`}
    </div>`;
}

// Un professional reserva hores soltes, amb totes les regles aplicades.
export function ProBookingModal({ state, pro, roomId, date, start, onClose }) {
  const s = state.settings;
  const [st, setSt] = useState(start);
  const durations = allowedDurations(state, st);
  const [dur, setDur] = useState(durations.includes(60) ? 60 : durations[0]);
  const effDur = durations.includes(dur) ? dur : durations[durations.length - 1];
  const end = fromMin(toMin(st) + effDur);
  const check = checkBooking(state, { roomId, date, start: st, end });
  const price = hourlyPrice(state, roomId, effDur);
  const room = roomById(state, roomId);

  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState('');

  const confirm = async () => {
    if (!check.ok || busy) return;
    setBusy(true);
    setServerError('');
    try {
      await bookHour(pro, { roomId, date, start: st, end, price });
      toast(`Reserva feta: ${room.name}, ${st}–${end}`);
      onClose();
    } catch (e) {
      setServerError(errorText(e));
      setBusy(false);
    }
  };

  const startOptions = timeSlots(state).filter(m => m <= toMin(s.closeTime) - 30);
  return html`
    <${Modal} title=${`Reservar el ${room.name.toLowerCase()}`} onClose=${onClose}
      footer=${html`
        <button class="btn btn-ghost" onClick=${onClose}>Tanca</button>
        <button class="btn btn-primary" disabled=${!check.ok || busy} onClick=${confirm}>${busy ? 'Reservant…' : 'Confirma la reserva'}</button>`}>
      <p class="modal-lead">${fmtDateLong(date)} · ${room.name} <span class="muted">(${room.size})</span></p>
      <div class="form-grid">
        <${Field} label="Hora d'inici">
          <select value=${st} onChange=${e => setSt(e.target.value)}>
            ${startOptions.map(m => html`<option value=${fromMin(m)}>${fromMin(m)}</option>`)}
          </select>
        <//>
        <${Field} label="Durada">
          <select value=${effDur} onChange=${e => setDur(Number(e.target.value))}>
            ${durations.map(d => html`<option value=${d}>${fmtDuration(d)}</option>`)}
          </select>
        <//>
      </div>
      <div class="price-line">
        <span>${st}–${end}</span>
        <strong>${priceWithNet(price, s.vatRate)}</strong>
      </div>
      ${check.errors.length > 0 && html`<${Notice} tone="error">${check.errors.map(e => html`<div>${e}</div>`)}<//>`}
      ${serverError && html`<${Notice} tone="error">${serverError}<//>`}
      ${check.needsContact && html`<${ContactBox} state=${state} />`}
      <${Notice} tone="info">
        Pots cancel·lar fins a ${s.cancelHours} h abans. L'hora s'ha de pagar com a mínim ${s.payHours} h abans
        (targeta, transferència o Bizum).
      <//>
    <//>`;
}

export function ProBookingDetail({ state, booking, onClose }) {
  const s = state.settings;
  const room = roomById(state, booking.roomId);
  const paid = state.payments[`b:${booking.id}`];
  const cancellable = canCancel(state, booking);
  const [serverError, setServerError] = useState('');
  const cancel = async () => {
    setServerError('');
    try {
      await cancelOwnBooking(booking.id);
      toast('Reserva cancel·lada');
      onClose();
    } catch (e) {
      setServerError(errorText(e));
    }
  };
  return html`
    <${Modal} title="La teva reserva" onClose=${onClose}
      footer=${html`
        ${cancellable
          ? html`<${ConfirmButton} label="Cancel·la la reserva" confirmLabel="Sí, cancel·la-la" onConfirm=${cancel} />`
          : html`<span class="muted small">Ja no es pot cancel·lar (falten menys de ${s.cancelHours} h).</span>`}
        <button class="btn btn-primary" onClick=${onClose}>D'acord</button>`}>
      <p class="modal-lead">${fmtDateLong(booking.date)}</p>
      <dl class="kv">
        <dt>Despatx</dt><dd>${room.name} <span class="muted">(${room.size})</span></dd>
        <dt>Hora</dt><dd>${booking.start}–${booking.end}</dd>
        <dt>Preu</dt><dd>${priceWithNet(booking.price, s.vatRate)}</dd>
        <dt>Pagament</dt>
        <dd>${paid
          ? html`<${Badge} tone="ok">Pagada</${Badge}>`
          : html`<${Badge} tone="warn">Pendent</${Badge}> <span class="muted small">paga-la abans de ${fmtDeadline(payDeadline(state, booking))}</span>`}</dd>
      </dl>
      ${serverError && html`<${Notice} tone="error">${serverError}<//>`}
      ${cancellable && paid && html`<p class="muted small">Si la cancel·les, ${s.centreName} et retornarà l'import o te'l descomptarà de la propera reserva.</p>`}
    <//>`;
}

// L'administració pot crear hores soltes per a qualsevol professional, o bloquejar un despatx.
export function AdminBookingModal({ state, booking, roomId, date, start, onClose }) {
  const s = state.settings;
  const editing = !!booking;
  const activePros = state.professionals.filter(p => p.active || p.id === booking?.proId);
  const [f, setF] = useState(() => booking
    ? { ...booking }
    : {
        kind: activePros.length ? 'hora' : 'bloqueig',
        proId: activePros[0]?.id || '',
        roomId,
        date,
        start,
        end: fromMin(Math.min(toMin(start) + 60, toMin(s.closeTime))),
        price: null,
        note: '',
      });
  const [priceTouched, setPriceTouched] = useState(editing);
  const set = patch => setF(x => ({ ...x, ...patch }));
  const mins = toMin(f.end) - toMin(f.start);
  const autoPrice = hourlyPrice(state, f.roomId, mins);
  const price = f.kind === 'hora' ? (priceTouched ? f.price : autoPrice) : 0;
  const check = checkBooking(state, f, { asAdmin: true, ignoreId: editing ? `b:${booking.id}` : undefined });
  const missingPro = f.kind === 'hora' && !f.proId;
  const canSave = check.ok && !missingPro;

  const save = () => {
    if (!canSave) return;
    update(d => {
      const data = { kind: f.kind, proId: f.kind === 'hora' ? f.proId : null, roomId: f.roomId, date: f.date, start: f.start, end: f.end, price, note: f.note };
      if (editing) Object.assign(d.bookings.find(b => b.id === booking.id), data);
      else d.bookings.push({ id: uid(), ...data, status: 'confirmada', createdAt: new Date().toISOString(), createdBy: 'admin' });
    });
    toast(editing ? 'Canvis desats' : f.kind === 'hora' ? 'Reserva creada' : 'Despatx bloquejat');
    onClose();
  };

  const late = editing && hoursUntil(booking.date, booking.start) < s.cancelHours;
  const cancel = () => {
    update(d => {
      const b = d.bookings.find(x => x.id === booking.id);
      if (b.kind === 'bloqueig') {
        d.bookings = d.bookings.filter(x => x.id !== booking.id);
      } else {
        b.status = 'cancelada';
        b.cancelledAt = new Date().toISOString();
        b.lateCancel = late;
      }
    });
    toast(booking.kind === 'bloqueig' ? 'Bloqueig eliminat' : 'Reserva cancel·lada');
    onClose();
  };

  const payment = editing ? state.payments[`b:${booking.id}`] : null;
  const pro = proById(state, f.proId);
  return html`
    <${Modal} title=${editing ? (f.kind === 'hora' ? 'Reserva d\'hores soltes' : 'Bloqueig') : 'Nova reserva'} onClose=${onClose}
      footer=${html`
        ${editing && (booking.kind === 'bloqueig'
          ? html`<${ConfirmButton} label="Elimina el bloqueig" onConfirm=${cancel} />`
          : html`<${ConfirmButton} label="Cancel·la la reserva"
              confirmLabel=${late ? 'Cancel·la (es cobra igualment)' : 'Sí, cancel·la-la'} onConfirm=${cancel} />`)}
        <span class="spacer"></span>
        <button class="btn btn-ghost" onClick=${onClose}>Tanca</button>
        <button class="btn btn-primary" disabled=${!canSave} onClick=${save}>${editing ? 'Desa' : 'Crea'}</button>`}>
      ${!editing && html`
        <div class="segmented" role="radiogroup" aria-label="Tipus">
          <button role="radio" aria-checked=${f.kind === 'hora'} class=${f.kind === 'hora' ? 'on' : ''} onClick=${() => set({ kind: 'hora' })}>Hores soltes</button>
          <button role="radio" aria-checked=${f.kind === 'bloqueig'} class=${f.kind === 'bloqueig' ? 'on' : ''} onClick=${() => set({ kind: 'bloqueig' })}>Bloqueig</button>
        </div>`}
      <div class="form-grid">
        ${f.kind === 'hora' && html`
          <${Field} label="Professional" wide>
            ${activePros.length
              ? html`<select value=${f.proId} onChange=${e => set({ proId: e.target.value })}>
                  ${activePros.map(p => html`<option value=${p.id}>${p.name}</option>`)}
                </select>`
              : html`<p class="muted">Encara no hi ha professionals. Afegeix-ne a la pestanya Professionals.</p>`}
          <//>`}
        <${Field} label="Despatx">
          <select value=${f.roomId} onChange=${e => set({ roomId: e.target.value })}>
            ${state.rooms.map(r => html`<option value=${r.id}>${r.name} (${r.size})</option>`)}
          </select>
        <//>
        <${Field} label="Data">
          <input type="date" value=${f.date} onInput=${e => e.target.value && set({ date: e.target.value })} />
        <//>
        <${Field} label="Inici">
          <${TimeSelect} state=${state} value=${f.start} label="Inici" to=${toMin(s.closeTime) - 30}
            onChange=${v => set({ start: v, end: toMin(f.end) <= toMin(v) ? fromMin(toMin(v) + 30) : f.end })} />
        <//>
        <${Field} label="Final">
          <${TimeSelect} state=${state} value=${f.end} label="Final" from=${toMin(f.start) + 30} onChange=${v => set({ end: v })} />
        <//>
        ${f.kind === 'hora' && html`
          <${Field} label="Preu (IVA inclòs)" hint=${priceTouched && price !== autoPrice ? `Tarifa: ${eur(autoPrice)}` : `Segons tarifa · ${fmtDuration(mins)}`}>
            <${MoneyInput} value=${price} onChange=${v => { setPriceTouched(true); set({ price: v }); }} />
          <//>`}
        <${Field} label=${f.kind === 'hora' ? 'Nota (opcional)' : 'Motiu (opcional)'} wide>
          <input type="text" value=${f.note} placeholder=${f.kind === 'hora' ? '' : 'Ús propi, manteniment…'} onInput=${e => set({ note: e.target.value })} />
        <//>
      </div>
      ${check.errors.length > 0 && html`<${Notice} tone="error">${check.errors.map(e => html`<div>${e}</div>`)}<//>`}
      ${check.warnings.length > 0 && html`<${Notice} tone="warn" title="Ho pots fer, però tingues en compte:">${check.warnings.map(e => html`<div>${e}</div>`)}<//>`}
      ${editing && f.kind === 'hora' && html`
        <p class="muted small">
          ${booking.createdBy === 'pro' ? `Reservada per ${pro?.name || 'el professional'}` : 'Creada per tu'}.
          Pagament: ${payment ? `fet (${METHODS[payment.method] || payment.method})` : 'pendent'} · es gestiona a Cobraments.
        </p>`}
    <//>`;
}
