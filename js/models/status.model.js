/**
 * MODELO · ESTADOS DEL EMBUDO COMERCIAL (configurables por el usuario)
 * Campos: id, name, color, order
 */
const StatusModel = new Collection({
  name: 'statuses',
  cloud: 'prospect_statuses',
  storageKey: AppConfig.storagePrefix + 'prospect_statuses',
  seed: SeedData.statuses.map((s, i) => ({ ...s, order: i })),
  ignoreEmptySnapshot: true,
  sort: (a, b) => (a.order ?? 999) - (b.order ?? 999)
});

Object.assign(StatusModel, {
  firstId() {
    return this.items[0] ? this.items[0].id : 'sin_contacto';
  },

  config(statusId) {
    const st = this.get(statusId);
    const colorKey = st && AppConfig.statusColors[st.color] ? st.color : 'gray';
    const color = AppConfig.statusColors[colorKey];
    return {
      id: statusId,
      name: st ? st.name : (statusId || 'Sin estado'),
      color: colorKey,
      badge: color.badge,
      dot: color.dot,
      hex: color.hex
    };
  },

  create(name, color) {
    let base = Utils.slugify(name) || `estado_${Date.now().toString(36)}`;
    let id = base;
    let n = 1;
    while (this.has(id)) id = `${base}_${n++}`;
    const order = this.items.reduce((max, s) => Math.max(max, s.order ?? 0), -1) + 1;
    return this.add({ id, name: name.trim(), color, order });
  }
});
