/**
 * MODELO · ÓRDENES DE SERVICIO (asignaciones de visitas a técnicos)
 * Las crea la gerencia al asignar una visita; el técnico las ejecuta.
 * NO contiene precios ni valores: es lo único que el técnico lee del cliente.
 *
 * Campos: id, clientId, appointmentId, technicianId, technicianName,
 * company, contactPerson, phone, address, services[], meetingType,
 * date (YYYY-MM-DD), start ("08:00"), end ("10:00"), durationMin, instructions,
 * tasks [{ id, text, done, note }], status ('asignada'|'en_progreso'|'completada'|'cancelada'),
 * startedAt (hora de entrada), completedAt (hora de salida), observations, evidenceCount,
 * activity (registro de actividades y productos, ver js/services/activity-log.js),
 * signatures { technician:{name,dataUrl,at}, client:{name,idNumber,dataUrl,at} },
 * reconciled (la gerencia ya actualizó la agenda y el cliente), createdBy, createdAt, updatedAt
 */
const WorkOrderModel = new Collection({
  name: 'workOrders',
  cloud: 'work_orders',
  storageKey: AppConfig.storagePrefix + 'work_orders',
  seed: [],
  seedWhenEmpty: false,
  local: false,
  // El técnico solo puede leer sus propias órdenes (las reglas exigen el filtro)
  query: () => (Session.is('tecnico') ? ['technicianId', '==', Session.uid()] : null),
  sort: (a, b) => {
    const d = String(a.date || '9999').localeCompare(String(b.date || '9999'));
    return d !== 0 ? d : String(a.start || '').localeCompare(String(b.start || ''));
  }
});

Object.assign(WorkOrderModel, {
  statusConfig(status) {
    return AppConfig.workOrderStatuses[status] || AppConfig.workOrderStatuses.asignada;
  },

  forTechnician(uid) {
    return this.filter(w => w.technicianId === uid);
  },

  forClient(clientId) {
    return this.filter(w => w.clientId === clientId || (w.entityType === 'client' && w.entityId === clientId));
  },

  open() {
    return this.filter(w => w.status === 'asignada' || w.status === 'en_progreso');
  },

  onDate(iso) {
    return this.filter(w => w.date === iso && w.status !== 'cancelada');
  },

  progress(wo) {
    const tasks = Array.isArray(wo && wo.tasks) ? wo.tasks : [];
    const done = tasks.filter(t => t.done).length;
    return { done, total: tasks.length, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
  },

  code(wo) {
    const digits = String(wo.id || '').replace(/[^0-9A-Z]/gi, '').slice(-6).toUpperCase();
    return `OS-${(wo.date || Utils.todayISO()).slice(0, 4)}-${digits}`;
  }
});

/**
 * EVIDENCIAS (fotos de la visita). Cada foto es un documento aparte en "wo_evidence"
 * (JPEG comprimido) para no superar el límite de 1 MB por documento de Firestore.
 * No se cargan en memoria de forma global: se consultan por orden de servicio.
 * Campos: id, workOrderId, technicianId, dataUrl, note, kind ('evidencia'|'hallazgo'), createdAt
 */
const EvidenceStore = {
  async list(wo) {
    if (!wo) return [];
    const where = [['workOrderId', '==', wo.id]];
    if (Session.is('tecnico')) where.push(['technicianId', '==', Session.uid()]);
    try {
      const docs = await CloudSync.query('wo_evidence', where);
      return docs.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    } catch (err) {
      console.error('No se pudieron cargar las evidencias:', err);
      return [];
    }
  },

  async add(wo, { dataUrl, note = '', kind = 'evidencia' }) {
    const record = {
      id: Utils.uid('EV'),
      workOrderId: wo.id,
      technicianId: wo.technicianId,
      dataUrl,
      note: String(note || '').slice(0, 500),
      kind,
      createdAt: Utils.nowISO()
    };
    await CloudSync.save('wo_evidence', record.id, record);
    return record;
  },

  remove(id) {
    return CloudSync.remove('wo_evidence', id);
  }
};
