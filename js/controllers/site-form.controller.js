/**
 * CONTROLADOR · BLOQUE "SEDE DE LA VISITA"
 * Se usa en "Agendar cita" (prefijo apt) y en "Asignar técnico" (prefijo asg).
 * Permite elegir una sede guardada de la empresa o escribir una nueva.
 */
const SiteForm = (() => {
  const NEW = '__new__';

  function fieldsHtml(prefix) {
    return `
      <div class="field">
        <label for="${prefix}SitePick">Sede</label>
        <select id="${prefix}SitePick" onchange="SiteForm.onPick('${prefix}')"></select>
      </div>
      <div class="field">
        <label for="${prefix}SiteName">Nombre de la sede <span class="req">*</span></label>
        <input type="text" id="${prefix}SiteName" maxlength="120" placeholder="Ej: Sede Norte, Bodega Malambo">
      </div>
      <div class="field span-2">
        <label for="${prefix}SiteAddress">Dirección de la sede <span class="req">*</span></label>
        <input type="text" id="${prefix}SiteAddress" maxlength="250" placeholder="Ej: Cra 51B # 79-50, Barranquilla">
      </div>
      <div class="field">
        <label for="${prefix}SitePhone">Celular de la sede</label>
        <input type="tel" id="${prefix}SitePhone" maxlength="40" placeholder="Ej: 300 123 4567">
      </div>
      <div class="field">
        <label for="${prefix}SiteContact">Responsable en la sede</label>
        <input type="text" id="${prefix}SiteContact" maxlength="120" placeholder="Quién recibe al técnico">
      </div>`;
  }

  function set(prefix, site) {
    const s = ClientSites.clean(site);
    const put = (id, v) => { const el = document.getElementById(prefix + id); if (el) el.value = v; };
    put('SiteName', s.name);
    put('SiteAddress', s.address);
    put('SitePhone', s.phone);
    put('SiteContact', s.contact);
  }

  /**
   * Carga las sedes de la empresa y selecciona la usada más recientemente
   * (o una "Sede principal" con los datos de la empresa si aún no tiene sedes).
   */
  function load(prefix, entity, siteId = '') {
    const select = document.getElementById(prefix + 'SitePick');
    if (!select) return;
    const sites = entity ? ClientSites.list(entity) : [];
    select.innerHTML = sites.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')
      + `<option value="${NEW}">＋ Nueva sede</option>`;
    select.disabled = !entity;
    if (sites.length) {
      const chosen = (siteId && sites.find(s => s.id === siteId)) || sites[0];
      select.value = chosen.id;
      set(prefix, chosen);
    } else {
      select.value = NEW;
      set(prefix, entity ? ClientSites.mainSite(entity) : {});
    }
  }

  function onPick(prefix) {
    const select = document.getElementById(prefix + 'SitePick');
    if (!select) return;
    if (select.value === NEW) {
      set(prefix, {});
      const name = document.getElementById(prefix + 'SiteName');
      if (name) name.focus();
      return;
    }
    const entity = select.dataset.entityType ? CrmService.findEntity(select.dataset.entityType, select.dataset.entityId) : null;
    set(prefix, ClientSites.get(entity, select.value) || {});
  }

  // Recuerda a qué empresa pertenecen las sedes del selector (siteId: sede a preseleccionar)
  function bind(prefix, entityType, entityId, siteId = '') {
    const select = document.getElementById(prefix + 'SitePick');
    if (!select) return;
    select.dataset.entityType = entityType || '';
    select.dataset.entityId = entityId || '';
    load(prefix, entityType && entityId ? CrmService.findEntity(entityType, entityId) : null, siteId);
  }

  /** @returns {{id, name, address, phone, contact}} */
  function read(prefix) {
    const select = document.getElementById(prefix + 'SitePick');
    return ClientSites.clean({
      id: select && select.value !== NEW ? select.value : '',
      name: Forms.value(prefix + 'SiteName'),
      address: Forms.value(prefix + 'SiteAddress'),
      phone: Forms.value(prefix + 'SitePhone'),
      contact: Forms.value(prefix + 'SiteContact')
    });
  }

  /** Valida los datos mínimos; devuelve el mensaje de error o '' */
  function validate(site) {
    if (!site.name) return 'Escribe el nombre de la sede.';
    if (!site.address) return 'Escribe la dirección de la sede: el técnico la necesita para llegar.';
    return '';
  }

  return { fieldsHtml, bind, onPick, read, validate };
})();
