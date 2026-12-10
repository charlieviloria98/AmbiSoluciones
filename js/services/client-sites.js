/**
 * AMBISOLUCIONES CRM · SEDES DE UNA EMPRESA
 * Una empresa puede tener varias sedes. Cada visita indica a qué sede va el técnico:
 *   site = { id, name, address, phone, contact }
 * Las sedes usadas se recuerdan en la empresa (entity.sites) para elegirlas la próxima vez.
 * No toca el DOM.
 */
const ClientSites = (() => {
  const MAX_SITES = 60;

  function clean(site) {
    const s = site || {};
    const str = (v, max) => String(v || '').trim().slice(0, max);
    return {
      id: str(s.id, 40),
      name: str(s.name, 120),
      address: str(s.address, 250),
      phone: str(s.phone, 40),
      contact: str(s.contact, 120)
    };
  }

  function isEmpty(site) {
    const s = clean(site);
    return !s.name && !s.address && !s.phone && !s.contact;
  }

  // Sedes guardadas, la usada más recientemente primero
  function list(entity) {
    const sites = entity && Array.isArray(entity.sites) ? entity.sites : [];
    return sites.slice().sort((a, b) => String(b.lastUsedAt || '').localeCompare(String(a.lastUsedAt || '')));
  }

  function get(entity, siteId) {
    return list(entity).find(s => s.id === siteId) || null;
  }

  // Datos principales de la empresa como sede inicial
  function mainSite(entity) {
    return clean({ name: 'Sede principal', address: entity && entity.address, phone: entity && entity.phone, contact: entity && entity.contactPerson });
  }

  /**
   * Guarda (o actualiza) la sede en la empresa y devuelve la sede con su id.
   * Se reconoce por el nombre (sin tildes ni mayúsculas): si se cambia el nombre, es otra sede.
   */
  function remember(entityType, entityId, site) {
    const s = clean(site);
    if (!s.name) return s;
    const model = CrmService.modelFor(entityType);
    const entity = model && model.get(entityId);
    if (!entity) return s;
    const sites = Array.isArray(entity.sites) ? entity.sites.slice() : [];
    const key = Utils.normalize(s.name);
    const idx = sites.findIndex(x => Utils.normalize(x.name) === key);
    const saved = { ...(idx >= 0 ? sites[idx] : {}), ...s, id: idx >= 0 ? sites[idx].id : Utils.uid('SD'), lastUsedAt: Utils.nowISO() };
    if (idx >= 0) sites[idx] = saved; else sites.push(saved);
    model.update(entity.id, { sites: sites.slice(-MAX_SITES) });
    return clean(saved);
  }

  /**
   * Normaliza la lista completa de sedes (editor de sedes): conserva el id y la última
   * vez que se usó cada una, asigna id a las nuevas, descarta las vacías y las repetidas por nombre.
   * @param {Array} sites   sedes editadas
   * @param {Array} [prev]  sedes guardadas antes (para conservar lastUsedAt)
   */
  function normalizeAll(sites, prev = []) {
    const before = new Map((prev || []).map(x => [x.id, x]));
    const seen = new Set();
    const out = [];
    (sites || []).forEach(raw => {
      const s = clean(raw);
      if (!s.name) return;
      const key = Utils.normalize(s.name);
      if (seen.has(key)) return;
      seen.add(key);
      const old = s.id && before.get(s.id);
      out.push({ ...s, id: s.id || Utils.uid('SD'), lastUsedAt: (old && old.lastUsedAt) || '' });
    });
    return out.slice(0, MAX_SITES);
  }

  /** Reemplaza todas las sedes de la empresa por la lista editada; devuelve la lista guardada */
  function saveAll(entityType, entityId, sites) {
    const model = CrmService.modelFor(entityType);
    const entity = model && model.get(entityId);
    if (!entity) return [];
    const list = normalizeAll(sites, entity.sites);
    model.update(entity.id, { sites: list });
    return list;
  }

  /** Sedes en el orden en que se registraron (para editarlas y mostrarlas en la ficha) */
  function ordered(entity) {
    return entity && Array.isArray(entity.sites) ? entity.sites.map(clean) : [];
  }

  // Texto corto: "Sede Norte · Cra 45 # 80-12"
  function label(site) {
    const s = clean(site);
    return [s.name, s.address].filter(Boolean).join(' · ');
  }

  return { clean, isEmpty, list, get, ordered, mainSite, remember, normalizeAll, saveAll, label };
})();
