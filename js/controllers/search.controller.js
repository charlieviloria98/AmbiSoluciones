/**
 * CONTROLADOR · BÚSQUEDA GLOBAL (Ctrl + K)
 * Busca en prospectos, clientes, finalizados, servicios y módulos.
 */
const Search = (() => {
  let results = [];
  let active = 0;

  function palette() { return document.getElementById('searchPalette'); }
  function input() { return document.getElementById('searchPaletteInput'); }

  function open() {
    palette().classList.add('is-open');
    document.body.style.overflow = 'hidden';
    input().value = '';
    onInput();
    setTimeout(() => input().focus(), 30);
  }

  function close() {
    palette().classList.remove('is-open');
    if (!UI.anyOverlayOpen()) document.body.style.overflow = '';
  }

  function isOpen() {
    return palette().classList.contains('is-open');
  }

  function collect(q) {
    const out = [];
    const routes = Object.entries(AppConfig.routes)
      .filter(([id, r]) => Session.can(id) && (!q || Utils.matches(q, r.title)))
      .map(([id, r]) => ({ group: 'Ir a', icon: r.icon, title: r.title, sub: 'Módulo', run: () => Nav.go(id) }));

    const actions = [
      { title: 'Nuevo prospecto', icon: 'user-plus', route: 'prospects', run: () => Prospects.openCreate() },
      { title: 'Agendar cita', icon: 'calendar-plus', route: 'calendar', run: () => Agenda.openCreate() },
      { title: 'Configurar etapas del embudo', icon: 'settings-2', route: 'prospects', run: () => Statuses.open() },
      { title: 'Crear usuario', icon: 'user-round-plus', route: 'users', run: () => { Nav.go('users'); Admin.openCreate(); } }
    ].filter(a => Session.can(a.route) && (!q || Utils.matches(q, a.title))).map(a => ({ ...a, group: 'Acciones', sub: 'Acción rápida' }));

    if (q) {
      const ent = (list, type, label, extra) => list
        .filter(e => Utils.matches(q, e.company, e.contactPerson, e.phone, e.email, e.nit, Utils.servicesOf(e)))
        .slice(0, 6)
        .map(e => ({ group: label, avatar: e.company, title: e.company, sub: [e.contactPerson, extra(e)].filter(Boolean).join(' · '), run: () => Drawer.openEntity(type, e.id) }));
      if (Session.can('prospects')) out.push(...ent(ProspectModel.all(), 'prospect', 'Prospectos', e => StatusModel.config(e.status).name));
      if (Session.can('clients')) out.push(...ent(ClientModel.all(), 'client', 'Clientes activos', e => ClientModel.statusConfig(e.operationalStatus).short || ''));
      if (Session.can('finished-clients')) out.push(...ent(FinishedClientModel.all(), 'finished-client', 'Finalizados', () => 'Servicio finalizado'));
      // Órdenes de servicio (el técnico solo tiene cargadas las suyas)
      if (Session.can('work-orders') || Session.can('my-orders')) {
        out.push(...WorkOrderModel.all()
          .filter(w => Utils.matches(q, w.company, w.technicianName, w.address, w.services))
          .slice(0, 6)
          .map(w => ({ group: 'Órdenes de servicio', icon: 'clipboard-check', title: w.company, sub: `${Utils.formatDateShort(w.date)} · ${w.technicianName || ''} · ${WorkOrderModel.statusConfig(w.status).label}`, run: () => WorkOrders.open(w.id) })));
      }
    }
    out.push(...actions, ...routes);
    return out;
  }

  function render() {
    const box = document.getElementById('searchPaletteResults');
    if (results.length === 0) {
      box.innerHTML = `<div class="cmdk__empty">${UI.icon('search-x')}<div style="margin-top:8px">Sin resultados para "<strong>${esc(input().value)}</strong>"</div></div>`;
      UI.refreshIcons();
      return;
    }
    let lastGroup = null;
    box.innerHTML = results.map((r, i) => {
      const head = r.group !== lastGroup ? `<div class="cmdk__group">${esc(r.group)}</div>` : '';
      lastGroup = r.group;
      return `${head}
        <div class="cmdk__item ${i === active ? 'is-active' : ''}" data-index="${i}" onmousemove="Search.hover(${i})" onclick="Search.choose(${i})">
          ${r.avatar ? UI.avatar(r.avatar, 'sm') : `<span class="cmdk__item-icon">${UI.icon(r.icon || 'circle')}</span>`}
          <div class="cmdk__item-main">
            <div class="cmdk__item-title truncate">${esc(r.title)}</div>
            ${r.sub ? `<div class="cmdk__item-sub truncate">${esc(r.sub)}</div>` : ''}
          </div>
          ${UI.icon('corner-down-left', 'style="width:14px;height:14px;color:var(--ink-300)"')}
        </div>`;
    }).join('');
    UI.refreshIcons();
  }

  function onInput() {
    results = collect(input().value.trim());
    active = 0;
    render();
  }

  function setActive(i) {
    if (!results.length) return;
    active = (i + results.length) % results.length;
    const box = document.getElementById('searchPaletteResults');
    box.querySelectorAll('.cmdk__item').forEach(el => el.classList.toggle('is-active', Number(el.dataset.index) === active));
    const el = box.querySelector(`.cmdk__item[data-index="${active}"]`);
    if (el) el.scrollIntoView({ block: 'nearest' });
  }

  function hover(i) {
    if (i !== active) setActive(i);
  }

  function choose(i) {
    const r = results[i];
    if (!r) return;
    close();
    r.run();
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  }

  return { open, close, isOpen, onInput, onKeyDown, hover, choose };
})();
