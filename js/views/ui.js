/**
 * AMBISOLUCIONES CRM · COMPONENTES DE INTERFAZ COMPARTIDOS
 * Iconos, toasts, modales, panel lateral, diálogo de confirmación y
 * pequeños generadores de HTML reutilizados por todas las vistas.
 */
const UI = (() => {
  // ---------------- Iconos (Lucide) ----------------
  let iconsQueued = false;
  function refreshIcons() {
    if (iconsQueued) return;
    iconsQueued = true;
    requestAnimationFrame(() => {
      iconsQueued = false;
      if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
    });
  }

  function icon(name, extra = '') {
    return `<i data-lucide="${name}"${extra ? ' ' + extra : ''}></i>`;
  }

  // ---------------- Toasts ----------------
  const TOAST_ICONS = { success: 'check', error: 'x', info: 'info' };
  function toast(message, type = 'success', duration = 4200) {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = `toast toast--${type}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `
      <span class="toast__icon">${icon(TOAST_ICONS[type] || 'check')}</span>
      <span class="toast__msg">${esc(message)}</span>
      <button class="toast__close" aria-label="Cerrar">${icon('x')}</button>`;
    const close = () => {
      if (el.classList.contains('is-leaving')) return;
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), 250);
    };
    el.querySelector('.toast__close').addEventListener('click', close);
    stack.appendChild(el);
    while (stack.children.length > 4) stack.firstElementChild.remove();
    refreshIcons();
    setTimeout(close, duration);
  }

  // ---------------- Modales ----------------
  function openModal(id) {
    const m = document.getElementById(id);
    if (!m) return;
    m.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    refreshIcons();
    const first = m.querySelector('[autofocus], input:not([type=hidden]):not([readonly]), select, textarea');
    if (first) setTimeout(() => first.focus(), 60);
  }

  function closeModal(id) {
    const m = document.getElementById(id);
    if (!m) return;
    m.classList.remove('is-open');
    if (!anyOverlayOpen()) document.body.style.overflow = '';
  }

  /**
   * Crea (o reemplaza) un modal generado por código y lo abre.
   * Usa la misma estructura y estilos que los modales de index.html.
   * @param {object} o
   * @param {string} o.id        id del modal
   * @param {string} o.title     título
   * @param {string} [o.subtitle]
   * @param {string} [o.icon]    icono Lucide
   * @param {string} [o.tone]    blue | amber | purple | red (vacío = verde de marca)
   * @param {string} [o.size]    sm | lg | xl (vacío = mediano)
   * @param {string} o.body      HTML del cuerpo
   * @param {string} [o.foot]    HTML del pie (botones)
   * @param {boolean} [o.dismissable] cerrar al hacer clic en el fondo (por defecto true)
   * @returns {HTMLElement} el elemento .modal
   */
  function mountModal({ id, title, subtitle = '', icon: iconName = 'file-text', tone = '', size = '', body = '', foot = '', dismissable = true }) {
    let m = document.getElementById(id);
    if (m) m.remove();
    m = document.createElement('div');
    m.className = 'modal';
    m.id = id;
    m.innerHTML = `
      <div class="modal__dialog ${size ? 'modal__dialog--' + size : ''}" role="dialog" aria-labelledby="${id}Title">
        <div class="modal__head">
          <div class="modal__icon ${tone ? 'modal__icon--' + tone : ''}">${icon(iconName)}</div>
          <div class="modal__titles">
            <h3 class="modal__title" id="${id}Title">${esc(title)}</h3>
            ${subtitle ? `<p class="modal__subtitle">${esc(subtitle)}</p>` : ''}
          </div>
          <button class="icon-btn modal__close" data-close-modal aria-label="Cerrar">${icon('x')}</button>
        </div>
        <div class="modal__body">${body}</div>
        ${foot ? `<div class="modal__foot">${foot}</div>` : ''}
      </div>`;
    m.addEventListener('mousedown', e => { if (dismissable && e.target === m) closeModal(id); });
    m.addEventListener('click', e => { if (e.target.closest('[data-close-modal]')) closeModal(id); });
    document.body.appendChild(m);
    openModal(id);
    return m;
  }

  function isModalOpen(id) {
    const m = document.getElementById(id);
    return !!(m && m.classList.contains('is-open'));
  }

  function topOpenModal() {
    const open = [...document.querySelectorAll('.modal.is-open')];
    return open.length ? open[open.length - 1] : null;
  }

  function anyOverlayOpen() {
    return !!document.querySelector('.modal.is-open, .drawer.is-open, .cmdk.is-open');
  }

  // ---------------- Panel lateral ----------------
  function openDrawer(html) {
    const drawer = document.getElementById('detailDrawer');
    const content = document.getElementById('drawerContent');
    const backdrop = document.getElementById('drawerBackdrop');
    if (!drawer || !content) return;
    content.innerHTML = html;
    drawer.classList.add('is-open');
    if (backdrop) backdrop.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    const body = content.querySelector('.drawer__body');
    if (body) body.scrollTop = 0;
    refreshIcons();
  }

  function closeDrawer() {
    const drawer = document.getElementById('detailDrawer');
    const backdrop = document.getElementById('drawerBackdrop');
    if (drawer) drawer.classList.remove('is-open');
    if (backdrop) backdrop.classList.remove('is-open');
    if (!anyOverlayOpen()) document.body.style.overflow = '';
  }

  function isDrawerOpen() {
    const drawer = document.getElementById('detailDrawer');
    return !!(drawer && drawer.classList.contains('is-open'));
  }

  // ---------------- Confirmación (reemplaza confirm()) ----------------
  let confirmResolver = null;

  /**
   * Muestra un diálogo de confirmación y devuelve una promesa con la opción elegida.
   * @returns {Promise<string|null>} valor de la acción elegida o null si se cancela
   */
  function confirm({ title, message, icon: iconName = 'alert-triangle', tone = 'red', actions }) {
    const modal = document.getElementById('confirmModal');
    if (!modal) return Promise.resolve(window.confirm(message.replace(/<[^>]+>/g, '')) ? 'ok' : null);
    const buttons = actions || [{ value: 'ok', label: 'Confirmar', variant: 'danger' }];
    modal.querySelector('.modal__icon').className = `modal__icon modal__icon--${tone}`;
    modal.querySelector('.modal__icon').innerHTML = icon(iconName);
    modal.querySelector('#confirmTitle').textContent = title;
    modal.querySelector('#confirmMessage').innerHTML = message;
    modal.querySelector('#confirmActions').innerHTML = buttons.map(b => `
      <button type="button" class="btn btn--${b.variant || 'primary'}" data-confirm-value="${b.value}">
        ${b.icon ? icon(b.icon) : ''}<span>${esc(b.label)}</span>
      </button>`).join('');
    if (confirmResolver) confirmResolver(null);
    return new Promise(resolve => {
      confirmResolver = resolve;
      openModal('confirmModal');
      const primary = modal.querySelector('#confirmActions .btn:last-child');
      if (primary) setTimeout(() => primary.focus(), 80);
    });
  }

  function resolveConfirm(value) {
    const r = confirmResolver;
    confirmResolver = null;
    closeModal('confirmModal');
    if (r) r(value);
  }

  // ---------------- Generadores de HTML ----------------
  function avatar(name, size = '') {
    return `<span class="avatar ${size ? 'avatar--' + size : ''}" data-tone="${Utils.toneFor(name)}">${esc(Utils.initials(name))}</span>`;
  }

  function badge(text, variant = 'gray', iconName = '') {
    return `<span class="badge badge--${variant}">${iconName ? icon(iconName) : ''}${esc(text)}</span>`;
  }

  function statusBadge(statusId) {
    const cfg = StatusModel.config(statusId);
    return `<span class="badge ${cfg.badge}"><span class="dot ${cfg.dot}"></span>${esc(cfg.name)}</span>`;
  }

  function clientStatusBadge(statusId) {
    const cfg = ClientModel.statusConfig(statusId);
    return `<span class="badge ${cfg.badge}">${icon(cfg.icon)}${esc(cfg.short)}</span>`;
  }

  function emptyState({ icon: iconName = 'inbox', title, text = '', action = '', compact = false }) {
    return `
      <div class="empty ${compact ? 'empty--compact' : ''}">
        <div class="empty__icon">${icon(iconName)}</div>
        <h3>${esc(title)}</h3>
        ${text ? `<p>${text}</p>` : ''}
        ${action}
      </div>`;
  }

  function serviceTags(entity, max = 2) {
    const list = Utils.servicesOf(entity);
    if (list.length === 0) return '<span class="muted" style="font-size:var(--fs-sm)">Sin servicio definido</span>';
    const shown = list.slice(0, max).map(s => `<span class="service-tag" title="${esc(s)}">${esc(s)}</span>`).join('');
    const more = list.length > max ? `<span class="service-tag">+${list.length - max}</span>` : '';
    return `<div class="service-tags">${shown}${more}</div>`;
  }

  // Enlaces rápidos de contacto (WhatsApp, llamada, correo)
  function contactLinks(entity) {
    const wa = Utils.whatsappUrl(entity.phone);
    const tel = Utils.cleanPhone(entity.phone);
    return `<span class="record__links" onclick="event.stopPropagation()">
      ${wa ? `<a href="${wa}" target="_blank" rel="noopener" data-tip="WhatsApp">${icon('message-circle')}</a>` : ''}
      ${tel ? `<a href="tel:${tel}" data-tip="Llamar">${icon('phone')}</a>` : ''}
      ${entity.email ? `<a href="mailto:${esc(entity.email)}" data-tip="Enviar correo">${icon('mail')}</a>` : ''}
    </span>`;
  }

  function setButtonBusy(btn, label = 'Procesando…') {
    if (!btn) return () => {};
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `${icon('loader-2', 'class="spin-icon"')}<span>${esc(label)}</span>`;
    refreshIcons();
    return () => {
      btn.disabled = false;
      btn.innerHTML = original;
      refreshIcons();
    };
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  return {
    refreshIcons, icon, toast,
    openModal, closeModal, mountModal, isModalOpen, topOpenModal, anyOverlayOpen,
    openDrawer, closeDrawer, isDrawerOpen,
    confirm, resolveConfirm,
    avatar, badge, statusBadge, clientStatusBadge, emptyState, serviceTags, contactLinks,
    setButtonBusy, setText
  };
})();
