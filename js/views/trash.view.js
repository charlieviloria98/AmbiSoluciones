/**
 * VISTA · PAPELERA
 */
const TrashView = {
  renderTabs(active) {
    const el = document.getElementById('trashFilterTabs');
    if (!el) return;
    const tabs = [
      { id: 'all', label: 'Todo', dot: '' },
      { id: 'prospect', label: 'Prospectos', dot: 'dot--amber' },
      { id: 'client', label: 'Clientes', dot: 'dot--blue' },
      { id: 'finished-client', label: 'Finalizados', dot: 'dot--purple' }
    ];
    el.innerHTML = tabs.map(t => {
      const count = t.id === 'all' ? TrashModel.count() : TrashModel.count(x => x.originalType === t.id);
      return `<button class="tab ${active === t.id ? 'is-active' : ''}" onclick="Trash.setFilter('${t.id}')">
        ${t.dot ? `<span class="dot ${t.dot}"></span>` : UI.icon('layers')}${t.label}<span class="tab__count">${count}</span></button>`;
    }).join('');
  },

  row(t) {
    const variant = { prospect: 'amber', client: 'blue', 'finished-client': 'purple' }[t.originalType] || 'gray';
    return `
      <div class="record" style="cursor:default">
        <div class="record__main">
          ${UI.avatar(t.company)}
          <div class="record__titles">
            <div class="record__name">${esc(t.company)}</div>
            <div class="record__sub"><span class="truncate">${esc(t.contactPerson || 'Sin contacto')}</span>${t.phone ? `<span class="sep">·</span><span>${esc(t.phone)}</span>` : ''}</div>
          </div>
        </div>
        <div class="record__col record__col--service">
          ${UI.badge(t.originalTypeLabel || TrashModel.TYPE_LABELS[t.originalType] || 'Registro', variant)}
          <span class="record__service" title="${esc(t.service || '')}">${esc(t.service || 'Sin servicio')}</span>
        </div>
        <div class="record__col record__col--status">
          <div class="record__note">${UI.icon('clock')}<span>Eliminado ${esc(Utils.formatTimestamp(t.deletedAt))}</span></div>
        </div>
        <div class="record__actions">
          <button class="btn btn--sm btn--soft" onclick="Trash.restore('${esc(t.id)}')">${UI.icon('rotate-ccw')}<span>Restaurar</span></button>
          <button class="icon-btn icon-btn--sm icon-btn--danger" onclick="Trash.destroy('${esc(t.id)}')" data-tip="Eliminar definitivamente">${UI.icon('x')}</button>
        </div>
      </div>`;
  },

  renderList(list, hasQuery) {
    const el = document.getElementById('trashContainer');
    if (!el) return;
    el.innerHTML = list.length
      ? `<div class="records">
          <div class="records__head"><span>Registro</span><span>Tipo y servicio</span><span>Eliminación</span><span>Acciones</span></div>
          ${list.map(t => this.row(t)).join('')}
        </div>`
      : UI.emptyState({
        icon: hasQuery ? 'search-x' : 'trash-2',
        title: hasQuery ? 'Sin resultados' : 'La papelera está vacía',
        text: hasQuery ? 'Prueba con otro término.' : 'Los registros que envíes a la papelera aparecerán aquí para que puedas recuperarlos.'
      });
    UI.refreshIcons();
  }
};
