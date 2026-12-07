/**
 * VISTA · CLIENTES FINALIZADOS
 */
const FinishedView = {
  row(fc) {
    return `
      <div class="record" onclick="Drawer.openEntity('finished-client', '${esc(fc.id)}')">
        <div class="record__main">
          ${UI.avatar(fc.company)}
          <div class="record__titles">
            <div class="record__name" title="${esc(fc.company)}">${esc(fc.company)}</div>
            <div class="record__sub">
              <span>NIT ${esc(fc.nit || 'sin registrar')}</span>
              <span class="sep">·</span>
              <span class="truncate">${esc(fc.contactPerson || '')}</span>
              ${UI.contactLinks(fc)}
            </div>
          </div>
        </div>
        <div class="record__col record__col--service">
          ${UI.serviceTags(fc)}
          <span class="record__value">${esc(Utils.formatMoney(fc.contractedValue))}</span>
        </div>
        <div class="record__col record__col--status">
          ${UI.badge('Servicio finalizado', 'purple', 'badge-check')}
          <div class="record__note">${UI.icon('calendar-check')}<span>${esc(fc.completionDate || 'Completado')}</span></div>
        </div>
        <div class="record__actions" onclick="event.stopPropagation()">
          <button class="btn btn--sm btn--purple" onclick="Finished.reactivate('${esc(fc.id)}')" title="Volvió a contactar: iniciar un nuevo ciclo comercial">${UI.icon('rotate-ccw')}<span>Reactivar</span></button>
          <button class="icon-btn icon-btn--sm icon-btn--danger" onclick="Finished.remove('${esc(fc.id)}')" data-tip="Eliminar">${UI.icon('trash-2')}</button>
        </div>
      </div>`;
  },

  renderList(list, hasQuery) {
    const el = document.getElementById('finishedContainer');
    if (!el) return;
    UI.setText('finishedCountTab', FinishedClientModel.count());
    el.innerHTML = list.length
      ? `<div class="records">
          <div class="records__head"><span>Cliente</span><span>Servicios y valor</span><span>Finalización</span><span>Acciones</span></div>
          ${list.map(fc => this.row(fc)).join('')}
        </div>`
      : UI.emptyState({
        icon: hasQuery ? 'search-x' : 'archive',
        title: hasQuery ? 'Sin resultados' : 'Aún no hay servicios finalizados',
        text: hasQuery ? 'Prueba con otro término de búsqueda.' : 'Cuando finalices el servicio de un cliente activo aparecerá aquí.'
      });
    UI.refreshIcons();
  }
};
