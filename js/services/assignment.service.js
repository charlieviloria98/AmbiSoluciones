/**
 * AMBISOLUCIONES CRM · ASIGNACIÓN DE VISITAS A TÉCNICOS
 * La gerencia asigna una visita: se agenda la cita (el espacio queda ocupado en el
 * calendario del técnico) y se crea la orden de servicio con las tareas a ejecutar.
 * Cuando el técnico completa la orden, la gerencia sincroniza agenda y cliente.
 * No toca el DOM.
 */
const AssignmentService = (() => {
  function newTask(text) {
    return { id: Utils.uid('T'), text: String(text || '').trim(), done: false, note: '' };
  }

  /**
   * Crea la visita (cita + orden de servicio).
   * @param {object} data
   * @param {'client'|'prospect'} data.entityType
   * @param {string} data.entityId
   * @param {string} data.technicianId
   * @param {string} data.date        YYYY-MM-DD
   * @param {string} data.start       HH:MM (24 h)
   * @param {number} data.durationMin
   * @param {string} [data.meetingType]
   * @param {string} [data.instructions]
   * @param {object} [data.site]      sede de la visita { name, address, phone, contact }
   * @param {string[]} data.tasks     textos de las tareas a realizar
   * @param {string[]} [data.ppe]     EPP y requisitos de ingreso
   * @param {string} [data.supplies]  insumos y equipos a llevar
   * @returns {{appointment:object, workOrder:object}|null}
   */
  function createVisit(data) {
    const model = CrmService.modelFor(data.entityType);
    const entity = model && model.get(data.entityId);
    const tech = UserModel.get(data.technicianId);
    if (!entity || !tech || !data.date || !data.start) return null;

    const durationMin = Number(data.durationMin) || Availability.DEFAULT_DURATION;
    const meetingType = data.meetingType || (data.entityType === 'client' ? AppConfig.meetingTypes.client[0] : AppConfig.meetingTypes.prospect[0]);
    const instructions = String(data.instructions || '').trim();
    const site = data.site && !ClientSites.isEmpty(data.site) ? ClientSites.clean(data.site) : null;

    const appointment = CrmService.scheduleAppointment(data.entityType, data.entityId, {
      date: data.date,
      time: data.start,
      meetingType,
      objective: instructions || `${meetingType} · Técnico: ${tech.name}`,
      technicianId: tech.id,
      durationMin,
      site
    });
    if (!appointment) return null;

    const startMin = Availability.toMinutes(data.start);
    const workOrder = WorkOrderModel.add({
      id: Utils.uid('OS'),
      entityType: data.entityType,
      entityId: entity.id,
      clientId: data.entityType === 'client' ? entity.id : '',
      appointmentId: appointment.id,
      technicianId: tech.id,
      technicianName: tech.name,
      // Solo datos operativos: el técnico no ve precios, cotizaciones ni valores
      company: entity.company,
      // Datos de la sede a la que va el técnico (si no se indicó, los de la empresa)
      site,
      contactPerson: (site && site.contact) || entity.contactPerson || '',
      phone: (site && site.phone) || entity.phone || '',
      address: (site && site.address) || entity.address || '',
      services: Utils.servicesOf(entity),
      meetingType,
      date: data.date,
      start: Availability.fromMinutes(startMin),
      end: Availability.fromMinutes(Math.min(startMin + durationMin, 24 * 60 - 1)),
      durationMin,
      instructions,
      siteNotes: String(entity.notes || '').slice(0, 2000),
      tasks: (data.tasks || []).map(newTask).filter(t => t.text),
      ppe: (data.ppe || []).map(p => String(p).slice(0, 80)).slice(0, 20),
      supplies: String(data.supplies || '').trim().slice(0, 1500),
      status: 'asignada',
      observations: '',
      evidenceCount: 0,
      signatures: {},
      reconciled: false,
      createdBy: Session.uid(),
      createdByName: (Session.current() || {}).name || ''
    });

    if (data.entityType === 'client' && entity.operationalStatus === 'por_programar') {
      model.update(entity.id, { operationalStatus: 'en_ejecucion' });
    }
    return { appointment, workOrder };
  }

  // Cambia técnico, fecha u hora de una orden abierta (y su cita)
  function reschedule(woId, { technicianId, date, start, durationMin }) {
    const wo = WorkOrderModel.get(woId);
    const tech = UserModel.get(technicianId);
    if (!wo || !tech) return null;
    const dur = Number(durationMin) || wo.durationMin || Availability.DEFAULT_DURATION;
    const startMin = Availability.toMinutes(start);
    const end = Availability.fromMinutes(Math.min(startMin + dur, 24 * 60 - 1));
    const patch = { technicianId: tech.id, technicianName: tech.name, date, start: Availability.fromMinutes(startMin), end, durationMin: dur };
    WorkOrderModel.update(woId, patch);
    if (wo.appointmentId && AppointmentModel.has(wo.appointmentId)) {
      AppointmentModel.update(wo.appointmentId, { technicianId: tech.id, technicianName: tech.name, date, time: Utils.formatTime12h(patch.start), end, durationMin: dur });
    }
    return WorkOrderModel.get(woId);
  }

  function updateTasks(woId, texts, instructions) {
    const wo = WorkOrderModel.get(woId);
    if (!wo) return null;
    const previous = new Map((wo.tasks || []).map(t => [Utils.normalize(t.text), t]));
    const tasks = texts.map(text => previous.get(Utils.normalize(text)) || newTask(text)).filter(t => t.text);
    return WorkOrderModel.update(woId, { tasks, instructions: String(instructions || '').trim() });
  }

  function cancel(woId, reason = 'Cancelada por la gerencia') {
    const wo = WorkOrderModel.get(woId);
    if (!wo || wo.status === 'completada') return null;
    WorkOrderModel.update(woId, { status: 'cancelada', cancelReason: reason, cancelledAt: Utils.nowISO() });
    if (wo.appointmentId && AppointmentModel.has(wo.appointmentId)) {
      CrmService.deleteAppointment(wo.appointmentId, wo.entityType, wo.entityId);
    }
    return wo;
  }

  // Orden abierta (asignada o en curso) ligada a una cita de la agenda
  function openOrderForAppointment(aptId) {
    return WorkOrderModel.find(w => w.appointmentId === aptId && (w.status === 'asignada' || w.status === 'en_progreso')) || null;
  }

  /**
   * Antes de marcar como atendida una cita que tiene orden de servicio abierta:
   * pide confirmación y, si se acepta, cierra la orden para que el técnico no la siga viendo pendiente.
   * @returns {Promise<boolean>} true si se puede continuar
   */
  async function confirmAttended(aptId) {
    const wo = openOrderForAppointment(aptId);
    if (!wo) return true;
    const ok = await UI.confirm({
      title: 'La visita tiene una orden de servicio abierta',
      message: `La orden <strong>${esc(WorkOrderModel.code(wo))}</strong> está asignada a <strong>${esc(wo.technicianName)}</strong> (${esc(WorkOrderModel.statusConfig(wo.status).label.toLowerCase())}). Lo normal es que el técnico la complete y el cliente firme el acta.<br><br>Si la marcas como atendida aquí, la orden se cerrará sin acta firmada.`,
      icon: 'clipboard-x',
      tone: 'amber',
      actions: [{ value: 'ok', label: 'Marcar atendida y cerrar la orden', variant: 'primary' }]
    });
    if (!ok) return false;
    WorkOrderModel.update(wo.id, { status: 'cancelada', cancelReason: 'Visita marcada como atendida por la gerencia (sin acta)', cancelledAt: Utils.nowISO() });
    return true;
  }

  /**
   * Órdenes completadas por el técnico y aún no procesadas: marca la cita como atendida
   * en el histórico y, si el cliente no tiene más visitas abiertas, lo pasa a "Listo para facturar".
   * Es idempotente (marca la orden como reconciled).
   */
  let reconciling = false;
  function reconcileCompleted() {
    if (reconciling) return;
    reconciling = true;
    try {
      WorkOrderModel.filter(w => w.status === 'completada' && !w.reconciled).forEach(w => {
        if (w.appointmentId && AppointmentModel.has(w.appointmentId)) {
          CrmService.markAttended(w.appointmentId, w.entityType, w.entityId);
        }
        if (w.entityType === 'client') {
          const client = ClientModel.get(w.entityId);
          const stillOpen = WorkOrderModel.filter(o => o.entityType === 'client' && o.entityId === w.entityId && o.id !== w.id && (o.status === 'asignada' || o.status === 'en_progreso'));
          if (client && !stillOpen.length) {
            ClientModel.update(client.id, {
              operationalStatus: 'por_facturar',
              lastServiceDate: `Visita ejecutada el ${Utils.formatDateLong(w.date)} por ${w.technicianName}`
            });
          }
        }
        WorkOrderModel.update(w.id, { reconciled: true, reconciledAt: Utils.nowISO() });
      });
    } finally {
      reconciling = false;
    }
  }

  return { createVisit, reschedule, updateTasks, cancel, reconcileCompleted, newTask, openOrderForAppointment, confirmAttended };
})();
