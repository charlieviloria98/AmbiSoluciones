/**
 * AMBISOLUCIONES CRM · CONSECUTIVO DE COTIZACIONES
 * Cada cotización recibe un número único y global (1, 2, 3…) la primera vez que se guarda,
 * y una línea de servicio que define el sufijo:
 *   COT - 0010 - AMIU
 * El número sale de un contador en la nube (config/counters) que se incrementa en una
 * transacción: dos personas cotizando al tiempo nunca reciben el mismo número.
 *   quoteData.number  → número asignado (no cambia al editar la cotización)
 *   quoteData.line    → 'plagas' | 'aseo' | 'asesoria'
 */
const QuoteNumber = (() => {
  const LINES = {
    plagas:   { code: 'AMB',  label: 'Servicio control de plagas', template: 'plagas' },
    aseo:     { code: 'AMIU', label: 'Servicio integral de aseo',  template: 'aseo' },
    asesoria: { code: 'AMBC', label: 'Asesorías y consultorías',   template: 'aseo' }
  };
  const ORDER = ['plagas', 'aseo', 'asesoria'];
  const pending = new Map(); // "tipo:id" → promesa en curso (evita pedir dos números para la misma cotización)

  function isLine(line) { return Object.prototype.hasOwnProperty.call(LINES, line); }

  // Línea de la cotización: la elegida; si no hay, se deduce de los servicios
  function lineOf(entity) {
    const q = (entity && entity.quoteData) || {};
    if (isLine(q.line)) return q.line;
    const text = Utils.normalize([
      ...Utils.servicesOf(entity || {}),
      ...(Array.isArray(q.items) ? q.items.map(i => i.desc || '') : [])
    ].join(' '));
    if (/asesor|consultor/.test(text)) return 'asesoria';
    if (/plaga|fumig|roedor|desratiz|insect|mip\b/.test(text)) return 'plagas';
    if (/aseo|limpieza/.test(text)) return 'aseo';
    if (q.pdfTemplate === 'aseo') return 'aseo';
    return 'plagas';
  }

  /** "COT - 0010 - AMIU" o '' si la cotización aún no tiene número */
  function code(entity) {
    const q = entity && entity.quoteData;
    const n = q && Number(q.number);
    if (!n) return '';
    return `COT - ${String(n).padStart(4, '0')} - ${LINES[lineOf(entity)].code}`;
  }

  // Siguiente número del contador global (transacción en la nube)
  async function nextNumber() {
    const db = CloudSync.firestore();
    const ref = db.collection('config').doc('counters');
    return db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      const current = snap.exists ? Number(snap.data().quotes) || 0 : 0;
      const next = current + 1;
      tx.set(ref, { quotes: next, updatedAt: Utils.nowISO() }, { merge: true });
      return next;
    });
  }

  /**
   * Asigna el consecutivo a la cotización si aún no tiene. Devuelve el código ('' si no se pudo).
   * Solo administración y gerencia (las únicas que crean cotizaciones).
   */
  async function ensure(entityType, entityId) {
    const model = CrmService.modelFor(entityType);
    const e = model && model.get(entityId);
    if (!e || !e.quoteData) return '';
    if (e.quoteData.number) return code(e);
    if (!Session.is('admin', 'gerente') || entityType === 'finished-client') return '';
    const key = `${entityType}:${entityId}`;
    if (!pending.has(key)) {
      pending.set(key, (async () => {
        try {
          const number = await nextNumber();
          const fresh = model.get(entityId); // la cotización pudo cambiar mientras tanto
          if (!fresh || !fresh.quoteData) return '';
          if (fresh.quoteData.number) return code(fresh);
          model.update(entityId, { quoteData: { ...fresh.quoteData, number, line: lineOf(fresh), numberedAt: Utils.nowISO() } });
          return code(model.get(entityId));
        } finally {
          pending.delete(key);
        }
      })());
    }
    return pending.get(key);
  }

  return { LINES, ORDER, isLine, lineOf, code, ensure };
})();
