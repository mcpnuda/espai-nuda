// Finances: resultat del mes, visió de l'any, impostos trimestrals i recuperació de la inversió.
import { html, useState } from '../lib.js';
import { update } from '../store.js';
import {
  INCOME_SOURCES, breakEven, currentMonth, eur, fmtDateLong, fmtDateNum, fmtMonth, monthFirst, monthName, roomById,
  monthSummary, occupancyForMonth, paybackInfo, pct, sum, taxesForYear, todayISO, uid, monthKey, pad,
} from '../domain.js';
import { ConfirmButton, Field, Meter, MoneyInput, MonthNav, Notice, Stat, Tabs, YearNav, toast } from '../ui.js';

export function Finances({ state }) {
  const [tab, setTab] = useState('mes');
  return html`
    <section class="view">
      <div class="view-head">
        <h1 class="view-title">Finances</h1>
        <${Tabs} current=${tab} onChange=${setTab}
          tabs=${[['mes', 'Mes'], ['any', 'Any'], ['impostos', 'Impostos'], ['inversio', 'Inversió inicial']]} />
      </div>
      ${tab === 'mes' && html`<${MonthView} state=${state} />`}
      ${tab === 'any' && html`<${YearView} state=${state} />`}
      ${tab === 'impostos' && html`<${TaxView} state=${state} />`}
      ${tab === 'inversio' && html`<${InvestmentView} state=${state} />`}
    </section>`;
}

const GROUPS = { centre: 'Centre', consulta: 'La teva consulta' };

function MonthView({ state }) {
  const [ym, setYm] = useState(() => currentMonth(state));
  const sm = monthSummary(state, ym);
  const occ = occupancyForMonth(state, ym);
  const be = breakEven(state, sm.sublet.base);
  const vat = state.settings.vatRate;

  // Apuntar l'import real d'una despesa prevista substitueix la previsió d'aquell mes.
  const setReal = (itemId, value) => update(d => {
    d.transactions = d.transactions.filter(t => !(t.itemId === itemId && monthKey(t.date) === ym));
    if (value !== '' && value != null) {
      const it = d.expenses.find(e => e.id === itemId);
      d.transactions.push({ id: uid(), itemId, date: monthFirst(ym), name: it.name, amount: Number(value), vat: it.vat, group: it.group });
    }
  });
  const removeTx = id => update(d => { d.transactions = d.transactions.filter(t => t.id !== id); });

  return html`
    <div class="subview">
      <${MonthNav} ym=${ym} onChange=${setYm} />
      ${!sm.started && html`<${Notice} tone="neutral">El centre comença el ${fmtDateNum(state.settings.startDate)}. Aquest mes encara no hi ha lloguer.<//>`}

      <div class="stats">
        <${Stat} label="Ingressos (sense IVA)" value=${eur(sm.income)} sub=${`Sales ${eur(sm.sublet.base)} · Teràpies ${eur(sm.therapy.amount)}`} />
        <${Stat} label="Despeses" value=${eur(sm.cost)} sub=${`Centre ${eur(sm.centreCost)} · Consulta ${eur(sm.consultaCost)}`} />
        <${Stat} label="Resultat" value=${eur(sm.result)} tone=${sm.result >= 0 ? 'ok' : 'bad'} sub="abans d'IRPF" />
        <${Stat} label="Ocupació de les sales" value=${pct(occ.rate)} sub=${`${Math.round(occ.used / 60)} h de ${Math.round(occ.avail / 60)} h${occ.ownUsed ? ` · ${roomById(state, state.settings.ownRoomId)?.name}: ${Math.round(occ.ownUsed / 60)} h` : ''}`} />
      </div>

      <div class="card">
        <h2 class="card-title">Punt d'equilibri del centre</h2>
        <p>Per cobrir les despeses del centre (<strong>${eur(be.costs.centre)}</strong> al mes de mitjana) necessites unes <strong>${be.franges} franges fixes</strong> de les ${be.weeklySlots} setmanals, o unes <strong>${be.hours} hores soltes</strong> al mes. Aquest mes, el que cobres de les sales equival a <strong>${be.current.toFixed(1).replace('.', ',')} franges</strong>.</p>
        <${Meter} value=${be.progress} label="Despeses del centre cobertes" />
        <p class="muted small">${pct(be.progress)} de les despeses del centre cobertes amb el lloguer de les sales.
          Les despeses de la teva consulta (quota d'autònoma, gestoria…) són ${eur(be.costs.consulta)} al mes.</p>
      </div>

      <div class="card">
        <h2 class="card-title">Ingressos</h2>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Concepte</th><th class="num">Cobrat (amb IVA)</th><th class="num">Sense IVA</th><th class="num">IVA a Hisenda</th></tr></thead>
            <tbody>
              <tr><td>Franges fixes</td><td class="num">${eur(sm.sublet.fixedGross)}</td><td class="num">${eur(sm.sublet.fixedGross / (1 + vat))}</td><td class="num">${eur(sm.sublet.fixedGross - sm.sublet.fixedGross / (1 + vat))}</td></tr>
              <tr><td>Hores soltes</td><td class="num">${eur(sm.sublet.hoursGross)}</td><td class="num">${eur(sm.sublet.hoursGross / (1 + vat))}</td><td class="num">${eur(sm.sublet.hoursGross - sm.sublet.hoursGross / (1 + vat))}</td></tr>
              ${INCOME_SOURCES.map(([k, l]) => html`
                <tr><td>Teràpies · ${l} <span class="muted small">(exemptes d'IVA)</span></td><td class="num">${eur(sm.therapy[k])}</td><td class="num">${eur(sm.therapy[k])}</td><td class="num">—</td></tr>`)}
            </tbody>
            <tfoot><tr><th>Total</th><th class="num">${eur(sm.sublet.gross + sm.therapy.amount)}</th><th class="num">${eur(sm.income)}</th><th class="num">${eur(sm.ivaRep)}</th></tr></tfoot>
          </table>
        </div>
        ${sm.sublet.pending > 0 && html`<p class="muted small">D'això, ${eur(sm.sublet.pending)} de les sales encara estan pendents de cobrar.</p>`}
      </div>

      <div class="card">
        <h2 class="card-title">Despeses</h2>
        <p class="muted small">Les despeses marcades com a <em>estimades</em> fan servir la previsió. Quan tinguis la factura, escriu-ne l'import real.</p>
        ${['centre', 'consulta'].map(g => {
          const rows = sm.expenses.filter(e => e.group === g);
          if (!rows.length) return null;
          return html`
            <h3 class="group-title">${GROUPS[g]}</h3>
            <div class="table-wrap">
              <table class="table exp-table">
                <thead><tr><th>Concepte</th><th class="num">Previst</th><th class="num">Real</th><th class="num">Cost</th></tr></thead>
                <tbody>
                  ${rows.map(e => html`
                    <tr>
                      <td>${e.name}
                        ${e.estimated && html` <span class="tag">estimada</span>`}
                        ${e.kind === 'puntual' && html` <span class="tag">puntual</span>`}
                        ${e.kind === 'inspira' && html`<div class="muted small">L'apuntes a «Els meus ingressos».</div>`}
                        ${e.kind === 'lloguer' && html`<div class="muted small">Base ${eur(state.settings.rent.base)}${state.settings.rent.vatApplies ? ' + IVA' : ''}. La retenció del ${state.settings.rent.retentionPct} % la pagues a Hisenda (model 115).</div>`}
                      </td>
                      <td class="num">${e.planned ? eur(e.planned) : '—'}</td>
                      <td class="num">
                        ${e.kind === 'previst'
                          ? html`<${MoneyInput} class="input-num" value=${e.real ?? ''} placeholder="—" aria-label=${`Import real de ${e.name}`}
                              onChange=${v => setReal(e.id, v)} />`
                          : e.kind === 'puntual'
                            ? html`${eur(e.amount)} <${ConfirmButton} label="×" confirmLabel="Esborra" onConfirm=${() => removeTx(e.id)} />`
                            : eur(e.amount)}
                      </td>
                      <td class="num">${eur(e.cost)}</td>
                    </tr>`)}
                </tbody>
              </table>
            </div>`;
        })}
        <div class="total-line"><span>Total despeses</span><strong>${eur(sm.cost)}</strong></div>
        <p class="muted small">
          Recuperes el <strong>${pct(sm.prorrata)}</strong> de l'IVA de les despeses (prorrata provisional:
          la part dels teus ingressos que porta IVA). La resta de l'IVA es compta com a cost.
        </p>
        <${OneOffForm} ym=${ym} />
      </div>
    </div>`;
}

function OneOffForm({ ym }) {
  const [open, setOpen] = useState(false);
  const blank = () => ({ name: '', amount: '', date: monthKey(todayISO()) === ym ? todayISO() : monthFirst(ym), group: 'centre', vat: 0.21 });
  const [f, setF] = useState(blank);
  const set = p => setF(x => ({ ...x, ...p }));
  if (!open) return html`<button class="btn btn-ghost" onClick=${() => { setF(blank()); setOpen(true); }}>+ Afegeix una despesa puntual</button>`;
  const save = e => {
    e.preventDefault();
    if (!f.name || f.amount === '') return;
    update(d => { d.transactions.push({ id: uid(), itemId: null, ...f, amount: Number(f.amount) }); });
    toast('Despesa afegida');
    setOpen(false);
  };
  return html`
    <form class="inline-form" onSubmit=${save}>
      <${Field} label="Concepte"><input type="text" required value=${f.name} placeholder="Reparació, compra…" onInput=${e => set({ name: e.target.value })} /><//>
      <${Field} label="Import (IVA inclòs)"><${MoneyInput} required value=${f.amount} onChange=${v => set({ amount: v })} /><//>
      <${Field} label="Data"><input type="date" value=${f.date} onInput=${e => set({ date: e.target.value })} /><//>
      <${Field} label="De"><select value=${f.group} onChange=${e => set({ group: e.target.value })}><option value="centre">Centre</option><option value="consulta">Consulta</option></select><//>
      <${Field} label="IVA"><select value=${f.vat} onChange=${e => set({ vat: Number(e.target.value) })}><option value="0.21">21 %</option><option value="0.1">10 %</option><option value="0">Sense IVA</option></select><//>
      <div class="inline-actions"><button class="btn btn-ghost" type="button" onClick=${() => setOpen(false)}>Cancel·la</button><button class="btn btn-primary" type="submit">Afegeix</button></div>
    </form>`;
}

function YearView({ state }) {
  const [year, setYear] = useState(() => Number(currentMonth(state).slice(0, 4)));
  const months = Array.from({ length: 12 }, (_, i) => monthSummary(state, `${year}-${pad(i + 1)}`));
  const active = months.filter(m => m.started);
  let cum = 0;
  const rows = months.map(m => {
    if (m.started) cum += m.result;
    return { ...m, cum };
  });
  const maxAbs = Math.max(1, ...active.map(m => Math.abs(m.result)));
  const [hover, setHover] = useState(null);
  const tot = f => sum(active, f);
  return html`
    <div class="subview">
      <${YearNav} year=${year} onChange=${setYear} />
      <div class="stats">
        <${Stat} label="Ingressos de l'any" value=${eur(tot(m => m.income))} />
        <${Stat} label="Despeses de l'any" value=${eur(tot(m => m.cost))} />
        <${Stat} label="Resultat de l'any" value=${eur(tot(m => m.result))} tone=${tot(m => m.result) >= 0 ? 'ok' : 'bad'} sub="abans d'IRPF" />
      </div>

      <div class="card">
        <h2 class="card-title">Resultat de cada mes</h2>
        ${active.length === 0
          ? html`<p class="empty">Aquest any el centre encara no estava obert.</p>`
          : html`
            <div class="bars" role="img" aria-label="Resultat de cada mes; les xifres són a la taula de sota">
              ${rows.map((m, i) => {
                const h = m.started ? (Math.abs(m.result) / maxAbs) * 100 : 0;
                return html`
                  <div class="bar-col" onMouseEnter=${() => setHover(i)} onMouseLeave=${() => setHover(null)}>
                    <div class="bar-half pos">${m.started && m.result >= 0 && html`<div class="bar bar-pos" style=${`height:${h}%`}></div>`}</div>
                    <div class="bar-half neg">${m.started && m.result < 0 && html`<div class="bar bar-neg" style=${`height:${h}%`}></div>`}</div>
                    <div class="bar-label">${monthName(i + 1).slice(0, 3)}</div>
                    ${hover === i && m.started && html`<div class="bar-tip"><strong>${fmtMonth(m.ym)}</strong><br />Resultat ${eur(m.result)}<br />Ingressos ${eur(m.income)} · Despeses ${eur(m.cost)}</div>`}
                  </div>`;
              })}
            </div>`}
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Mes</th><th class="num">Sales</th><th class="num">Teràpies</th><th class="num">Despeses</th><th class="num">Resultat</th><th class="num">Acumulat</th></tr></thead>
            <tbody>
              ${rows.map(m => html`
                <tr class=${m.started ? '' : 'dim'}>
                  <td>${monthName(Number(m.ym.slice(5)))}</td>
                  <td class="num">${m.started ? eur(m.sublet.base) : '—'}</td>
                  <td class="num">${m.started ? eur(m.therapy.amount) : '—'}</td>
                  <td class="num">${m.started ? eur(m.cost) : '—'}</td>
                  <td class=${`num ${m.result < 0 ? 'tone-bad' : ''}`}>${m.started ? eur(m.result) : '—'}</td>
                  <td class="num">${m.started ? eur(m.cum) : '—'}</td>
                </tr>`)}
            </tbody>
          </table>
        </div>
        <p class="muted small">Els mesos futurs fan servir les despeses previstes i les reserves que ja hi ha fetes.</p>
      </div>
    </div>`;
}

function TaxView({ state }) {
  const [year, setYear] = useState(() => Number(currentMonth(state).slice(0, 4)));
  const qs = taxesForYear(state, year);
  const names = ['1r trimestre (gener–març)', '2n trimestre (abril–juny)', '3r trimestre (juliol–setembre)', '4t trimestre (octubre–desembre)'];
  return html`
    <div class="subview">
      <${YearNav} year=${year} onChange=${setYear} />
      <${Notice} tone="info" title="Són estimacions per anar guardant diners">
        Les xifres definitives les calcularà la gestoria. Aquí veus, cada trimestre, quant hauries de tenir apartat.
      <//>
      <div class="quarters">
        ${qs.map(q => {
          const reserve = Math.max(0, q.m303) + q.m130 + q.m115;
          return html`
            <div class=${`card quarter ${q.active ? '' : 'dim'}`}>
              <h2 class="card-title">${names[q.q - 1]}</h2>
              <p class="muted small">Es presenta fins al ${fmtDateLong(q.deadline)}</p>
              ${!q.active
                ? html`<p class="empty">El centre encara no estava obert.</p>`
                : html`
                  <div class="tax-row">
                    <div class="tax-head"><span>Model 303 · IVA</span><strong>${eur(Math.max(0, q.m303))}</strong></div>
                    <div class="muted small">IVA cobrat ${eur(q.ivaRep)} − IVA que recuperes ${eur(q.ivaDed)}${q.m303 < 0 ? ` · ${eur(-q.m303)} a compensar més endavant` : ''}</div>
                  </div>
                  <div class="tax-row">
                    <div class="tax-head"><span>Model 130 · IRPF a compte</span><strong>${eur(q.m130)}</strong></div>
                    <div class="muted small">20 % del benefici acumulat de l'any (${eur(q.cumProfit)}), menys el que ja hauràs avançat</div>
                  </div>
                  <div class="tax-row">
                    <div class="tax-head"><span>Model 115 · retenció del lloguer</span><strong>${eur(q.m115)}</strong></div>
                    <div class="muted small">No és una despesa de més: és la part del lloguer que pagues a Hisenda en lloc del propietari</div>
                  </div>
                  <div class="total-line"><span>A guardar</span><strong>${eur(reserve)}</strong></div>`}
            </div>`;
        })}
      </div>
    </div>`;
}

function InvestmentView({ state }) {
  const pb = paybackInfo(state, currentMonth(state));
  const [f, setF] = useState({ name: '', amount: '', date: todayISO(), kind: 'inversio' });
  const set = p => setF(x => ({ ...x, ...p }));
  const add = e => {
    e.preventDefault();
    if (!f.name || f.amount === '') return;
    update(d => { d.investments.push({ id: uid(), ...f, amount: Number(f.amount) }); });
    setF({ name: '', amount: '', date: todayISO(), kind: 'inversio' });
    toast('Afegit');
  };
  const remove = id => update(d => { d.investments = d.investments.filter(i => i.id !== id); });
  const list = state.investments.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
  return html`
    <div class="subview">
      <div class="stats">
        <${Stat} label="Inversió inicial" value=${eur(pb.invested)} sub=${pb.deposit ? `+ ${eur(pb.deposit)} de fiança (te la tornen)` : 'sense comptar la fiança'} />
        <${Stat} label="Resultat acumulat des de l'obertura" value=${eur(pb.cum)} tone=${pb.cum >= 0 ? 'ok' : 'bad'} />
        <${Stat} label="Recuperada" value=${pct(pb.recovered)}
          sub=${pb.monthsLeft === 0 ? 'Ja l\'has recuperat!' : pb.monthsLeft ? `Al ritme actual, en uns ${pb.monthsLeft} mesos més` : 'Encara no hi ha prou mesos amb benefici per estimar-ho'} />
      </div>
      <${Meter} value=${pb.recovered} label="Inversió recuperada" />

      <div class="card">
        <h2 class="card-title">Què has invertit</h2>
        <ul class="list">
          ${list.map(i => html`
            <li class="list-row">
              <div class="list-main"><strong>${i.name}</strong><span>${fmtDateNum(i.date)}${i.kind === 'fianca' ? ' · fiança (es recupera)' : ''}</span></div>
              <div class="list-side"><span>${eur(i.amount)}</span><${ConfirmButton} label="Esborra" confirmLabel="Esborra" onConfirm=${() => remove(i.id)} /></div>
            </li>`)}
        </ul>
        <form class="inline-form" onSubmit=${add}>
          <${Field} label="Concepte"><input type="text" required value=${f.name} placeholder="Mobles de la sala 2…" onInput=${e => set({ name: e.target.value })} /><//>
          <${Field} label="Import"><${MoneyInput} required value=${f.amount} onChange=${v => set({ amount: v })} /><//>
          <${Field} label="Data"><input type="date" value=${f.date} onInput=${e => set({ date: e.target.value })} /><//>
          <${Field} label="Tipus"><select value=${f.kind} onChange=${e => set({ kind: e.target.value })}><option value="inversio">Inversió</option><option value="fianca">Fiança</option></select><//>
          <div class="inline-actions"><button class="btn btn-primary" type="submit">Afegeix</button></div>
        </form>
      </div>
    </div>`;
}
