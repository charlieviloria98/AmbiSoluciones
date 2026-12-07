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
    setFormType(type, entityId);
    document.getElementById('aptDate').value = Utils.todayISO();
    document.getElementById('aptTime').value = '09:00';
    UI.openModal('appointmentModal');
  }

  function setFormType(type, entityId = '') {
    formType = type === 'client' ? 'client' : 'prospect';
    AgendaView.renderEntityOptions(formType, entityId);
    UI.refreshIcons();
  }

  function submitCreate(e) {
    e.preventDefault();
    const entityId = Forms.value('aptEntitySelect');
    if (!entityId) {
      UI.toast('Selecciona una empresa.', 'error');
      return;
    }
    const apt = CrmService.scheduleAppointment(formType, entityId, {
      date: Forms.value('aptDate'),
      time: Forms.value('aptTime'),
      meetingType: Forms.value('aptMeetingType'),
      objective: Forms.value('aptObjective')
    });
    if (!apt) {
      UI.toast('No se pudo agendar la cita.', 'error');
      return;
    }
    UI.closeModal('appointmentModal');
    UI.toast(`Cita con ${apt.company}: ${Utils.formatDateLong(apt.date)}, ${apt.time}.`);
  }

  function markAttended(aptId) {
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

  return { init, render, setFilter, onSearch, openCreate, setFormType, submitCreate, markAttended };
})();
