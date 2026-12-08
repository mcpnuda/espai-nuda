// Configuració: centre, horaris, sales, regles, tarifes, lloguer, despeses previstes, festius, avisos i dades.
import { html, useRef, useState } from '../lib.js';
import { MODE, errorText, exportJSON, replaceAll, resetToExample, sendTestNotice, startClean, update } from '../store.js';
import {
  FREQS, WEEKDAYS, addDays, autoHolidays, eur, fmtDate, isOwnRoom, monthName, monthlyEquivalent, netOf, roomById, sizeLabel,
  todayISO, uid, maxISO, sum, weekday,
} from '../domain.js';
import { ConfirmButton, Field, MoneyInput, Notice, toast } from '../ui.js';

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function Config({ state }) {
  const s = state.settings;
  const setS = patch => update(d => Object.assign(d.settings, patch));
  const toggleDay = (key, day) => setS({ [key]: s[key].includes(day) ? s[key].filter(x => x !== day) : [...s[key], day] });

  return html`
    <section class="view narrow">
      <h1 class="view-title">Configuració</h1>
      <p class="muted">Els canvis es desen sols.</p>

      <div class="card">
        <h2 class="card-title">Centre</h2>
        <div class="form-grid">
          <${Field} label="Nom"><input type="text" value=${s.centreName} onInput=${e => setS({ centreName: e.target.value })} /><//>
          <${Field} label="Adreça"><input type="text" value=${s.address} onInput=${e => setS({ address: e.target.value })} /><//>
          <${Field} label="Telèfon de contacte" hint="El veuran els professionals quan vulguin reservar amb menys de 48 h.">
            <input type="tel" value=${s.contactPhone} placeholder="600 000 000" onInput=${e => setS({ contactPhone: e.target.value })} />
          <//>
          <${Field} label="Correu de contacte"><input type="email" value=${s.contactEmail} onInput=${e => setS({ contactEmail: e.target.value })} /><//>
          <${Field} label="Data d'inici" hint="Des d'aquest dia es compta el lloguer."><input type="date" value=${s.startDate} onInput=${e => e.target.value && setS({ startDate: e.target.value })} /><//>
        </div>
      </div>

      <div class="card">
        <h2 class="card-title">Horari</h2>
        <div class="form-grid">
          <${Field} label="Obre a les"><input type="time" step="1800" value=${s.openTime} onInput=${e => e.target.value && setS({ openTime: e.target.value })} /><//>
          <${Field} label="Tanca a les"><input type="time" step="1800" value=${s.closeTime} onInput=${e => e.target.value && setS({ closeTime: e.target.value })} /><//>
        </div>
        <fieldset class="days">
          <legend>Dies que obre</legend>
          ${DAY_ORDER.map(d => html`<label class="check"><input type="checkbox" checked=${s.openDays.includes(d)} onChange=${() => toggleDay('openDays', d)} /> ${WEEKDAYS[d]}</label>`)}
        </fieldset>
        <div class="form-grid">
          ${['mati', 'tarda'].map(k => html`
            <${Field} label=${k === 'mati' ? 'Franja de matí' : 'Franja de tarda'}>
              <div class="pair">
                <input type="time" step="1800" value=${s.franges[k][0]} onInput=${e => e.target.value && update(d => { d.settings.franges[k][0] = e.target.value; })} />
                <span>–</span>
                <input type="time" step="1800" value=${s.franges[k][1]} onInput=${e => e.target.value && update(d => { d.settings.franges[k][1] = e.target.value; })} />
              </div>
            <//>`)}
        </div>
      </div>

      <${RoomsCard} state=${state} />

      <div class="card">
        <h2 class="card-title">Normes de reserva</h2>
        <div class="form-grid">
          <${Field} label="Antelació mínima per reservar (hores)"><input type="number" min="0" value=${s.minNoticeHours} onInput=${e => setS({ minNoticeHours: Number(e.target.value) || 0 })} /><//>
          <${Field} label="Es pot cancel·lar fins a (hores abans)"><input type="number" min="0" value=${s.cancelHours} onInput=${e => setS({ cancelHours: Number(e.target.value) || 0 })} /><//>
        </div>
        <${Field} label="Com s'han de pagar les reserves" hint="Les reserves es paguen en el moment de fer-les. Això ho veuen les professionals quan reserven (només les que tenen usuari; no és públic).">
          <textarea rows="2" value=${s.payInfo} placeholder="Per exemple: Bizum al 600 000 000 o transferència a ES00 0000 0000 0000 0000 0000. Al concepte, el teu nom i el dia."
            onInput=${e => setS({ payInfo: e.target.value })}></textarea>
        <//>
        <label class="check"><input type="checkbox" checked=${s.allow90} onChange=${e => setS({ allow90: e.target.checked })} />
          Permetre reserves d'1 h 30 (teràpia de parella)</label>
        <label class="check"><input type="checkbox" checked=${s.halfHourSteps} onChange=${e => setS({ halfHourSteps: e.target.checked })} />
          Permetre durades amb mitges hores (2 h 30, 3 h 30…)</label>
        <h3 class="group-title">${roomById(state, s.ownRoomId).name} (la teva)</h3>
        <fieldset class="days">
          <legend>Dies que es pot llogar</legend>
          ${DAY_ORDER.filter(d => s.openDays.includes(d)).map(d => html`<label class="check"><input type="checkbox" checked=${s.ownRoomRentDays.includes(d)} onChange=${() => toggleDay('ownRoomRentDays', d)} /> ${WEEKDAYS[d]}</label>`)}
        </fieldset>
        <label class="check"><input type="checkbox" checked=${s.ownRoomOnlyWhenFull} onChange=${e => setS({ ownRoomOnlyWhenFull: e.target.checked })} />
          Només oferir-la quan totes les altres sales estiguin ocupades</label>
      </div>

      <${TariffsCard} state=${state} />
      <${RentCard} state=${state} />
      <${ExpensesCard} state=${state} />
      <${HolidaysCard} state=${state} />
      <${NoticeCard} state=${state} />
      <${DataCard} state=${state} />
    </section>`;
}

const TARIFF_ROWS = [
  ['halfHour', 'Mitja hora sola'],
  ['hour', 'Hora solta'],
  ['ninety', 'Hora i mitja (1 h 30)'],
  ['mati', 'Matí fix (al mes)'],
  ['tarda', 'Tarda fixa (al mes)'],
  ['dia', 'Dia complet (al mes)'],
  ['exclusiu', 'Ús exclusiu (al mes)'],
];

function TariffsCard({ state }) {
  const vat = state.settings.vatRate;
  return html`
    <div class="card">
      <h2 class="card-title">Tarifes (IVA inclòs)</h2>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th></th><th class="num">Sala petita</th><th class="num">Sala gran</th></tr></thead>
          <tbody>
            ${TARIFF_ROWS.map(([k, label]) => html`
              <tr>
                <td>${label}</td>
                ${['petit', 'gran'].map(size => html`
                  <td class="num">
                    <${MoneyInput} class="input-num" value=${state.tariffs[size][k]} aria-label=${`${label}, sala ${sizeLabel(size)}`}
                      onChange=${v => update(d => { d.tariffs[size][k] = v === '' ? 0 : v; })} />
                    <div class="muted small">${eur(netOf(state.tariffs[size][k], vat))} + IVA</div>
                  </td>`)}
              </tr>`)}
          </tbody>
        </table>
      </div>
      <p class="muted small">Els canvis s'apliquen a les reserves noves. Les ja fetes mantenen el preu que tenien.</p>
      <div class="form-grid">
        <${Field} label="Comissió de la targeta (%)"><${MoneyInput} value=${state.settings.cardFeePct} onChange=${v => update(d => { d.settings.cardFeePct = v === '' ? 0 : v; })} /><//>
      </div>
    </div>`;
}

function RentCard({ state }) {
  const r = state.settings.rent;
  const vat = state.settings.vatRate;
  const iva = r.vatApplies ? r.base * vat : 0;
  const ret = r.base * r.retentionPct / 100;
  const setR = p => update(d => Object.assign(d.settings.rent, p));
  return html`
    <div class="card">
      <h2 class="card-title">Lloguer del pis</h2>
      <div class="form-grid">
        <${Field} label="Import base (sense IVA)"><${MoneyInput} value=${r.base} onChange=${v => setR({ base: v === '' ? 0 : v })} /><//>
        <${Field} label="Retenció d'IRPF (%)"><${MoneyInput} value=${r.retentionPct} onChange=${v => setR({ retentionPct: v === '' ? 0 : v })} /><//>
      </div>
      <label class="check"><input type="checkbox" checked=${r.vatApplies} onChange=${e => setR({ vatApplies: e.target.checked })} /> El propietari hi afegeix un 21 % d'IVA</label>
      ${!r.vatApplies && html`<p class="muted small">Pendent de confirmar al contracte: quan es lloga un espai per treballar, normalment hi va IVA.</p>`}
      <dl class="kv">
        <dt>Pagues al propietari</dt><dd>${eur(r.base + iva - ret)} al mes</dd>
        <dt>Pagues a Hisenda (model 115)</dt><dd>${eur(ret)} al mes · ${eur(ret * 3)} cada trimestre</dd>
        <dt>Surt del teu compte</dt><dd><strong>${eur(r.base + iva)}</strong> al mes</dd>
      </dl>
    </div>`;
}

function ExpensesCard({ state }) {
  const setE = (id, p) => update(d => Object.assign(d.expenses.find(e => e.id === id), p));
  const add = () => update(d => { d.expenses.push({ id: uid(), name: 'Nova despesa', group: 'centre', amount: 0, freq: 'mensual', month: 1, vat: 0.21, start: d.settings.startDate }); });
  const remove = id => update(d => { d.expenses = d.expenses.filter(e => e.id !== id); });
  const active = state.expenses.filter(e => !e.end);
  return html`
    <div class="card">
      <h2 class="card-title">Despeses previstes</h2>
      <p class="muted small">L'import és el de cada pagament, IVA inclòs. Cada mes les pots substituir per l'import real a Finances.</p>
      <div class="table-wrap">
        <table class="table expenses-edit">
          <thead><tr><th>Concepte</th><th>De</th><th class="num">Import</th><th>Cada quan</th><th>Mes</th><th>IVA</th><th></th></tr></thead>
          <tbody>
            ${state.expenses.map(e => html`
              <tr>
                <td><input type="text" value=${e.name} onInput=${ev => setE(e.id, { name: ev.target.value })} aria-label="Concepte" /></td>
                <td><select value=${e.group} onChange=${ev => setE(e.id, { group: ev.target.value })} aria-label="Grup"><option value="centre">Centre</option><option value="consulta">Consulta</option></select></td>
                <td class="num"><${MoneyInput} class="input-num" value=${e.amount} onChange=${v => setE(e.id, { amount: v === '' ? 0 : v })} aria-label="Import" /></td>
                <td><select value=${e.freq} onChange=${ev => setE(e.id, { freq: ev.target.value })} aria-label="Freqüència">${Object.entries(FREQS).map(([k, v]) => html`<option value=${k}>${v.label}</option>`)}</select></td>
                <td>${e.freq === 'mensual' ? html`<span class="muted">—</span>` : html`
                  <select value=${e.month} onChange=${ev => setE(e.id, { month: Number(ev.target.value) })} aria-label="Mes del pagament">
                    ${Array.from({ length: 12 }, (_, i) => html`<option value=${i + 1}>${monthName(i + 1)}</option>`)}
                  </select>`}</td>
                <td><select value=${e.vat} onChange=${ev => setE(e.id, { vat: Number(ev.target.value) })} aria-label="IVA"><option value="0.21">21 %</option><option value="0.1">10 %</option><option value="0">—</option></select></td>
                <td class="actions"><${ConfirmButton} label="×" confirmLabel="Esborra" onConfirm=${() => remove(e.id)} /></td>
              </tr>`)}
          </tbody>
        </table>
      </div>
      <div class="total-line">
        <span>Mitjana mensual (sense el lloguer)</span>
        <strong>${eur(sum(active, monthlyEquivalent))}</strong>
      </div>
      <button class="btn btn-ghost" onClick=${add}>+ Afegeix una despesa prevista</button>
    </div>`;
}

function HolidaysCard({ state }) {
  const s = state.settings;
  const from = maxISO(todayISO(), s.startDate);
  const to = addDays(from, 365);
  const years = [Number(from.slice(0, 4)), Number(from.slice(0, 4)) + 1];
  const list = years.flatMap(autoHolidays).filter(h => h.date >= from && h.date <= to && s.openDays.includes(weekday(h.date)));
  const [f, setF] = useState({ date: '', name: '' });
  const toggleOpen = date => update(d => {
    const l = d.settings.holidaysOpen;
    d.settings.holidaysOpen = l.includes(date) ? l.filter(x => x !== date) : [...l, date];
  });
  const addClosure = e => {
    e.preventDefault();
    if (!f.date) return;
    update(d => { d.settings.closures.push({ date: f.date, name: f.name || 'Tancat' }); });
    setF({ date: '', name: '' });
  };
  return html`
    <div class="card">
      <h2 class="card-title">Festius i dies tancats</h2>
      <p class="muted small">Festius de Catalunya i locals de Barcelona dels propers 12 mesos que cauen en dia laborable. Revisa'ls amb el calendari oficial de cada any.</p>
      <ul class="list compact">
        ${list.map(h => html`
          <li class="list-row">
            <div class="list-main"><strong>${fmtDate(h.date)}</strong><span>${h.name}</span></div>
            <label class="check"><input type="checkbox" checked=${s.holidaysOpen.includes(h.date)} onChange=${() => toggleOpen(h.date)} /> Obro igualment</label>
          </li>`)}
        ${s.closures.map((c, i) => html`
          <li class="list-row">
            <div class="list-main"><strong>${fmtDate(c.date)}</strong><span>${c.name} · tancat</span></div>
            <${ConfirmButton} label="×" confirmLabel="Treu" onConfirm=${() => update(d => { d.settings.closures.splice(i, 1); })} />
          </li>`)}
      </ul>
      <form class="inline-form" onSubmit=${addClosure}>
        <${Field} label="Tancar un altre dia"><input type="date" value=${f.date} onInput=${e => setF({ ...f, date: e.target.value })} /><//>
        <${Field} label="Motiu"><input type="text" value=${f.name} placeholder="Vacances, pont…" onInput=${e => setF({ ...f, name: e.target.value })} /><//>
        <div class="inline-actions"><button class="btn btn-ghost" type="submit">Afegeix</button></div>
      </form>
    </div>`;
}

// Quines sales es poden llogar. Una sala no disponible no surt al calendari.
function RoomsCard({ state }) {
  const setRoom = (id, p) => update(d => Object.assign(d.rooms.find(r => r.id === id), p));
  return html`
    <div class="card">
      <h2 class="card-title">Sales</h2>
      <p class="muted small">Desmarca «Es pot llogar» si una sala encara no està a punt (per exemple, sense mobles): no sortirà al calendari i ningú la podrà reservar.</p>
      <ul class="list compact">
        ${state.rooms.map(r => html`
          <li class="list-row">
            <div class="list-main">
              <input type="text" class="room-name" value=${r.name} aria-label=${`Nom de la ${r.name.toLowerCase()}`} onInput=${e => setRoom(r.id, { name: e.target.value })} />
              <span>${r.size === 'petit' ? 'Petita' : 'Gran'}${isOwnRoom(state, r.id) ? ' · la teva' : ''}</span>
            </div>
            <label class="check"><input type="checkbox" checked=${r.available !== false} onChange=${e => setRoom(r.id, { available: e.target.checked })} /> Es pot llogar</label>
          </li>`)}
      </ul>
    </div>`;
}

// Un correu cada cop que una professional reserva o cancel·la (a través d'un script del teu Gmail).
function NoticeCard({ state }) {
  const url = state.settings.noticeUrl || '';
  const valid = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url.trim());
  const [busy, setBusy] = useState(false);
  const test = async () => {
    setBusy(true);
    try {
      await sendTestNotice(url.trim());
      toast("Fet. D'aquí a un minut t'hauria d'arribar un correu de prova.");
    } catch (e) {
      toast(errorText(e));
    }
    setBusy(false);
  };
  return html`
    <div class="card">
      <h2 class="card-title">Avisos per correu</h2>
      <p class="muted small">Cada cop que una professional reservi o cancel·li una hora, et pot arribar un correu. Es prepara un sol cop: segueix els passos de la guia (apartat «Avisos per correu»).</p>
      <${Field} label="Adreça de l'script de Gmail" hint=${url && !valid ? "Ha de començar per https://script.google.com/macros/s/ i acabar en /exec." : "Si la deixes en blanc, no s'envia cap correu."}>
        <input type="url" value=${url} placeholder="https://script.google.com/macros/s/…/exec" onInput=${e => update(d => { d.settings.noticeUrl = e.target.value.trim(); })} />
      <//>
      <div class="button-row">
        <button class="btn btn-ghost" disabled=${!valid || busy || MODE !== 'remote'} onClick=${test}>${busy ? 'Enviant…' : 'Envia un correu de prova'}</button>
      </div>
      ${MODE !== 'remote' && html`<p class="muted small">A la versió de prova no s'envien correus.</p>`}
    </div>`;
}

function DataCard({ state }) {
  const fileRef = useRef(null);
  const download = () => {
    const blob = new Blob([exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `espai-nuda-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importFile = async e => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    if (MODE === 'remote' && !window.confirm('Això substituirà totes les dades de la base de dades per les del fitxer. Vols continuar?')) return;
    try {
      replaceAll(JSON.parse(await file.text()));
      toast('Dades importades');
    } catch {
      toast("No s'ha pogut llegir el fitxer");
    }
  };
  return html`
    <div class="card">
      <h2 class="card-title">Dades</h2>
      ${state.settings.isExample && html`<${Notice} tone="info">Ara mateix hi ha dades d'exemple (la Mar i uns ingressos de novembre).<//>`}
      <p class="muted small">${MODE === 'remote'
        ? 'Les dades es guarden a la base de dades compartida. Igualment, és bona idea descarregar-ne una còpia de tant en tant.'
        : 'En aquesta versió de prova, les dades es guarden només en aquest navegador. Fes-ne una còpia de tant en tant.'}</p>
      <div class="button-row">
        <button class="btn btn-ghost" onClick=${download}>Descarrega una còpia</button>
        <button class="btn btn-ghost" onClick=${() => fileRef.current.click()}>Recupera una còpia</button>
        <input type="file" accept="application/json" ref=${fileRef} onChange=${importFile} hidden />
      </div>
      <div class="button-row">
        <${ConfirmButton} label="Comença de zero" confirmLabel="Sí, esborra reserves, professionals i ingressos"
          onConfirm=${() => { startClean(); toast('Fet: configuració mantinguda, activitat esborrada'); }} />
        ${MODE === 'demo' && html`<${ConfirmButton} label="Torna a les dades d'exemple" confirmLabel="Sí, restaura-les" tone="danger"
          onConfirm=${() => { resetToExample(); toast("Dades d'exemple restaurades"); }} />`}
      </div>
      <p class="muted small">«Comença de zero» manté la configuració, les tarifes, les despeses i la inversió inicial.</p>
    </div>`;
}
