// Els teus ingressos com a psicòloga: només el total de cada mes, per a cada lloc on treballes,
// i la factura que et fa Inspira pel lloguer d'espais (que és una despesa).
// Les finances el fan servir per calcular el resultat i els impostos.
import { html, useState } from '../lib.js';
import { update } from '../store.js';
import { INCOME_SOURCES, INSPIRA_FEE, currentMonth, eur, monthKey, monthName, pad, sum, therapyForMonth } from '../domain.js';
import { MoneyInput, Stat, YearNav } from '../ui.js';

export function Ingressos({ state }) {
  const [year, setYear] = useState(() => Number(currentMonth(state).slice(0, 4)));
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${pad(i + 1)}`);
  const startYm = monthKey(state.settings.startDate);
  const rows = months.map(ym => ({ ym, ...therapyForMonth(state, ym) }));
  const withData = rows.filter(r => r.amount > 0);
  const total = sum(rows, r => r.amount);
  const fees = sum(rows, r => r.fee);
  const KEYS = [...INCOME_SOURCES.map(([k]) => k), INSPIRA_FEE];

  const raw = (ym, key) => {
    const m = state.monthlyTotals[ym];
    if (!m) return '';
    if (m[key] !== undefined) return m[key];
    // Total d'una versió anterior (un sol import): es mostra com a consulta privada.
    return key === 'privada' && m.amount !== undefined && m.inspira === undefined ? m.amount : '';
  };

  const setValue = (ym, key, value) => update(d => {
    const next = {};
    for (const k of KEYS) next[k] = k === key ? value : raw(ym, k);
    if (KEYS.every(k => next[k] === '')) delete d.monthlyTotals[ym];
    else d.monthlyTotals[ym] = next;
  });

  return html`
    <section class="view narrow">
      <div class="view-head">
        <h1 class="view-title">Els meus ingressos</h1>
        <${YearNav} year=${year} onChange=${setYear} />
      </div>
      <p class="muted">Apunta el que t'han pagat els pacients cada mes, a Inspira i a la teva consulta (les teràpies no porten IVA).
        A l'última columna, la factura que et fa Inspira pel lloguer d'espais: les finances la compten com a despesa.</p>

      <div class="stats">
        <${Stat} label=${`Total ${year}`} value=${eur(total)} sub=${INCOME_SOURCES.map(([k, l]) => `${l} ${eur(sum(rows, r => r[k]))}`).join(' · ')} />
        <${Stat} label="Factures d'Inspira" value=${eur(fees)} sub="Despesa de la teva consulta" />
        <${Stat} label="Mitjana mensual neta" value=${eur(withData.length ? (total - fees) / withData.length : 0)} sub=${`Cobrat menys Inspira · ${withData.length} ${withData.length === 1 ? 'mes' : 'mesos'}`} />
      </div>

      <div class="card">
        <div class="table-wrap">
          <table class="table income-table">
            <thead><tr><th>Mes</th>${INCOME_SOURCES.map(([, l]) => html`<th class="num">${l}</th>`)}<th class="num">Total cobrat</th><th class="num">Factura d'Inspira</th></tr></thead>
            <tbody>
              ${rows.map(r => html`
                <tr class=${r.ym < startYm ? 'dim' : ''}>
                  <td>${monthName(Number(r.ym.slice(5)))}</td>
                  ${INCOME_SOURCES.map(([k, l]) => html`
                    <td class="num">
                      <${MoneyInput} class="input-num" value=${raw(r.ym, k)} placeholder="0" aria-label=${`${l}, ${monthName(Number(r.ym.slice(5)))}`}
                        onChange=${v => setValue(r.ym, k, v)} />
                    </td>`)}
                  <td class="num"><strong>${r.amount ? eur(r.amount) : html`<span class="muted">—</span>`}</strong></td>
                  <td class="num">
                    <${MoneyInput} class="input-num" value=${raw(r.ym, INSPIRA_FEE)} placeholder="0" aria-label=${`Factura d'Inspira, ${monthName(Number(r.ym.slice(5)))}`}
                      onChange=${v => setValue(r.ym, INSPIRA_FEE, v)} />
                  </td>
                </tr>`)}
            </tbody>
            <tfoot><tr><th>Total</th>${INCOME_SOURCES.map(([k]) => html`<th class="num">${eur(sum(rows, r => r[k]))}</th>`)}<th class="num">${eur(total)}</th><th class="num">${eur(fees)}</th></tr></tfoot>
          </table>
        </div>
        <p class="muted small">Es desa sol. Si un mes no hi poses res, compta com a 0 €. La factura d'Inspira, amb l'IVA inclòs.</p>
      </div>
    </section>`;
}
