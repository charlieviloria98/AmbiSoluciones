/**
 * CONTROLADOR · RUT DEL CLIENTE
 * Adjuntar, reemplazar, ver, descargar y quitar el RUT.
 * Gerencia y administración lo gestionan; el contador lo ve y descarga para facturar.
 */
const Rut = (() => {
  let blobUrl = null;
  let token = 0;
  let current = null; // { type, id }

  function entityOf(type, id) {
    return CrmService.findEntity(type, id);
  }

  // Refresca lo que muestre el RUT (ficha abierta y la pantalla actual)
  function refreshViews() {
    Drawer.refresh();
    Nav.renderCurrent();
  }

  // ---------------- Adjuntar ----------------
  function pick(type, id) {
    if (!ClientDocs.canManage()) return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/pdf,.pdf,image/jpeg,image/png,image/webp';
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (file) upload(type, id, file);
    };
    input.click();
  }

  async function upload(type, id, file) {
    const entity = entityOf(type, id);
    if (!entity) return;
    const btn = document.getElementById('rutUploadBtn');
    const restore = btn ? UI.setButtonBusy(btn, 'Subiendo…') : () => {};
    const replacing = !!ClientDocs.meta(entity);
    try {
      await ClientDocs.upload(type, id, file);
      UI.toast(replacing ? `RUT de ${entity.company} reemplazado.` : `RUT de ${entity.company} adjuntado. Contabilidad ya puede consultarlo.`);
      refreshViews();
    } catch (err) {
      console.error('No se pudo adjuntar el RUT:', err);
      restore();
      UI.toast(err && err.code === 'permission-denied' ? 'No tienes permiso para adjuntar documentos.' : (err && err.message) || 'No se pudo adjuntar el RUT.', 'error');
    }
  }

  // ---------------- Ver ----------------
  function releaseUrl() {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = null;
  }

  async function view(type, id) {
    const entity = entityOf(type, id);
    const m = entity && ClientDocs.meta(entity);
    if (!m) return;
    current = { type, id };
    const my = ++token;
    const body = document.getElementById('fileViewerBody');
    UI.setText('fileViewerTitle', `RUT · ${entity.company}`);
    UI.setText('fileViewerSubtitle', `${m.name || 'RUT'} · ${Utils.formatBytes(m.size)}`);
    body.innerHTML = `<div class="doc-loading"><div class="spinner"></div><strong>Cargando el RUT</strong>Descargando el documento desde la nube…</div>`;
    UI.openModal('fileViewerModal');
    try {
      const doc = await ClientDocs.fetchFile(entity);
      if (my !== token) return;
      if (!doc) throw new Error('missing');
      releaseUrl();
      blobUrl = URL.createObjectURL(await ClientDocs.toBlob(doc.dataUrl));
      if (my !== token) return;
      body.innerHTML = doc.type === 'application/pdf'
        ? `<iframe class="file-viewer__frame" src="${blobUrl}" title="RUT de ${esc(entity.company)}"></iframe>`
        : `<div class="file-viewer__img"><img src="${blobUrl}" alt="RUT de ${esc(entity.company)}"></div>`;
    } catch (err) {
      if (my !== token) return;
      console.error('No se pudo abrir el RUT:', err);
      body.innerHTML = `<div class="doc-loading"><strong style="color:var(--red-700)">No se pudo abrir el RUT.</strong>${err && err.code === 'permission-denied' ? 'No tienes permiso para ver este documento.' : 'Revisa la conexión e inténtalo de nuevo.'}</div>`;
    }
  }

  function close() {
    token++;
    UI.closeModal('fileViewerModal');
    releaseUrl();
    current = null;
  }

  // ---------------- Descargar ----------------
  async function download(type, id) {
    const t = type || (current && current.type);
    const i = id || (current && current.id);
    const entity = entityOf(t, i);
    if (!entity || !ClientDocs.meta(entity)) return;
    try {
      const doc = await ClientDocs.fetchFile(entity);
      if (!doc) throw new Error('missing');
      const url = URL.createObjectURL(await ClientDocs.toBlob(doc.dataUrl));
      const a = document.createElement('a');
      a.href = url;
      a.download = ClientDocs.fileName(entity, doc);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) {
      console.error('No se pudo descargar el RUT:', err);
      UI.toast('No se pudo descargar el RUT. Inténtalo de nuevo.', 'error');
    }
  }

  // ---------------- Quitar ----------------
  async function remove(type, id) {
    const entity = entityOf(type, id);
    if (!entity || !ClientDocs.canManage()) return;
    const ok = await UI.confirm({
      title: 'Quitar el RUT',
      message: `Se eliminará el RUT adjunto de <strong>${esc(entity.company)}</strong>. Contabilidad dejará de verlo hasta que adjuntes uno nuevo.`,
      icon: 'file-x-2',
      actions: [{ value: 'ok', label: 'Quitar RUT', variant: 'danger', icon: 'trash-2' }]
    });
    if (!ok) return;
    ClientDocs.remove(type, id);
    UI.toast(`Se quitó el RUT de ${entity.company}.`);
    refreshViews();
  }

  return { pick, view, close, download, remove };
})();
