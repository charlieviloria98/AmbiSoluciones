/**
 * MODELO · AGENDA (citas pendientes de prospectos y clientes)
 * Campos: id, entityType ('prospect'|'client'), entityId, company, contactPerson, phone,
 * date (YYYY-MM-DD), time ("09:00 AM"), meetingType, objective, service, address
 * Al marcarse como atendida, la cita sale de aquí y queda en el histórico de la entidad.
 */
const AppointmentModel = new Collection({
  name: 'appointments',
  cloud: 'appointments',
  storageKey: AppConfig.storagePrefix + 'appointments',
  seed: DEMO_DATA ? SeedData.appointments : [], // datos de ejemplo solo con emuladores
  seedWhenEmpty: false,
  sort: (a, b) => {
    const d = String(a.date || '9999').localeCompare(String(b.date || '9999'));
    return d !== 0 ? d : Utils.to24h(a.time).localeCompare(Utils.to24h(b.time));
  }
});

Object.assign(AppointmentModel, {
  forEntity(entityType, entityId) {
    return this.filter(a => a.entityType === entityType && a.entityId === entityId);
  },
  today() {
    const t = Utils.todayISO();
    return this.filter(a => a.date === t);
  },
  overdue() {
    const t = Utils.todayISO();
    return this.filter(a => a.date && a.date < t);
  },
  upcoming(limit = 5) {
    const t = Utils.todayISO();
    return this.filter(a => !a.date || a.date >= t).slice(0, limit);
  }
});
