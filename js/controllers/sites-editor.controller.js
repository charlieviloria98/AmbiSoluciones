/**
 * CONTROLADOR · EDITOR DE SEDES DE UNA EMPRESA
 * Lista editable de sedes (nombre, dirección, celular y responsable).
 * Se usa al convertir un prospecto en cliente y desde la ficha del cliente ("Sedes").
 * Cada sede puede recibir su propia visita con un técnico distinto.
 */
const SitesEditor = (() => {
  const boxes = {}; // boxId → [{ id, name, address, phone, contact }]

  function rowHtml(boxId, s, i, total) {
    const input = (field, label, ph, opts = {}) => `
      <div class="field ${opts.span ? 'span-2' : ''}">
        <label for="${boxId}_${field}_${i}">${label}${opts.req ? ' <span class="req">*</span>' : ''}</label>
        <input type="${opts.type || 'text'}" id="${boxId}_${field}_${i}" maxlength="${opts.max || 120}" value="${esc(s[field] || '')}"
          placeholder="${esc(ph)}" oninput="SitesEditor.sync('${boxId}')">
      </div>`;
    return `
      <div class="site-row">
        <div class="site-row__head">
          <span class="site-row__num">${i + 1}</span>
          <strong>${esc(s.name || 'Nueva sede')}</strong>
          ${total > 1 ? `<button type="button" class="icon-btn site-row__remove" title="Quitar esta sede" aria-label="Quitar esta sede" onclick="SitesEditor.remove('${boxId}', ${i})">${UI.icon('trash-2')}</button>` : ''}
        </div>
        <div class="form-grid">
          ${input('name', 'Nombre de la sede', 'Ej: Sede Norte, Bodega Malambo', { req: true })}
          ${input('contact', 'Responsable en la sede', 'Quién recibe al técnico')}
          ${input('address', 'Dirección', 'Ej: Cra 51B # 79-50, Barranquilla', { req: true, span: true, max: 250 })}
          ${input('phone', 'Celular de la sede', 'Ej: 300 123 4567', { type: 'tel', max: 40 })}
        </div>
      </div>`;
  }

  function render(boxId) {
    const box = document.getElementById(boxId);
    if (!box) return;
    const rows = boxes[boxId] || [];
    box.innerHTML = `
      <div class="site-rows">${rows.map((s, i) => rowHtml(boxId, s, i, rows.length)).join('')}</div>
      <button type="button" class="btn btn--sm site-add" onclick="SitesEditor.add('${boxId}')">${UI.icon('plus')}<span>Agregar otra sede</span></button>
      <p class="muted site-hint">${rows.length} ${rows.length === 1 ? 'sede' : 'sedes'} · cada una puede recibir la visita de un técnico distinto.</p>`;
    UI.refreshIcons();
  }

  /** Contenedor vacío; luego se llama init() con las sedes iniciales */
  function html(boxId) {
    return `<div class="sites-editor" id="${boxId}"></div>`;
  }

  /**
   * @param {string} boxId
   * @param {Array} sites sedes iniciales (si no hay, una "Sede principal" con los datos de la empresa)
   * @param {object} [entity] empresa, para la sede principal por defecto
   */
  function init(boxId, sites, entity) {
    const list = (sites || []).map(ClientSites.clean);
    boxes[boxId] = list.length ? list : [ClientSites.mainSite(entity)];
    render(boxId);
  }

  // Lleva lo escrito en pantalla a la lista (sin redibujar, para no perder el foco)
  function sync(boxId) {
    const rows = boxes[boxId] || [];
    rows.forEach((s, i) => {
      ['name', 'address', 'phone', 'contact'].forEach(f => {
        const el = document.getElementById(`${boxId}_${f}_${i}`);
        if (el) s[f] = el.value;
      });
    });
    const titles = document.querySelectorAll(`#${boxId} .site-row__head strong`);
    titles.forEach((t, i) => { t.textContent = (rows[i] && rows[i].name.trim()) || 'Nueva sede'; });
  }

  function add(boxId) {
    sync(boxId);
    (boxes[boxId] = boxes[boxId] || []).push(ClientSites.clean({}));
    render(boxId);
    const el = document.getElementById(`${boxId}_name_${boxes[boxId].length - 1}`);
    if (el) el.focus();
  }

  function remove(boxId, i) {
    sync(boxId);
    const rows = boxes[boxId] || [];
    if (rows.length <= 1) return;
    rows.splice(i, 1);
    render(boxId);
  }

  /** Sedes escritas (descarta las filas totalmente vacías) */
  function read(boxId) {
    sync(boxId);
    return (boxes[boxId] || []).map(ClientSites.clean).filter(s => !ClientSites.isEmpty(s));
  }

  /** Devuelve el mensaje de error o '' */
  function validate(sites) {
    if (!sites.length) return 'Registra al menos una sede con su dirección.';
    const seen = new Set();
    for (let i = 0; i < sites.length; i++) {
      const s = sites[i];
      const n = `Sede ${i + 1}`;
      if (!s.name) return `${n}: escribe el nombre de la sede.`;
      if (!s.address) return `${s.name}: escribe la dirección; el técnico la necesita para llegar.`;
      const key = Utils.normalize(s.name);
      if (seen.has(key)) return `Hay dos sedes llamadas "${s.name}". Usa un nombre distinto para cada una.`;
      seen.add(key);
    }
    return '';
  }

  // ---------------- Ventana "Sedes" desde la ficha del cliente ----------------
  let managing = null; // { type, id }

  function openManager(type, id) {
    const e = CrmService.findEntity(type, id);
    if (!e || !Session.is('admin', 'gerente')) return;
    managing = { type, id };
    UI.mountModal({
      id: 'sitesModal',
      size: 'lg',
      icon: 'building-2',
      tone: 'blue',
      title: `Sedes · ${e.company}`,
      subtitle: 'Agrega, corrige o quita las sedes. Las visitas ya agendadas conservan los datos con los que se crearon.',
      body: html('sitesManagerBox'),
      foot: `
        <button type="button" class="btn" data-close-modal>Cancelar</button>
        <button type="button" class="btn btn--primary" onclick="SitesEditor.saveManager()">${UI.icon('save')}<span>Guardar sedes</span></button>`
    });
    init('sitesManagerBox', ClientSites.ordered(e), e);
  }

  function saveManager() {
    if (!managing) return;
    const sites = read('sitesManagerBox');
    const error = validate(sites);
    if (error) {
      UI.toast(error, 'error');
      return;
    }
    const e = CrmService.findEntity(managing.type, managing.id);
    if (!e) return;
    // Los ids se conservan: el editor parte de las sedes guardadas
    const saved = ClientSites.saveAll(managing.type, managing.id, sites);
    UI.closeModal('sitesModal');
    managing = null;
    if (Drawer.current()) Drawer.refresh();
    UI.toast(`${e.company}: ${saved.length} ${saved.length === 1 ? 'sede guardada' : 'sedes guardadas'}.`);
  }

  return { html, init, sync, add, remove, read, validate, openManager, saveManager };
})();
