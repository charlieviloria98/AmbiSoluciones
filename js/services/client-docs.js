/**
 * AMBISOLUCIONES CRM · DOCUMENTOS DEL CLIENTE (RUT)
 * El archivo (PDF o imagen) se guarda en la colección "client_files", un documento por archivo.
 * En el cliente solo queda la referencia, para que las listas no carguen el archivo:
 *   entity.rut = { fileId, name, type, size, uploadedAt, uploadedBy, uploadedByName }
 * Permisos (firestore.rules): administración y gerencia adjuntan, reemplazan y quitan;
 * el contador lo consulta para facturar; el técnico no tiene acceso.
 * No toca el DOM.
 */
const ClientDocs = (() => {
  const COLLECTION = 'client_files';
  const MAX_PDF_BYTES = 700 * 1024;   // un documento de Firestore admite ~1 MB (base64 aumenta ~33 %)
  const MAX_DATAURL = 990000;
  const PDF_RE = /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/;

  const KINDS = {
    rut: { label: 'RUT', long: 'Registro Único Tributario (RUT)', prefix: 'RUT' }
  };

  function canManage() {
    return Session.is('admin', 'gerente');
  }

  function canView() {
    return Session.is('admin', 'gerente', 'contador');
  }

  function meta(entity, kind = 'rut') {
    const m = entity && entity[kind];
    return m && m.fileId ? m : null;
  }

  function readAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
  }

  // Valida y convierte el archivo elegido: PDF tal cual; imágenes comprimidas a JPEG legible
  async function prepare(file) {
    if (!file) throw new Error('Selecciona un archivo.');
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    const isImage = /^image\/(png|jpe?g|webp)$/.test(file.type);
    if (!isPdf && !isImage) throw new Error('El RUT debe ser un PDF o una imagen (JPG, PNG o WEBP).');
    if (isPdf) {
      if (file.size > MAX_PDF_BYTES) {
        throw new Error(`El PDF pesa ${Utils.formatBytes(file.size)}; el máximo es ${Utils.formatBytes(MAX_PDF_BYTES)}. Descárgalo de nuevo desde la DIAN o comprímelo.`);
      }
      let dataUrl = await readAsDataURL(file);
      dataUrl = dataUrl.replace(/^data:[^;]*;base64,/, 'data:application/pdf;base64,');
      if (!PDF_RE.test(dataUrl)) throw new Error('El archivo PDF no es válido.');
      return { dataUrl, type: 'application/pdf', size: file.size };
    }
    // Imagen (foto o escaneo): 2000 px conserva legible el texto del RUT
    const dataUrl = await compressImage(file, 2000);
    return { dataUrl, type: 'image/jpeg', size: Math.round(dataUrl.length * 0.75) };
  }

  /**
   * Adjunta (o reemplaza) el documento de un cliente.
   * @returns {Promise<object>} la referencia guardada en el cliente
   */
  async function upload(entityType, entityId, file, kind = 'rut') {
    if (!canManage()) throw new Error('Solo administración y gerencia pueden adjuntar documentos.');
    const model = CrmService.modelFor(entityType);
    const entity = model && model.get(entityId);
    if (!entity) throw new Error('El cliente ya no existe.');
    const prepared = await prepare(file);
    if (prepared.dataUrl.length > MAX_DATAURL) throw new Error('El archivo es demasiado grande. Usa un PDF más liviano o una foto más pequeña.');

    const user = Session.current() || {};
    const fileId = Utils.uid(KINDS[kind].prefix);
    const baseName = String(file.name || `${KINDS[kind].label}.pdf`).slice(0, 180);
    const name = prepared.type === 'image/jpeg' ? baseName.replace(/\.(png|webp|jpe?g)$/i, '') + '.jpg' : baseName;
    const now = Utils.nowISO();
    const record = {
      id: fileId, kind, entityType, entityId, company: String(entity.company || '').slice(0, 200),
      name, type: prepared.type, size: prepared.size, dataUrl: prepared.dataUrl,
      uploadedBy: user.uid || '', uploadedByName: String(user.name || '').slice(0, 120), uploadedAt: now
    };
    // Se espera la confirmación: si la nube lo rechaza, el cliente no queda apuntando a un archivo inexistente
    await CloudSync.firestore().collection(COLLECTION).doc(fileId).set(record);

    const previous = meta(entity, kind);
    const ref = { fileId, name, type: prepared.type, size: prepared.size, uploadedAt: now, uploadedBy: record.uploadedBy, uploadedByName: record.uploadedByName };
    model.update(entityId, { [kind]: ref });
    if (previous) deleteFile(previous.fileId);
    return ref;
  }

  // Descarga el archivo desde la nube (solo cuando se va a ver)
  async function fetchFile(entity, kind = 'rut') {
    const m = meta(entity, kind);
    if (!m) return null;
    const doc = await CloudSync.getDoc(COLLECTION, m.fileId);
    if (!doc || !(PDF_RE.test(doc.dataUrl) || Utils.safeDataImage(doc.dataUrl))) return null;
    return doc;
  }

  async function toBlob(dataUrl) {
    return (await fetch(dataUrl)).blob();
  }

  function deleteFile(fileId) {
    if (!fileId || !canManage()) return;
    CloudSync.remove(COLLECTION, fileId);
  }

  // Quita el documento del cliente y borra el archivo
  function remove(entityType, entityId, kind = 'rut') {
    const model = CrmService.modelFor(entityType);
    const entity = model && model.get(entityId);
    const m = meta(entity, kind);
    if (!m) return;
    model.update(entityId, { [kind]: null });
    deleteFile(m.fileId);
  }

  // Al eliminar definitivamente un registro, se borran sus archivos
  function purge(entity) {
    Object.keys(KINDS).forEach(kind => {
      const m = meta(entity, kind);
      if (m) deleteFile(m.fileId);
    });
  }

  function fileName(entity, docMeta, kind = 'rut') {
    const ext = docMeta && docMeta.type === 'application/pdf' ? 'pdf' : 'jpg';
    return `${KINDS[kind].label}_${Utils.safeFileName(entity.company || 'cliente')}.${ext}`;
  }

  return { KINDS, MAX_PDF_BYTES, canManage, canView, meta, upload, fetchFile, toBlob, remove, purge, fileName };
})();
