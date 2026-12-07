/**
 * AMBISOLUCIONES S.A.S - CONFIGURACIÓN Y PERSISTENCIA CLOUD FIRESTORE
 * Proyecto: ambisoluciones-crm
 * Sincronización en tiempo real y soporte offline
 */

const firebaseConfig = {
  apiKey: "AIzaSyBtrWqj6HvH8n5QSg43pA1CIP0aomqNTyY",
  authDomain: "ambisoluciones-crm.firebaseapp.com",
  projectId: "ambisoluciones-crm",
  storageBucket: "ambisoluciones-crm.firebasestorage.app",
  messagingSenderId: "335746432731",
  appId: "1:335746432731:web:00f460f553a4ebd2dc16fe"
};

let isFirebaseReady = false;
let db = null;

if (typeof firebase !== 'undefined') {
  try {
    firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();

    // Habilitar persistencia offline automática (multi-tab)
    db.enablePersistence({ synchronizeTabs: true }).catch((err) => {
      if (err.code === 'failed-precondition') {
        console.warn('Persistencia Firestore: múltiples pestañas abiertas simultáneamente.');
      } else if (err.code === 'unimplemented') {
        console.warn('Persistencia Firestore no soportada por el navegador.');
      }
    });

    isFirebaseReady = true;
    window.isFirebaseReady = true;
    window.db = db;
    console.log('✓ Firebase Cloud Firestore inicializado correctamente en ambisoluciones-crm');
  } catch (e) {
    console.error('Error al inicializar Firebase:', e);
  }
}

window.firebaseSync = {
  isReady() {
    return isFirebaseReady && db !== null;
  },

  updateBadge(status, text) {
    const dot = document.getElementById('cloudSyncDot');
    const label = document.getElementById('cloudSyncText');
    const badge = document.getElementById('cloudSyncBadge');
    if (dot && label) {
      label.textContent = text;
      if (status === 'connected') {
        dot.style.background = '#10B981';
        dot.style.boxShadow = '0 0 8px rgba(16, 185, 129, 0.7)';
        if (badge) {
          badge.style.borderColor = '#A7F3D0';
          badge.style.background = '#F0FDF4';
          badge.style.color = '#065F46';
        }
      } else if (status === 'syncing') {
        dot.style.background = '#F59E0B';
        dot.style.boxShadow = '0 0 8px rgba(245, 158, 11, 0.7)';
        if (badge) {
          badge.style.borderColor = '#FDE68A';
          badge.style.background = '#FFFBEB';
          badge.style.color = '#92400E';
        }
      } else {
        dot.style.background = '#94A3B8';
        dot.style.boxShadow = 'none';
        if (badge) {
          badge.style.borderColor = '#E2E8F0';
          badge.style.background = '#F8FAFC';
          badge.style.color = '#64748B';
        }
      }
    }
  },

  async saveDoc(collectionName, docId, data) {
    if (!isFirebaseReady || !db) return;
    try {
      this.updateBadge('syncing', 'Guardando...');
      await db.collection(collectionName).doc(String(docId)).set(data, { merge: true });
      this.updateBadge('connected', 'Nube Sincronizada');
    } catch (e) {
      console.error(`Error guardando ${collectionName}/${docId} en Firebase:`, e);
      this.updateBadge('connected', 'Modo Local');
    }
  },

  async deleteDoc(collectionName, docId) {
    if (!isFirebaseReady || !db) return;
    try {
      this.updateBadge('syncing', 'Actualizando...');
      await db.collection(collectionName).doc(String(docId)).delete();
      this.updateBadge('connected', 'Nube Sincronizada');
    } catch (e) {
      console.error(`Error eliminando ${collectionName}/${docId} en Firebase:`, e);
    }
  },

  async seedIfEmpty(collectionName, defaultItems) {
    if (!isFirebaseReady || !db || !Array.isArray(defaultItems) || defaultItems.length === 0) return;
    try {
      const snap = await db.collection(collectionName).limit(1).get();
      if (snap.empty) {
        console.log(`Inicializando colección en Firebase Firestore: ${collectionName} (${defaultItems.length} registros)...`);
        const batch = db.batch();
        defaultItems.forEach(item => {
          const docRef = db.collection(collectionName).doc(String(item.id));
          batch.set(docRef, item);
        });
        await batch.commit();
        console.log(`✓ Colección "${collectionName}" creada en Firebase.`);
      }
    } catch (e) {
      console.warn(`Aviso al inicializar colección ${collectionName}:`, e);
    }
  },

  initListeners() {
    if (!isFirebaseReady || !db) {
      this.updateBadge('offline', 'Modo Local (Offline)');
      return;
    }

    this.updateBadge('connected', 'Nube Conectada');

    // 1. Prospectos (Pre-Venta)
    db.collection('prospects').onSnapshot((snapshot) => {
      if (!snapshot.empty) {
        const loaded = [];
        snapshot.forEach(doc => loaded.push(doc.data()));
        if (typeof window.onFirebaseProspectsUpdated === 'function') {
          window.onFirebaseProspectsUpdated(loaded);
        }
      }
    }, (err) => console.warn('Listener prospects:', err));

    // 2. Clientes Oficiales (Post-Venta)
    db.collection('clients').onSnapshot((snapshot) => {
      if (!snapshot.empty) {
        const loaded = [];
        snapshot.forEach(doc => loaded.push(doc.data()));
        if (typeof window.onFirebaseClientsUpdated === 'function') {
          window.onFirebaseClientsUpdated(loaded);
        }
      }
    }, (err) => console.warn('Listener clients:', err));

    // 3. Clientes Finalizados (Histórico)
    db.collection('finished_clients').onSnapshot((snapshot) => {
      const loaded = [];
      snapshot.forEach(doc => loaded.push(doc.data()));
      if (typeof window.onFirebaseFinishedClientsUpdated === 'function') {
        window.onFirebaseFinishedClientsUpdated(loaded);
      }
    }, (err) => console.warn('Listener finished_clients:', err));

    // 4. Agenda de Citas & Reuniones
    db.collection('appointments').onSnapshot((snapshot) => {
      const loaded = [];
      snapshot.forEach(doc => loaded.push(doc.data()));
      if (typeof window.onFirebaseAppointmentsUpdated === 'function') {
        window.onFirebaseAppointmentsUpdated(loaded);
      }
    }, (err) => console.warn('Listener appointments:', err));

    // 5. Catálogo de Servicios & Precios
    db.collection('services_catalog').onSnapshot((snapshot) => {
      if (!snapshot.empty) {
        const loaded = [];
        snapshot.forEach(doc => loaded.push(doc.data()));
        if (typeof window.onFirebaseServicesUpdated === 'function') {
          window.onFirebaseServicesUpdated(loaded);
        }
      }
    }, (err) => console.warn('Listener services_catalog:', err));

    // 6. Estados Comerciales Dinámicos
    db.collection('prospect_statuses').onSnapshot((snapshot) => {
      if (!snapshot.empty) {
        const loaded = [];
        snapshot.forEach(doc => loaded.push(doc.data()));
        if (typeof window.onFirebaseStatusesUpdated === 'function') {
          window.onFirebaseStatusesUpdated(loaded);
        }
      }
    }, (err) => console.warn('Listener prospect_statuses:', err));

    // 7. Papelera de Reciclaje
    db.collection('trash').onSnapshot((snapshot) => {
      const loaded = [];
      snapshot.forEach(doc => loaded.push(doc.data()));
      if (typeof window.onFirebaseTrashUpdated === 'function') {
        window.onFirebaseTrashUpdated(loaded);
      }
    }, (err) => console.warn('Listener trash:', err));
  }
};
