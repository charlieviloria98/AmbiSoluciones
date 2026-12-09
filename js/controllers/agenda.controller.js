/**
 * CONTROLADOR · AGENDA
 */
const Agenda = (() => {
  let filter = 'all';
  let formType = 'prospect';

  function render() {
    AgendaView.renderTabs(filter);
    const q = Forms.value('searchCalendarInput');
    const today = Utils.todayISO();
    const list = AppointmentModel.all().filter(a => {
      const okFilter = filter === 'all'
        || (filter === 'today' && a.date === today)
        || (filter === 'overdue' && a.date && a.date < today)
        || (filter === 'prospects' && a.entityType === 'prospect')
        || (filter === 'clients' && a.entityType === 'client');
      return okFilter && Utils.matches(q, a.company, a.contactPerson, a.meetingType, a.objective, a.service);
    });
    AgendaView.renderList(list, !!q);
  }

  function setFilter(id) {
    filter = id;
    render();
  }

  const onSearch = Utils.debounce(render, 120);

  function openCreate(type = 'prospect', entityId = '') {
    const form = document.getElementById('appointmentForm');
    if (form) form.reset();
    const siteBox = document.getElementById('aptSiteBox');
    if (siteBox && !siteBox.children.length) siteBox.innerHTML = SiteForm.fieldsHtml('apt');
    // El bloque de tareas se arma de nuevo en cada apertura (EPP e insumos en blanco)
    document.getElementById('aptPlannerBox').innerHTML = TaskPlanner.html('apt');
    setFormType(type, entityId);
    document.getElementById('aptDate').value = Utils.todayISO();
    document.getElementById('aptTime').value = '09:00';
    AgendaView.renderTechnicianOptions();
    checkSlot();
    UI.openModal('appointmentModal');
  }

  // Abre el modal con fecha y hora ya elegidas (clic en un espacio libre del calendario)
  function openAt(date, time, technicianId = '') {
    openCreate('client');
    document.getElementById('aptDate').value = date;
    if (time) document.getElementById('aptTime').value = time;
    if (technicianId) document.getElementById('aptTechnician').value = technicianId;
    checkSlot();
  }

  // Valida en vivo el espacio del técnico elegido
  function checkSlot() {
    const box = document.getElementById('aptSlotCheck');
    if (!box) return;
    const techId = Forms.value('aptTechnician');
    // Con técnico se arma su orden de servicio: lista de chequeo, EPP, insumos e instrucciones
    const planner = document.getElementById('aptPlannerBlock');
    if (planner) planner.hidden = !techId;
    const objective = document.getElementById('aptObjectiveField');
    if (objective) objective.hidden = !!techId;
    if (!techId) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    const entity = CrmService.findEntity(formType, Forms.value('aptEntitySelect'));
    const res = Availability.check(techId, Forms.value('aptDate'), Forms.value('aptTime'), Number(Forms.value('aptDuration')) || 60, {
      clientAvailability: entity && entity.availability ? entity.availability : null
    });
    box.hidden = false;
    box.innerHTML = res.ok
      ? `<div class="callout callout--green">${UI.icon('check-circle-2')}<div>Espacio libre en el calendario de <strong>${esc(UserModel.nameOf(techId))}</strong>. Se creará su orden de servicio con la lista de chequeo.</div></div>`
      : `<div class="callout callout--amber">${UI.icon('alert-triangle')}<div>${res.reasons.map(r => esc(r)).join('<br>')}</div></div>`;
    UI.refreshIcons();
  }

  function setFormType(type, entityId = '') {
    formType = type === 'client' ? 'client' : 'prospect';
    AgendaView.renderEntityOptions(formType, entityId);
    onEntityChange();
    UI.refreshIcons();
  }

  // Al cambiar la empresa se cargan sus sedes
  function onEntityChange() {
    const entity = CrmService.findEntity(formType, Forms.value('aptEntitySelect'));
    SiteForm.bind('apt', formType, entity ? entity.id : '');
    TaskPlanner.load('apt', entity);
    const instr = document.getElementById('aptInstructions');
    if (instr) instr.value = entity ? String(entity.notes || '') : '';
    checkSlot();
  }

  function submitCreate(e) {
    e.preventDefault();
    const entityId = Forms.value('aptEntitySelect');
    if (!entityId) {
      UI.toast('Selecciona una empresa.', 'error');
      return;
    }
    const siteError = SiteForm.validate(SiteForm.read('apt'));
    if (siteError) {
      UI.toast(siteError, 'error');
      return;
    }
    // La sede queda guardada en la empresa para las próximas citas
    const site = ClientSites.remember(formType, entityId, SiteForm.read('apt'));
    const technicianId = Forms.value('aptTechnician');
    const durationMin = Number(Forms.value('aptDuration')) || 60;
    let apt = null;
    if (technicianId) {
      // Con técnico: la cita ocupa su calendario y se crea su orden de servicio
      const plan = TaskPlanner.read('apt');
      if (!plan.tasks.length) {
        UI.toast('Deja al menos una tarea en la lista de chequeo del técnico.', 'error');
        return;
      }
      const res = AssignmentService.createVisit({
        entityType: formType,
        entityId,
        technicianId,
        date: Forms.value('aptDate'),
        start: Forms.value('aptTime'),
        durationMin,
        meetingType: Forms.value('aptMeetingType'),
        instructions: plan.instructions,
        site,
        tasks: plan.tasks,
        ppe: plan.ppe,
        supplies: plan.supplies
      });
      apt = res && res.appointment;
    } else {
      apt = CrmService.scheduleAppointment(formType, entityId, {
        date: Forms.value('aptDate'),
        time: Forms.value('aptTime'),
        meetingType: Forms.value('aptMeetingType'),
        objective: Forms.value('aptObjective'),
        site,
        durationMin
      });
    }
    if (!apt) {
      UI.toast('No se pudo agendar la cita.', 'error');
      return;
    }
    UI.closeModal('appointmentModal');
    UI.toast(`Cita con ${apt.company}${site.name ? ' (' + site.name + ')' : ''}: ${Utils.formatDateLong(apt.date)}, ${apt.time}.`);
  }

  async function markAttended(aptId) {
    if (!(await AssignmentService.confirmAttended(aptId))) return;
    const card = document.getElementById(`apt-${aptId}`);
    if (card) card.classList.add('is-leaving');
    setTimeout(() => {
      const apt = CrmService.markAttended(aptId);
      if (apt) UI.toast(`Cita con ${apt.company} atendida y guardada en su histórico.`);
    }, 220);
  }

  function init() {
    Nav.register('calendar', render);
  }

  return { init, render, setFilter, onSearch, openCreate, openAt, checkSlot, setFormType, onEntityChange, submitCreate, markAttended };
})();
