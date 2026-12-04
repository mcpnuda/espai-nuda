// Pantalles d'accés: entrar, sense accés, error, i canviar la contrasenya.
import { html, useState } from '../lib.js';
import { changePassword, errorText, login, logout } from '../store.js';
import { Field, Modal, Notice, toast } from '../ui.js';

const CENTRE = 'Espai Nuda';

function AuthCard({ title, children }) {
  return html`
    <main class="auth">
      <div class="auth-card card">
        <p class="auth-brand">${CENTRE}</p>
        <h1 class="auth-title">${title}</h1>
        ${children}
      </div>
    </main>`;
}

export function Loading() {
  return html`<${AuthCard} title="Carregant…"><p class="muted">Un moment.</p><//>`;
}

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async e => {
    e.preventDefault();
    if (!email.trim() || !password || busy) return;
    setBusy(true);
    setError('');
    try {
      await login(email, password);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };
  return html`
    <${AuthCard} title="Entra">
      <form class="auth-form" onSubmit=${submit}>
        <${Field} label="Correu">
          <input type="email" autocomplete="username" value=${email} onInput=${e => setEmail(e.target.value)} required />
        <//>
        <${Field} label="Contrasenya">
          <input type="password" autocomplete="current-password" value=${password} onInput=${e => setPassword(e.target.value)} required />
        <//>
        ${error && html`<${Notice} tone="error">${error}<//>`}
        <button class="btn btn-primary" type="submit" disabled=${busy}>${busy ? 'Entrant…' : 'Entra'}</button>
      </form>
      <p class="muted small">Si no recordes la contrasenya, demana a ${CENTRE} que te la canviï.</p>
    <//>`;
}

export function NoAccess({ session }) {
  const sql = `insert into public.admins (user_id) select id from auth.users where email = '${String(session.email).replace(/'/g, "''")}';`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sql);
      toast('Copiat');
    } catch {
      toast("No s'ha pogut copiar: selecciona el text i copia'l a mà");
    }
  };
  if (session.needsAdmin) {
    return html`
      <${AuthCard} title="Falta un últim pas">
        <p>Has entrat com a <strong>${session.email}</strong>, però la base de dades encara no té cap administració.</p>
        <p>Per fer-te'n tu: a Supabase, obre <strong>SQL Editor</strong>, enganxa aquesta línia i prem <strong>Run</strong>. Després torna aquí i recarrega la pàgina.</p>
        <pre class="code-block">${sql}</pre>
        <div class="button-row">
          <button class="btn btn-ghost" onClick=${copy}>Copia la línia</button>
          <button class="btn btn-primary" onClick=${() => location.reload()}>Ja està, recarrega</button>
        </div>
        <button class="btn btn-ghost btn-small" onClick=${logout}>Surt</button>
      <//>`;
  }
  return html`
    <${AuthCard} title=${session.status === 'inactive' ? 'El teu accés està desactivat' : 'Encara no tens accés'}>
      <p>Has entrat com a <strong>${session.email}</strong>.</p>
      <p>${session.status === 'inactive'
        ? `Si creus que és un error, parla amb ${CENTRE}.`
        : `Demana a ${CENTRE} que posi aquest correu a la teva fitxa de professional. Després torna a entrar.`}</p>
      <div class="button-row">
        <button class="btn btn-primary" onClick=${() => location.reload()}>Torna-ho a provar</button>
        <button class="btn btn-ghost" onClick=${logout}>Surt</button>
      </div>
    <//>`;
}

export function ErrorScreen({ session }) {
  return html`
    <${AuthCard} title="No s'ha pogut obrir l'eina">
      <${Notice} tone="error">${session.error}<//>
      <div class="button-row">
        <button class="btn btn-primary" onClick=${() => location.reload()}>Torna-ho a provar</button>
        <button class="btn btn-ghost" onClick=${logout}>Torna a entrar</button>
      </div>
    <//>`;
}

export function PasswordModal({ onClose }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mismatch = pw2 && pw !== pw2;
  const save = async () => {
    if (pw.length < 8) return setError('Ha de tenir com a mínim 8 caràcters.');
    if (pw !== pw2) return setError('Les dues contrasenyes no coincideixen.');
    setBusy(true);
    setError('');
    try {
      await changePassword(pw);
      toast('Contrasenya canviada');
      onClose();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };
  return html`
    <${Modal} title="Canvia la contrasenya" onClose=${onClose}
      footer=${html`
        <button class="btn btn-ghost" onClick=${onClose}>Tanca</button>
        <button class="btn btn-primary" disabled=${busy || !pw || !pw2} onClick=${save}>${busy ? 'Desant…' : 'Desa'}</button>`}>
      <div class="form-grid">
        <${Field} label="Contrasenya nova" hint="Com a mínim 8 caràcters">
          <input type="password" autocomplete="new-password" value=${pw} onInput=${e => setPw(e.target.value)} />
        <//>
        <${Field} label="Repeteix-la" hint=${mismatch ? 'No coincideixen' : ''}>
          <input type="password" autocomplete="new-password" value=${pw2} onInput=${e => setPw2(e.target.value)} />
        <//>
      </div>
      ${error && html`<${Notice} tone="error">${error}<//>`}
    <//>`;
}
