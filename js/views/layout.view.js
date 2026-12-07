/**
 * VISTA · ESTRUCTURA GENERAL
 * Menú lateral (ruta activa y contadores), título de la sección e indicador de nube.
 */
const LayoutView = {
  setActiveRoute(route) {
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('is-active', v.id === `view-${route}`));
    document.querySelectorAll('.nav__item').forEach(a => a.classList.toggle('is-active', a.dataset.route === route));
    const cfg = AppConfig.routes[route];
    UI.setText('currentSectionTitle', cfg ? cfg.title : '');
    document.title = `${cfg ? cfg.title + ' · ' : ''}Ambisoluciones CRM`;
  },

  renderCounts() {
    UI.setText('navCountProspects', ProspectModel.count());
    UI.setText('navCountClients', ClientModel.count());
    UI.setText('navCountFinished', FinishedClientModel.count());
    UI.setText('navCountCatalog', ServiceModel.count());

    const agenda = document.getElementById('navCountAgenda');
    if (agenda) {
      const overdue = AppointmentModel.overdue().length;
      const today = AppointmentModel.today().length;
      agenda.textContent = AppointmentModel.count();
      agenda.classList.toggle('nav__count--alert', overdue > 0 || today > 0);
      agenda.title = `${today} hoy · ${overdue} vencida(s)`;
    }

    const trash = document.getElementById('navCountTrash');
    if (trash) {
      const n = TrashModel.count();
      trash.textContent = n;
      trash.hidden = n === 0;
    }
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
    UI.setText('profileName', AppConfig.user.name);
    UI.setText('profileRole', AppConfig.user.role);
    UI.setText('profileInitials', AppConfig.user.initials);
  }
};
