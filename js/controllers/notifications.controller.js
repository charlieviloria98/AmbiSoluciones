/**
 * CONTROLADOR · NOTIFICACIONES Y RECORDATORIOS
 * Alertas calculadas a partir de los datos, según el rol:
 *  - Citas/visitas que se acercan (hoy, mañana y en 2 días), vencidas y en curso.
 *  - Gerencia: prospectos sin seguimiento, visitas completadas por los técnicos.
 *  - Contador: trabajos por facturar y facturas vencidas.
 *  - Técnico: sus visitas próximas y pendientes.
 * Al hacer clic en una notificación se marca como leída y desaparece.
 * Además, cuando una cita está por empezar (≤ 60 min) o es al día siguiente,
 * aparece un recordatorio flotante que se cierra con un clic.
 */
const Notifications = (() => {
  const SOON_DAYS = 2;
  const POPUP_MINUTES = 60;
  let dismissed = new Set();
  let shownPopups = new Set();
  let current = [];
  let timer = null;

  function key(name) {
    return `${AppConfig.storagePrefix}${name}_${Session.uid() || 'anon'}`;
  }

  function loadState() {
    try { dismissed = new Set(JSON.parse(localStorage.getItem(key('dismissed_notifications')) || '[]')); } catch (e) { dismissed = new Set(); }
    try { shownPopups = new Set(JSON.parse(localStorage.getItem(key('reminders_shown')) || '[]')); } catch (e) { shownPopups = new Set(); }
  }

  function persist() {
    localStorage.setItem(key('dismissed_notifications'), JSON.stringify([...dismissed].slice(-400)));
    localStorage.setItem(key('reminders_shown'), JSON.stringify([...shownPopups].slice(-400)));
  }

  // ---------------- Eventos de calendario según el rol ----------------
  // Reuniones internas en las que participa la persona (todos los roles)
  function meetingItems() {
    return MeetingModel.forUser(Session.uid()).map(m => ({
      id: m.id, date: m.date, start: m.start, company: m.title,
      what: `Reunión${m.organizerId === Session.uid() ? '' : ' · organiza ' + (m.organizerName || '')}`, where: m.location || '',
      meeting: true,
      open: () => Meetings.open(m.id)
    }));
  }

  function calendarItems() {
    return [...roleItems(), ...meetingItems()];
  }

  function roleItems() {
    if (Session.is('tecnico')) {
      return WorkOrderModel.forTechnician(Session.uid())
        .filter(w => w.status === 'asignada' || w.status === 'en_progreso')
        .map(w => ({
          id: w.id, date: w.date, start: w.start, company: w.company,
          what: w.meetingType || 'Visita técnica', where: w.address || '',
          open: () => WorkOrders.open(w.id)
        }));
    }
    if (Session.is('admin', 'gerente')) {
      return AppointmentModel.all().map(a => ({
        id: a.id, date: a.date, start: Utils.to24h(a.time), company: a.company,
        what: `${a.meetingType || 'Cita'}${a.technicianName ? ' · ' + a.technicianName : ''}`, where: a.address || '',
        // Visita técnica de un prospecto: abre su lista de chequeo (encima de la ficha)
        open: () => (TechVisit.applies(a) ? TechVisit.openFromAppointment(a.id) : Drawer.openEntity(a.entityType, a.entityId))
      }));
    }
    return [];
  }

  function whenLabel(item) {
    const diff = Utils.daysFromToday(item.date);
    const time = item.start ? Utils.formatTime12h(item.start) : '';
    if (diff === 0) return `Hoy ${time}`;
    if (diff === 1) return `Mañana ${time}`;
    return `${Utils.relativeDayLabel(item.date)} ${time}`;
  }

  function build() {
    const list = [];
    const today = Utils.todayISO();

    calendarItems().forEach(it => {
      const diff = Utils.daysFromToday(it.date);
      if (diff === null) return;
      const stamp = `${it.id}:${it.date}:${it.start || ''}`;
      if (diff < 0) {
        if (it.meeting) return; // una reunión pasada no queda "vencida"
        list.push({ id: `overdue:${stamp}`, tone: 'red', icon: 'alert-circle', title: `Vencida: ${it.company}`, desc: `${it.what} · sin cerrar`, time: Utils.relativeDayLabel(it.date), run: it.open, order: 0 });
      } else if (diff <= SOON_DAYS) {
        list.push({
          id: `soon:${stamp}`, tone: diff === 0 ? 'green' : 'amber', icon: diff === 0 ? 'calendar-check' : 'calendar-clock',
          title: `${whenLabel(it)} · ${it.company}`, desc: it.what + (it.where ? ` · ${it.where}` : ''),
          time: diff === 0 ? 'Hoy' : diff === 1 ? 'Mañana' : `En ${diff} días`, run: it.open, order: 1 + diff
        });
      }
    });

    if (Session.is('admin', 'gerente')) {
      const first = StatusModel.firstId();
      ProspectModel.all()
        .filter(p => p.status === first && !AppointmentModel.forEntity('prospect', p.id).length)
        .slice(0, 5)
        .forEach(p => list.push({
          id: `new:${p.id}`, tone: 'amber', icon: 'phone-call', title: `Contactar a ${p.company}`,
          desc: `Prospecto nuevo sin cita agendada${p.contactPerson ? ' · ' + p.contactPerson : ''}`, time: 'Seguimiento',
          run: () => Drawer.openEntity('prospect', p.id), order: 5
        }));
      WorkOrderModel.filter(w => w.status === 'completada' && w.completedAt && Utils.daysFromToday(w.completedAt.slice(0, 10)) >= -3)
        .forEach(w => list.push({
          id: `done:${w.id}`, tone: 'green', icon: 'clipboard-check', title: `Visita completada: ${w.company}`,
          desc: `${w.technicianName} · ${WorkOrderModel.progress(w).done}/${WorkOrderModel.progress(w).total} tareas · acta firmada`,
          time: Utils.relativeDayLabel(w.completedAt.slice(0, 10)), run: () => WorkOrders.open(w.id), order: 4
        }));
    }

    if (Session.is('admin', 'contador')) {
      // Lo pendiente de verdad: visitas completadas y clientes "por facturar" que aún no tienen factura
      Accounting.pendingBilling().forEach(g => list.push({
        id: `bill:${g.key}:${g.workOrders.map(w => w.id).join(',')}`, tone: 'amber', icon: 'receipt', title: `Facturar a ${g.company}`,
        desc: g.workOrders.length ? `${g.workOrders.length} visita(s) completada(s) sin factura` : `Servicio ejecutado · ${Utils.formatMoney(g.estimate)}`,
        time: 'Facturación', run: () => Nav.go('billing'), order: 6
      }));
    } else if (Session.is('gerente')) {
      ClientModel.byStatus('por_facturar').forEach(c => list.push({
        id: `bill:${c.id}:${c.updatedAt || ''}`, tone: 'amber', icon: 'receipt', title: `Por facturar: ${c.company}`,
        desc: 'Servicio ejecutado; contabilidad debe facturarlo', time: 'Facturación',
        run: () => Drawer.openEntity('client', c.id), order: 6
      }));
    }

    if (Session.is('admin', 'contador')) {
      InvoiceModel.filter(inv => inv.status === 'emitida' && inv.dueDate && inv.dueDate < today).forEach(inv => list.push({
        id: `due:${inv.id}:${inv.dueDate}`, tone: 'red', icon: 'alarm-clock', title: `Factura vencida ${inv.number || ''} · ${inv.company}`,
        desc: `Venció ${Utils.relativeDayLabel(inv.dueDate).toLowerCase()} · saldo por cobrar`, time: 'Cartera',
        run: () => Nav.go('billing'), order: 3
      }));
    }

    return list.filter(n => !dismissed.has(n.id)).sort((a, b) => a.order - b.order);
  }

  // ---------------- Panel desplegable ----------------
  function render() {
    if (!Session.current()) return;
    current = build();
    const count = document.getElementById('notificationsCount');
    count.hidden = current.length === 0;
    count.textContent = current.length > 9 ? '9+' : current.length;
    const badge = document.getElementById('notificationsBadge');
    badge.textContent = current.length ? `${current.length} sin leer` : 'Sin alertas';
    badge.className = `badge ${current.length ? 'badge--red' : 'badge--gray'}`;
    const clear = document.getElementById('notificationsClear');
    if (clear) clear.hidden = current.length === 0;
    document.getElementById('notificationsList').innerHTML = current.length
      ? current.map((n, i) => `
        <div class="notif" onclick="Notifications.open(${i})" title="Clic para abrir y marcar como leída">
          <div class="notif__icon notif__icon--${n.tone}">${UI.icon(n.icon)}</div>
          <div class="notif__body">
            <div class="notif__title">${esc(n.title)}</div>
            <div class="notif__desc">${esc(n.desc)}</div>
            <div class="notif__time">${esc(n.time)}</div>
          </div>
          <button class="icon-btn icon-btn--sm notif__dismiss" onclick="event.stopPropagation(); Notifications.dismiss(${i})" data-tip="Marcar como leída">${UI.icon('check')}</button>
        </div>`).join('')
      : UI.emptyState({ icon: 'bell-off', title: 'Todo al día', text: 'No hay alertas pendientes.', compact: true });
    UI.refreshIcons();
  }

  function toggle(e) {
    if (e) e.stopPropagation();
    const dd = document.getElementById('notificationsDropdown');
    const willOpen = !dd.classList.contains('is-open');
    if (willOpen) render();
    dd.classList.toggle('is-open', willOpen);
  }

  function close() {
    const dd = document.getElementById('notificationsDropdown');
    if (dd) dd.classList.remove('is-open');
  }

  // Abrir = marcar como leída (desaparece) y llevar al registro
  function open(i) {
    const n = current[i];
    if (!n) return;
    dismissed.add(n.id);
    persist();
    close();
    render();
    n.run();
  }

  function dismiss(i) {
    const n = current[i];
    if (!n) return;
    dismissed.add(n.id);
    persist();
    render();
  }

  function dismissAll() {
    current.forEach(n => dismissed.add(n.id));
    persist();
    render();
  }

  function openCalendar() {
    close();
    Nav.go(Session.can('schedule') ? 'schedule' : Session.can('my-calendar') ? 'my-calendar' : Session.home());
  }

  // ---------------- Recordatorios flotantes ----------------
  function checkReminders() {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const today = Utils.todayISO();
    const tomorrow = Utils.todayISO(1);
    calendarItems().forEach(it => {
      const start = Availability.toMinutes(it.start);
      let kind = null;
      if (it.date === today && start !== null && start - nowMin <= POPUP_MINUTES && start - nowMin >= -15) kind = 'now';
      else if (it.date === tomorrow) kind = 'tomorrow';
      if (!kind) return;
      const id = `${kind}:${it.id}:${it.date}:${it.start || ''}`;
      if (shownPopups.has(id)) return;
      shownPopups.add(id);
      persist();
      showPopup(it, kind);
    });
  }

  function showPopup(it, kind) {
    const stack = document.getElementById('reminderStack') || (() => {
      const el = document.createElement('div');
      el.id = 'reminderStack';
      el.className = 'reminder-stack';
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
      return el;
    })();
    const start = Availability.toMinutes(it.start);
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const mins = start === null ? null : start - nowMin;
    const lead = kind === 'now'
      ? (mins !== null && mins > 0 ? `Empieza en ${mins} min` : 'Empieza ahora')
      : `Mañana ${Utils.formatTime12h(it.start)}`;
    const card = document.createElement('div');
    card.className = `reminder reminder--${kind}`;
    card.setAttribute('role', 'alert');
    card.title = 'Clic para cerrar';
    card.innerHTML = `
      <span class="reminder__icon">${UI.icon(kind === 'now' ? 'bell-ring' : 'calendar-clock')}</span>
      <div class="reminder__body">
        <small>${esc(lead)}</small>
        <b>${esc(it.company)}</b>
        <span>${esc(it.what)}${it.where ? ' · ' + esc(it.where) : ''}</span>
        <button type="button" class="reminder__open">Ver detalle</button>
      </div>
      <span class="reminder__x">${UI.icon('x')}</span>`;
    const remove = () => {
      card.classList.add('is-leaving');
      setTimeout(() => card.remove(), 220);
    };
    card.addEventListener('click', e => {
      if (e.target.closest('.reminder__open')) it.open();
      remove();
    });
    stack.appendChild(card);
    while (stack.children.length > 4) stack.firstElementChild.remove();
    UI.refreshIcons();
  }

  function startReminders() {
    loadState();
    render();
    if (timer) clearInterval(timer);
    // Primera revisión cuando ya llegaron los datos de la nube
    setTimeout(checkReminders, 4000);
    timer = setInterval(() => { checkReminders(); render(); }, 60000);
  }

  function init() {
    loadState();
    document.addEventListener('click', e => {
      if (!e.target.closest('#notificationsDropdown')) close();
    });
  }

  return { init, render, toggle, close, open, dismiss, dismissAll, openCalendar, startReminders };
})();
