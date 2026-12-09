/**
 * AMBISOLUCIONES CRM · ARRANQUE DE LA APLICACIÓN
 * 1. Valida la sesión (Firebase Authentication + perfil con rol).
 * 2. Arma el menú y los controladores según el rol.
 * 3. Escucha en la nube SOLO las colecciones que ese rol puede leer.
 * 4. Redibuja la vista actual cuando cambian sus datos.
 */
const App = (() => {
  // Modelos contables (los define js/models/accounting.models.js)
  function accountingModels() {
    return [InvoiceModel, TechPaymentModel, LedgerModel, PayrollRunModel];
  }

  // Colecciones que escucha cada rol (deben coincidir con firestore.rules)
  function modelsForRole(role) {
    const commercial = [StatusModel, ProspectModel, ClientModel, FinishedClientModel, AppointmentModel, ServiceModel, TrashModel];
    switch (role) {
      case 'admin': return [...commercial, UserModel, WorkOrderModel, MeetingModel, ...accountingModels()];
      case 'gerente': return [...commercial, UserModel, WorkOrderModel, MeetingModel];
      case 'contador': return [ClientModel, FinishedClientModel, UserModel, WorkOrderModel, MeetingModel, ServiceModel, ...accountingModels()];
      case 'tecnico': return [UserModel, WorkOrderModel, MeetingModel];
      default: return [];
    }
  }

  function settingsForRole(role) {
    const base = ['checklists', 'manager_signature'];
    return role === 'admin' || role === 'contador' ? [...base, 'accounting'] : base;
  }

  // Qué ruta depende de qué colección
  const ROUTE_DEPENDENCIES = {
    dashboard: ['prospects', 'clients', 'finishedClients', 'appointments', 'services', 'statuses', 'workOrders'],
    prospects: ['prospects', 'statuses', 'services'],
    clients: ['clients', 'workOrders'],
    'finished-clients': ['finishedClients'],
    calendar: ['appointments', 'users'],
    schedule: ['appointments', 'users', 'workOrders', 'meetings'],
    'work-orders': ['workOrders', 'users'],
    'my-day': ['workOrders', 'settings'],
    'my-calendar': ['workOrders', 'users', 'meetings'],
    'my-orders': ['workOrders'],
    users: ['users'],
    checklists: ['settings', 'services'],
    trash: ['trash'],
    accounting: ['invoices', 'ledger', 'techPayments', 'payrollRuns', 'clients', 'finishedClients', 'workOrders', 'settings'],
    billing: ['invoices', 'clients', 'finishedClients', 'workOrders', 'settings'],
    'tech-payments': ['techPayments', 'workOrders', 'users', 'settings'],
    ledger: ['ledger', 'settings'],
    statements: ['ledger', 'invoices', 'techPayments', 'payrollRuns', 'settings'],
    taxes: ['invoices', 'ledger', 'settings'],
    payroll: ['payrollRuns', 'invoices', 'techPayments', 'ledger', 'settings'],
    'accounting-settings': ['settings', 'users']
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

    // La gerencia sincroniza la agenda y el estado del cliente cuando el técnico termina
    EventBus.on('workOrders:changed', () => {
      if (Session.is('admin', 'gerente')) AssignmentService.reconcileCompleted();
    });
  }

  function wireKeyboard() {
    document.addEventListener('keydown', e => {
      // El autocompletado del navegador dispara keydown sin tecla (e.key indefinido)
      if (!e.key) return;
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
        else if (modal.id === 'fileViewerModal') Rut.close();
        else if (modal.id !== 'quoteEditorModal') UI.closeModal(modal.id);
        return;
      }
      if (UI.isDrawerOpen()) {
        if (WorkOrders.isPanelOpen()) WorkOrders.closePanel();
        else Drawer.close();
        return;
      }
      Notifications.close();
    });

    // Cerrar modales fijos al hacer clic en el fondo (los generados por código lo manejan solos)
    document.querySelectorAll('.modal').forEach(m => {
      m.addEventListener('mousedown', e => {
        if (e.target !== m) return;
        if (m.id === 'confirmModal') UI.resolveConfirm(null);
        else if (m.id === 'documentModal') QuotePdf.close();
        else if (m.id === 'fileViewerModal') Rut.close();
        else if (m.id !== 'quoteEditorModal') UI.closeModal(m.id); // el editor no se cierra por accidente
      });
    });
  }

  async function connectCloud(role) {
    const models = modelsForRole(role);
    // Solo el administrador siembra la base:
    //  - configuración (etapas del embudo y servicios) si esas colecciones están vacías;
    //  - datos de ejemplo (prospectos, clientes…) únicamente al crear el administrador inicial.
    //    Nunca después: si el usuario borra sus registros, no deben reaparecer.
    if (role === 'admin') {
      const config = [StatusModel, ServiceModel];
      const firstRun = Session.consumeFirstRun();
      const toSeed = models.filter(m => m.seed.length && (config.includes(m) || firstRun));
      await Promise.all(toSeed.map(m => m.seedCloud()));
    }
    models.forEach(m => m.listenCloud());
    settingsForRole(role).forEach(id => Settings.listen(id));
  }

  function controllers() {
    const accounting = [FinanceDash, Billing, TechPay, Ledger, Statements, Taxes, Payroll, AccSettings];
    return [
      Dashboard, Prospects, Clients, Finished, Agenda, Statuses, Trash, QuoteEditor, Notifications,
      CalendarCtrl, WorkOrders, TechWork, Admin, OpsConfig, ...accounting
    ];
  }

  let started = false;

  // Se llama una sola vez, cuando la sesión es válida
  function start(user) {
    if (started) { AuthView.hide(); return; }
    started = true;
    AuthView.hide();
    wireEvents();
    LayoutView.renderProfile();
    LayoutView.renderSync(CloudSync.status());

    controllers().forEach(c => c.init());
    Nav.init();
    LayoutView.renderCounts();
    Notifications.render();
    wireKeyboard();

    connectCloud(user.role).catch(err => console.error('Error al conectar con la nube:', err));
    Notifications.startReminders();
    UI.refreshIcons();
  }

  // Aviso para la pantalla de acceso que sobrevive a la recarga
  const AUTH_NOTICE_KEY = AppConfig.storagePrefix + 'auth_notice';

  function boot() {
    UI.refreshIcons();
    let pending = null;
    try { pending = JSON.parse(sessionStorage.getItem(AUTH_NOTICE_KEY) || 'null'); } catch (err) { pending = null; }
    sessionStorage.removeItem(AUTH_NOTICE_KEY);

    Session.start(start, info => {
      // La sesión se cerró con la app ya en marcha (otra pestaña, datos del sitio borrados,
      // sesión vencida, cuenta desactivada…): las escuchas de la nube quedaron rechazadas y
      // la app no puede reanudarse en caliente. Se recarga para empezar limpio.
      if (started) {
        sessionStorage.setItem(AUTH_NOTICE_KEY, JSON.stringify(info.error ? info : { notice: 'Tu sesión se cerró. Ingresa de nuevo.' }));
        location.reload();
        return;
      }
      AuthView.show(pending ? { ...pending, ...info, error: info.error || pending.error } : info);
      pending = null;
    });
  }

  return { boot };
})();

document.addEventListener('DOMContentLoaded', App.boot);
