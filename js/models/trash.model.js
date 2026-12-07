/**
 * MODELO · PAPELERA (registros eliminados recuperables)
 * Campos: id, originalId, originalType ('prospect'|'client'|'finished-client'),
 * originalTypeLabel, company, contactPerson, phone, service, deletedAt, entityData
 */
const TrashModel = new Collection({
  name: 'trash',
  cloud: 'trash',
  storageKey: AppConfig.storagePrefix + 'trash',
  seed: [],
  seedWhenEmpty: false,
  sort: (a, b) => String(b.deletedAt || '').localeCompare(String(a.deletedAt || ''))
});

TrashModel.TYPE_LABELS = {
  prospect: 'Prospecto',
  client: 'Cliente activo',
  'finished-client': 'Cliente finalizado'
};
