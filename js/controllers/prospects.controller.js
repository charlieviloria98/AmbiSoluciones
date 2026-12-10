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
    UI.openModal('newProspectModal');
  }

  function submitCreate(e) {
    e.preventDefault();
    // El valor y los servicios se definen después, al cotizar desde la ficha
    const p = ProspectModel.create({
      company: Forms.value('prospectCompany'),
      contactPerson: Forms.value('prospectName'),
      phone: Forms.value('prospectPhone'),
      email: Forms.value('prospectEmail'),
      status: Forms.value('prospectStatus') || StatusModel.firstId(),
      estimatedValue: 'Por definir',
      source: Forms.value('prospectSource'),
      services: [],
      service: 'Por definir',
      notes: Forms.value('prospectNotes')
    });
    UI.closeModal('newProspectModal');
    UI.toast(`Prospecto "${p.company}" registrado.`);
    if (Nav.currentRoute() !== 'prospects') Nav.go('prospects');
  }

  // ---------- Convertir ----------
  // Ventana de conversión: RUT (opcional) y sedes de la empresa; después, un técnico por sede.
  let converting = null; // id del prospecto

  function rutSection(p) {
    if (!ClientDocs.canManage()) return '';
    const m = ClientDocs.meta(p);
    return `
      <div class="qe-section">
        <div class="qe-section__head">
          <div class="qe-section__title"><span class="qe-step">1</span>RUT del cliente</div>
          <span class="muted" style="font-size:var(--fs-sm)">Opcional: también puedes adjuntarlo después desde la ficha</span>
        </div>
        ${m ? `<div class="callout callout--green" style="margin-bottom:10px">${UI.icon('file-check-2')}<div>Ya tiene RUT adjunto: <strong>${esc(m.name || 'RUT')}</strong>. Elige un archivo solo si quieres reemplazarlo.</div></div>` : ''}
        <div class="field">
          <label for="cvRutFile">${m ? 'Reemplazar RUT' : 'Archivo del RUT'} (PDF o foto)</label>
          <input type="file" id="cvRutFile" accept="application/pdf,.pdf,image/jpeg,image/png,image/webp">
        </div>
      </div>`;
  }

  function convert(id) {
    const p = ProspectModel.get(id);
    if (!p) return;
    converting = id;
    const step = ClientDocs.canManage() ? 2 : 1;
    UI.mountModal({
      id: 'convertModal',
      size: 'lg',
      icon: 'user-check',
      tone: 'green',
      title: `Convertir en cliente · ${p.company}`,
      subtitle: 'Pasará a Clientes activos con estado "Por programar visita". Se conservan sus datos, cotización e histórico de citas.',
      body: rutSection(p) + `
        <div class="qe-section">
          <div class="qe-section__head">
            <div class="qe-section__title"><span class="qe-step">${step}</span>Sedes de la empresa</div>
            <span class="muted" style="font-size:var(--fs-sm)">Agrega todas las sedes donde se prestará el servicio</span>
          </div>
          ${SitesEditor.html('cvSitesBox')}
        </div>`,
      foot: `
        <button type="button" class="btn" data-close-modal>Cancelar</button>
        <button type="button" class="btn btn--primary" id="cvSubmit" onclick="Prospects.submitConvert()">${UI.icon('user-check')}<span>Convertir y asignar técnicos</span></button>`
    });
    SitesEditor.init('cvSitesBox', ClientSites.ordered(p), p);
  }

  async function submitConvert() {
    const p = converting && ProspectModel.get(converting);
    if (!p) return;
    const sites = SitesEditor.read('cvSitesBox');
    const error = SitesEditor.validate(sites);
    if (error) {
      UI.toast(error, 'error');
      return;
    }
    const fileInput = document.getElementById('cvRutFile');
    const rutFile = fileInput && fileInput.files && fileInput.files[0];
    if (rutFile && !/^(application\/pdf|image\/(png|jpe?g|webp))$/.test(rutFile.type) && !/\.pdf$/i.test(rutFile.name || '')) {
      UI.toast('El RUT debe ser un PDF o una imagen (JPG, PNG o WEBP).', 'error');
      return;
    }

    const client = CrmService.convertProspectToClient(p.id, { sites });
    if (!client) return;
    converting = null;
    UI.closeModal('convertModal');
    if (Drawer.current()) Drawer.close();
    UI.toast(`¡${client.company} ahora es cliente activo!`);

    if (rutFile) {
      try {
        await ClientDocs.upload('client', client.id, rutFile);
        UI.toast(`RUT de ${client.company} adjuntado. Contabilidad ya puede consultarlo.`);
      } catch (err) {
        console.error('No se pudo adjuntar el RUT:', err);
        UI.toast(`El cliente se creó, pero el RUT no se pudo adjuntar: ${(err && err.message) || 'inténtalo desde la ficha del cliente'}.`, 'error');
      }
    }

    // Siguiente paso: un técnico para cada sede, según la disponibilidad del cliente
    const saved = ClientSites.ordered(ClientModel.get(client.id));
    Assignment.open('client', client.id, {
      reason: 'Nuevo cliente: indica su disponibilidad y elige el técnico que atenderá la solicitud.',
      siteQueue: saved.map(s => s.id)
    });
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

  return { init, render, setFilter, setView, showStage, onSearch, openCreate, submitCreate, convert, submitConvert, remove, exportCsv };
})();
