/**
 * MODELO · CLIENTES FINALIZADOS (histórico de servicios culminados)
 */
const FinishedClientModel = new Collection({
  name: 'finishedClients',
  cloud: 'finished_clients',
  storageKey: AppConfig.storagePrefix + 'finished_clients',
  seed: DEMO_DATA ? SeedData.finishedClients : [], // datos de ejemplo solo con emuladores
  seedWhenEmpty: false,
  sort: (a, b) => String(b.finishedAt || b.createdAt || '').localeCompare(String(a.finishedAt || a.createdAt || ''))
});

Object.assign(FinishedClientModel, {
  totalValue() {
    return this.items.reduce((sum, c) => sum + Utils.parseMoney(c.contractedValue), 0);
  }
});
