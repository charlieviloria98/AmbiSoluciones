/**
 * MODELO · CLIENTES ACTIVOS (post-venta)
 * Campos: id, company, nit, contactPerson, phone, email, service, services[],
 * contractedValue, operationalStatus, address, lastServiceDate, notes, quoteData?, appointmentsHistory[]?
 */
const ClientModel = new Collection({
  name: 'clients',
  cloud: 'clients',
  storageKey: AppConfig.storagePrefix + 'clients',
  seed: DEMO_DATA ? SeedData.clients : [], // datos de ejemplo solo con emuladores
  ignoreEmptySnapshot: true,
  sort: Collection.newestFirst
});

Object.assign(ClientModel, {
  statusConfig(statusId) {
    const st = AppConfig.clientStatuses.find(s => s.id === statusId) || AppConfig.clientStatuses[0];
    const color = AppConfig.statusColors[st.color] || AppConfig.statusColors.gray;
    return { ...st, badge: color.badge, dot: color.dot, hex: color.hex };
  },

  byStatus(statusId) {
    return this.filter(c => c.operationalStatus === statusId);
  },

  contractedValue(list = this.items) {
    return list.reduce((sum, c) => sum + Utils.parseMoney(c.contractedValue), 0);
  }
});
