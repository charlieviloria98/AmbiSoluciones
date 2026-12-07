/**
 * AMBISOLUCIONES CRM · ARRANQUE DE LA APLICACIÓN
 * 1. Conecta la nube (Firebase) o queda en modo local.
 * 2. Inicializa los controladores y la navegación.
 * 3. Escucha los cambios de datos para redibujar solo lo necesario.
 */
const App = (() => {
  const MODELS = [StatusModel, ProspectModel, ClientModel, FinishedClientModel, AppointmentModel, ServiceModel, TrashModel];

  // Qué ruta depende de qué colección
  const ROUTE_DEPENDENCIES = {
    dashboard: ['prospects', 'clients', 'finishedClients', 'appointments', 'services', 'statuses'],
    prospects: ['prospects', 'statuses', 'services'],
    clients: ['clients'],
    'finished-clients': ['finishedClients'],
    calendar: ['appointments'],
    catalog: ['services', 'prospects', 'clients'],
    trash: ['trash']
  };

  function wireEvents() {
    EventBus.on('sync:status', s => LayoutView.renderSync(s));

    // Cambios de datos agrupados: se redibuja la vista actual una sola vez por ciclo
    let changed = new Set();
    let queued = false;
    EventBus.on('data:changed', name => {
      changed.add(name);
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        const names = changed;
        changed = new Set();
        queued = false;
        LayoutView.renderCounts();
        const route = Nav.currentRoute();
        const deps = ROUTE_DEPENDENCIES[route] || [];
        if (deps.some(d => names.has(d))) Nav.renderCurrent();
        Notifications.render();
      });
    });
  }

  function wireKeyboard() {
    document.addEventListener('keydown', e => {
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === 'k') {
        e.preventDefault();
        Search.isOpen() ? Search.close() : Search.open();
        return;
      }
      if (e.key !== 'Escape') return;
      if (Search.isOpen()) { Search.close(); return; }
      const modal = UI.topOpenModal();
      if (modal) {
        if (modal.id === 'confirmModal') UI.resolveConfirm(null);
        else if (modal.id === 'documentModal') QuotePdf.close();
        else UI.closeModal(modal.id);
        return;
      }
      if (UI.isDrawerOpen()) { Drawer.close(); return; }
      Notifications.close();
    });

    // Cerrar modales al hacer clic en el fondo
    document.querySelectorAll('.modal').forEach(m => {
      m.addEventListener('mousedown', e => {
        if (e.target !== m) return;
        if (m.id === 'confirmModal') UI.resolveConfirm(null);
        else if (m.id === 'documentModal') QuotePdf.close();
        else if (m.id !== 'quoteEditorModal') UI.closeModal(m.id); // el editor no se cierra por accidente
      });
    });
  }

  async function connectCloud() {
    if (!CloudSync.init()) return;
    // Solo se siembran las colecciones base: si el usuario vació la agenda o los
    // finalizados, no deben reaparecer los datos de ejemplo.
    await Promise.all(MODELS.filter(m => m.seedWhenEmpty && m.seed.length).map(m => m.seedCloud()));
    MODELS.forEach(m => m.listenCloud());
  }

  function init() {
    wireEvents();
    LayoutView.renderProfile();
    LayoutView.renderSync(CloudSync.status());

    [Dashboard, Prospects, Clients, Finished, Agenda, Catalog, Statuses, Trash, QuoteEditor, Notifications].forEach(c => c.init());
    Nav.init();
    LayoutView.renderCounts();
    Notifications.render();
    wireKeyboard();

    connectCloud().catch(err => console.error('Error al conectar con la nube:', err));
    UI.refreshIcons();
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', App.init);
