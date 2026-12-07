/**
 * VISTA · CATÁLOGO DE SERVICIOS
 */
const CatalogView = {
  card(s, demand) {
    const spec = (icon, label, value) => `
      <div class="spec"><small>${UI.icon(icon)}${label}</small><span>${esc(value || 'A convenir')}</span></div>`;
    return `
      <div class="service-card" data-theme="${esc(s.theme || 'emerald')}">
        <div class="service-card__top">
          <div class="service-card__icon">${UI.icon(s.icon || 'package')}</div>
          <div class="service-card__titles">
            <h3 class="service-card__title">${esc(s.title)}</h3>
            <div style="margin-top:6px; display:flex; gap:6px; flex-wrap:wrap">
              ${UI.badge(s.category || 'General', 'outline')}
              ${demand ? UI.badge(`${demand} interesados`, 'green', 'users') : ''}
            </div>
          </div>
        </div>
        <div class="service-card__price">
          <small>Precio de referencia</small>
          <b>${esc(Utils.parseMoney(s.price) ? Utils.formatMoney(s.price) : (s.price || 'A convenir'))}</b>
        </div>
        <div class="service-card__body">
          <p>${esc(s.includes || '')}</p>
          <div class="spec-list">
            ${spec('shield-check', 'Garantía', s.durability)}
            ${spec('flask-conical', 'Insumos', s.materials)}
            ${spec('users', 'Personal', s.staff)}
            ${spec('clock', 'Horario', s.schedule)}
          </div>
        </div>
        <div class="service-card__foot">
          <button class="btn btn--sm" onclick="Catalog.openEdit('${esc(s.id)}')">${UI.icon('pencil')}<span>Editar</span></button>
          <button class="icon-btn icon-btn--sm icon-btn--danger" onclick="Catalog.remove('${esc(s.id)}')" data-tip="Eliminar">${UI.icon('trash-2')}</button>
        </div>
      </div>`;
  },

  render() {
    const el = document.getElementById('catalogContainer');
    if (!el) return;
    const list = ServiceModel.all();
    const demand = new Map(CrmService.serviceDemand().map(d => [d.title, d.count]));
    el.innerHTML = list.length
      ? `<div class="catalog-grid">${list.map(s => this.card(s, demand.get(s.title) || 0)).join('')}</div>`
      : UI.emptyState({
        icon: 'package', title: 'El catálogo está vacío',
        text: 'Agrega los servicios que ofreces con su precio de referencia y especificaciones.',
        action: `<button class="btn btn--primary" onclick="Catalog.openCreate()">${UI.icon('plus')}<span>Nuevo servicio</span></button>`
      });
    UI.refreshIcons();
  },

  fillSelects() {
    const theme = document.getElementById('serviceTheme');
    const icon = document.getElementById('serviceIcon');
    if (theme && !theme.options.length) theme.innerHTML = Object.entries(AppConfig.serviceThemes).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
    if (icon && !icon.options.length) icon.innerHTML = Object.entries(AppConfig.serviceIcons).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
  }
};
