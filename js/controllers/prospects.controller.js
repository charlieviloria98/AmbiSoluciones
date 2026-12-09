/**
 * CONTROLADOR · PROSPECTOS
 * Filtros, búsqueda, lista/pipeline, creación, conversión y eliminación.
 */
const Prospects = (() => {
  const VIEW_KEY = AppConfig.storagePrefix + 'prospects_view';
  let filter = 'all';
  let view = localStorage.getItem(VIEW_KEY) === 'board' ? 'board' : 'list';
  let draggingId = null;

  function query() {
    return Forms.value('searchProspectInput');
  }

  function visible() {
    const q = query();
    return ProspectModel.all().filter(p =>
      (view === 'board' || filter === 'all' || p.status === filter) &&
      Utils.matches(q, p.company, p.contactPerson, p.phone, p.email, p.nextAction, Utils.servicesOf(p))
    );
  }

  function render() {
    if (filter !== 'all' && !StatusModel.has(filter)) filter = 'all';
    ProspectsView.renderTabs(filter);
    ProspectsView.renderSummary();
    ProspectsView.setViewToggle(view);
    const list = visible();
    if (view === 'board') ProspectsView.renderBoard(list);
    else ProspectsView.renderList(list, !!query());
  }

  function setFilter(id) {
    filter = id;
    render();
  }

  function setView(v) {
    view = v === 'board' ? 'board' : 'list';
    localStorage.setItem(VIEW_KEY, view);
    if (Nav.currentRoute() === 'prospects') render();
  }

  function showStage(statusId) {
    filter = statusId;
    view = 'list';
    localStorage.setItem(VIEW_KEY, view);
    Nav.go('prospects');
  }

  const onSearch = Utils.debounce(render, 120);

  // ---------- Crear ----------
  function openCreate() {
    const form = document.getElementById('newProspectForm');
    if (form) form.reset();
    ProspectsView.renderStatusOptions(StatusModel.firstId());
    ProspectsView.renderServicesPicker();
    UI.openModal('newProspectModal');
  }

  function submitCreate(e) {
    e.preventDefault();
    const services = [...document.querySelectorAll('#prospectServicesPicker input:checked')].map(i => i.value);
    const p = ProspectModel.create({
      company: Forms.value('prospectCompany'),
      contactPerson: Forms.value('prospectName'),
      phone: Forms.value('prospectPhone'),
      email: Forms.value('prospectEmail'),
      status: Forms.value('prospectStatus') || StatusModel.firstId(),
      estimatedValue: Forms.value('prospectValue') || 'Por definir',
      source: Forms.value('prospectSource'),
      services,
      service: services.join(' • ') || 'Por definir',
      notes: Forms.value('prospectNotes')
    });
    UI.closeModal('newProspectModal');
    UI.toast(`Prospecto "${p.company}" registrado.`);
    if (Nav.currentRoute() !== 'prospects') Nav.go('prospects');
  }

  // ---------- Convertir ----------
  async function convert(id) {
    const p = ProspectModel.get(id);
    if (!p) return;
    const ok = await UI.confirm({
      title: 'Convertir en cliente',
      message: `<strong>${esc(p.company)}</strong> pasará a <strong>Clientes activos</strong> con estado "Por programar visita". Se conservan sus datos, cotización e histórico de citas.`,
      icon: 'user-check',
      tone: 'green',
      actions: [{ value: 'ok', label: 'Convertir en cliente', variant: 'primary', icon: 'user-check' }]
    });
    if (!ok) return;
    const client = CrmService.convertProspectToClient(id);
    if (!client) return;
    if (Drawer.current()) Drawer.close();
    UI.toast(`¡${client.company} ahora es cliente activo!`);
    // Siguiente paso: asignar el técnico según la disponibilidad del cliente
    Assignment.open('client', client.id, { reason: 'Nuevo cliente: indica su disponibilidad y elige el técnico que atenderá la solicitud.' });
  }

  // ---------- Eliminar ----------
  async function remove(id) {
    const p = ProspectModel.get(id);
    if (!p) return;
    await Trash.askDelete('prospect', id, p.company);
  }

  // ---------- Exportar ----------
  function exportCsv() {
    const rows = ProspectModel.all();
    Utils.exportCsv(`Prospectos_Ambisoluciones_${Utils.todayISO()}.csv`, [
      { label: 'ID', value: 'id' },
      { label: 'Empresa', value: 'company' },
      { label: 'Contacto', value: 'contactPerson' },
      { label: 'Teléfono', value: 'phone' },
      { label: 'Correo', value: 'email' },
      { label: 'Etapa', value: p => StatusModel.config(p.status).name },
      { label: 'Servicios', value: p => Utils.servicesOf(p).join(' | ') },
      { label: 'Valor estimado', value: p => Utils.parseMoney(p.estimatedValue) },
      { label: 'Próxima acción', value: 'nextAction' },
      { label: 'Origen', value: 'source' },
      { label: 'Cotizado', value: p => p.quoteData ? 'Sí' : 'No' },
      { label: 'Notas', value: 'notes' }
    ], rows);
    UI.toast(`Se exportaron ${rows.length} prospectos.`);
  }

  // ---------- Pipeline: arrastrar y soltar ----------
  function initBoardDnD() {
    const container = document.getElementById('prospectsContainer');
    if (!container) return;
    container.addEventListener('dragstart', e => {
      const card = e.target.closest('.kcard');
      if (!card) return;
      draggingId = card.dataset.id;
      card.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', draggingId);
    });
    container.addEventListener('dragend', e => {
      const card = e.target.closest('.kcard');
      if (card) card.classList.remove('is-dragging');
      container.querySelectorAll('.kanban__col.is-over').forEach(c => c.classList.remove('is-over'));
      draggingId = null;
    });
    container.addEventListener('dragover', e => {
      const col = e.target.closest('.kanban__col');
      if (!col || !draggingId || !col.dataset.status) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      container.querySelectorAll('.kanban__col.is-over').forEach(c => { if (c !== col) c.classList.remove('is-over'); });
      col.classList.add('is-over');
    });
    container.addEventListener('dragleave', e => {
      const col = e.target.closest('.kanban__col');
      if (col && !col.contains(e.relatedTarget)) col.classList.remove('is-over');
    });
    container.addEventListener('drop', e => {
      const col = e.target.closest('.kanban__col');
      if (!col || !col.dataset.status) return;
      e.preventDefault();
      col.classList.remove('is-over');
      const id = e.dataTransfer.getData('text/plain') || draggingId;
      const p = ProspectModel.get(id);
      if (!p || p.status === col.dataset.status) return;
      ProspectModel.update(id, { status: col.dataset.status });
      UI.toast(`${p.company} → ${StatusModel.config(col.dataset.status).name}`);
    });
  }

  function init() {
    Nav.register('prospects', render);
    initBoardDnD();
  }

  return { init, render, setFilter, setView, showStage, onSearch, openCreate, submitCreate, convert, remove, exportCsv };
})();
