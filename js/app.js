// Punt d'entrada: accés, capçalera, navegació i qui està mirant l'eina (tu o un professional).
import { html, render, useEffect, useState } from './lib.js';
import { MODE, getSession, getState, logout, start, subscribe } from './store.js';
import { Toasts } from './ui.js';
import { ErrorScreen, Loading, Login, NoAccess, PasswordModal } from './views/login.js';
import { Reserves } from './views/reserves.js';
import { MevesReserves } from './views/meves.js';
import { Cobraments } from './views/cobraments.js';
import { Ingressos } from './views/ingressos.js';
import { Finances } from './views/finances.js';
import { Professionals } from './views/professionals.js';
import { Config } from './views/config.js';

const ADMIN_TABS = [
  ['reserves', 'Reserves'],
  ['cobraments', 'Cobraments'],
  ['ingressos', 'Els meus ingressos'],
  ['finances', 'Finances'],
  ['professionals', 'Professionals'],
  ['config', 'Configuració'],
];
const PRO_TABS = [
  ['reserves', 'Reserves'],
  ['meves', 'Les meves reserves'],
];

function useStore() {
  const [, force] = useState(0);
  useEffect(() => {
    const unsubscribe = subscribe(() => force(n => n + 1));
    force(n => n + 1); // per si l'estat ha canviat abans d'escoltar (si carrega molt de pressa)
    return unsubscribe;
  }, []);
  return [getState(), getSession()];
}

function usePersisted(key, initial) {
  const [v, set] = useState(() => {
    try { return localStorage.getItem(key) ?? initial; } catch { return initial; }
  });
  const save = next => {
    set(next);
    try { localStorage.setItem(key, next); } catch { /* no passa res */ }
  };
  return [v, save];
}

function useHashTab() {
  const read = () => location.hash.replace(/^#\/?/, '') || 'reserves';
  const [tab, setTab] = useState(read);
  useEffect(() => {
    const on = () => setTab(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return [tab, t => { location.hash = `/${t}`; }];
}

function App() {
  const [state, session] = useStore();
  if (session.status === 'loading') return html`<${Loading} />`;
  if (session.status === 'login') return html`<${Login} /><${Toasts} />`;
  if (session.status === 'noaccess' || session.status === 'inactive') return html`<${NoAccess} session=${session} /><${Toasts} />`;
  if (session.status === 'error') return html`<${ErrorScreen} session=${session} />`;
  return html`<${Tool} state=${state} session=${session} />`;
}

function Tool({ state, session }) {
  const [viewer, setViewer] = usePersisted('espai-nuda:viewer', 'admin');
  const [tab, setTab] = useHashTab();
  const [pwOpen, setPwOpen] = useState(false);
  const pro = MODE === 'demo'
    ? (viewer !== 'admin' ? state.professionals.find(p => p.id === viewer && p.active) : null)
    : (session.role === 'pro' ? state.professionals.find(p => p.id === session.proId) || null : null);
  const tabs = pro ? PRO_TABS : ADMIN_TABS;
  const current = tabs.some(([id]) => id === tab) ? tab : 'reserves';

  useEffect(() => { document.title = `${state.settings.centreName} · ${tabs.find(t => t[0] === current)[1]}`; }, [current, state.settings.centreName]);

  const changeViewer = v => {
    setViewer(v);
    setTab('reserves');
  };

  return html`
    <header class="topbar">
      <div class="brand">
        <span class="brand-name">${state.settings.centreName}</span>
        <span class="brand-sub">${state.settings.address}</span>
      </div>
      ${MODE === 'demo'
        ? html`
          <label class="viewer">
            <span>Estàs veient l'eina com a</span>
            <select value=${pro ? pro.id : 'admin'} onChange=${e => changeViewer(e.target.value)}>
              <option value="admin">Tu (administració)</option>
              ${state.professionals.filter(p => p.active).map(p => html`<option value=${p.id}>${p.name} (professional)</option>`)}
            </select>
          </label>`
        : html`
          <div class="user-menu">
            ${session.role === 'admin' && html`<span class=${`save-state ${session.saving ? 'saving' : ''}`} aria-live="polite">${session.saving ? 'Desant…' : 'Desat'}</span>`}
            <span class="user-email">${session.email}</span>
            <button class="btn btn-ghost btn-small" onClick=${() => setPwOpen(true)}>Contrasenya</button>
            <button class="btn btn-ghost btn-small" onClick=${logout}>Surt</button>
          </div>`}
    </header>
    <nav class="nav" aria-label="Seccions">
      ${tabs.map(([id, label]) => html`
        <a href=${`#/${id}`} class=${`nav-link ${current === id ? 'active' : ''}`} aria-current=${current === id ? 'page' : undefined}>${label}</a>`)}
    </nav>
    ${state.settings.isExample && !pro && html`
      <div class="banner">
        Estàs veient <strong>dades d'exemple</strong>: la Mar amb unes quantes hores soltes i els teus ingressos de novembre.
        Prova-ho tot sense por; a <a href="#/config">Configuració → Dades</a> pots començar de zero quan vulguis.
      </div>`}
    ${MODE === 'demo' && pro && html`<div class="banner banner-pro">Mode de prova: així ho veurà ${pro.name}. A la versió real, cada professional entra amb el seu usuari i contrasenya.</div>`}
    ${MODE === 'demo' && !pro && !state.settings.isExample && new URLSearchParams(location.search).has('prova') && html`
      <div class="banner banner-pro">Mode de prova: el que facis aquí es queda en aquest navegador i no toca les dades reals.</div>`}
    <main class="main">
      ${current === 'reserves' && html`<${Reserves} state=${state} pro=${pro} key=${pro ? pro.id : 'admin'} />`}
      ${current === 'meves' && pro && html`<${MevesReserves} state=${state} pro=${pro} />`}
      ${current === 'cobraments' && html`<${Cobraments} state=${state} />`}
      ${current === 'ingressos' && html`<${Ingressos} state=${state} />`}
      ${current === 'finances' && html`<${Finances} state=${state} />`}
      ${current === 'professionals' && html`<${Professionals} state=${state} />`}
      ${current === 'config' && html`<${Config} state=${state} />`}
    </main>
    ${pwOpen && html`<${PasswordModal} onClose=${() => setPwOpen(false)} />`}
    <${Toasts} />`;
}

const root = document.getElementById('app');
root.textContent = '';
render(html`<${App} />`, root);
start();
