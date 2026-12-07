/**
 * MODELO · CATÁLOGO DE SERVICIOS
 * Campos: id, title, category, price, theme, icon, includes, durability, materials, staff, schedule
 */
const ServiceModel = new Collection({
  name: 'services',
  cloud: 'services_catalog',
  storageKey: AppConfig.storagePrefix + 'services_catalog',
  seed: SeedData.services,
  ignoreEmptySnapshot: true
});

Object.assign(ServiceModel, {
  // Busca el servicio del catálogo que corresponde a un nombre libre
  resolve(name) {
    const n = Utils.normalize(name);
    if (!n) return null;
    const list = this.items;
    const exact = list.find(s => Utils.normalize(s.title) === n);
    if (exact) return exact;
    const rules = [
      [/plaga|fumiga|desinfec|roedor|insect|piretroide/, /plaga/],
      [/residuo|respel|basura|recolec/, /residuo/],
      [/ambiental|asesor|consultor|vertimiento|auditor/, /ambiental|asesor/],
      [/agua/, /agua/],
      [/aseo|limpieza/, /aseo|limpieza/]
    ];
    for (const [test, target] of rules) {
      if (test.test(n)) {
        const hit = list.find(s => target.test(Utils.normalize(s.title)));
        if (hit) return hit;
      }
    }
    return list.find(s => {
      const t = Utils.normalize(s.title);
      return t.includes(n) || n.includes(t);
    }) || null;
  }
});
