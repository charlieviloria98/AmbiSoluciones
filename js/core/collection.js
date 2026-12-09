/**
 * AMBISOLUCIONES CRM · MODELO BASE (COLECCIÓN)
 * Cada entidad (prospectos, clientes, citas…) es una Collection que:
 *  - mantiene su estado en memoria,
 *  - lo persiste en localStorage (caché local / modo offline),
 *  - lo sincroniza con su colección de Firestore,
 *  - y avisa los cambios con el evento "<nombre>:changed" (agrupados por microtarea).
 */
class Collection {
  /**
   * @param {object} opts
   * @param {string} opts.name        nombre lógico (para eventos), ej. 'prospects'
   * @param {string} opts.cloud       colección en Firestore, ej. 'finished_clients'
   * @param {string} opts.storageKey  clave en localStorage
   * @param {Array}  opts.seed        datos iniciales si no hay nada guardado
   * @param {boolean} opts.seedWhenEmpty usar la semilla si lo guardado es un arreglo vacío
   * @param {boolean} opts.ignoreEmptySnapshot ignorar instantáneas vacías de la nube
   * @param {Function} opts.sort      orden de los elementos
   * @param {Function} opts.migrate   normaliza cada elemento al cargar
   * @param {boolean} opts.local      false = no guardar copia en localStorage (datos sensibles o pesados;
   *                                  Firestore ya mantiene su propia caché sin conexión)
   * @param {Function} opts.query     () => [campo, operador, valor] para escuchar solo una parte de la colección
   */
  constructor(opts) {
    this.name = opts.name;
    this.cloud = opts.cloud;
    this.storageKey = opts.storageKey;
    this.seed = opts.seed || [];
    this.seedWhenEmpty = opts.seedWhenEmpty !== false;
    this.ignoreEmptySnapshot = !!opts.ignoreEmptySnapshot;
    this.sortFn = opts.sort || null;
    this.migrate = opts.migrate || (x => x);
    this.local = opts.local !== false;
    this.query = opts.query || null;
    this.items = this._sort(this._load().map(this.migrate));
    this._emitQueued = false;
  }

  // ---------------- Persistencia local ----------------
  _load() {
    if (!this.local) return Utils.clone(this.seed);
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && (parsed.length > 0 || !this.seedWhenEmpty)) return parsed;
      }
    } catch (err) {
      console.error(`No se pudo leer ${this.storageKey}:`, err);
    }
    return Utils.clone(this.seed);
  }

  persistLocal() {
    if (!this.local) return;
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.items));
    } catch (err) {
      console.error(`No se pudo guardar ${this.storageKey}:`, err);
    }
  }

  _sort(list) {
    return this.sortFn ? [...list].sort(this.sortFn) : list;
  }

  // ---------------- Eventos ----------------
  emitChange() {
    if (this._emitQueued) return;
    this._emitQueued = true;
    queueMicrotask(() => {
      this._emitQueued = false;
      EventBus.emit(`${this.name}:changed`, this.items);
      EventBus.emit('data:changed', this.name);
    });
  }

  // ---------------- Lectura ----------------
  all() { return this.items; }
  count(predicate) { return predicate ? this.items.filter(predicate).length : this.items.length; }
  get(id) { return this.items.find(item => item.id === id) || null; }
  has(id) { return this.items.some(item => item.id === id); }
  filter(predicate) { return this.items.filter(predicate); }
  find(predicate) { return this.items.find(predicate) || null; }

  // ---------------- Escritura (local + nube) ----------------
  add(item) {
    const record = { createdAt: Utils.nowISO(), ...item };
    this.items = this._sort([record, ...this.items.filter(x => x.id !== record.id)]);
    this._commit(record);
    return record;
  }

  // Aplica cambios a un registro existente
  update(id, patch) {
    const record = this.get(id);
    if (!record) return null;
    Object.assign(record, patch, { updatedAt: Utils.nowISO() });
    this.items = this._sort(this.items);
    this._commit(record);
    return record;
  }

  // Guarda un registro ya modificado en memoria (o lo inserta si no existe)
  save(record) {
    if (!record || !record.id) return null;
    record.updatedAt = Utils.nowISO();
    if (!this.has(record.id)) return this.add(record);
    const idx = this.items.findIndex(x => x.id === record.id);
    this.items[idx] = record;
    this.items = this._sort(this.items);
    this._commit(record);
    return record;
  }

  remove(id) {
    const record = this.get(id);
    if (!record) return null;
    this.items = this.items.filter(x => x.id !== id);
    this.persistLocal();
    CloudSync.remove(this.cloud, id);
    this.emitChange();
    return record;
  }

  removeWhere(predicate) {
    const removed = this.items.filter(predicate);
    removed.forEach(r => this.remove(r.id));
    return removed;
  }

  clear() {
    const ids = this.items.map(x => x.id);
    this.items = [];
    this.persistLocal();
    ids.forEach(id => CloudSync.remove(this.cloud, id));
    this.emitChange();
  }

  _commit(record) {
    this.persistLocal();
    CloudSync.save(this.cloud, record.id, record);
    this.emitChange();
  }

  // ---------------- Nube ----------------
  // Reemplaza el estado con lo que llega de Firestore (sin volver a escribir en la nube)
  replaceFromCloud(docs) {
    this.items = this._sort(docs.map(this.migrate));
    this.persistLocal();
    this.emitChange();
  }

  seedCloud() {
    return CloudSync.seedIfEmpty(this.cloud, this.seed);
  }

  listenCloud() {
    return CloudSync.listen(this.cloud, docs => this.replaceFromCloud(docs), {
      ignoreEmpty: this.ignoreEmptySnapshot,
      where: this.query ? this.query() : null
    });
  }
}

// Orden: más recientes primero (usa createdAt; los registros antiguos sin fecha van al final en su orden)
Collection.newestFirst = (a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
