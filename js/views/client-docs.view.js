/**
 * VISTA · DOCUMENTOS DEL CLIENTE (RUT)
 * Panel para la ficha del cliente e indicador compacto para listas y facturación.
 * Las acciones están en controllers/client-docs.controller.js (objeto Rut).
 */
const ClientDocsView = {
  // Panel de la ficha lateral (cliente activo o finalizado)
  panel(entityType, entity) {
    const m = ClientDocs.meta(entity, 'rut');
    const manage = ClientDocs.canManage();
    const id = esc(entity.id);
    const type = esc(entityType);

    if (!m) {
      return `
        <div class="panel panel--rut is-missing">
          <div class="panel__title">${UI.icon('file-badge')}RUT del cliente</div>
          <div class="rut-empty">
            <div class="rut-empty__icon">${UI.icon('file-warning')}</div>
            <div>
              <strong>Sin RUT adjunto</strong>
              <p>${manage
                ? 'Adjunta el RUT para que contabilidad pueda facturar con los datos tributarios correctos.'
                : 'Gerencia aún no ha adjuntado el RUT de este cliente.'}</p>
            </div>
          </div>
          ${manage ? `
          <button class="btn btn--primary btn--sm" id="rutUploadBtn" onclick="Rut.pick('${type}', '${id}')">${UI.icon('upload')}<span>Adjuntar RUT</span></button>
          <p class="field__hint" style="margin-top:8px">PDF (máx. ${Utils.formatBytes(ClientDocs.MAX_PDF_BYTES)}) o foto/escaneo en JPG o PNG.</p>` : ''}
        </div>`;
    }

    const isPdf = m.type === 'application/pdf';
    return `
      <div class="panel panel--rut">
        <div class="panel__title">${UI.icon('file-badge')}RUT del cliente</div>
        <div class="rut-file" onclick="Rut.view('${type}', '${id}')" title="Ver el RUT">
          <div class="rut-file__icon ${isPdf ? 'is-pdf' : 'is-img'}">${UI.icon(isPdf ? 'file-text' : 'image')}</div>
          <div class="rut-file__main">
            <div class="rut-file__name truncate">${esc(m.name || 'RUT')}</div>
            <div class="rut-file__meta">${isPdf ? 'PDF' : 'Imagen'} · ${esc(Utils.formatBytes(m.size))} · ${esc(Utils.formatTimestamp(m.uploadedAt))}${m.uploadedByName ? ' · ' + esc(m.uploadedByName) : ''}</div>
          </div>
          ${UI.badge('Adjunto', 'green', 'check')}
        </div>
        <div class="rut-actions">
          <button class="btn btn--sm btn--soft" onclick="Rut.view('${type}', '${id}')">${UI.icon('eye')}<span>Ver</span></button>
          <button class="btn btn--sm" onclick="Rut.download('${type}', '${id}')">${UI.icon('download')}<span>Descargar</span></button>
          ${manage ? `
          <button class="btn btn--sm" id="rutUploadBtn" onclick="Rut.pick('${type}', '${id}')">${UI.icon('refresh-cw')}<span>Reemplazar</span></button>
          <button class="icon-btn icon-btn--sm icon-btn--danger" onclick="Rut.remove('${type}', '${id}')" data-tip="Quitar RUT">${UI.icon('trash-2')}</button>` : ''}
        </div>
      </div>`;
  },

  // Indicador compacto: "RUT" (abre el documento) o "Sin RUT"
  chip(entityType, entity) {
    if (!entity) return '';
    const m = ClientDocs.meta(entity, 'rut');
    if (m) {
      return `<button type="button" class="rut-chip is-ok" onclick="event.stopPropagation(); Rut.view('${esc(entityType)}', '${esc(entity.id)}')" title="Ver el RUT de ${esc(entity.company)}">${UI.icon('file-check-2')}<span>RUT</span></button>`;
    }
    return `<span class="rut-chip is-missing" title="Este cliente no tiene RUT adjunto">${UI.icon('file-x-2')}<span>Sin RUT</span></span>`;
  }
};
