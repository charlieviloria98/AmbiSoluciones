/**
 * CONTROLADOR · CALENDARIO
 * Rutas: "schedule" (gerencia y administración: todas las citas y visitas) y
 * "my-calendar" (técnico: solo sus órdenes de servicio).
 * Gerencia y administración gestionan el color y la disponibilidad de cada técnico.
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
      events.push({
        kind: 'apt',
        id: a.id,
        date: a.date,
        start: Utils.to24h(a.time),
        end: a.end || '',
        durationMin: a.durationMin,
        title: a.company,
        subtitle: a.meetingType || '',
        techId: a.technicianId || '',
        techName: a.technicianName || '',
        color: UserModel.colorOf(a.technicianId || ''),
        done: false
      });
    });
    return events.filter(ev => !techFilter || (techFilter === '__none' ? !ev.techId : ev.techId === techFilter));
  }

  function fromWorkOrder(w) {
    return {
      kind: 'wo',
      id: w.id,
      date: w.date,
      start: w.start,
      end: w.end,
      durationMin: w.durationMin,
      title: w.company,
      subtitle: `${w.technicianName || ''} · ${WorkOrderModel.statusConfig(w.status).label}`,
      techId: w.technicianId,
      techName: w.technicianName,
      color: UserModel.colorOf(w.technicianId),
      done: w.status === 'completada'
    };
  }

  function techEvents() {
    return WorkOrderModel.forTechnician(Session.uid()).filter(w => w.status !== 'cancelada').map(fromWorkOrder);
  }

  // ---------------- Render ----------------
  function render() {
    const r = route();
    const st = state[r];
    const root = document.getElementById(`root-${r}`);
    if (!root) return;
    const isTech = r === 'my-calendar';
    const events = isTech ? techEvents() : staffEvents(st.tech);
    const opts = {
      date: st.date,
      canCreate: !isTech && Session.can('calendar'),
      availabilityFor: isTech ? (Session.current() || {}).availability || null : st.tech && st.tech !== '__none' ? UserModel.availabilityOf(st.tech) : null
    };
    const calendar = st.view === 'month' ? CalendarView.month(events, opts) : CalendarView.week(events, opts);
    const head = isTech
      ? pageHead('Mi calendario', 'Tus visitas asignadas. Las horas sombreadas están fuera de tu disponibilidad.', 'calendar-range', '')
      : pageHead('Calendario', 'Espacios ocupados por técnico. Haz clic en un espacio libre para agendar; cada color corresponde a un técnico.', 'calendar-range',
        `<button class="btn btn--primary" onclick="Agenda.openCreate('client')">${UI.icon('calendar-plus')}<span>Agendar visita</span></button>`);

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
  function createAt(e, iso) {
    if (!Session.can('calendar')) return;
    let time = '08:00';
    if (e && e.currentTarget) {
      const rect = e.currentTarget.getBoundingClientRect();
      const minutes = CalendarView.HOUR_START * 60 + ((e.clientY - rect.top) / CalendarView.PX_PER_HOUR) * 60;
      time = Availability.fromMinutes(Math.max(0, Math.min(23 * 60 + 30, Math.floor(minutes / 30) * 30)));
    }
    const tech = state.schedule.tech && state.schedule.tech !== '__none' ? state.schedule.tech : '';
    Agenda.openAt(iso, time, tech);
  }

  function openEvent(kind, id) {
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
      title: `Técnico · ${t.name}`,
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
    UI.toast('Disponibilidad del técnico actualizada.');
  }

  function init() {
    Nav.register('schedule', render);
    Nav.register('my-calendar', render);
  }

  return { init, render, setView, setTech, today, goDay, move, createAt, openEvent, editTechnician, pickColor, saveTechnician };
})();
