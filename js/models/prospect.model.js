/**
 * MODELO · PROSPECTOS (pre-venta)
 * Campos: id, company, contactPerson, phone, email, service, services[], status,
 * nextAction, estimatedValue, notes, quoteData?, appointmentsHistory[]?, createdAt, updatedAt
 */
const ProspectModel = new Collection({
  name: 'prospects',
  cloud: 'prospects',
  storageKey: AppConfig.storagePrefix + 'prospects',
  seed: DEMO_DATA ? SeedData.prospects : [], // datos de ejemplo solo con emuladores
  ignoreEmptySnapshot: true,
  sort: Collection.newestFirst
});

Object.assign(ProspectModel, {
  create(data) {
    return this.add({
      id: Utils.uid('P'),
      company: '',
      contactPerson: '',
      phone: '',
      email: '',
      service: 'Por definir',
      services: [],
      status: StatusModel.firstId(),
      nextAction: 'Primer contacto pendiente',
      estimatedValue: 'Por definir',
      notes: '',
      ...data
    });
  },

  byStatus(statusId) {
    return this.filter(p => p.status === statusId);
  },

  // Valor del pipeline en pesos (suma de valores estimados)
  pipelineValue(list = this.items) {
    return list.reduce((sum, p) => sum + Utils.parseMoney(p.estimatedValue), 0);
  }
});
