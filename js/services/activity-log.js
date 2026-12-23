/**
 * SERVICIO · REGISTRO DE ACTIVIDADES
 * Lee y resume el campo "activity" de una orden de servicio. No toca la nube.
 *
 * activity: {
 *   groups:   { plagas: true, … }                      modalidades marcadas
 *   items:    { aspersion: { on, qty, detail }, … }    actividades del formato
 *   others:   [{ name, qty, detail }]                  actividades añadidas por el técnico
 *   products: [{ name, qty, detail }]                  productos suministrados / utilizados
 * }
 */
const ActivityLog = (() => {
  // Lo registrado o, si aún no hay nada, el formato con las modalidades de los servicios contratados
  function of(wo) {
    const a = wo && wo.activity;
    if (a) return { groups: a.groups || {}, items: a.items || {}, others: a.others || [], products: a.products || [] };
    const services = ((wo && wo.services) || []).join(' ');
    const groups = {};
    ActivityForm.groups.forEach(g => { if (g.match.test(services)) groups[g.key] = true; });
    return { groups, items: {}, others: [], products: [] };
  }

  function text(input) {
    return input ? input.value.trim().slice(0, ActivityForm.maxText) : '';
  }

  // Lee el formulario en pantalla
  function read(root) {
    const data = { groups: {}, items: {}, others: [], products: [] };
    root.querySelectorAll('[data-act-group]').forEach(el => { if (el.checked) data.groups[el.dataset.actGroup] = true; });
    root.querySelectorAll('[data-act-item]').forEach(row => {
      const item = {
        on: row.querySelector('input[type=checkbox]').checked,
        qty: text(row.querySelector('[data-act-qty]')),
        detail: text(row.querySelector('[data-act-detail]'))
      };
      if (item.on || item.qty || item.detail) data.items[row.dataset.actItem] = item;
    });
    ['others', 'products'].forEach(list => {
      data[list] = [...root.querySelectorAll(`[data-act-list="${list}"] [data-act-row]`)].map(row => ({
        name: text(row.querySelector('[data-act-name]')),
        qty: text(row.querySelector('[data-act-qty]')),
        detail: text(row.querySelector('[data-act-detail]'))
      })).filter(r => r.name || r.qty || r.detail).slice(0, ActivityForm.maxRows);
    });
    return data;
  }

  /** Modalidades con lo realizado: [{ label, rows: [{ label, qty, detail }] }] */
  function summary(wo) {
    if (!wo || !wo.activity) return [];
    const a = of(wo);
    const out = ActivityForm.groups.filter(g => a.groups[g.key]).map(g => ({
      label: g.label,
      rows: g.items.filter(i => a.items[i.key] && a.items[i.key].on).map(i => {
        const v = a.items[i.key];
        return {
          label: i.label,
          qty: i.qty && v.qty ? (i.qty === 'Área (m²)' ? `${v.qty} m²` : v.qty) : '',
          detail: i.detail ? v.detail : ''
        };
      })
    })).filter(g => g.rows.length);
    if (a.others.length) out.push({ label: 'Otras actividades', rows: a.others.map(o => ({ label: o.name || 'Actividad', qty: o.qty, detail: o.detail })) });
    return out;
  }

  function products(wo) {
    return wo && wo.activity ? of(wo).products : [];
  }

  // Hora de entrada (inicio del trabajo), de salida (cierre) y permanencia
  function times(wo) {
    const at = iso => (iso ? `${Utils.formatTime12h(TechVisit.timeOf(iso))} · ${Utils.formatDateShort(TechVisit.dateOf(iso))}` : '');
    return {
      entry: at(wo.startedAt),
      exit: at(wo.completedAt),
      duration: wo.startedAt && wo.completedAt ? TechVisit.durationLabel(Date.parse(wo.completedAt) - Date.parse(wo.startedAt)) : ''
    };
  }

  return { of, read, summary, products, times };
})();
