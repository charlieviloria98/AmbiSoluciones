/**
 * AMBISOLUCIONES CRM · SESIÓN Y PERMISOS
 * Inicio de sesión con Firebase Authentication (correo y contraseña) y perfil
 * del usuario en Firestore (colección "users": nombre, rol, activo, color…).
 *
 * Roles: admin · gerente · contador · tecnico (ver AppConfig.roles).
 * Lo que cada rol puede LEER o ESCRIBIR lo garantizan las reglas de Firestore
 * (firestore.rules); aquí solo se decide qué se muestra en la interfaz.
 */
const Session = (() => {
  const SESSION_KEY = AppConfig.storagePrefix + 'session_uid';
  const KEEP_KEYS = new Set([AppConfig.storagePrefix + 'sidebar_collapsed']);
  let user = null;
  let creatingAdmin = false;
  // Marca de "primer uso": se pone al crear el administrador inicial y sobrevive a la recarga
  // posterior (sessionStorage); el arranque la consume una sola vez para sembrar la base.
  const FIRST_RUN_KEY = AppConfig.storagePrefix + 'first_run';

  // ---------------- Consulta ----------------
  function current() { return user; }
  function uid() { return user ? user.uid : null; }
  function role() { return user ? user.role : null; }
  function is(...roles) { return !!user && roles.includes(user.role); }
  function roleLabel(r = role()) { return (AppConfig.roles[r] || {}).label || 'Sin rol'; }

  function can(route) {
    const r = AppConfig.routes[route];
    return !!(r && user && r.roles.includes(user.role));
  }

  // Primera ruta que el rol puede ver
  function home() {
    const preferred = (AppConfig.roles[role()] || {}).home;
    if (preferred && can(preferred)) return preferred;
    return Object.keys(AppConfig.routes).find(can) || AppConfig.defaultRoute;
  }

  // Devuelve true una sola vez, en el primer arranque tras crear el administrador inicial
  function consumeFirstRun() {
    const first = sessionStorage.getItem(FIRST_RUN_KEY) === '1';
    sessionStorage.removeItem(FIRST_RUN_KEY);
    return first;
  }

  // ---------------- Caché local ----------------
  // Borra los datos guardados en este equipo (al cerrar sesión o cambiar de usuario)
  function clearLocalData() {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(AppConfig.storagePrefix) && !KEEP_KEYS.has(k)) keys.push(k);
    }
    keys.forEach(k => localStorage.removeItem(k));
  }

  // ---------------- Arranque ----------------
  /**
   * Conecta Firebase y avisa el estado de la sesión.
   * @param {(user:object)=>void} onReady       usuario válido y activo
   * @param {(info:object)=>void} onSignedOut   sin sesión (info.error / info.offline)
   */
  function start(onReady, onSignedOut) {
    if (!CloudSync.init() || !CloudSync.auth()) {
      onSignedOut({ offline: true });
      return;
    }
    CloudSync.auth().onAuthStateChanged(async fbUser => {
      if (creatingAdmin) return; // createFirstAdmin termina el proceso
      if (!fbUser) {
        user = null;
        onSignedOut({});
        return;
      }
      await resolveProfile(fbUser, onReady, onSignedOut);
    });
  }

  async function resolveProfile(fbUser, onReady, onSignedOut) {
    let profile = null;
    try {
      profile = await CloudSync.getDoc('users', fbUser.uid);
    } catch (err) {
      console.error('No se pudo leer el perfil:', err);
      await CloudSync.auth().signOut();
      onSignedOut({ error: 'No se pudo validar tu acceso. Revisa la conexión e inténtalo de nuevo.' });
      return;
    }
    if (!profile || !AppConfig.roles[profile.role]) {
      await CloudSync.auth().signOut();
      onSignedOut({ error: 'Tu cuenta no tiene un rol asignado. Pide acceso al administrador.' });
      return;
    }
    if (profile.active !== true) {
      await CloudSync.auth().signOut();
      onSignedOut({ error: 'Tu cuenta está desactivada. Comunícate con el administrador.' });
      return;
    }
    user = { ...profile, uid: fbUser.uid, email: fbUser.email || profile.email };

    // Otro usuario usó este equipo: se descarta su caché local antes de mostrar datos
    // (localStorage y la caché de Firestore, que el SDK sirve sin consultar las reglas).
    // El administrador, en su primer ingreso tras la actualización (sin sesión previa), conserva lo guardado
    // en este equipo: puede verlo todo y así no se pierde nada que no hubiera llegado a la nube.
    const previous = localStorage.getItem(SESSION_KEY);
    if (!previous && user.role === 'admin') {
      localStorage.setItem(SESSION_KEY, user.uid);
    } else if (previous !== user.uid) {
      clearLocalData();
      localStorage.setItem(SESSION_KEY, user.uid);
      await CloudSync.wipeCache();
      location.reload();
      return;
    }
    onReady(user);
  }

  // ---------------- Acciones de autenticación ----------------
  function signIn(email, password) {
    return CloudSync.auth().signInWithEmailAndPassword(email.trim(), password);
  }

  async function signOut() {
    clearLocalData();
    localStorage.removeItem(SESSION_KEY);
    try { await CloudSync.auth().signOut(); } catch (err) { console.warn(err); }
    await CloudSync.wipeCache();
    location.reload();
  }

  function resetPassword(email) {
    return CloudSync.auth().sendPasswordResetEmail(email.trim());
  }

  // ¿Ya existe el administrador inicial? (documento público config/bootstrap)
  async function isBootstrapped() {
    try {
      return !!(await CloudSync.getDoc('config', 'bootstrap'));
    } catch (err) {
      return true; // ante la duda, no se ofrece crear administrador
    }
  }

  // Primer uso: crea la cuenta del administrador y marca el sistema como inicializado
  async function createFirstAdmin({ name, email, password }, onReady, onSignedOut) {
    creatingAdmin = true;
    try {
      const cred = await CloudSync.auth().createUserWithEmailAndPassword(email.trim(), password);
      const id = cred.user.uid;
      const now = Utils.nowISO();
      const db = CloudSync.firestore();
      const batch = db.batch();
      batch.set(db.collection('users').doc(id), {
        id, uid: id, name: name.trim(), email: email.trim(), role: 'admin', active: true,
        color: AppConfig.technicianColors[0], createdAt: now, updatedAt: now
      });
      batch.set(db.collection('config').doc('bootstrap'), { adminUid: id, createdAt: now });
      await batch.commit();
      sessionStorage.setItem(FIRST_RUN_KEY, '1');
      creatingAdmin = false;
      await resolveProfile(cred.user, onReady, onSignedOut);
    } catch (err) {
      creatingAdmin = false;
      throw err;
    }
  }

  /**
   * Crea una cuenta para otro usuario SIN cerrar la sesión del administrador:
   * se usa una segunda instancia de Firebase solo para el alta.
   * @returns {Promise<string>} uid del nuevo usuario
   */
  async function createAccount(email, password) {
    const name = 'ambiUserAdmin';
    const app = firebase.apps.find(a => a.name === name) || firebase.initializeApp(FirebaseConfig, name);
    const secondary = app.auth();
    if (/[?&]emulador(=|&|$)/.test(location.search) && !secondary.emulatorConfig) {
      secondary.useEmulator('http://127.0.0.1:9099');
    }
    try {
      const cred = await secondary.createUserWithEmailAndPassword(email.trim(), password);
      return cred.user.uid;
    } finally {
      try { await secondary.signOut(); } catch (e) { /* sin sesión secundaria */ }
    }
  }

  // Mensajes legibles para los errores de Firebase Authentication
  function errorMessage(err) {
    const code = (err && err.code) || '';
    const map = {
      'auth/invalid-email': 'El correo no es válido.',
      'auth/user-disabled': 'La cuenta está deshabilitada.',
      'auth/user-not-found': 'Correo o contraseña incorrectos.',
      'auth/wrong-password': 'Correo o contraseña incorrectos.',
      'auth/invalid-credential': 'Correo o contraseña incorrectos.',
      'auth/invalid-login-credentials': 'Correo o contraseña incorrectos.',
      'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
      'auth/email-already-in-use': 'Ya existe una cuenta con ese correo.',
      'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
      'auth/network-request-failed': 'Sin conexión. Revisa tu internet.',
      'auth/operation-not-allowed': 'El inicio de sesión con correo no está habilitado en Firebase (Authentication → Sign-in method).',
      'permission-denied': 'No tienes permiso para esta acción.'
    };
    return map[code] || 'No se pudo completar la operación. Inténtalo de nuevo.';
  }

  return {
    current, uid, role, is, roleLabel, can, home, consumeFirstRun,
    start, signIn, signOut, resetPassword, isBootstrapped, createFirstAdmin, createAccount,
    clearLocalData, errorMessage
  };
})();
