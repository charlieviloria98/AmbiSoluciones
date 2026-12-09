/**
 * CONTROLADOR · CALENDARIO
 * Rutas: "schedule" (gerencia y administración: visitas, citas y reuniones de todo el equipo) y
 * "my-calendar" (técnico y contador: sus visitas y las reuniones en las que participan).
 * Cada persona tiene su color. Gerencia y administración gestionan colores y disponibilidad.
 */
const CalendarCtrl = (() => {
  const state = {
    schedule: { view: 'week', date: Utils.todayISO(), tech: '' },
    'my-calendar': { view: 'week', date: Utils.todayISO(), tech: '' }
  };

  function route() {
    return Nav.currentRoute() === 'my-calendar' ? 'my-calendar' : 'schedule';
  }

  function canManage() {
    return Session.is('admin', 'gerente');
  }

  // ---------------- Eventos a pintar ----------------
  function fromMeeting(m) {
    const others = Math.max(0, (m.participants || []).length - 1);
    return {
      kind: 'mtg',
      id: m.id,
      date: m.date,
      start: m.start,
      end: m.end || '',
      durationMin: m.durationMin,
      title: m.title,
      subtitle: `Reunión · ${m.organizerName || ''}${others ? ` + ${others}` : ''}`,
      techId: m.organizerId,
      techName: m.organizerName || '',
      people: m.participants || [],
      // El color se guarda en la reunión: el técnico no puede leer el perfil del organizador
      color: UserModel.get(m.organizerId) ? UserModel.colorOf(m.organizerId) : m.color || UserModel.colorOf(m.organizerId),
      meeting: true,
      done: false
    };
  }

  function staffEvents(techFilter) {
    const events = [];
    const linkedApts = new Set();
    WorkOrderModel.all().forEach(w => {
      if (w.status === 'cancelada') return;
      if (w.appointmentId) linkedApts.add(w.appointmentId);
      events.push(fromWorkOrder(w));
    });
    AppointmentModel.all().forEach(a => {
      if (linkedApts.has(a.id)) return;
      // Sin técnico: se pinta con el color de quien la agendó (reunión comercial)
      const who = a.technicianId || a.ownerId || '';
      events.push({
        kind: 'apt',
        id: a.id,
        date: a.date,
        start: Utils.to24h(a.time),
        end: a.end || '',
        durationMin: a.durationMin,
        title: a.site && a.site.name ? `${a.company} · ${a.site.name}` : a.company,
        subtitle: `${a.meetingType || ''}${!a.technicianId && a.ownerName ? ' · ' + a.ownerName : ''}`,
        techId: who,
        techName: a.technicianName || a.ownerName || '',
        people: who ? [who] : [],
        color: UserModel.colorOf(who),
        done: false
      });
    });
    MeetingModel.all().forEach(m => events.push(fromMeeting(m)));
    return events.filter(ev => !techFilter || (techFilter === '__none' ? !(ev.people || []).length : (ev.people || []).includes(techFilter)));
  }

  function fromWorkOrder(w) {
    return {
      kind: 'wo',
      id: w.id,
      date: w.date,
      start: w.start,
      end: w.end,
      durationMin: w.durationMin,
      title: w.site && w.site.name ? `${w.company} · ${w.site.name}` : w.company,
      subtitle: `${w.technicianName || ''} · ${WorkOrderModel.statusConfig(w.status).label}`,
      techId: w.technicianId,
      techName: w.technicianName,
      people: [w.technicianId],
      color: UserModel.colorOf(w.technicianId),
      done: w.status === 'completada'
    };
  }

  // Calendario personal: sus órdenes de servicio (técnico) y sus reuniones
  function personalEvents() {
    const uid = Session.uid();
    const orders = Session.is('tecnico') ? WorkOrderModel.forTechnician(uid).filter(w => w.status !== 'cancelada').map(fromWorkOrder) : [];
    return [...orders, ...MeetingModel.forUser(uid).map(fromMeeting)];
  }

  // ---------------- Render ----------------
  function render() {
    const r = route();
    const st = state[r];
    const root = document.getElementById(`root-${r}`);
    if (!root) return;
    const isTech = r === 'my-calendar';
    const events = isTech ? personalEvents() : staffEvents(st.tech);
    const opts = {
      date: st.date,
      canCreate: true,
      availabilityFor: isTech ? (Session.current() || {}).availability || null : st.tech && st.tech !== '__none' ? UserModel.availabilityOf(st.tech) : null
    };
    const calendar = st.view === 'month' ? CalendarView.month(events, opts) : CalendarView.week(events, opts);
    const meetingBtn = `<button class="btn ${isTech ? 'btn--primary' : ''}" onclick="Meetings.openCreate()">${UI.icon('users-round')}<span>Nueva reunión</span></button>`;
    const head = isTech
      ? pageHead('Mi calendario', Session.is('tecnico')
        ? 'Tus visitas asignadas y tus reuniones. Haz clic en un espacio libre para agendar una reunión.'
        : 'Tus reuniones. Haz clic en un espacio libre para agendar una reunión e invitar al equipo.', 'calendar-range', meetingBtn)
      : pageHead('Calendario', 'Visitas, citas y reuniones de todo el equipo. Cada color corresponde a una persona; haz clic en un espacio libre para agendar.', 'calendar-range',
        `${meetingBtn}<button class="btn btn--primary" onclick="Agenda.openCreate('client')">${UI.icon('calendar-plus')}<span>Agendar visita</span></button>`);

    root.innerHTML = `
      ${head}
      ${CalendarView.toolbar({ view: st.view, date: st.date, techFilter: st.tech, showTechFilter: !isTech })}
      <div class="cal-layout ${isTech ? 'cal-layout--solo' : ''}">
        <div class="cal-main card">${calendar}</div>
        ${isTech ? '' : CalendarView.legend({ canManage: canManage(), techFilter: st.tech })}
      </div>`;
    UI.refreshIcons();
    // Lleva la vista semanal a la primera hora con actividad
    const body = root.querySelector('.cal-week__body');
    if (body && st.view === 'week') body.scrollTop = Math.max(0, (7 - CalendarView.HOUR_START) * CalendarView.PX_PER_HOUR);
  }

  function pageHead(title, desc, icon, actions) {
    return `
      <div class="page-head">
        <div>
          <div class="page-head__eyebrow">${UI.icon(icon)}Programación</div>
          <h1 class="page-head__title">${esc(title)}</h1>
          <p class="page-head__desc">${esc(desc)}</p>
        </div>
        <div class="page-head__actions">${actions}</div>
      </div>`;
  }

  // ---------------- Navegación de fechas ----------------
  function setView(v) { state[route()].view = v === 'month' ? 'month' : 'week'; render(); }
  function setTech(id) { state[route()].tech = id || ''; render(); }
  function today() { state[route()].date = Utils.todayISO(); render(); }
  function goDay(iso) { const st = state[route()]; st.date = iso; st.view = 'week'; render(); }

  function move(step) {
    const st = state[route()];
    const d = Utils.parseISODate(st.date) || new Date();
    if (st.view === 'month') d.setMonth(d.getMonth() + step, 1);
    else d.setDate(d.getDate() + step * 7);
    st.date = Utils.toISODate(d);
    render();
  }

  // Clic en un espacio libre de la semana → agendar a esa hora
  // Gerencia y administración eligen entre visita/cita con cliente y reunión interna; los demás, reunión.
  function createAt(e, iso) {
    let time = '08:00';
    if (e && e.currentTarget) {
      const rect = e.currentTarget.getBoundingClientRect();
      const minutes = CalendarView.HOUR_START * 60 + ((e.clientY - rect.top) / CalendarView.PX_PER_HOUR) * 60;
      time = Availability.fromMinutes(Math.max(0, Math.min(23 * 60 + 30, Math.floor(minutes / 30) * 30)));
    }
    if (!Session.can('calendar')) {
      Meetings.openCreate({ date: iso, time });
      return;
    }
    const person = state.schedule.tech && state.schedule.tech !== '__none' ? state.schedule.tech : '';
    const tech = person && (UserModel.get(person) || {}).role === 'tecnico' ? person : '';
    UI.mountModal({
      id: 'calendarChooser',
      icon: 'calendar-plus',
      title: '¿Qué quieres agendar?',
      subtitle: `${Utils.formatDateLong(iso)} · ${Utils.formatTime12h(time)}`,
      body: `
        <div class="cal-choice">
          <button type="button" class="cal-choice__opt" onclick="UI.closeModal('calendarChooser'); Agenda.openAt('${iso}', '${time}', '${esc(tech)}')">
            <span class="cal-choice__icon">${UI.icon('building-2')}</span>
            <span><b>Visita o cita con cliente</b><small>Visita técnica con orden de servicio o reunión con un prospecto o cliente</small></span>
          </button>
          <button type="button" class="cal-choice__opt" onclick="UI.closeModal('calendarChooser'); Meetings.openCreate({ date: '${iso}', time: '${time}' })">
            <span class="cal-choice__icon">${UI.icon('users-round')}</span>
            <span><b>Reunión interna</b><small>Con personas del equipo: gerencia, contabilidad o técnicos</small></span>
          </button>
        </div>`,
      foot: `<button type="button" class="btn" data-close-modal>Cancelar</button>`
    });
  }

  function openEvent(kind, id) {
    if (kind === 'mtg') {
      Meetings.open(id);
      return;
    }
    if (kind === 'wo') {
      WorkOrders.open(id);
      return;
    }
    const a = AppointmentModel.get(id);
    if (a) Drawer.openEntity(a.entityType, a.entityId);
  }

  // ---------------- Color y disponibilidad del técnico ----------------
  function editTechnician(uid) {
    if (!canManage()) return;
    const t = UserModel.get(uid);
    if (!t) return;
    const av = Availability.normalize(t.availability);
    const color = UserModel.colorOf(uid);
    UI.mountModal({
      id: 'techAvailabilityModal',
      icon: 'palette',
      title: `${Session.roleLabel(t.role)} · ${t.name}`,
      subtitle: 'Color en el calendario y disponibilidad laboral.',
      body: `
        <div class="field"><span class="field__label">Color en el calendario</span>
          <div class="color-picker" id="techColorPicker">
            ${AppConfig.technicianColors.map(c => `<button type="button" class="color-swatch ${c === color ? 'is-selected' : ''}" style="background:${c}" data-color="${c}" onclick="CalendarCtrl.pickColor(this)" aria-label="Color ${c}"></button>`).join('')}
          </div>
        </div>
        <div class="field" style="margin-top:14px"><span class="field__label">Días laborales</span>
          <div class="chips" id="techDays">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" class="chip ${av.days.includes(d) ? 'is-active' : ''}" data-day="${d}" onclick="this.classList.toggle('is-active')">${AppConfig.weekDays[d]}</button>`).join('')}</div>
        </div>
        <div class="form-grid" style="margin-top:14px">
          <div class="field"><label for="techStart">Hora de inicio</label><input type="time" id="techStart" value="${esc(av.start)}"></div>
          <div class="field"><label for="techEnd">Hora de fin</label><input type="time" id="techEnd" value="${esc(av.end)}"></div>
          <div class="field span-2"><label for="techAvNotes">Novedades (vacaciones, incapacidad…)</label><input type="text" id="techAvNotes" value="${esc(av.notes)}" placeholder="Opcional"></div>
        </div>`,
      foot: `<button type="button" class="btn" data-close-modal>Cancelar</button>
        <button type="button" class="btn btn--primary" onclick="CalendarCtrl.saveTechnician('${esc(uid)}')">${UI.icon('check')}<span>Guardar</span></button>`
    });
  }

  function pickColor(btn) {
    btn.parentElement.querySelectorAll('.color-swatch').forEach(b => b.classList.remove('is-selected'));
    btn.classList.add('is-selected');
  }

  function saveTechnician(uid) {
    const color = (document.querySelector('#techColorPicker .is-selected') || {}).dataset;
    const days = [...document.querySelectorAll('#techDays .is-active')].map(b => Number(b.dataset.day));
    const start = Forms.value('techStart');
    const end = Forms.value('techEnd');
    if (Availability.toMinutes(end) <= Availability.toMinutes(start)) {
      UI.toast('La hora de fin debe ser posterior a la de inicio.', 'error');
      return;
    }
    UserModel.update(uid, {
      color: color ? color.color : UserModel.colorOf(uid),
      availability: { days, start, end, notes: Forms.value('techAvNotes') }
    });
    UI.closeModal('techAvailabilityModal');
    UI.toast('Color y disponibilidad actualizados.');
  }

  function init() {
    Nav.register('schedule', render);
    Nav.register('my-calendar', render);
  }

  return { init, render, setView, setTech, today, goDay, move, createAt, openEvent, editTechnician, pickColor, saveTechnician };
})();
