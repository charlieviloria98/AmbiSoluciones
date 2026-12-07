/**
 * VISTA · PROSPECTOS
 * Pestañas por etapa, listado y tablero tipo pipeline (kanban con arrastrar y soltar).
 */
const ProspectsView = {
  renderTabs(active) {
    const el = document.getElementById('prospectFilterTabs');
    if (!el) return;
    const tab = (id, label, count, dot = '') => `
      <button class="tab ${active === id ? 'is-active' : ''}" onclick="Prospects.setFilter('${esc(id)}')">
        ${dot ? `<span class="dot ${dot}"></span>` : ''}${esc(label)}<span class="tab__count">${count}</span>
      </button>`;
    el.innerHTML = tab('all', 'Todos', ProspectModel.count()) + StatusModel.all().map(st => {
      const cfg = StatusModel.config(st.id);
      return tab(st.id, st.name, ProspectModel.byStatus(st.id).length, cfg.dot);
    }).join('');
  },

  renderSummary(list) {
    const el = document.getElementById('prospectsSummary');
    if (!el) return;
    const value = ProspectModel.pipelineValue();
    el.innerHTML = `<strong>${ProspectModel.count()}</strong> oportunidades abiertas por un valor estimado de <strong>${esc(Utils.formatMoney(value))}</strong>.`;
  },

  setViewToggle(view) {
    document.querySelectorAll('[data-prospect-view]').forEach(b => b.classList.toggle('is-active', b.dataset.prospectView === view));
    const tabs = document.getElementById('prospectFilterTabs');
    if (tabs) tabs.style.visibility = view === 'board' ? 'hidden' : '';
  },

  emptyList(hasQuery) {
    return UI.emptyState({
      icon: hasQuery ? 'search-x' : 'target',
      title: hasQuery ? 'Sin resultados' : 'No hay prospectos en esta etapa',
      text: hasQuery ? 'Prueba con otro término de búsqueda o cambia de etapa.' : 'Registra un nuevo prospecto para empezar a llenar tu embudo.',
      action: hasQuery ? '' : `<button class="btn btn--primary" onclick="Prospects.openCreate()">${UI.icon('user-plus')}<span>Nuevo prospecto</span></button>`
    });
  },

  row(p) {
    const hasValue = Utils.parseMoney(p.estimatedValue) > 0;
    return `
      <div class="record" onclick="Drawer.openEntity('prospect', '${esc(p.id)}')">
        <div class="record__main">
          ${UI.avatar(p.company)}
          <div class="record__titles">
            <div class="record__name" title="${esc(p.company)}">${esc(p.company)}</div>
            <div class="record__sub">
              <span class="truncate">${esc(p.contactPerson || 'Sin contacto')}</span>
              ${p.phone ? `<span class="sep">·</span><span>${esc(p.phone)}</span>` : ''}
              ${UI.contactLinks(p)}
            </div>
          </div>
        </div>
        <div class="record__col record__col--service">
          ${UI.serviceTags(p)}
          <span class="record__value ${hasValue ? '' : 'is-muted'}">${hasValue ? esc(Utils.formatMoney(p.estimatedValue)) : 'Valor por definir'}</span>
        </div>
        <div class="record__col record__col--status">
          ${UI.statusBadge(p.status)}
          <div class="record__note" title="${esc(p.nextAction || '')}">${UI.icon('clock')}<span>${esc(p.nextAction || 'Sin próxima acción')}</span></div>
        </div>
        <div class="record__actions" onclick="event.stopPropagation()">
          <button class="btn btn--sm ${p.quoteData ? 'btn--soft' : ''}" onclick="QuoteEditor.open('prospect', '${esc(p.id)}')" title="${p.quoteData ? 'Ver o editar la cotización' : 'Crear cotización'}">
            ${UI.icon(p.quoteData ? 'file-check-2' : 'file-plus-2')}<span>${p.quoteData ? 'Cotización' : 'Cotizar'}</span>
          </button>
          <button class="icon-btn icon-btn--sm icon-btn--brand" onclick="Prospects.convert('${esc(p.id)}')" data-tip="Convertir en cliente">${UI.icon('user-check')}</button>
          <button class="icon-btn icon-btn--sm icon-btn--danger" onclick="Prospects.remove('${esc(p.id)}')" data-tip="Eliminar">${UI.icon('trash-2')}</button>
        </div>
      </div>`;
  },

  renderList(list, hasQuery) {
    const el = document.getElementById('prospectsContainer');
    if (!el) return;
    if (list.length === 0) {
      el.innerHTML = this.emptyList(hasQuery);
    } else {
      el.innerHTML = `
        <div class="records">
          <div class="records__head"><span>Empresa y contacto</span><span>Servicios y valor</span><span>Etapa y próxima acción</span><span>Acciones</span></div>
          ${list.map(p => this.row(p)).join('')}
        </div>`;
    }
    UI.refreshIcons();
  },

  card(p) {
    const hasValue = Utils.parseMoney(p.estimatedValue) > 0;
    const services = Utils.servicesOf(p);
    return `
      <div class="kcard" draggable="true" data-id="${esc(p.id)}" onclick="Drawer.openEntity('prospect', '${esc(p.id)}')">
        <div class="kcard__top">
          ${UI.avatar(p.company, 'sm')}
          <div style="min-width:0">
            <div class="kcard__name">${esc(p.company)}</div>
            <div class="kcard__contact truncate">${esc(p.contactPerson || '')}</div>
          </div>
        </div>
        ${services.length ? `<div class="kcard__service">${UI.icon('tag')}<span>${esc(services[0])}${services.length > 1 ? ` +${services.length - 1}` : ''}</span></div>` : ''}
        ${p.nextAction ? `<div class="kcard__service">${UI.icon('clock')}<span>${esc(p.nextAction)}</span></div>` : ''}
        <div class="kcard__foot">
          <span class="kcard__value ${hasValue ? '' : 'is-muted'}">${hasValue ? esc(Utils.formatMoney(p.estimatedValue)) : 'Por definir'}</span>
          <span class="kcard__icons" onclick="event.stopPropagation()">
            ${p.quoteData ? `<button class="icon-btn icon-btn--sm icon-btn--brand" onclick="QuotePdf.openQuote('prospect', '${esc(p.id)}')" data-tip="Ver PDF">${UI.icon('file-text')}</button>` : ''}
            <button class="icon-btn icon-btn--sm icon-btn--brand" onclick="QuoteEditor.open('prospect', '${esc(p.id)}')" data-tip="Cotizar">${UI.icon('file-spreadsheet')}</button>
            <button class="icon-btn icon-btn--sm icon-btn--brand" onclick="Prospects.convert('${esc(p.id)}')" data-tip="Convertir en cliente">${UI.icon('user-check')}</button>
          </span>
        </div>
      </div>`;
  },

  renderBoard(list) {
    const el = document.getElementById('prospectsContainer');
    if (!el) return;
    const columns = StatusModel.all().map(st => {
      const items = list.filter(p => p.status === st.id);
      const cfg = StatusModel.config(st.id);
      return `
        <div class="kanban__col" data-status="${esc(st.id)}">
          <div class="kanban__head">
            <div class="kanban__title"><span class="dot ${cfg.dot}"></span><span class="truncate">${esc(st.name)}</span><span class="tab__count">${items.length}</span></div>
            <div class="kanban__sum">${esc(Utils.formatMoney(ProspectModel.pipelineValue(items)))}</div>
          </div>
          <div class="kanban__body">
            ${items.length ? items.map(p => this.card(p)).join('') : '<div class="kanban__empty">Arrastra prospectos aquí</div>'}
          </div>
        </div>`;
    }).join('');
    // Prospectos con una etapa que ya no existe
    const orphan = list.filter(p => !StatusModel.has(p.status));
    const orphanCol = orphan.length ? `
      <div class="kanban__col" data-status="">
        <div class="kanban__head"><div class="kanban__title"><span class="dot dot--gray"></span>Sin etapa<span class="tab__count">${orphan.length}</span></div></div>
        <div class="kanban__body">${orphan.map(p => this.card(p)).join('')}</div>
      </div>` : '';
    el.innerHTML = `<div class="kanban" id="prospectsBoard">${columns}${orphanCol}</div>`;
    UI.refreshIcons();
  },

  renderStatusOptions(selected) {
    const select = document.getElementById('prospectStatus');
    if (!select) return;
    select.innerHTML = StatusModel.all().map(st => `<option value="${esc(st.id)}" ${st.id === selected ? 'selected' : ''}>${esc(st.name)}</option>`).join('');
  },

  renderServicesPicker() {
    const el = document.getElementById('prospectServicesPicker');
    if (!el) return;
    const list = ServiceModel.all();
    el.innerHTML = list.length
      ? list.map(s => `<label class="chip" style="cursor:pointer"><input type="checkbox" value="${esc(s.title)}" style="margin-right:6px; accent-color:var(--brand-600)">${esc(s.title)}</label>`).join('')
      : '<span class="field__hint">No hay servicios en el catálogo todavía.</span>';
  }
};
