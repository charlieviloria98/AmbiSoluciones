/**
 * AMBISOLUCIONES CRM · REGLAS DE NEGOCIO ENTRE ENTIDADES
 * Operaciones que mueven información entre modelos: convertir prospecto en
 * cliente, finalizar servicio, reactivar, papelera y agenda de citas.
 * No toca el DOM: los controladores llaman estas funciones y muestran el resultado.
 */
const CrmService = (() => {
  const MODELS = {
    prospect: () => ProspectModel,
    client: () => ClientModel,
    'finished-client': () => FinishedClientModel
  };

  function modelFor(type) {
    const factory = MODELS[type];
    return factory ? factory() : null;
  }

  function findEntity(type, id) {
    const model = modelFor(type);
    return model ? model.get(id) : null;
  }

  // ---------------- Ciclo comercial ----------------
  /**
   * @param {string} prospectId
   * @param {{sites?: Array}} [extra]  sedes de la empresa registradas al convertir
   */
  function convertProspectToClient(prospectId, extra = {}) {
    const p = ProspectModel.get(prospectId);
    if (!p) return null;
    const services = Utils.servicesOf(p);
    const client = {
      ...Utils.clone(p),
      id: Utils.uid('C'),
      nit: p.nit || '',
      service: services.join(' • ') || p.service || 'Por definir',
      services,
      contractedValue: p.estimatedValue && p.estimatedValue !== 'Por definir' ? p.estimatedValue : '$ 0',
      operationalStatus: 'por_programar',
      address: p.address || '',
      lastServiceDate: 'Cotización aceptada · Coordinar visita técnica',
      notes: p.notes || 'Cliente proveniente del embudo comercial.',
      sites: Array.isArray(extra.sites) ? ClientSites.normalizeAll(extra.sites, p.sites) : (p.sites || []),
      convertedFrom: p.id,
      convertedAt: Utils.nowISO(),
      createdAt: Utils.nowISO()
    };
    delete client.status;
    delete client.nextAction;
    delete client.estimatedValue;

    ClientModel.add(client);
    ProspectModel.remove(prospectId);
    relinkAppointments('prospect', prospectId, 'client', client.id);
    return client;
  }

  function finishClient(clientId) {
    const c = ClientModel.get(clientId);
    if (!c) return null;
    const finished = {
      ...Utils.clone(c),
      finishedAt: Utils.nowISO(),
      completionDate: `Finalizado el ${new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}`,
      notes: c.notes || 'Servicio ejecutado y finalizado a conformidad.'
    };
    FinishedClientModel.add(finished);
    ClientModel.remove(clientId);
    cancelOpenWorkOrders(w => w.entityType === 'client' && w.entityId === clientId, 'Servicio finalizado');
    AppointmentModel.removeWhere(a => a.entityType === 'client' && a.entityId === clientId);
    return finished;
  }

  function reactivateAsProspect(finishedId) {
    const fc = FinishedClientModel.get(finishedId);
    if (!fc) return null;
    const prospect = ProspectModel.create({
      company: fc.company,
      contactPerson: fc.contactPerson,
      phone: fc.phone,
      email: fc.email || '',
      nit: fc.nit || '',
      address: fc.address || '',
      service: fc.service,
      services: Utils.servicesOf(fc),
      nextAction: 'Cliente recurrente: preparar nueva propuesta',
      estimatedValue: fc.contractedValue || 'Por definir',
      notes: `Cliente recurrente (${fc.completionDate || 'servicio anterior'}). Notas previas: ${fc.notes || 'ninguna'}`,
      appointmentsHistory: fc.appointmentsHistory || [],
      rut: fc.rut || null, // si vuelve a ser cliente, conserva su RUT
      sites: fc.sites || []
    });
    FinishedClientModel.remove(finishedId);
    return prospect;
  }

  // ---------------- Papelera ----------------
  function sendToTrash(type, id) {
    const model = modelFor(type);
    const entity = model && model.get(id);
    if (!entity) return null;
    const item = {
      id: Utils.uid('TR'),
      originalId: id,
      originalType: type,
      originalTypeLabel: TrashModel.TYPE_LABELS[type],
      company: entity.company,
      contactPerson: entity.contactPerson || '',
      phone: entity.phone || '',
      email: entity.email || '',
      service: Utils.servicesOf(entity).join(' • ') || entity.service || '',
      deletedAt: Utils.nowISO(),
      entityData: Utils.clone(entity)
    };
    TrashModel.add(item);
    deletePermanently(type, id);
    return item;
  }

  function deletePermanently(type, id) {
    const model = modelFor(type);
    if (!model) return null;
    const removed = model.remove(id);
    if (removed) ClientDocs.purge(removed);
    const entityType = type === 'finished-client' ? null : type;
    if (entityType) {
      cancelOpenWorkOrders(w => w.entityType === entityType && w.entityId === id, 'Registro eliminado');
      AppointmentModel.removeWhere(a => a.entityType === entityType && a.entityId === id);
    }
    return removed;
  }

  function restoreFromTrash(trashId) {
    const item = TrashModel.get(trashId);
    if (!item) return null;
    const model = modelFor(item.originalType);
    if (!model) return null;
    const data = Utils.clone(item.entityData);
    if (model.has(data.id)) data.id = Utils.uid(item.originalType === 'prospect' ? 'P' : item.originalType === 'client' ? 'C' : 'FC');
    model.add(data);
    TrashModel.remove(trashId);
    return { item, restored: data };
  }

  // ---------------- Agenda ----------------
  function relinkAppointments(fromType, fromId, toType, toId) {
    AppointmentModel.filter(a => a.entityType === fromType && a.entityId === fromId).forEach(a => {
      AppointmentModel.update(a.id, { entityType: toType, entityId: toId });
    });
    WorkOrderModel.filter(w => w.entityType === fromType && w.entityId === fromId).forEach(w => {
      WorkOrderModel.update(w.id, { entityType: toType, entityId: toId, clientId: toType === 'client' ? toId : '' });
    });
  }

  // Cancela las órdenes de servicio abiertas que cumplan la condición (no toca las completadas)
  function cancelOpenWorkOrders(predicate, reason) {
    WorkOrderModel.filter(w => predicate(w) && (w.status === 'asignada' || w.status === 'en_progreso')).forEach(w => {
      WorkOrderModel.update(w.id, { status: 'cancelada', cancelReason: reason || 'Cancelada', cancelledAt: Utils.nowISO() });
    });
  }

  /**
   * Agenda una cita para un prospecto o cliente: la registra en la agenda
   * global y en el histórico de la entidad.
   * @param {'prospect'|'client'} entityType
   * @param {string} entityId
   * @param {{date:string, time:string, meetingType:string, objective?:string,
   *          technicianId?:string, durationMin?:number, site?:object}} data
   *   site: sede de la visita { name, address, phone, contact } (si falta, los datos de la empresa).
   *   technicianId/durationMin: el espacio queda ocupado en el calendario del técnico.
   */
  function scheduleAppointment(entityType, entityId, data) {
    const model = modelFor(entityType);
    const entity = model && model.get(entityId);
    if (!entity || !data.date) return null;

    const id = Utils.uid('APT');
    const time = Utils.formatTime12h(data.time || '09:00');
    const meetingType = data.meetingType || 'Cita programada';
    const objective = (data.objective || '').trim();

    const durationMin = Number(data.durationMin) || Availability.DEFAULT_DURATION;
    const startMin = Availability.toMinutes(time);
    const end = startMin === null ? '' : Availability.fromMinutes(Math.min(startMin + durationMin, 24 * 60 - 1));
    const technicianId = data.technicianId || '';
    const technicianName = technicianId ? UserModel.nameOf(technicianId) : '';

    const site = data.site && !ClientSites.isEmpty(data.site) ? ClientSites.clean(data.site) : null;

    const history = Array.isArray(entity.appointmentsHistory) ? entity.appointmentsHistory : [];
    history.unshift({ id, date: data.date, time, meetingType, objective, technicianName, siteName: site ? site.name : '', attended: false, createdAt: Utils.nowISO() });
    entity.appointmentsHistory = history;

    const summary = `${meetingType}${site && site.name ? ' · ' + site.name : ''} · ${Utils.formatDateLong(data.date)}, ${time}`;
    if (entityType === 'client') entity.lastServiceDate = summary;
    else entity.nextAction = summary;
    model.save(entity);

    return AppointmentModel.add({
      id,
      entityType,
      entityId: entity.id,
      company: entity.company,
      contactPerson: (site && site.contact) || entity.contactPerson || '',
      phone: (site && site.phone) || entity.phone || '',
      site,
      date: data.date,
      time,
      meetingType,
      objective: objective || `${meetingType} con ${entity.company}`,
      service: Utils.servicesOf(entity).join(' • ') || entity.service || '',
      address: (site && site.address) || entity.address || '',
      technicianId,
      technicianName,
      ownerId: data.ownerId || Session.uid() || '',
      ownerName: data.ownerName || (Session.current() || {}).name || '',
      durationMin,
      end
    });
  }

  // Histórico de citas de una entidad (incluye citas de agenda aún no registradas en el histórico)
  function appointmentHistory(entityType, entity) {
    if (!entity) return [];
    const history = Array.isArray(entity.appointmentsHistory) ? [...entity.appointmentsHistory] : [];
    const seen = new Set(history.map(h => h.id));
    AppointmentModel.forEntity(entityType, entity.id).forEach(a => {
      if (!seen.has(a.id)) {
        history.push({ id: a.id, date: a.date, time: a.time, meetingType: a.meetingType, objective: a.objective || '', attended: false });
      }
    });
    return history.sort((a, b) => {
      if (!!a.attended !== !!b.attended) return a.attended ? 1 : -1;
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
  }

  function markAttended(aptId, entityType, entityId) {
    const apt = AppointmentModel.get(aptId);
    const type = entityType || (apt && apt.entityType);
    const id = entityId || (apt && apt.entityId);
    const model = modelFor(type);
    const entity = model && model.get(id);

    if (entity) {
      const history = Array.isArray(entity.appointmentsHistory) ? entity.appointmentsHistory : [];
      let entry = history.find(h => h.id === aptId);
      if (!entry && apt) {
        entry = { id: apt.id, date: apt.date, time: apt.time, meetingType: apt.meetingType, objective: apt.objective || '' };
        history.unshift(entry);
      }
      if (entry) {
        entry.attended = true;
        entry.attendedAt = Utils.nowISO();
        entry.attendedDateFormatted = Utils.formatTimestamp(entry.attendedAt);
      }
      entity.appointmentsHistory = history;
      model.save(entity);
    }
    if (apt) AppointmentModel.remove(aptId);
    return apt || null;
  }

  function deleteAppointment(aptId, entityType, entityId) {
    cancelOpenWorkOrders(w => w.appointmentId === aptId, 'Cita eliminada de la agenda');
    const model = modelFor(entityType);
    const entity = model && model.get(entityId);
    if (entity && Array.isArray(entity.appointmentsHistory)) {
      entity.appointmentsHistory = entity.appointmentsHistory.filter(h => h.id !== aptId);
      model.save(entity);
    }
    AppointmentModel.remove(aptId);
  }

  // ---------------- Estados ----------------
  function deleteStatus(statusId) {
    const fallback = StatusModel.all().find(s => s.id !== statusId);
    if (!fallback) return null;
    ProspectModel.byStatus(statusId).forEach(p => ProspectModel.update(p.id, { status: fallback.id }));
    StatusModel.remove(statusId);
    return fallback;
  }

  // ---------------- Estadísticas para el dashboard ----------------
  function stats() {
    const prospects = ProspectModel.all();
    const clients = ClientModel.all();
    const finished = FinishedClientModel.all();
    const totalOpps = prospects.length + clients.length + finished.length;
    return {
      prospects: prospects.length,
      clients: clients.length,
      finished: finished.length,
      pipelineValue: ProspectModel.pipelineValue(),
      contractedValue: ClientModel.contractedValue(),
      finishedValue: FinishedClientModel.totalValue(),
      quotedCount: prospects.filter(p => p.quoteData).length,
      conversionRate: totalOpps ? Math.round(((clients.length + finished.length) / totalOpps) * 100) : 0,
      appointmentsToday: AppointmentModel.today().length,
      appointmentsOverdue: AppointmentModel.overdue().length,
      appointmentsTotal: AppointmentModel.count()
    };
  }

  // Frecuencia de cada servicio del catálogo en prospectos, clientes y finalizados
  function serviceDemand() {
    const demand = new Map(ServiceModel.all().map(s => [s.title, 0]));
    const register = list => list.forEach(item => {
      const tokens = Utils.servicesOf(item).flatMap(t => String(t).split(/[•&+,]/)).map(t => t.trim()).filter(Boolean);
      const hit = new Set();
      tokens.forEach(t => {
        const svc = ServiceModel.resolve(t);
        if (svc) hit.add(svc.title);
      });
      hit.forEach(title => demand.set(title, (demand.get(title) || 0) + 1));
    });
    register(ProspectModel.all());
    register(ClientModel.all());
    register(FinishedClientModel.all());
    return [...demand.entries()].map(([title, count]) => ({ title, count })).sort((a, b) => b.count - a.count);
  }

  return {
    modelFor, findEntity,
    convertProspectToClient, finishClient, reactivateAsProspect,
    sendToTrash, deletePermanently, restoreFromTrash,
    scheduleAppointment, appointmentHistory, markAttended, deleteAppointment, cancelOpenWorkOrders,
    deleteStatus, stats, serviceDemand
  };
})();
