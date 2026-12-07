/**
 * AMBISOLUCIONES CRM · SINCRONIZACIÓN EN LA NUBE (FIREBASE FIRESTORE)
 * Envuelve el SDK de Firebase: guarda/borra documentos, siembra colecciones
 * vacías y escucha cambios en tiempo real. Emite "sync:status" para la UI.
 * Si el SDK no está cargado, la app funciona en modo local (localStorage).
 */
const CloudSync = (() => {
  let db = null;
  let ready = false;
  let pending = 0;
  let lastState = { state: 'offline', text: 'Modo local' };

  function setStatus(state, text) {
    lastState = { state, text };
    EventBus.emit('sync:status', lastState);
  }

  function init() {
    if (typeof firebase === 'undefined') {
      setStatus('offline', 'Modo local');
      return false;
    }
    try {
      if (!firebase.apps.length) firebase.initializeApp(FirebaseConfig);
      db = firebase.firestore();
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

  // Escucha una colección en tiempo real; onData recibe el arreglo de documentos
  function listen(collection, onData, { ignoreEmpty = false } = {}) {
    if (!isReady()) return () => {};
    return db.collection(collection).onSnapshot(snapshot => {
      if (ignoreEmpty && snapshot.empty) return;
      const docs = [];
      snapshot.forEach(doc => docs.push(doc.data()));
      onData(docs, snapshot.metadata);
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

  return { init, isReady, save, remove, seedIfEmpty, listen, status };
})();
