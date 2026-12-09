/**
 * VISTA · CLIENTES ACTIVOS
 */
const ClientsView = {
  renderTabs(active) {
    const el = document.getElementById('clientFilterTabs');
    if (!el) return;
    const tab = (id, label, count, dot = '') => `
      <button class="tab ${active === id ? 'is-active' : ''}" onclick="Clients.setFilter('${id}')">
        ${dot ? `<span class="dot ${dot}"></span>` : ''}${esc(label)}<span class="tab__count">${count}</span>
      </button>`;
    el.innerHTML = tab('all', 'Todos', ClientModel.count()) + AppConfig.clientStatuses.map(st => {
      const cfg = ClientModel.statusConfig(st.id);
      return tab(st.id, st.short, ClientModel.byStatus(st.id).length, cfg.dot);
    }).join('');
  },

  renderSummary() {
    const el = document.getElementById('clientsSummary');
    if (!el) return;
    el.innerHTML = `<strong>${ClientModel.count()}</strong> clientes con servicios contratados por <strong>${esc(Utils.formatMoney(ClientModel.contractedValue()))}</strong>.`;
  },

  row(c) {
    return `
      <div class="record" onclick="Drawer.openEntity('client', '${esc(c.id)}')">
        <div class="record__main">
          ${UI.avatar(c.company)}
          <div class="record__titles">
            <div class="record__name" title="${esc(c.company)}">${esc(c.company)}</div>
            <div class="record__sub">
              <span>NIT ${esc(c.nit || 'pendiente')}</span>
              ${ClientDocsView.chip('client', c)}
              <span class="sep">·</span>
              <span class="truncate">${esc(c.contactPerson || '')}</span>
              ${UI.contactLinks(c)}
            </div>
          </div>
        </div>
        <div class="record__col record__col--service">
          ${UI.serviceTags(c)}
          <span class="record__value">${esc(Utils.formatMoney(c.contractedValue))}</span>
        </div>
        <div class="record__col record__col--status">
          ${UI.clientStatusBadge(c.operationalStatus)}
          <div class="record__note" title="${esc(c.lastServiceDate || '')}">${UI.icon('calendar-clock')}<span>${esc(c.lastServiceDate || 'Sin visitas programadas')}</span></div>
        </div>
        <div class="record__actions" onclick="event.stopPropagation()">
          ${Session.is('admin', 'gerente') ? `<button class="btn btn--sm" onclick="Assignment.open('client', '${esc(c.id)}')" title="Asignar técnico según disponibilidad">${UI.icon('user-cog')}<span>Asignar</span></button>` : ''}
          <button class="btn btn--sm" onclick="QuotePdf.openWorkOrder('${esc(c.id)}')" title="Orden de trabajo en PDF (sin precios)">${UI.icon('file-down')}<span>Orden</span></button>
          ${Session.is('admin', 'gerente') ? `
          <button class="icon-btn icon-btn--sm icon-btn--brand" onclick="Clients.finish('${esc(c.id)}')" data-tip="Finalizar servicio">${UI.icon('check-check')}</button>
          <button class="icon-btn icon-btn--sm icon-btn--danger" onclick="Clients.remove('${esc(c.id)}')" data-tip="Eliminar">${UI.icon('trash-2')}</button>` : ''}
        </div>
      </div>`;
  },

  renderList(list, hasQuery) {
    const el = document.getElementById('clientsContainer');
    if (!el) return;
    el.innerHTML = list.length
      ? `<div class="records">
          <div class="records__head"><span>Cliente</span><span>Servicios y valor</span><span>Estado operativo</span><span>Acciones</span></div>
          ${list.map(c => this.row(c)).join('')}
        </div>`
      : UI.emptyState({
        icon: hasQuery ? 'search-x' : 'building-2',
        title: hasQuery ? 'Sin resultados' : 'No hay clientes en esta categoría',
        text: hasQuery ? 'Prueba con otro término de búsqueda.' : 'Convierte un prospecto en cliente cuando acepte la cotización.'
      });
    UI.refreshIcons();
  }
};
