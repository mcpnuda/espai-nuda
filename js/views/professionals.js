// Professionals que lloguen sala i les seves franges fixes (matí, tarda, dia complet o exclusiu).
import { html, useState } from '../lib.js';
import { MODE, update } from '../store.js';
import {
  FORMATS, WEEKDAYS, addMonths, addMonthsToDate, contractConflicts, contractLabel, eur, fmtDateNum, maxISO,
  monthFirst, monthKey, occupancy, overlapping, contractHours, permanenceEnd, rentableRooms, roomById, todayISO,
  uid, addDays, contractActiveOn, sizeLabel, weekday,
} from '../domain.js';
import { Badge, ConfirmButton, Field, Modal, MoneyInput, Notice, PRO_COLORS, proColorClass, toast } from '../ui.js';

export function Professionals({ state }) {
  const [editing, setEditing] = useState(null); // professional | 'new'
  const [contractFor, setContractFor] = useState(null); // { pro, contract? }
  const [ending, setEnding] = useState(null);
  const today = todayISO();
  const pros = state.professionals.slice().sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));

  return html`
    <section class="view">
      <div class="view-head">
        <h1 class="view-title">Professionals</h1>
        <button class="btn btn-primary" onClick=${() => setEditing('new')}>+ Afegeix professional</button>
      </div>
      ${pros.length === 0 && html`<p class="empty">Encara no hi ha cap professional. Afegeix el primer per poder-li fer reserves o franges fixes.</p>`}
      <div class="cards">
        ${pros.map(p => {
          const contracts = state.contracts.filter(c => c.proId === p.id && (!c.end || c.end >= today));
          const hours = state.bookings.filter(b => b.proId === p.id && b.kind === 'hora' && b.status === 'confirmada' && b.date >= today).length;
          return html`
            <div class=${`card pro-card ${p.active ? '' : 'dim'}`}>
              <div class="card-head">
                <h2><i class=${`pro-dot ${proColorClass(p)}`}></i>${p.name}</h2>
                <button class="btn btn-ghost btn-small" onClick=${() => setEditing(p)}>Edita</button>
              </div>
              <div class="pro-meta">
                ${p.phone && html`<span>${p.phone}</span>`}
                ${p.email && html`<span>${p.email}</span>`}
                ${p.copc ? html`<span>COPC ${p.copc}</span>` : html`<${Badge} tone="warn">Falta el núm. de col·legiat<//>`}
                ${p.rcOk ? html`<${Badge} tone="ok">Assegurança RC ✓<//>` : html`<${Badge} tone="warn">Falta l'assegurança RC<//>`}
                ${!p.active && html`<${Badge}>Inactiu<//>`}
                ${MODE === 'remote' && (p._linked
                  ? html`<${Badge} tone="ok">Ja pot entrar a l'eina<//>`
                  : p.email
                    ? html`<${Badge}>Encara no ha entrat a l'eina<//>`
                    : html`<${Badge} tone="warn">Sense correu: no pot entrar a l'eina<//>`)}
              </div>
              ${p.notes && html`<p class="muted small">${p.notes}</p>`}
              <p class="small">${hours} ${hours === 1 ? 'reserva propera' : 'reserves properes'} d'hores soltes</p>
              ${contracts.length > 0 && html`
                <ul class="list compact">
                  ${contracts.map(c => html`
                    <li class="list-row">
                      <div class="list-main">
                        <strong>${contractLabel(state, c)}</strong>
                        <span>${eur(c.price)}/mes · des del ${fmtDateNum(c.start)} · permanència fins al ${fmtDateNum(permanenceEnd(c))}
                          ${c.end ? html` · <strong>baixa el ${fmtDateNum(c.end)}</strong>` : ''}</span>
                      </div>
                      <div class="list-side">
                        ${!c.end && html`<button class="btn btn-ghost btn-small" onClick=${() => setEnding(c)}>Dona de baixa</button>`}
                        <button class="btn btn-ghost btn-small" onClick=${() => setContractFor({ pro: p, contract: c })}>Edita</button>
                      </div>
                    </li>`)}
                </ul>`}
              ${p.active && html`<button class="btn btn-ghost" onClick=${() => setContractFor({ pro: p })}>+ Franja fixa</button>`}
            </div>`;
        })}
      </div>
      ${editing && html`<${ProModal} state=${state} pro=${editing === 'new' ? null : editing} onClose=${() => setEditing(null)} />`}
      ${contractFor && html`<${ContractModal} state=${state} pro=${contractFor.pro} contract=${contractFor.contract} onClose=${() => setContractFor(null)} />`}
      ${ending && html`<${EndContractModal} state=${state} contract=${ending} onClose=${() => setEnding(null)} />`}
    </section>`;
}

function ProModal({ state, pro, onClose }) {
  const [f, setF] = useState(() => pro ? { ...pro } : { name: '', email: '', phone: '', copc: '', rcOk: false, notes: '', active: true });
  const set = p => setF(x => ({ ...x, ...p }));
  const hasHistory = pro && (state.bookings.some(b => b.proId === pro.id) || state.contracts.some(c => c.proId === pro.id));
  const save = () => {
    if (!f.name.trim()) return;
    update(d => {
      if (pro) Object.assign(d.professionals.find(x => x.id === pro.id), f);
      else d.professionals.push({ ...f, id: uid(), color: d.professionals.length % PRO_COLORS });
    });
    toast(pro ? 'Canvis desats' : 'Professional afegit');
    onClose();
  };
  const remove = () => {
    update(d => { d.professionals = d.professionals.filter(x => x.id !== pro.id); });
    toast('Professional eliminat');
    onClose();
  };
  return html`
    <${Modal} title=${pro ? `Edita ${pro.name}` : 'Nou professional'} onClose=${onClose}
      footer=${html`
        ${pro && !hasHistory && html`<${ConfirmButton} label="Elimina" onConfirm=${remove} />`}
        <span class="spacer"></span>
        <button class="btn btn-ghost" onClick=${onClose}>Tanca</button>
        <button class="btn btn-primary" disabled=${!f.name.trim()} onClick=${save}>Desa</button>`}>
      <div class="form-grid">
        <${Field} label="Nom" wide><input type="text" value=${f.name} onInput=${e => set({ name: e.target.value })} autofocus /><//>
        <${Field} label="Telèfon"><input type="tel" value=${f.phone} onInput=${e => set({ phone: e.target.value })} /><//>
        <${Field} label="Correu" hint=${MODE === 'remote' ? "Amb aquest correu entrarà a l'eina. Crea-li l'usuari a Supabase (Authentication → Users → Add user)." : ''}>
          <input type="email" value=${f.email} onInput=${e => set({ email: e.target.value })} />
        <//>
        <${Field} label="Núm. de col·legiat (COPC)"><input type="text" value=${f.copc} onInput=${e => set({ copc: e.target.value })} /><//>
        <label class="check"><input type="checkbox" checked=${f.rcOk} onChange=${e => set({ rcOk: e.target.checked })} /> Té assegurança de responsabilitat civil</label>
        <${Field} label="Notes" wide><textarea rows="2" value=${f.notes} onInput=${e => set({ notes: e.target.value })}></textarea><//>
        ${pro && html`<label class="check"><input type="checkbox" checked=${f.active} onChange=${e => set({ active: e.target.checked })} /> Actiu (pot reservar)</label>`}
      </div>
      ${hasHistory && html`<p class="muted small">Té reserves o franges registrades: si ja no lloga, desmarca «Actiu» en lloc d'eliminar-lo.</p>`}
    <//>`;
}

function ContractModal({ state, pro, contract, onClose }) {
  const s = state.settings;
  const rooms = rentableRooms(state);
  // Si la franja és d'una sala que ara no està disponible, que es pugui continuar veient i editant.
  if (contract && !rooms.some(r => r.id === contract.roomId) && roomById(state, contract.roomId)) rooms.push(roomById(state, contract.roomId));
  const nextMonthStart = monthFirst(maxISO(addMonths(monthKey(todayISO()), 1), monthKey(s.startDate)));
  const priceFor = (roomId, format) => state.tariffs[roomById(state, roomId).size][format];
  const [f, setF] = useState(() => contract
    ? { ...contract }
    : { format: 'tarda', roomId: rooms[0].id, weekday: s.openDays[0], start: nextMonthStart, end: null, price: priceFor(rooms[0].id, 'tarda'), notes: '' });
  const [priceTouched, setPriceTouched] = useState(!!contract);
  const set = p => setF(x => {
    const next = { ...x, ...p };
    if (!priceTouched && (p.roomId || p.format)) next.price = priceFor(next.roomId, next.format);
    return next;
  });
  const draft = { ...f, id: contract?.id, proId: pro.id, weekday: f.format === 'exclusiu' ? null : Number(f.weekday) };
  const conflicts = contractConflicts(state, draft);

  // Reserves d'hores soltes ja fetes que xocarien amb la nova franja (les hauràs de moure).
  const clashes = [];
  const [hs, he] = contractHours(state, draft);
  for (let d = draft.start, i = 0; i < 120; d = addDays(d, 1), i++) {
    if (!contractActiveOn(draft, d)) continue;
    if (draft.format !== 'exclusiu' && weekday(d) !== draft.weekday) continue;
    overlapping(occupancy(state, d).filter(it => it.kind !== 'contracte'), draft.roomId, hs, he).forEach(it => clashes.push({ d, it }));
  }

  const save = () => {
    if (conflicts.length) return;
    update(d => {
      const data = { proId: pro.id, format: draft.format, roomId: draft.roomId, weekday: draft.weekday, start: draft.start, end: draft.end || null, price: Number(draft.price), notes: draft.notes || '' };
      if (contract) Object.assign(d.contracts.find(c => c.id === contract.id), data);
      else d.contracts.push({ id: uid(), ...data });
    });
    toast(contract ? 'Franja actualitzada' : 'Franja fixa creada');
    onClose();
  };
  const remove = () => {
    update(d => { d.contracts = d.contracts.filter(c => c.id !== contract.id); });
    toast('Franja eliminada');
    onClose();
  };
  return html`
    <${Modal} title=${contract ? 'Edita la franja fixa' : `Nova franja fixa per a ${pro.name}`} onClose=${onClose}
      footer=${html`
        ${contract && html`<${ConfirmButton} label="Elimina (error)" onConfirm=${remove} />`}
        <span class="spacer"></span>
        <button class="btn btn-ghost" onClick=${onClose}>Tanca</button>
        <button class="btn btn-primary" disabled=${conflicts.length > 0} onClick=${save}>Desa</button>`}>
      <div class="form-grid">
        <${Field} label="Format">
          <select value=${f.format} onChange=${e => set({ format: e.target.value })}>
            ${Object.entries(FORMATS).map(([k, v]) => html`<option value=${k}>${v.label}</option>`)}
          </select>
        <//>
        <${Field} label="Sala">
          <select value=${f.roomId} onChange=${e => set({ roomId: e.target.value })}>
            ${rooms.map(r => html`<option value=${r.id}>${r.name} (${sizeLabel(r.size)})</option>`)}
          </select>
        <//>
        ${f.format !== 'exclusiu' && html`
          <${Field} label="Dia de la setmana">
            <select value=${f.weekday} onChange=${e => set({ weekday: Number(e.target.value) })}>
              ${s.openDays.map(d => html`<option value=${d}>${WEEKDAYS[d]}</option>`)}
            </select>
          <//>`}
        <${Field} label="Comença el"><input type="date" value=${f.start} onInput=${e => e.target.value && set({ start: e.target.value })} /><//>
        <${Field} label="Quota mensual (IVA inclòs)" hint=${`Tarifa: ${eur(priceFor(f.roomId, f.format))}`}>
          <${MoneyInput} value=${f.price} onChange=${v => { setPriceTouched(true); setF(x => ({ ...x, price: v })); }} />
        <//>
        <${Field} label="Notes" wide><input type="text" value=${f.notes || ''} onInput=${e => set({ notes: e.target.value })} /><//>
      </div>
      <p class="muted small">${FORMATS[f.format].label}: ${hs}–${he}. Permanència mínima fins al ${fmtDateNum(permanenceEnd(draft))}.
        Es cobra cada mes per avançat, també a l'agost; els festius no es recuperen.</p>
      ${conflicts.length > 0 && html`<${Notice} tone="error" title="Aquesta franja xoca amb una altra">
        ${conflicts.map(c => html`<div>${contractLabel(state, c)} (${state.professionals.find(p => p.id === c.proId)?.name})</div>`)}<//>`}
      ${clashes.length > 0 && html`<${Notice} tone="warn" title="Hi ha hores soltes ja reservades en aquesta franja">
        ${clashes.slice(0, 6).map(({ d, it }) => html`<div>${fmtDateNum(d)} · ${it.start}–${it.end}${it.kind === 'bloqueig' ? ' · bloqueig' : ''}</div>`)}
        <div class="muted small">Caldrà moure-les o cancel·lar-les des del calendari.</div><//>`}
    <//>`;
}

function EndContractModal({ state, contract, onClose }) {
  const minByNotice = addDays(addMonthsToDate(todayISO(), 1), -1);
  const minByPermanence = permanenceEnd(contract);
  const suggested = maxISO(minByNotice, minByPermanence);
  const [end, setEnd] = useState(suggested);
  const save = () => {
    update(d => { d.contracts.find(c => c.id === contract.id).end = end; });
    toast('Baixa registrada');
    onClose();
  };
  return html`
    <${Modal} title="Donar de baixa la franja" onClose=${onClose}
      footer=${html`<button class="btn btn-ghost" onClick=${onClose}>Tanca</button><button class="btn btn-primary" onClick=${save}>Registra la baixa</button>`}>
      <p class="modal-lead">${contractLabel(state, contract)}</p>
      <${Field} label="Últim dia"><input type="date" value=${end} onInput=${e => e.target.value && setEnd(e.target.value)} /><//>
      <p class="muted small">Amb un mes de preavís, el primer dia possible és el ${fmtDateNum(minByNotice)}. La permanència mínima acaba el ${fmtDateNum(minByPermanence)}.</p>
      ${end < suggested && html`<${Notice} tone="warn">És abans del que marquen les condicions (preavís o permanència). Ho pots fer igualment si ho heu pactat.<//>`}
    <//>`;
}
