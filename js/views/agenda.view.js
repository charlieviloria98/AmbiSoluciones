/**
 * VISTA · AGENDA DE CITAS
 */
const AgendaView = {
  renderTabs(active) {
    const el = document.getElementById('calendarFilterTabs');
    if (!el) return;
    const all = AppointmentModel.all();
    const tabs = [
      { id: 'all', label: 'Todas', count: all.length, icon: 'calendar-days' },
      { id: 'today', label: 'Hoy', count: AppointmentModel.today().length, dot: 'dot--green' },
      { id: 'overdue', label: 'Vencidas', count: AppointmentModel.overdue().length, dot: 'dot--red' },
      { id: 'prospects', label: 'Prospectos', count: all.filter(a => a.entityType === 'prospect').length, dot: 'dot--amber' },
      { id: 'clients', label: 'Clientes', count: all.filter(a => a.entityType === 'client').length, dot: 'dot--blue' }
    ];
    el.innerHTML = tabs.map(t => `
      <button class="tab ${active === t.id ? 'is-active' : ''}" onclick="Agenda.setFilter('${t.id}')">
        ${t.icon ? UI.icon(t.icon) : `<span class="dot ${t.dot}"></span>`}${t.label}<span class="tab__count">${t.count}</span>
      </button>`).join('');
  },

  dayTitle(date) {
    const diff = Utils.daysFromToday(date);
    if (diff === null) return 'Sin fecha definida';
    const long = Utils.formatDateLong(date);
    if (diff === 0) return `Hoy · ${long}`;
    if (diff === 1) return `Mañana · ${long}`;
    if (diff < 0) return `${long} · Vencida`;
    return long;
  },

  event(a) {
    const isClient = a.entityType === 'client';
    const wa = Utils.whatsappUrl(a.phone);
    return `
      <div class="event ${isClient ? 'event--client' : ''}" id="apt-${esc(a.id)}">
        <div class="event__time"><b>${esc(a.time || '—')}</b><small>${esc(Utils.relativeDayLabel(a.date))}</small></div>
        <div style="min-width:0">
          <div class="event__head">
            ${UI.badge(isClient ? 'Cliente' : 'Prospecto', isClient ? 'blue' : 'amber')}
            <span class="event__company">${esc(a.company)}</span>
            <span class="event__type">· ${esc(a.meetingType || 'Cita')}</span>
            ${a.site && a.site.name ? `<span class="site-tag">${UI.icon('map-pin')}${esc(a.site.name)}</span>` : ''}
          </div>
          ${a.objective ? `<div class="event__objective">${esc(a.objective)}</div>` : ''}
          ${a.technicianId ? `<div class="event__tech"><span class="tech-dot" style="background:${esc(UserModel.colorOf(a.technicianId))}"></span>${esc(a.technicianName || UserModel.nameOf(a.technicianId))}${a.end ? ` · hasta ${esc(Utils.formatTime12h(a.end))}` : ''}</div>` : ''}
          <div class="event__meta">
            ${a.contactPerson ? `<span>${UI.icon('user')}${esc(a.contactPerson)}</span>` : ''}
            ${a.phone ? `<span>${UI.icon('phone')}${esc(a.phone)}</span>` : ''}
            ${wa ? `<a href="${wa}" target="_blank" rel="noopener">${UI.icon('message-circle')}WhatsApp</a>` : ''}
            ${a.address ? `<span>${UI.icon('map-pin')}${esc(a.address)}</span>` : ''}
          </div>
        </div>
        <div class="event__actions">
          <button class="btn btn--sm" onclick="Drawer.openEntity('${a.entityType}', '${esc(a.entityId)}')">${UI.icon('external-link')}<span>Ficha</span></button>
          <button class="btn btn--sm btn--primary" onclick="Agenda.markAttended('${esc(a.id)}')">${UI.icon('check')}<span>Atendida</span></button>
        </div>
      </div>`;
  },

  renderList(list, hasQuery) {
    const el = document.getElementById('agendaContainer');
    if (!el) return;
    if (list.length === 0) {
      el.innerHTML = UI.emptyState({
        icon: hasQuery ? 'search-x' : 'calendar-check',
        title: hasQuery ? 'Sin resultados' : '¡Estás al día!',
        text: hasQuery ? 'No hay citas que coincidan con la búsqueda.' : 'No hay citas pendientes en este filtro.',
        action: hasQuery ? '' : `<button class="btn btn--primary" onclick="Agenda.openCreate()">${UI.icon('calendar-plus')}<span>Agendar cita</span></button>`
      });
      UI.refreshIcons();
      return;
    }
    const groups = new Map();
    list.forEach(a => {
      const key = a.date || '';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(a);
    });
    const today = Utils.todayISO();
    el.innerHTML = `<div class="agenda">${[...groups.entries()].map(([date, items]) => `
      <div class="agenda-day ${date === today ? 'is-today' : ''} ${date && date < today ? 'is-overdue' : ''}">
        <div class="agenda-day__head">
          <span class="agenda-day__label">${UI.icon(date && date < today ? 'alert-circle' : 'calendar')}${esc(this.dayTitle(date))}</span>
          ${UI.badge(`${items.length} ${items.length === 1 ? 'cita' : 'citas'}`, date === today ? 'green' : 'outline')}
        </div>
        ${items.map(a => this.event(a)).join('')}
      </div>`).join('')}</div>`;
    UI.refreshIcons();
  },

  renderTechnicianOptions() {
    const tech = document.getElementById('aptTechnician');
    if (tech) {
      tech.innerHTML = `<option value="">Sin técnico (reunión comercial)</option>` +
        UserModel.technicians().map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
    }
    const dur = document.getElementById('aptDuration');
    if (dur) {
      dur.innerHTML = AppConfig.visitDurations.map(d => `<option value="${d}" ${d === 60 ? 'selected' : ''}>${d < 60 ? d + ' min' : (d / 60).toString().replace('.', ',') + (d === 60 ? ' hora' : ' horas')}</option>`).join('');
    }
  },

  // Formulario del modal
  renderEntityOptions(type, selectedId) {
    const select = document.getElementById('aptEntitySelect');
    if (!select) return;
    const list = type === 'client' ? ClientModel.all() : ProspectModel.all();
    select.innerHTML = list.length
      ? list.map(e => `<option value="${esc(e.id)}" ${e.id === selectedId ? 'selected' : ''}>${esc(e.company)} — ${esc(e.contactPerson || '')}</option>`).join('')
      : `<option value="">No hay ${type === 'client' ? 'clientes' : 'prospectos'} registrados</option>`;
    const types = document.getElementById('aptMeetingType');
    if (types) types.innerHTML = AppConfig.meetingTypes[type].map(t => `<option>${esc(t)}</option>`).join('');
    document.querySelectorAll('[data-apt-type]').forEach(b => b.classList.toggle('is-active', b.dataset.aptType === type));
  }
};
