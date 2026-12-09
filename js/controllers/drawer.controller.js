/**
 * CONTROLADOR · FICHA LATERAL
 * Abre la ficha de un prospecto, cliente o finalizado y guarda sus cambios.
 */
const Drawer = (() => {
  let state = null; // { type, id }

  function entity() {
    return state ? CrmService.findEntity(state.type, state.id) : null;
  }

  function openEntity(type, id) {
    const e = CrmService.findEntity(type, id);
    if (!e) {
      UI.toast('El registro ya no existe (pudo moverse o eliminarse).', 'info');
      return;
    }
    state = { type, id };
    const html = type === 'prospect' ? DrawerView.prospect(e) : type === 'client' ? DrawerView.client(e) : DrawerView.finished(e);
    UI.openDrawer(html);
    // El contador consulta la ficha, pero no la modifica (las reglas de la nube también lo impiden)
    const readonly = !Session.is('admin', 'gerente');
    const drawer = document.getElementById('detailDrawer');
    drawer.classList.toggle('is-readonly', readonly);
    if (readonly) drawer.querySelectorAll('#drawerContent input, #drawerContent textarea, #drawerContent select').forEach(el => { el.disabled = true; });
  }

  function close() {
    state = null;
    UI.closeDrawer();
  }

  function current() {
    return state;
  }

  function refresh() {
    if (state && UI.isDrawerOpen()) openEntity(state.type, state.id);
  }

  function pickStatus(btn) {
    btn.parentElement.querySelectorAll('.status-option').forEach(b => b.classList.remove('is-selected'));
    btn.classList.add('is-selected');
  }

  function selectedStatus() {
    const el = document.querySelector('#drawerContent .status-option.is-selected');
    return el ? el.dataset.status : null;
  }

  // Lee el formulario y aplica los cambios al modelo
  function collect() {
    const e = entity();
    if (!e || !state) return null;
    const v = Forms.value;
    const patch = {
      company: v('dfCompany') || e.company,
      contactPerson: v('dfContact') || e.contactPerson,
      phone: v('dfPhone') || e.phone,
      email: v('dfEmail'),
      nit: v('dfNit'),
      address: v('dfAddress'),
      notes: v('dfNotes')
    };
    if (state.type === 'prospect') {
      patch.status = selectedStatus() || e.status;
      patch.nextAction = v('dfNextAction');
      patch.estimatedValue = v('dfValue') || 'Por definir';
      patch.source = v('dfSource');
    } else if (state.type === 'client') {
      patch.operationalStatus = selectedStatus() || e.operationalStatus;
      patch.contractedValue = v('dfValue') || e.contractedValue;
      patch.lastServiceDate = v('dfLastService');
      const services = v('dfService').split('•').map(s => s.trim()).filter(Boolean);
      patch.services = services;
      patch.service = services.join(' • ');
    }
    return patch;
  }

  function save({ silent = false, keepOpen = false } = {}) {
    if (!state || state.type === 'finished-client' || !Session.is('admin', 'gerente')) return null;
    const patch = collect();
    if (!patch) return null;
    if (!patch.company) {
      UI.toast('El nombre de la empresa es obligatorio.', 'error');
      return null;
    }
    const model = CrmService.modelFor(state.type);
    const saved = model.update(state.id, patch);
    // Si dejó una fecha diligenciada sin pulsar "Agendar", se agenda automáticamente
    if (Forms.value('dfAptDate')) schedule({ silent: true });
    if (!silent) UI.toast(`Cambios guardados en ${saved.company}.`);
    if (!keepOpen) close();
    return saved;
  }

  function schedule({ silent = false } = {}) {
    if (!state) return;
    const date = Forms.value('dfAptDate');
    if (!date) {
      UI.toast('Selecciona la fecha de la cita.', 'error');
      const input = document.getElementById('dfAptDate');
      if (input) input.focus();
      return;
    }
    const apt = CrmService.scheduleAppointment(state.type, state.id, {
      date,
      time: Forms.value('dfAptTime') || '09:00',
      meetingType: Forms.value('dfAptType'),
      objective: Forms.value('dfAptNote')
    });
    if (!apt) return;
    ['dfAptDate', 'dfAptNote'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    const acc = document.getElementById('scheduleAccordion');
    if (acc) acc.classList.remove('is-open');
    refreshHistory();
    const next = document.getElementById(state.type === 'client' ? 'dfLastService' : 'dfNextAction');
    const e = entity();
    if (next && e) next.value = state.type === 'client' ? e.lastServiceDate : e.nextAction;
    if (!silent) UI.toast(`Cita agendada: ${Utils.formatDateLong(apt.date)}, ${apt.time}.`);
  }

  function refreshHistory() {
    const e = entity();
    const box = document.getElementById('drawerHistory');
    if (box && e) {
      box.innerHTML = DrawerView.historyHtml(state.type, e);
      UI.refreshIcons();
    }
  }

  async function markAttended(aptId) {
    if (!state) return;
    if (!(await AssignmentService.confirmAttended(aptId))) return;
    CrmService.markAttended(aptId, state.type, state.id);
    refreshHistory();
    UI.toast('Cita marcada como atendida.');
  }

  async function deleteAppointment(aptId) {
    if (!state) return;
    const ok = await UI.confirm({
      title: '¿Eliminar esta cita?',
      message: 'Se quitará de la agenda y del histórico de este registro.',
      icon: 'calendar-x',
      actions: [{ value: 'ok', label: 'Eliminar cita', variant: 'danger', icon: 'trash-2' }]
    });
    if (!ok) return;
    CrmService.deleteAppointment(aptId, state.type, state.id);
    refreshHistory();
    UI.toast('Cita eliminada.');
  }

  function convert() {
    if (!state || state.type !== 'prospect') return;
    const id = state.id;
    if (!save({ silent: true, keepOpen: true })) return;
    Prospects.convert(id);
  }

  return { openEntity, close, current, refresh, pickStatus, save, schedule, markAttended, deleteAppointment, convert };
})();
