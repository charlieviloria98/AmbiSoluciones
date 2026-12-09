/**
 * CONTROLADOR · REUNIONES INTERNAS
 * Crear, ver, editar y eliminar reuniones desde el calendario (todos los roles).
 * El organizador y los invitados las ven en su calendario y reciben recordatorios.
 */
const Meetings = (() => {
  let editingId = null;
  let selected = new Set();

  function team() {
    return UserModel.activeUsers().filter(u => u.id !== Session.uid());
  }

  function participantChips() {
    const people = team();
    if (!people.length) {
      return `<p class="field__hint">${Session.is('tecnico')
        ? 'La reunión quedará en tu calendario. Para invitar a más personas, pídele a la gerencia que la cree.'
        : 'No hay más personas activas en el equipo.'}</p>`;
    }
    const groups = Object.keys(AppConfig.roles).map(role => ({ role, list: people.filter(u => u.role === role) })).filter(g => g.list.length);
    return groups.map(g => `
      <div class="mtg-group">
        <small>${esc(AppConfig.roles[g.role].label)}</small>
        <div class="chips">${g.list.map(u => `
          <button type="button" class="chip mtg-chip ${selected.has(u.id) ? 'is-active' : ''}" data-uid="${esc(u.id)}" onclick="Meetings.toggle(this)">
            <span class="tech-dot" style="background:${esc(UserModel.colorOf(u.id))}"></span>${esc(u.name)}
          </button>`).join('')}</div>
      </div>`).join('');
  }

  function formHtml(m) {
    const durations = AppConfig.visitDurations;
    const dur = m ? Number(m.durationMin) || 60 : 60;
    return `
      <form id="meetingForm" onsubmit="Meetings.submit(event)" autocomplete="off">
        <div class="form-grid">
          <div class="field span-2"><label for="mtgTitle">Asunto <span class="req">*</span></label>
            <input type="text" id="mtgTitle" required maxlength="140" value="${esc(m ? m.title : '')}" placeholder="Ej: Comité de operaciones, revisión de cartera…"></div>
          <div class="field"><label for="mtgDate">Fecha <span class="req">*</span></label>
            <input type="date" id="mtgDate" required value="${esc(m ? m.date : Utils.todayISO())}" onchange="Meetings.check()"></div>
          <div class="form-grid" style="gap:12px">
            <div class="field"><label for="mtgStart">Hora <span class="req">*</span></label>
              <input type="time" id="mtgStart" required value="${esc(m ? m.start : '09:00')}" onchange="Meetings.check()"></div>
            <div class="field"><label for="mtgDuration">Duración</label>
              <select id="mtgDuration" onchange="Meetings.check()">${durations.map(d => `<option value="${d}" ${d === dur ? 'selected' : ''}>${d < 60 ? d + ' min' : (d / 60) + (d === 60 ? ' hora' : ' horas')}</option>`).join('')}</select></div>
          </div>
          <div class="field span-2"><label for="mtgLocation">Lugar o enlace</label>
            <input type="text" id="mtgLocation" maxlength="300" value="${esc(m ? m.location || '' : '')}" placeholder="Oficina, sala de juntas o enlace de videollamada"></div>
          <div class="field span-2"><span class="field__label">Invitados</span><div id="mtgPeople">${participantChips()}</div></div>
          <div class="field span-2"><label for="mtgNotes">Temas a tratar</label>
            <textarea id="mtgNotes" rows="3" maxlength="2000" placeholder="Opcional">${esc(m ? m.notes || '' : '')}</textarea></div>
        </div>
        <div id="mtgCheck" style="margin-top:12px"></div>
      </form>`;
  }

  function openCreate({ date = Utils.todayISO(), time = '09:00' } = {}) {
    editingId = null;
    selected = new Set();
    UI.mountModal({
      id: 'meetingModal',
      icon: 'users-round',
      title: 'Nueva reunión',
      subtitle: 'Quedará en tu calendario y en el de los invitados.',
      body: formHtml(null),
      foot: `<button type="button" class="btn" data-close-modal>Cancelar</button>
        <button type="submit" form="meetingForm" class="btn btn--primary" id="mtgSubmit">${UI.icon('calendar-check')}<span>Agendar reunión</span></button>`
    });
    document.getElementById('mtgDate').value = date;
    document.getElementById('mtgStart').value = time;
    check();
  }

  // Ver (y editar si es el organizador, gerencia o administración)
  function open(id) {
    const m = MeetingModel.get(id);
    if (!m) return;
    if (!MeetingModel.canEdit(m)) {
      UI.mountModal({
        id: 'meetingModal',
        icon: 'users-round',
        title: m.title,
        subtitle: `Organiza ${m.organizerName || ''}`,
        body: `
          <div class="spec-list">
            <div class="spec"><small>Fecha</small><span>${esc(Utils.formatDateLong(m.date))}</span></div>
            <div class="spec"><small>Hora</small><span>${esc(Utils.formatTime12h(m.start))} – ${esc(Utils.formatTime12h(m.end || MeetingModel.endOf(m.start, m.durationMin)))}</span></div>
            ${m.location ? `<div class="spec span-2"><small>Lugar o enlace</small><span>${esc(m.location)}</span></div>` : ''}
            <div class="spec span-2"><small>Participantes</small><span>${esc((m.participantNames || []).join(', '))}</span></div>
            ${m.notes ? `<div class="spec span-2"><small>Temas a tratar</small><span class="wo-text">${esc(m.notes)}</span></div>` : ''}
          </div>`,
        foot: `<button type="button" class="btn" data-close-modal>Cerrar</button>`
      });
      return;
    }
    editingId = id;
    selected = new Set((m.participants || []).filter(uid => uid !== m.organizerId));
    UI.mountModal({
      id: 'meetingModal',
      icon: 'users-round',
      title: 'Reunión',
      subtitle: `Organiza ${m.organizerName || ''}`,
      body: formHtml(m),
      foot: `<button type="button" class="btn btn--danger-ghost" onclick="Meetings.remove('${esc(id)}')">${UI.icon('trash-2')}<span>Eliminar</span></button>
        <span style="flex:1"></span>
        <button type="button" class="btn" data-close-modal>Cancelar</button>
        <button type="submit" form="meetingForm" class="btn btn--primary" id="mtgSubmit">${UI.icon('check')}<span>Guardar cambios</span></button>`
    });
    check();
  }

  function toggle(btn) {
    const uid = btn.dataset.uid;
    if (selected.has(uid)) selected.delete(uid); else selected.add(uid);
    btn.classList.toggle('is-active', selected.has(uid));
    check();
  }

  // Avisa (sin bloquear) si alguno de los participantes ya tiene algo a esa hora
  function check() {
    const box = document.getElementById('mtgCheck');
    if (!box) return;
    const date = Forms.value('mtgDate');
    const start = Availability.toMinutes(Forms.value('mtgStart'));
    if (!date || start === null) { box.innerHTML = ''; return; }
    const cand = { start, end: start + (Number(Forms.value('mtgDuration')) || 60) };
    const organizer = editingId ? (MeetingModel.get(editingId) || {}).organizerId : Session.uid();
    const people = [organizer, ...selected];
    const clashes = [];
    people.forEach(uid => {
      const hit = Availability.busyFor(uid, date, { ignoreMeetingId: editingId }).find(b => Availability.overlaps(b, cand));
      if (hit) clashes.push(`${UserModel.nameOf(uid) === 'Sin asignar' ? 'Tú' : UserModel.nameOf(uid)}: ${hit.label} (${Availability.fromMinutes(hit.start)}–${Availability.fromMinutes(hit.end)})`);
    });
    box.innerHTML = clashes.length
      ? `<div class="callout callout--amber">${UI.icon('alert-triangle')}<div><strong>Cruces de horario:</strong><br>${clashes.map(c => esc(c)).join('<br>')}</div></div>`
      : `<div class="callout callout--green">${UI.icon('check-circle-2')}<div>Sin cruces de horario para ${people.length === 1 ? 'ti' : 'los participantes'}.</div></div>`;
  }

  function submit(e) {
    e.preventDefault();
    const title = Forms.value('mtgTitle');
    const date = Forms.value('mtgDate');
    const start = Forms.value('mtgStart');
    if (!title || !date || !start) {
      UI.toast('Completa asunto, fecha y hora.', 'error');
      return;
    }
    const durationMin = Number(Forms.value('mtgDuration')) || 60;
    const current = editingId ? MeetingModel.get(editingId) : null;
    const organizerId = current ? current.organizerId : Session.uid();
    const organizerName = current ? current.organizerName : (Session.current() || {}).name || '';
    const participants = [organizerId, ...[...selected].filter(uid => uid !== organizerId)];
    const participantNames = participants.map(uid => (uid === organizerId ? organizerName : UserModel.nameOf(uid)));
    const data = {
      title: title.slice(0, 140),
      date,
      start,
      end: MeetingModel.endOf(start, durationMin),
      durationMin,
      location: Forms.value('mtgLocation').slice(0, 300),
      notes: (document.getElementById('mtgNotes').value || '').trim().slice(0, 2000),
      participants,
      participantNames
    };
    if (current) {
      MeetingModel.update(current.id, data);
      UI.toast('Reunión actualizada.');
    } else {
      MeetingModel.add({ id: Utils.uid('RN'), ...data, organizerId, organizerName, color: UserModel.colorOf(organizerId), createdAt: Utils.nowISO() });
      UI.toast(participants.length > 1 ? `Reunión agendada con ${participants.length - 1} invitado(s).` : 'Reunión agendada en tu calendario.');
    }
    UI.closeModal('meetingModal');
  }

  async function remove(id) {
    const m = MeetingModel.get(id);
    if (!MeetingModel.canEdit(m)) return;
    const ok = await UI.confirm({
      title: 'Eliminar reunión',
      message: `Se quitará <strong>${esc(m.title)}</strong> del calendario de todos los participantes.`,
      icon: 'calendar-x',
      tone: 'red',
      actions: [{ value: 'ok', label: 'Eliminar', variant: 'danger', icon: 'trash-2' }]
    });
    if (!ok) return;
    MeetingModel.remove(id);
    UI.closeModal('meetingModal');
    UI.toast('Reunión eliminada.');
  }

  return { openCreate, open, toggle, check, submit, remove };
})();
