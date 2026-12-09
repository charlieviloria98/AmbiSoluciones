/**
 * CONTROLADOR · ASISTENTE DE ASIGNACIÓN DE TÉCNICO
 * Se abre al convertir un prospecto en cliente o desde la ficha del cliente.
 * 1. Disponibilidad del cliente (días y horario).
 * 2. Técnicos sugeridos con los primeros horarios libres que coinciden con el cliente.
 * 3. Tareas (lista de chequeo) según los servicios y la propuesta aceptada.
 * 4. Agenda la visita y crea la orden de servicio para el técnico.
 */
const Assignment = (() => {
  let state = null;

  function entity() {
    return state ? CrmService.findEntity(state.entityType, state.entityId) : null;
  }

  // ---------------- Vista ----------------
  function dayChips(av) {
    const order = [1, 2, 3, 4, 5, 6, 0];
    return order.map(d => `<button type="button" class="chip ${av.days.includes(d) ? 'is-active' : ''}" data-day="${d}" onclick="Assignment.toggleDay(${d})">${AppConfig.weekDays[d]}</button>`).join('');
  }

  function availabilitySection(av) {
    return `
      <div class="qe-section">
        <div class="qe-section__head"><div class="qe-section__title"><span class="qe-step">1</span>Disponibilidad del cliente</div></div>
        <div class="form-grid form-grid--3">
          <div class="field span-all"><span class="field__label">Días en que puede recibir la visita</span><div class="chips" id="asgDays">${dayChips(av)}</div></div>
          <div class="field"><label for="asgCliStart">Desde</label><input type="time" id="asgCliStart" value="${esc(av.start)}" onchange="Assignment.refresh()"></div>
          <div class="field"><label for="asgCliEnd">Hasta</label><input type="time" id="asgCliEnd" value="${esc(av.end)}" onchange="Assignment.refresh()"></div>
          <div class="field"><label for="asgCliNotes">Observaciones de acceso</label><input type="text" id="asgCliNotes" value="${esc(av.notes)}" placeholder="Ej: solo con permiso de vigilancia"></div>
        </div>
      </div>`;
  }

  function visitSection(e) {
    const types = AppConfig.meetingTypes[state.entityType === 'client' ? 'client' : 'prospect'];
    const techs = UserModel.technicians();
    return `
      <div class="qe-section">
        <div class="qe-section__head"><div class="qe-section__title"><span class="qe-step">2</span>Técnico y horario</div></div>
        <div class="form-grid form-grid--3">
          <div class="field"><label for="asgType">Tipo de visita</label><select id="asgType">${types.map(t => `<option>${esc(t)}</option>`).join('')}</select></div>
          <div class="field"><label for="asgDuration">Duración estimada</label>
            <select id="asgDuration" onchange="Assignment.refresh()">${AppConfig.visitDurations.map(d => `<option value="${d}" ${d === state.duration ? 'selected' : ''}>${durationLabel(d)}</option>`).join('')}</select></div>
          <div class="field"><label for="asgFrom">Buscar desde</label><input type="date" id="asgFrom" value="${esc(state.fromDate)}" onchange="Assignment.refresh()"></div>
        </div>
        <div class="asg-suggest" id="asgSuggest"></div>
        <div class="asg-pick">
          <div class="form-grid form-grid--3">
            <div class="field"><label for="asgTech">Técnico <span class="req">*</span></label>
              <select id="asgTech" onchange="Assignment.check()"><option value="">Selecciona…</option>${techs.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select></div>
            <div class="field"><label for="asgDate">Fecha <span class="req">*</span></label><input type="date" id="asgDate" onchange="Assignment.check()"></div>
            <div class="field"><label for="asgStart">Hora <span class="req">*</span></label><input type="time" id="asgStart" onchange="Assignment.check()"></div>
          </div>
          <div id="asgCheck"></div>
        </div>
      </div>`;
  }

  function tasksSection(e) {
    const tasks = Checklists.suggestedTasks(e);
    return `
      <div class="qe-section">
        <div class="qe-section__head">
          <div class="qe-section__title"><span class="qe-step">3</span>Lo que debe hacer el técnico</div>
          <span class="muted" style="font-size:var(--fs-sm)">Desmarca lo que no aplique o agrega tareas</span>
        </div>
        <div class="task-edit" id="asgTasks">${tasks.map(t => taskRow(t.text, t.source)).join('')}</div>
        <div class="task-add">
          <input type="text" class="input" id="asgNewTask" placeholder="Nueva tarea para el técnico…" onkeydown="if(event.key==='Enter'){event.preventDefault();Assignment.addTask()}">
          <button type="button" class="btn btn--sm" onclick="Assignment.addTask()">${UI.icon('plus')}<span>Agregar</span></button>
        </div>
        <div class="field" style="margin-top:14px">
          <label for="asgInstructions">Instrucciones para el técnico</label>
          <textarea id="asgInstructions" rows="3" placeholder="Persona que recibe, EPP requeridos, zonas prioritarias…">${esc(e.notes || '')}</textarea>
          <span class="field__hint">El técnico no ve valores, cotizaciones ni información financiera.</span>
        </div>
      </div>`;
  }

  function taskRow(text, source = '') {
    return `
      <label class="task-edit__row" data-task-row>
        <input type="checkbox" checked>
        <input type="text" class="input input--sm" value="${esc(text)}">
        ${source ? `<span class="task-edit__src">${esc(source)}</span>` : ''}
      </label>`;
  }

  function durationLabel(min) {
    if (min < 60) return `${min} min`;
    const h = min / 60;
    return `${String(h).replace('.', ',')} ${h === 1 ? 'hora' : 'horas'}`;
  }

  function suggestionsHtml() {
    const techs = UserModel.technicians();
    if (!techs.length) {
      return `<div class="callout callout--amber">${UI.icon('alert-triangle')}<div>No hay técnicos activos. Crea usuarios con rol <strong>Técnico</strong> en <strong>Usuarios y roles</strong>.</div></div>`;
    }
    const av = readAvailability();
    if (!av.days.length) return `<div class="callout callout--amber">${UI.icon('calendar-x')}<div>Marca al menos un día de disponibilidad del cliente.</div></div>`;
    const list = Availability.suggest({ clientAvailability: av, duration: state.duration, fromDate: state.fromDate });
    return `
      <div class="asg-suggest__title">${UI.icon('sparkles')}Técnicos sugeridos según la disponibilidad del cliente y del técnico</div>
      ${list.map(({ tech, slots, load }) => `
        <div class="asg-tech ${slots.length ? '' : 'is-empty'}">
          <div class="asg-tech__who">
            <span class="tech-dot" style="background:${esc(UserModel.colorOf(tech.id))}"></span>
            <div>
              <div class="asg-tech__name">${esc(tech.name)}</div>
              <div class="asg-tech__meta">${esc(Availability.describe(tech.availability))} · ${load} visita(s) esta semana</div>
            </div>
          </div>
          <div class="asg-tech__slots">
            ${slots.length ? slots.map(s => `
              <button type="button" class="slot-btn ${isSelected(tech.id, s) ? 'is-selected' : ''}" onclick="Assignment.pick('${esc(tech.id)}', '${s.date}', '${s.start}')">
                <b>${esc(Utils.formatDateShort(s.date).replace(/ \d{4}$/, ''))}</b><span>${esc(Utils.formatTime12h(s.start))}</span>
              </button>`).join('') : '<span class="muted" style="font-size:var(--fs-sm)">Sin horarios compatibles en las próximas 2 semanas</span>'}
          </div>
        </div>`).join('')}`;
  }

  function isSelected(techId, slot) {
    return state.pick && state.pick.techId === techId && state.pick.date === slot.date && state.pick.start === slot.start;
  }

  // ---------------- Lectura del formulario ----------------
  function readAvailability() {
    const days = [...document.querySelectorAll('#asgDays [data-day].is-active')].map(b => Number(b.dataset.day));
    return Availability.normalize({ days, start: Forms.value('asgCliStart'), end: Forms.value('asgCliEnd'), notes: Forms.value('asgCliNotes') });
  }

  function readTasks() {
    return [...document.querySelectorAll('#asgTasks [data-task-row]')]
      .filter(row => row.querySelector('input[type=checkbox]').checked)
      .map(row => row.querySelector('input[type=text]').value.trim())
      .filter(Boolean);
  }

  // ---------------- Acciones ----------------
  /**
   * @param {'client'|'prospect'} entityType
   * @param {string} entityId
   * @param {{reason?:string}} [opts]
   */
  function open(entityType, entityId, { reason = '' } = {}) {
    const e = CrmService.findEntity(entityType, entityId);
    if (!e) return;
    state = { entityType, entityId, duration: 120, fromDate: Utils.todayISO(), pick: null };
    const av = Availability.normalize(e.availability);
    UI.mountModal({
      id: 'assignModal',
      size: 'xl',
      icon: 'user-cog',
      tone: 'blue',
      title: `Asignar técnico · ${e.company}`,
      subtitle: reason || 'Elige el técnico según la disponibilidad del cliente y del técnico.',
      dismissable: false,
      body: availabilitySection(av) + visitSection(e) + tasksSection(e),
      foot: `
        <button type="button" class="btn" data-close-modal>Ahora no</button>
        <button type="button" class="btn btn--primary" id="asgSubmit" onclick="Assignment.submit()">${UI.icon('calendar-check')}<span>Asignar y agendar</span></button>`
    });
    refresh();
  }

  function toggleDay(d) {
    const btn = document.querySelector(`#asgDays [data-day="${d}"]`);
    if (btn) btn.classList.toggle('is-active');
    refresh();
  }

  function refresh() {
    if (!state) return;
    state.duration = Number(Forms.value('asgDuration')) || state.duration;
    state.fromDate = Forms.value('asgFrom') || Utils.todayISO();
    const box = document.getElementById('asgSuggest');
    if (box) box.innerHTML = suggestionsHtml();
    check();
    UI.refreshIcons();
  }

  function pick(techId, date, start) {
    state.pick = { techId, date, start };
    document.getElementById('asgTech').value = techId;
    document.getElementById('asgDate').value = date;
    document.getElementById('asgStart').value = start;
    document.querySelectorAll('#asgSuggest .slot-btn').forEach(b => b.classList.remove('is-selected'));
    const box = document.getElementById('asgSuggest');
    if (box) box.innerHTML = suggestionsHtml();
    check();
    UI.refreshIcons();
  }

  function check() {
    const box = document.getElementById('asgCheck');
    if (!box) return null;
    const techId = Forms.value('asgTech');
    const date = Forms.value('asgDate');
    const start = Forms.value('asgStart');
    if (!techId || !date || !start) {
      box.innerHTML = '';
      return null;
    }
    const result = Availability.check(techId, date, start, state.duration, { clientAvailability: readAvailability() });
    box.innerHTML = result.ok
      ? `<div class="callout callout--green">${UI.icon('check-circle-2')}<div><strong>${esc(UserModel.nameOf(techId))}</strong> está disponible el ${esc(Utils.formatDateLong(date))} a las ${esc(Utils.formatTime12h(start))}.</div></div>`
      : `<div class="callout callout--amber">${UI.icon('alert-triangle')}<div>${result.reasons.map(r => esc(r)).join('<br>')}</div></div>`;
    UI.refreshIcons();
    return result;
  }

  function addTask() {
    const input = document.getElementById('asgNewTask');
    const text = input ? input.value.trim() : '';
    if (!text) return;
    document.getElementById('asgTasks').insertAdjacentHTML('beforeend', taskRow(text, 'Agregada'));
    input.value = '';
    input.focus();
  }

  async function submit() {
    const e = entity();
    if (!e) return;
    const technicianId = Forms.value('asgTech');
    const date = Forms.value('asgDate');
    const start = Forms.value('asgStart');
    if (!technicianId || !date || !start) {
      UI.toast('Elige un técnico, la fecha y la hora (o toca un horario sugerido).', 'error');
      return;
    }
    const tasks = readTasks();
    if (!tasks.length) {
      UI.toast('Deja al menos una tarea para el técnico.', 'error');
      return;
    }
    const result = check();
    if (result && !result.ok) {
      const go = await UI.confirm({
        title: 'Horario con observaciones',
        message: `${result.reasons.map(r => esc(r)).join('<br>')}<br><br>¿Deseas asignar la visita de todos modos?`,
        icon: 'alert-triangle',
        tone: 'amber',
        actions: [{ value: 'ok', label: 'Asignar de todos modos', variant: 'primary' }]
      });
      if (!go) return;
    }
    // Se guarda la disponibilidad del cliente para próximas asignaciones
    CrmService.modelFor(state.entityType).update(e.id, { availability: readAvailability() });
    const res = AssignmentService.createVisit({
      entityType: state.entityType,
      entityId: e.id,
      technicianId,
      date,
      start,
      durationMin: state.duration,
      meetingType: Forms.value('asgType'),
      instructions: Forms.value('asgInstructions'),
      tasks
    });
    if (!res) {
      UI.toast('No se pudo asignar la visita.', 'error');
      return;
    }
    UI.closeModal('assignModal');
    state = null;
    if (Drawer.current()) Drawer.refresh();
    UI.toast(`Visita asignada a ${res.workOrder.technicianName}: ${Utils.formatDateLong(date)}, ${Utils.formatTime12h(start)}.`);
  }

  return { open, toggleDay, refresh, pick, check, addTask, submit };
})();
