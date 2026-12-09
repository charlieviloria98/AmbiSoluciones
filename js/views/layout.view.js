/**
 * VISTA · ESTRUCTURA GENERAL
 * Menú lateral según el rol (ruta activa y contadores), título de la sección,
 * perfil del usuario e indicador de nube.
 */
const LayoutView = {
  // Construye el menú con las rutas que el rol puede abrir
  renderNav() {
    const nav = document.getElementById('mainNav');
    if (!nav) return;
    nav.innerHTML = AppConfig.navSections.map(section => {
      const routes = section.routes.filter(r => Session.can(r));
      if (!routes.length) return '';
      return `<div class="nav__section">${esc(section.title)}</div>` + routes.map(r => {
        const cfg = AppConfig.routes[r];
        const countId = AppConfig.navCounts[r];
        return `<a href="#${r}" class="nav__item" data-route="${r}" title="${esc(cfg.title)}">
          ${UI.icon(cfg.icon)}<span class="nav__label">${esc(cfg.title)}</span>
          ${countId ? `<span class="nav__count" id="${countId}" hidden>0</span>` : ''}
        </a>`;
      }).join('');
    }).join('');
    const home = document.querySelector('.sidebar__home');
    if (home) { home.dataset.route = Session.home(); home.href = '#' + Session.home(); }
    const newProspect = document.getElementById('topbarNewProspect');
    if (newProspect) newProspect.hidden = !Session.can('prospects');
    UI.refreshIcons();
  },

  setActiveRoute(route) {
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('is-active', v.id === `view-${route}`));
    document.querySelectorAll('.nav__item').forEach(a => a.classList.toggle('is-active', a.dataset.route === route));
    const cfg = AppConfig.routes[route];
    UI.setText('currentSectionTitle', cfg ? cfg.title : '');
    document.title = `${cfg ? cfg.title + ' · ' : ''}Ambisoluciones CRM`;
  },

  setCount(id, value, { alert = false, title = '', hideZero = false } = {}) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = value;
    el.hidden = hideZero && !value;
    el.classList.toggle('nav__count--alert', alert);
    if (title) el.title = title;
  },

  renderCounts() {
    if (!Session.current()) return;
    if (Session.can('prospects')) this.setCount('navCountProspects', ProspectModel.count());
    if (Session.can('clients')) this.setCount('navCountClients', ClientModel.count());
    if (Session.can('finished-clients')) this.setCount('navCountFinished', FinishedClientModel.count());
    if (Session.can('calendar')) {
      const overdue = AppointmentModel.overdue().length;
      const today = AppointmentModel.today().length;
      this.setCount('navCountAgenda', AppointmentModel.count(), { alert: overdue > 0 || today > 0, title: `${today} hoy · ${overdue} vencida(s)` });
    }
    if (Session.can('work-orders')) this.setCount('navCountWorkOrders', WorkOrderModel.open().length, { hideZero: true });
    if (Session.can('my-day')) {
      const today = WorkOrderModel.filter(w => w.date === Utils.todayISO() && w.status !== 'cancelada' && w.status !== 'completada').length;
      this.setCount('navCountMyDay', today, { alert: today > 0, hideZero: true });
      this.setCount('navCountMyOrders', WorkOrderModel.open().length, { hideZero: true });
    }
    if (Session.can('trash')) this.setCount('navCountTrash', TrashModel.count(), { hideZero: true });
  },

  renderSync({ state, text }) {
    const pill = document.getElementById('syncPill');
    if (!pill) return;
    pill.dataset.state = state;
    UI.setText('syncText', text);
    const titles = {
      connected: 'Datos sincronizados con la nube (Firebase)',
      syncing: 'Guardando cambios en la nube…',
      offline: 'Sin conexión: los cambios se guardan en este equipo y se suben al reconectar',
      error: 'No se pudo sincronizar con la nube. Revisa la conexión.'
    };
    pill.title = titles[state] || '';
  },

  renderProfile() {
    const u = Session.current();
    if (!u) return;
    UI.setText('profileName', u.name || u.email);
    UI.setText('profileRole', Session.roleLabel());
    UI.setText('profileInitials', Utils.initials(u.name || u.email));
    const avatar = document.getElementById('profileInitials');
    if (avatar && u.role === 'tecnico' && u.color) avatar.style.background = u.color;
  }
};
