// Peces d'interfície compartides per totes les vistes.
import { html, useEffect, useState } from './lib.js';
import { addMonths, fmtMonth, fromMin, timeSlots, toMin, eur, netOf } from './domain.js';

export const PRO_COLORS = 8;
export const METHODS = { targeta: 'Targeta', transferencia: 'Transferència', bizum: 'Bizum', efectiu: 'Efectiu', saldo: 'Saldo a favor' };

export function Modal({ title, onClose, children, footer, wide }) {
  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return html`
    <div class="overlay" onMouseDown=${e => e.target === e.currentTarget && onClose()}>
      <div class=${`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label=${title}>
        <header class="modal-head">
          <h2>${title}</h2>
          <button class="icon-btn" onClick=${onClose} aria-label="Tanca">×</button>
        </header>
        <div class="modal-body">${children}</div>
        ${footer && html`<footer class="modal-foot">${footer}</footer>`}
      </div>
    </div>`;
}

export function Field({ label, hint, children, wide }) {
  return html`
    <label class=${`field ${wide ? 'wide' : ''}`}>
      <span class="field-label">${label}</span>
      ${children}
      ${hint && html`<small class="field-hint">${hint}</small>`}
    </label>`;
}

export function Notice({ tone = 'info', title, children }) {
  return html`
    <div class=${`notice notice-${tone}`} role=${tone === 'error' ? 'alert' : undefined}>
      ${title && html`<strong>${title}</strong>`}
      <div>${children}</div>
    </div>`;
}

export const Badge = ({ tone = 'neutral', children }) => html`<span class=${`badge badge-${tone}`}>${children}</span>`;

export function Stat({ label, value, sub, tone }) {
  return html`
    <div class="stat">
      <div class="stat-label">${label}</div>
      <div class=${`stat-value ${tone ? `tone-${tone}` : ''}`}>${value}</div>
      ${sub && html`<div class="stat-sub">${sub}</div>`}
    </div>`;
}

export function Meter({ value, label }) {
  const v = Math.max(0, Math.min(1, value || 0));
  return html`
    <div class="meter" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(v * 100)} aria-label=${label}>
      <div class="meter-fill" style=${`width:${v * 100}%`}></div>
    </div>`;
}

export function MonthNav({ ym, onChange }) {
  return html`
    <div class="month-nav">
      <button class="btn btn-ghost" onClick=${() => onChange(addMonths(ym, -1))} aria-label="Mes anterior">‹</button>
      <span class="month-label">${fmtMonth(ym)}</span>
      <button class="btn btn-ghost" onClick=${() => onChange(addMonths(ym, 1))} aria-label="Mes següent">›</button>
    </div>`;
}

export function YearNav({ year, onChange }) {
  return html`
    <div class="month-nav">
      <button class="btn btn-ghost" onClick=${() => onChange(year - 1)} aria-label="Any anterior">‹</button>
      <span class="month-label">${year}</span>
      <button class="btn btn-ghost" onClick=${() => onChange(year + 1)} aria-label="Any següent">›</button>
    </div>`;
}

export function Tabs({ tabs, current, onChange }) {
  return html`
    <div class="subtabs" role="tablist">
      ${tabs.map(([id, label]) => html`
        <button role="tab" aria-selected=${current === id} class=${`subtab ${current === id ? 'active' : ''}`} onClick=${() => onChange(id)}>${label}</button>`)}
    </div>`;
}

export function TimeSelect({ state, value, onChange, from, to, label }) {
  const opts = timeSlots(state).map(fromMin);
  opts.push(state.settings.closeTime);
  const list = opts.filter(t => (from == null || toMin(t) >= from) && (to == null || toMin(t) <= to));
  return html`
    <select value=${value} onChange=${e => onChange(e.target.value)} aria-label=${label}>
      ${list.map(t => html`<option value=${t}>${t}</option>`)}
    </select>`;
}

// Camp numèric que accepta coma o punt com a decimal.
export function MoneyInput({ value, onChange, step = '0.01', ...rest }) {
  return html`<input type="number" inputmode="decimal" step=${step} value=${value}
    onInput=${e => onChange(e.target.value === '' ? '' : Number(e.target.value.replace(',', '.')))} ...${rest} />`;
}

export const priceWithNet = (gross, vat) => html`${eur(gross)} <small class="muted">(${eur(netOf(gross, vat))} + IVA)</small>`;

export const proColorClass = pro => `pc-${(pro?.color ?? 0) % PRO_COLORS}`;

// Avisos breus que desapareixen sols.
let pushToast = null;
export const toast = msg => pushToast && pushToast(msg);
export function Toasts() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    pushToast = msg => {
      const id = Math.random();
      setItems(list => [...list, { id, msg }]);
      setTimeout(() => setItems(list => list.filter(x => x.id !== id)), 3200);
    };
    return () => { pushToast = null; };
  }, []);
  return html`<div class="toasts" aria-live="polite">${items.map(t => html`<div class="toast">${t.msg}</div>`)}</div>`;
}

export function ConfirmButton({ label, confirmLabel, onConfirm, tone = 'danger' }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return html`<button class=${`btn btn-${tone}-ghost`} onClick=${() => setAsking(true)}>${label}</button>`;
  return html`
    <span class="confirm-inline">
      <button class=${`btn btn-${tone}`} onClick=${() => { setAsking(false); onConfirm(); }}>${confirmLabel || 'Sí, endavant'}</button>
      <button class="btn btn-ghost" onClick=${() => setAsking(false)}>No</button>
    </span>`;
}
