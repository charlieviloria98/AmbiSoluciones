/**
 * MODELO · CONFIGURACIONES COMPARTIDAS (colección "settings", un documento por tema)
 *  - checklists         { templates: { plagas: [..], residuos: [..], … } }
 *  - manager_signature  { name, title, dataUrl }  firma de la gerencia para las actas
 *  - accounting         configuración contable (la usa el módulo del contador)
 * Cada documento se escucha en tiempo real y emite "settings:changed".
 */
const Settings = (() => {
  const docs = {};
  const unsubscribers = {};

  function get(id) {
    return docs[id] || null;
  }

  function listen(id) {
    if (unsubscribers[id]) return;
    unsubscribers[id] = CloudSync.listenDoc('settings', id, data => {
      docs[id] = data;
      EventBus.emit('settings:changed', id);
      EventBus.emit('data:changed', 'settings');
    });
  }

  async function save(id, data) {
    const record = { ...data, id, updatedAt: Utils.nowISO(), updatedBy: Session.uid() };
    docs[id] = record;
    EventBus.emit('settings:changed', id);
    EventBus.emit('data:changed', 'settings');
    await CloudSync.save('settings', id, record);
    return record;
  }

  return { get, listen, save };
})();

/**
 * LISTAS DE CHEQUEO por tipo de servicio.
 * El tipo se deduce del nombre del servicio (plagas, residuos, ambiental, aseo o general).
 */
const Checklists = (() => {
  const TYPES = {
    plagas: { label: 'Control de plagas', icon: 'bug', test: /plaga|fumig|roedor|desratiz|insect|vector|desinfec/ },
    residuos: { label: 'Gestión de residuos', icon: 'recycle', test: /residuo|respel|basura|recolec/ },
    ambiental: { label: 'Asesoría ambiental', icon: 'leaf', test: /ambiental|asesor|consultor|vertimiento|auditor|agua/ },
    aseo: { label: 'Aseo y limpieza', icon: 'sparkles', test: /aseo|limpieza/ },
    general: { label: 'General (otros servicios)', icon: 'clipboard-list', test: /.^/ }
  };

  function typeOf(serviceName) {
    const n = Utils.normalize(serviceName);
    return Object.keys(TYPES).find(k => TYPES[k].test.test(n)) || 'general';
  }

  function templates() {
    const saved = (Settings.get('checklists') || {}).templates || {};
    const out = {};
    Object.keys(TYPES).forEach(k => {
      out[k] = Array.isArray(saved[k]) && saved[k].length ? saved[k] : AppConfig.defaultChecklists[k];
    });
    return out;
  }

  // Tareas sugeridas para un cliente: plantilla de cada servicio + acciones de la propuesta aceptada
  function suggestedTasks(entity) {
    const services = Utils.servicesOf(entity);
    const types = [...new Set((services.length ? services : ['general']).map(typeOf))];
    const tpl = templates();
    const items = [];
    types.forEach(t => tpl[t].forEach(text => items.push({ text, source: TYPES[t].label })));
    const schedule = entity && entity.quoteData && Array.isArray(entity.quoteData.schedule) ? entity.quoteData.schedule : [];
    schedule.filter(s => s && s.actions).forEach(s => items.push({
      text: `${s.phase ? s.phase + ': ' : ''}${s.actions}`.trim(),
      source: `Propuesta${s.period ? ' · ' + s.period : ''}`
    }));
    const seen = new Set();
    return items.filter(i => {
      const k = Utils.normalize(i.text);
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  return { TYPES, typeOf, templates, suggestedTasks };
})();
