/**
 * AMBISOLUCIONES CRM · SINCRONIZACIÓN EN LA NUBE (FIREBASE FIRESTORE)
 * Envuelve el SDK de Firebase: guarda/borra documentos, siembra colecciones
 * vacías y escucha cambios en tiempo real. Emite "sync:status" para la UI.
 * Si el SDK no está cargado, la app funciona en modo local (localStorage).
 */
const CloudSync = (() => {
  let db = null;
  let auth = null;
  let ready = false;
  let pending = 0;
  let lastState = { state: 'offline', text: 'Modo local' };

  function setStatus(state, text) {
    lastState = { state, text };
    EventBus.emit('sync:status', lastState);
  }

  function init() {
    if (ready) return true;
    if (typeof firebase === 'undefined') {
      setStatus('offline', 'Modo local');
      return false;
    }
    try {
      if (!firebase.apps.length) firebase.initializeApp(FirebaseConfig);
      db = firebase.firestore();
      auth = firebase.auth();
      // Pruebas locales contra los emuladores de Firebase: http://localhost:3000/?emulador
      if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]emulador(=|&|$)/.test(location.search)) {
        db.useEmulator('127.0.0.1', 8080);
        auth.useEmulator('http://127.0.0.1:9099');
        console.info('Firebase: usando emuladores locales.');
      }
      db.enablePersistence({ synchronizeTabs: true }).catch(err => {
        if (err.code === 'failed-precondition') console.warn('Firestore: varias pestañas abiertas, persistencia limitada.');
        else if (err.code === 'unimplemented') console.warn('Firestore: el navegador no soporta persistencia offline.');
      });
      ready = true;
      setStatus('syncing', 'Conectando…');
      window.addEventListener('online', () => setStatus('connected', 'Sincronizado'));
      window.addEventListener('offline', () => setStatus('offline', 'Sin conexión'));
      return true;
    } catch (err) {
      console.error('No se pudo inicializar Firebase:', err);
      setStatus('error', 'Error de nube');
      return false;
    }
  }

  function isReady() {
    return ready && db !== null;
  }

  async function track(promiseFactory, label) {
    if (!isReady()) return;
    pending++;
    setStatus('syncing', 'Guardando…');
    try {
      await promiseFactory();
      pending = Math.max(0, pending - 1);
      if (pending === 0) setStatus(navigator.onLine === false ? 'offline' : 'connected', navigator.onLine === false ? 'Sin conexión' : 'Sincronizado');
    } catch (err) {
      pending = Math.max(0, pending - 1);
      console.error(`Error de sincronización (${label}):`, err);
      setStatus('error', 'Error al guardar');
    }
  }

  function save(collection, id, data) {
    return track(() => db.collection(collection).doc(String(id)).set(Utils.clone(data)), `${collection}/${id}`);
  }

  function remove(collection, id) {
    return track(() => db.collection(collection).doc(String(id)).delete(), `${collection}/${id}`);
  }

  async function seedIfEmpty(collection, items) {
    if (!isReady() || !Array.isArray(items) || items.length === 0) return;
    try {
      const snap = await db.collection(collection).limit(1).get();
      if (!snap.empty) return;
      const batch = db.batch();
      items.forEach(item => batch.set(db.collection(collection).doc(String(item.id)), Utils.clone(item)));
      await batch.commit();
      console.info(`Colección "${collection}" inicializada en Firebase (${items.length} registros).`);
    } catch (err) {
      console.warn(`No se pudo inicializar la colección ${collection}:`, err);
    }
  }

  // Escucha una colección en tiempo real; onData recibe el arreglo de documentos.
  // where = [campo, operador, valor] limita la escucha (necesario cuando las reglas solo permiten una parte).
  function listen(collection, onData, { ignoreEmpty = false, where = null } = {}) {
    if (!isReady()) return () => {};
    let ref = db.collection(collection);
    if (where) ref = ref.where(where[0], where[1], where[2]);
    let first = true;
    let skippedEmpty = false;
    // includeMetadataChanges: avisa cuando el servidor confirma los datos que llegaron de la caché
    // (sin eso el indicador se quedaba en "Sin conexión" si nada había cambiado).
    return ref.onSnapshot({ includeMetadataChanges: true }, snapshot => {
      const fromCache = snapshot.metadata.fromCache;
      let dataChanged = first || snapshot.docChanges().length > 0;
      first = false;
      // ignoreEmpty solo descarta una colección vacía que viene de la CACHÉ (p. ej. recién borrada la
      // caché del navegador). Si el SERVIDOR confirma que está vacía, es real: se aplica, para que los
      // registros eliminados no sigan apareciendo.
      if (!fromCache && skippedEmpty) dataChanged = true;
      if (dataChanged && ignoreEmpty && snapshot.empty && fromCache) {
        skippedEmpty = true;
      } else if (dataChanged) {
        skippedEmpty = false;
        const docs = [];
        snapshot.forEach(doc => docs.push(doc.data()));
        onData(docs, snapshot.metadata);
      }
      if (!snapshot.metadata.hasPendingWrites && pending === 0) {
        setStatus(snapshot.metadata.fromCache ? 'offline' : 'connected', snapshot.metadata.fromCache ? 'Sin conexión' : 'Sincronizado');
      }
    }, err => {
      console.warn(`Escucha de ${collection}:`, err);
      setStatus('error', 'Error de nube');
    });
  }

  function status() {
    return lastState;
  }

  // ---------------- Acceso directo (documentos sueltos y consultas puntuales) ----------------
  async function getDoc(collection, id) {
    if (!isReady()) return null;
    const snap = await db.collection(collection).doc(String(id)).get();
    return snap.exists ? snap.data() : null;
  }

  // where: [campo, op, valor] o lista de condiciones [[campo, op, valor], …]
  async function query(collection, where) {
    if (!isReady()) return [];
    let ref = db.collection(collection);
    const conditions = !where ? [] : Array.isArray(where[0]) ? where : [where];
    conditions.forEach(c => { ref = ref.where(c[0], c[1], c[2]); });
    const snap = await ref.get();
    const docs = [];
    snap.forEach(d => docs.push(d.data()));
    return docs;
  }

  // Escucha un único documento (configuraciones compartidas)
  function listenDoc(collection, id, onData) {
    if (!isReady()) return () => {};
    return db.collection(collection).doc(String(id)).onSnapshot(
      snap => onData(snap.exists ? snap.data() : null),
      err => console.warn(`Escucha de ${collection}/${id}:`, err)
    );
  }

  // Borra la caché persistente de Firestore (IndexedDB) de este equipo.
  // Debe recargarse la página después: la instancia queda terminada.
  async function wipeCache() {
    if (!db) return;
    try {
      await db.terminate();
      await db.clearPersistence();
    } catch (err) {
      console.warn('No se pudo borrar la caché local de Firestore:', err);
    }
  }

  function firestore() { return db; }
  function authInstance() { return auth; }

  return { init, isReady, save, remove, seedIfEmpty, listen, status, getDoc, query, listenDoc, wipeCache, firestore, auth: authInstance };
})();
