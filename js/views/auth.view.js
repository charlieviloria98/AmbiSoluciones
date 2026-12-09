/**
 * VISTA + CONTROLADOR · PANTALLA DE ACCESO
 * Inicio de sesión, recuperación de contraseña y creación del primer administrador.
 */
const AuthView = (() => {
  let mode = 'login'; // login | reset | setup
  let lastInfo = {};

  function body() { return document.getElementById('authBody'); }

  function message(text, tone = 'error') {
    return text ? `<div class="auth__msg auth__msg--${tone}">${UI.icon(tone === 'error' ? 'alert-circle' : 'info')}<span>${esc(text)}</span></div>` : '';
  }

  function loginHtml(info) {
    return `
      <h1 class="auth__title">Iniciar sesión</h1>
      <p class="auth__sub">Ingresa con el correo y la contraseña que te asignó el administrador.</p>
      ${info.offline ? message('No hay conexión con el servidor de acceso. Revisa tu internet y recarga la página.') : ''}
      ${message(info.error)}
      ${message(info.notice, 'info')}
      <form class="auth__form" onsubmit="AuthView.submitLogin(event)" autocomplete="on">
        <div class="field">
          <label for="authEmail">Correo electrónico</label>
          <input type="email" id="authEmail" autocomplete="username" required placeholder="usuario@ambisoluciones.com" value="${esc(info.email || '')}">
        </div>
        <div class="field">
          <label for="authPassword">Contraseña</label>
          <div class="auth__pass">
            <input type="password" id="authPassword" autocomplete="current-password" required minlength="6" placeholder="••••••••">
            <button type="button" class="icon-btn icon-btn--sm" onclick="AuthView.togglePassword('authPassword', this)" aria-label="Mostrar contraseña">${UI.icon('eye')}</button>
          </div>
        </div>
        <button type="submit" class="btn btn--primary btn--block btn--lg" id="authSubmit">${UI.icon('log-in')}<span>Ingresar</span></button>
      </form>
      <div class="auth__links">
        <button type="button" class="auth__link" onclick="AuthView.setMode('reset')">¿Olvidaste tu contraseña?</button>
        ${info.canSetup ? `<button type="button" class="auth__link" onclick="AuthView.setMode('setup')">Configurar administrador inicial</button>` : ''}
      </div>`;
  }

  function resetHtml(info) {
    return `
      <h1 class="auth__title">Recuperar contraseña</h1>
      <p class="auth__sub">Te enviaremos un enlace a tu correo para crear una nueva contraseña.</p>
      ${message(info.error)}
      <form class="auth__form" onsubmit="AuthView.submitReset(event)">
        <div class="field">
          <label for="authResetEmail">Correo electrónico</label>
          <input type="email" id="authResetEmail" required autocomplete="username" value="${esc(info.email || '')}">
        </div>
        <button type="submit" class="btn btn--primary btn--block btn--lg" id="authSubmit">${UI.icon('mail')}<span>Enviar enlace</span></button>
      </form>
      <div class="auth__links"><button type="button" class="auth__link" onclick="AuthView.setMode('login')">${UI.icon('arrow-left')}Volver al inicio de sesión</button></div>`;
  }

  function setupHtml(info) {
    return `
      <h1 class="auth__title">Administrador inicial</h1>
      <p class="auth__sub">Primer uso del sistema: crea la cuenta del administrador. Desde ella crearás los demás usuarios y sus roles.</p>
      ${message(info.error)}
      <form class="auth__form" onsubmit="AuthView.submitSetup(event)" autocomplete="off">
        <div class="field"><label for="setupName">Nombre completo</label><input type="text" id="setupName" required></div>
        <div class="field"><label for="setupEmail">Correo electrónico</label><input type="email" id="setupEmail" required autocomplete="username"></div>
        <div class="field">
          <label for="setupPassword">Contraseña (mínimo 8 caracteres)</label>
          <div class="auth__pass">
            <input type="password" id="setupPassword" required minlength="8" autocomplete="new-password">
            <button type="button" class="icon-btn icon-btn--sm" onclick="AuthView.togglePassword('setupPassword', this)" aria-label="Mostrar contraseña">${UI.icon('eye')}</button>
          </div>
        </div>
        <button type="submit" class="btn btn--primary btn--block btn--lg" id="authSubmit">${UI.icon('shield-check')}<span>Crear administrador</span></button>
      </form>
      <div class="auth__links"><button type="button" class="auth__link" onclick="AuthView.setMode('login')">${UI.icon('arrow-left')}Ya tengo cuenta</button></div>`;
  }

  function render() {
    const el = body();
    if (!el) return;
    el.innerHTML = mode === 'reset' ? resetHtml(lastInfo) : mode === 'setup' ? setupHtml(lastInfo) : loginHtml(lastInfo);
    UI.refreshIcons();
    const first = el.querySelector('input:not([value]), input[value=""]') || el.querySelector('input');
    if (first) setTimeout(() => first.focus(), 50);
  }

  // Muestra la pantalla de acceso (sin sesión o sesión rechazada)
  async function show(info = {}) {
    document.body.classList.add('is-auth');
    lastInfo = { ...info };
    mode = 'login';
    render();
    if (!info.offline) {
      lastInfo.canSetup = !(await Session.isBootstrapped());
      if (mode === 'login') render();
    }
  }

  function hide() {
    document.body.classList.remove('is-auth');
  }

  function setMode(next) {
    const email = Forms.value('authEmail') || Forms.value('authResetEmail');
    lastInfo = { canSetup: lastInfo.canSetup, email };
    mode = next;
    render();
  }

  function togglePassword(id, btn) {
    const input = document.getElementById(id);
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    btn.innerHTML = UI.icon(input.type === 'password' ? 'eye' : 'eye-off');
    UI.refreshIcons();
  }

  async function submitLogin(e) {
    e.preventDefault();
    const restore = UI.setButtonBusy(document.getElementById('authSubmit'), 'Ingresando…');
    const email = Forms.value('authEmail');
    try {
      await Session.signIn(email, document.getElementById('authPassword').value);
      // onAuthStateChanged continúa el arranque (o muestra el motivo del rechazo)
    } catch (err) {
      restore();
      lastInfo = { ...lastInfo, error: Session.errorMessage(err), notice: '', email };
      render();
    }
  }

  async function submitReset(e) {
    e.preventDefault();
    const email = Forms.value('authResetEmail');
    const restore = UI.setButtonBusy(document.getElementById('authSubmit'), 'Enviando…');
    try {
      await Session.resetPassword(email);
    } catch (err) {
      // Por seguridad no se revela si el correo existe; solo se informan errores de formato o red
      if (err && (err.code === 'auth/invalid-email' || err.code === 'auth/network-request-failed')) {
        restore();
        lastInfo = { ...lastInfo, error: Session.errorMessage(err), email };
        render();
        return;
      }
    }
    lastInfo = { canSetup: lastInfo.canSetup, email, notice: 'Si el correo está registrado, recibirás un enlace para restablecer la contraseña.' };
    mode = 'login';
    render();
  }

  async function submitSetup(e) {
    e.preventDefault();
    const restore = UI.setButtonBusy(document.getElementById('authSubmit'), 'Creando…');
    const data = { name: Forms.value('setupName'), email: Forms.value('setupEmail'), password: document.getElementById('setupPassword').value };
    try {
      await Session.createFirstAdmin(data, App_start, show);
    } catch (err) {
      console.error(err);
      restore();
      lastInfo = { ...lastInfo, error: err && err.code === 'permission-denied' ? 'El sistema ya tiene administrador. Inicia sesión o pide acceso.' : Session.errorMessage(err) };
      render();
    }
  }

  // El arranque real lo hace onAuthStateChanged → App; aquí basta con recargar si algo quedó a medias
  function App_start() { location.reload(); }

  async function confirmSignOut() {
    const ok = await UI.confirm({
      title: 'Cerrar sesión',
      message: 'Se cerrará tu sesión en este equipo y se borrarán los datos guardados localmente.',
      icon: 'log-out',
      tone: 'amber',
      actions: [{ value: 'ok', label: 'Cerrar sesión', variant: 'primary', icon: 'log-out' }]
    });
    if (ok) Session.signOut();
  }

  return { show, hide, setMode, togglePassword, submitLogin, submitReset, submitSetup, confirmSignOut };
})();
