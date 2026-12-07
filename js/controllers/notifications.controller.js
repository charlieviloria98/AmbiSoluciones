/**
 * CONTROLADOR · NOTIFICACIONES
 * Alertas reales calculadas a partir de los datos: citas de hoy, citas vencidas,
 * prospectos nuevos sin seguimiento y clientes por facturar.
 * Las alertas descartadas se recuerdan en este equipo.
 */
const Notifications = (() => {
  const KEY = AppConfig.storagePrefix + 'dismissed_notifications';
  let dismissed = new Set(JSON.parse(localStorage.getItem(KEY) || '[]'));

  function build() {
    const list = [];
    AppointmentModel.overdue().forEach(a => list.push({
      id: `overdue:${a.id}`, tone: 'red', icon: 'alert-circle',
      title: `Cita vencida: ${a.company}`,
      desc: `${a.meetingType || 'Cita'} · sin marcar como atendida`,
      time: Utils.relativeDayLabel(a.date),
      run: () => Drawer.openEntity(a.entityType, a.entityId)
    }));
    AppointmentModel.today().forEach(a => list.push({
      id: `today:${a.id}`, tone: 'green', icon: 'calendar-check',
      title: `Hoy ${a.time || ''} · ${a.company}`,
      desc: a.meetingType || 'Cita programada',
      time: 'Hoy',
      run: () => Drawer.openEntity(a.entityType, a.entityId)
    }));
    const first = StatusModel.firstId();
    ProspectModel.all()
      .filter(p => p.status === first && !AppointmentModel.forEntity('prospect', p.id).length)
      .slice(0, 5)
      .forEach(p => list.push({
        id: `new:${p.id}`, tone: 'amber', icon: 'phone-call',
        title: `Contactar a ${p.company}`,
        desc: `Prospecto nuevo sin cita agendada${p.contactPerson ? ' · ' + p.contactPerson : ''}`,
        time: 'Seguimiento',
        run: () => Drawer.openEntity('prospect', p.id)
      }));
    ClientModel.byStatus('por_facturar').forEach(c => list.push({
      id: `bill:${c.id}:${c.updatedAt || ''}`, tone: 'amber', icon: 'receipt',
      title: `Facturar a ${c.company}`,
      desc: `Servicio ejecutado · ${Utils.formatMoney(c.contractedValue)}`,
      time: 'Facturación',
      run: () => Drawer.openEntity('client', c.id)
    }));
    return list.filter(n => !dismissed.has(n.id));
  }

  let current = [];

  function render() {
    current = build();
    const count = document.getElementById('notificationsCount');
    count.hidden = current.length === 0;
    count.textContent = current.length > 9 ? '9+' : current.length;
    const badge = document.getElementById('notificationsBadge');
    badge.textContent = current.length ? `${current.length} pendiente${current.length === 1 ? '' : 's'}` : 'Sin alertas';
    badge.className = `badge ${current.length ? 'badge--red' : 'badge--gray'}`;
    document.getElementById('notificationsList').innerHTML = current.length
      ? current.map((n, i) => `
        <div class="notif" onclick="Notifications.open(${i})">
          <div class="notif__icon notif__icon--${n.tone}">${UI.icon(n.icon)}</div>
          <div class="notif__body">
            <div class="notif__title">${esc(n.title)}</div>
            <div class="notif__desc">${esc(n.desc)}</div>
            <div class="notif__time">${esc(n.time)}</div>
          </div>
          <button class="icon-btn icon-btn--sm notif__dismiss" onclick="event.stopPropagation(); Notifications.dismiss(${i})" data-tip="Descartar">${UI.icon('x')}</button>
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
    document.getElementById('notificationsDropdown').classList.remove('is-open');
  }

  function open(i) {
    const n = current[i];
    if (!n) return;
    close();
    n.run();
  }

  function dismiss(i) {
    const n = current[i];
    if (!n) return;
    dismissed.add(n.id);
    localStorage.setItem(KEY, JSON.stringify([...dismissed].slice(-300)));
    render();
  }

  function init() {
    document.addEventListener('click', e => {
      if (!e.target.closest('#notificationsDropdown')) close();
    });
  }

  return { init, render, toggle, close, open, dismiss };
})();
