/**
 * MODELO · REUNIONES INTERNAS
 * Cualquier rol puede crear reuniones e invitar a otras personas del equipo.
 * Campos: id ('RN-…'), title, date (YYYY-MM-DD), start (HH:MM), end, durationMin,
 * location, notes, organizerId, organizerName, color (del organizador), participants [uid…] (incluye al organizador),
 * participantNames [nombre…], createdAt, updatedAt
 * Administración y gerencia leen todas; los demás solo las reuniones en las que participan
 * (las reglas de Firestore exigen esa consulta filtrada).
 */
const MeetingModel = new Collection({
  name: 'meetings',
  cloud: 'meetings',
  storageKey: AppConfig.storagePrefix + 'meetings',
  seed: [],
  seedWhenEmpty: false,
  local: false,
  query: () => (Session.is('admin', 'gerente') ? null : ['participants', 'array-contains', Session.uid()]),
  sort: (a, b) => `${a.date || ''} ${a.start || ''}`.localeCompare(`${b.date || ''} ${b.start || ''}`)
});

Object.assign(MeetingModel, {
  // Reuniones en las que participa una persona
  forUser(uid) {
    return this.filter(m => Array.isArray(m.participants) && m.participants.includes(uid));
  },

  onDate(iso) {
    return this.filter(m => m.date === iso);
  },

  // ¿Puede la sesión actual editar o eliminar esta reunión?
  canEdit(m) {
    return !!m && (Session.is('admin', 'gerente') || m.organizerId === Session.uid());
  },

  // Calcula la hora de fin a partir del inicio y la duración
  endOf(start, durationMin) {
    const s = Availability.toMinutes(start);
    return s === null ? '' : Availability.fromMinutes(Math.min(s + (Number(durationMin) || 60), 24 * 60 - 1));
  }
});
