/**
 * MODELO · USUARIOS DEL SISTEMA (perfil y rol; la cuenta vive en Firebase Authentication)
 * Campos: id (= uid), uid, name, email, phone, role ('admin'|'gerente'|'contador'|'tecnico'),
 * active, color (técnicos: color en el calendario), availability { days[], start, end },
 * createdAt, updatedAt
 * No se guarda copia en localStorage (local: false); Firestore la mantiene en su caché.
 */
const UserModel = new Collection({
  name: 'users',
  cloud: 'users',
  storageKey: AppConfig.storagePrefix + 'users',
  seed: [],
  seedWhenEmpty: false,
  local: false,
  // El técnico solo puede leer su propio perfil (las reglas no le muestran correos ni teléfonos del equipo)
  query: () => (Session.is('tecnico') ? ['id', '==', Session.uid()] : null),
  sort: (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'es')
});

Object.assign(UserModel, {
  activeUsers() {
    return this.filter(u => u.active === true);
  },

  technicians({ includeInactive = false } = {}) {
    return this.filter(u => u.role === 'tecnico' && (includeInactive || u.active === true));
  },

  byRole(role) {
    return this.filter(u => u.role === role);
  },

  nameOf(uid) {
    const u = this.get(uid);
    return u ? u.name : 'Sin asignar';
  },

  // Color del técnico en el calendario (gris si no tiene técnico)
  colorOf(uid) {
    const u = uid ? this.get(uid) : null;
    if (u && u.color) return u.color;
    if (!uid) return '#9CA3AF';
    const palette = AppConfig.technicianColors;
    return palette[Utils.toneFor(uid) % palette.length];
  },

  availabilityOf(uid) {
    const u = this.get(uid);
    return Availability.normalize(u && u.availability);
  },

  // Siguiente color libre de la paleta para un técnico nuevo
  nextColor() {
    const used = new Set(this.technicians({ includeInactive: true }).map(t => t.color));
    return AppConfig.technicianColors.find(c => !used.has(c)) || AppConfig.technicianColors[this.count() % AppConfig.technicianColors.length];
  }
});
