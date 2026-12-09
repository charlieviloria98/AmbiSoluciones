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
    return ['InvoiceModel', 'TechPaymentModel', 'LedgerModel', 'PayrollRunModel']
      .map(name => window[name])
      .filter(Boolean);
  }

  // Colecciones que escucha cada rol (deben coincidir con firestore.rules)
  function modelsForRole(role) {
    const commercial = [StatusModel, ProspectModel, ClientModel, FinishedClientModel, AppointmentModel, ServiceModel, TrashModel];
    switch (role) {
      case 'admin': return [...commercial, UserModel, WorkOrderModel, ...accountingModels()];
      case 'gerente': return [...commercial, UserModel, WorkOrderModel];
      case 'contador': return [ClientModel, FinishedClientModel, UserModel, WorkOrderModel, ServiceModel, ...accountingModels()];
      case 'tecnico': return [UserModel, WorkOrderModel];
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
    schedule: ['appointments', 'users', 'workOrders'],
    'work-orders': ['workOrders', 'users'],
    'my-day': ['workOrders', 'settings'],
    'my-calendar': ['workOrders', 'users'],
    'my-orders': ['workOrders'],
    users: ['users'],
    checklists: ['settings', 'services'],
    trash: ['trash'],
    accounting: ['invoices', 'ledger', 'techPayments', 'payrollRuns', 'clients', 'workOrders', 'settings'],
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
        else if (m.id !== 'quoteEditorModal') UI.closeModal(m.id); // el editor no se cierra por accidente
      });
    });
  }

  async function connectCloud(role) {
    const models = modelsForRole(role);
    // Solo el administrador siembra los datos de ejemplo en una base vacía
    if (role === 'admin') {
      await Promise.all(models.filter(m => m.seedWhenEmpty && m.seed.length).map(m => m.seedCloud()));
    }
    models.forEach(m => m.listenCloud());
    settingsForRole(role).forEach(id => Settings.listen(id));
  }

  function controllers() {
    const accounting = ['FinanceDash', 'Billing', 'TechPay', 'Ledger', 'Statements', 'Taxes', 'Payroll', 'AccSettings']
      .map(name => window[name])
      .filter(c => c && typeof c.init === 'function');
    return [
      Dashboard, Prospects, Clients, Finished, Agenda, Statuses, Trash, QuoteEditor, Notifications,
      CalendarCtrl, WorkOrders, TechWork, Admin, OpsConfig, ...accounting
    ];
  }

  let started = false;

  // Se llama una sola vez, cuando la sesión es válida
  function start(user) {
    if (started) return;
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

  function boot() {
    UI.refreshIcons();
    Session.start(start, info => AuthView.show(info));
  }

  return { boot };
})();

document.addEventListener('DOMContentLoaded', App.boot);
