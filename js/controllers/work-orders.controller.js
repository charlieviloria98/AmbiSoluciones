/**
 * CONTROLADOR · ÓRDENES DE SERVICIO (supervisión)
 * Ruta "work-orders": la gerencia revisa que todo esté en orden (avance, evidencias,
 * firmas), edita tareas, reprograma o cancela. El contador la consulta para facturar.
 * open(id) abre el panel de cualquier orden; en el técnico abre el modo de ejecución.
 */
const WorkOrders = (() => {
  let filter = 'open';
  let tech = '';
  let panelId = null;

  // ---------------- Lista ----------------
  function render() {
    const root = document.getElementById('root-work-orders');
    if (!root) return;
    const q = Forms.value('woSearch');
    const all = WorkOrderModel.all();
    const counts = {
      open: all.filter(w => w.status === 'asignada' || w.status === 'en_progreso').length,
      today: all.filter(w => w.date === Utils.todayISO() && w.status !== 'cancelada').length,
      completada: all.filter(w => w.status === 'completada').length,
      cancelada: all.filter(w => w.status === 'cancelada').length,
      all: all.length
    };
    const list = all.filter(w => {
      const okFilter = filter === 'all'
        || (filter === 'open' && (w.status === 'asignada' || w.status === 'en_progreso'))
        || (filter === 'today' && w.date === Utils.todayISO() && w.status !== 'cancelada')
        || w.status === filter;
      return okFilter && (!tech || w.technicianId === tech) && Utils.matches(q, w.company, w.technicianName, w.address, w.services, w.meetingType);
    });
    // Completadas: las más recientes primero
    if (filter === 'completada') list.sort((a, b) => String(b.completedAt || b.date).localeCompare(String(a.completedAt || a.date)));

    const tab = (id, label, icon) => `<button class="tab ${filter === id ? 'is-active' : ''}" onclick="WorkOrders.setFilter('${id}')">${UI.icon(icon)}${label}<span class="tab__count">${counts[id]}</span></button>`;
    const wasFocused = document.activeElement && document.activeElement.id === 'woSearch';
    root.innerHTML = `
      <div class="page-head">
        <div>
          <div class="page-head__eyebrow">${UI.icon('clipboard-check')}Operación</div>
          <h1 class="page-head__title">Órdenes de servicio</h1>
          <p class="page-head__desc">Visitas asignadas a los técnicos: avance de la lista de chequeo, evidencias y actas firmadas.</p>
        </div>
        <div class="page-head__actions">
          <button class="btn" onclick="WorkOrders.exportCsv()">${UI.icon('download')}<span>Exportar</span></button>
          ${Session.can('schedule') ? `<button class="btn btn--primary" onclick="Nav.go('schedule')">${UI.icon('calendar-range')}<span>Calendario</span></button>` : ''}
        </div>
      </div>
      <div class="toolbar">
        <div class="tabs">
          ${tab('open', 'Abiertas', 'loader')}${tab('today', 'Hoy', 'sun')}${tab('completada', 'Completadas', 'check-circle-2')}${tab('cancelada', 'Canceladas', 'x-circle')}${tab('all', 'Todas', 'list')}
        </div>
        <div class="toolbar__group">
          <select class="input input--sm" style="width:auto" onchange="WorkOrders.setTech(this.value)" aria-label="Técnico">
            <option value="">Todos los técnicos</option>
            ${UserModel.technicians({ includeInactive: true }).map(t => `<option value="${esc(t.id)}" ${tech === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
          </select>
          <div class="search">${UI.icon('search')}<input type="search" id="woSearch" placeholder="Buscar cliente, técnico…" value="${esc(q)}" oninput="WorkOrders.onSearch()"></div>
        </div>
      </div>
      ${WorkOrdersView.list(list, !!q)}`;
    if (wasFocused) {
      const input = document.getElementById('woSearch');
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
    UI.refreshIcons();
  }

  function setFilter(id) { filter = id; render(); }
  function setTech(id) { tech = id; render(); }
  const onSearch = Utils.debounce(render, 150);

  function exportCsv() {
    const rows = WorkOrderModel.all();
    Utils.exportCsv(`Ordenes_servicio_${Utils.todayISO()}.csv`, [
      { label: 'Código', value: w => WorkOrderModel.code(w) },
      { label: 'Cliente', value: 'company' },
      { label: 'Técnico', value: 'technicianName' },
      { label: 'Fecha', value: 'date' },
      { label: 'Inicio', value: 'start' },
      { label: 'Fin', value: 'end' },
      { label: 'Estado', value: w => WorkOrderModel.statusConfig(w.status).label },
      { label: 'Tareas realizadas', value: w => `${WorkOrderModel.progress(w).done}/${WorkOrderModel.progress(w).total}` },
      { label: 'Servicios', value: w => (w.services || []).join(' | ') },
      { label: 'Completada', value: 'completedAt' },
      { label: 'Observaciones', value: 'observations' }
    ], rows);
    UI.toast(`Se exportaron ${rows.length} órdenes.`);
  }

  // ---------------- Panel de detalle ----------------
  function open(id) {
    const wo = WorkOrderModel.get(id);
    if (!wo) {
      UI.toast('La orden ya no existe.', 'info');
      return;
    }
    panelId = id;
    const mode = Session.is('tecnico') ? 'tech' : 'staff';
    UI.openDrawer(WorkOrdersView.panel(wo, mode));
    document.getElementById('detailDrawer').classList.remove('is-readonly');
    loadEvidence(wo, mode === 'tech' && wo.status === 'en_progreso');
  }

  async function loadEvidence(wo, editable) {
    const list = await EvidenceStore.list(wo);
    const box = document.getElementById('woEvidence');
    if (!box || panelId !== wo.id) return;
    box.innerHTML = WorkOrdersView.evidenceGrid(list, editable);
    UI.refreshIcons();
  }

  function refreshPanel() {
    if (panelId && isPanelOpen()) open(panelId);
  }

  function isPanelOpen() {
    return !!panelId && UI.isDrawerOpen();
  }

  function closePanel() {
    panelId = null;
    UI.closeDrawer();
  }

  function currentId() {
    return isPanelOpen() ? panelId : null;
  }

  function viewPhoto(src) {
    const safe = Utils.safeDataImage(src);
    if (!safe) return;
    UI.mountModal({ id: 'photoModal', size: 'lg', icon: 'image', title: 'Evidencia', body: `<img src="${safe}" alt="Evidencia" class="photo-full">` });
  }

  async function previewReport(id) {
    const wo = WorkOrderModel.get(id);
    if (!wo) return;
    QuotePdf.openCustom({
      title: `Acta de servicio · ${wo.company}`,
      subtitle: 'Lista de chequeo, evidencias y firmas (sin valores).',
      key: `report|${wo.id}|${wo.updatedAt || ''}`,
      render: () => ServiceReport.render(wo),
      fileName: ServiceReport.fileName(wo)
    });
  }

  // ---------------- Acciones de la gerencia ----------------
  async function cancel(id) {
    const wo = WorkOrderModel.get(id);
    if (!wo) return;
    const ok = await UI.confirm({
      title: 'Cancelar orden de servicio',
      message: `La visita de <strong>${esc(wo.company)}</strong> asignada a <strong>${esc(wo.technicianName)}</strong> se cancelará y se liberará el espacio en su calendario.`,
      actions: [{ value: 'ok', label: 'Cancelar orden', variant: 'danger', icon: 'x-circle' }]
    });
    if (!ok) return;
    AssignmentService.cancel(id);
    closePanel();
    UI.toast('Orden cancelada.');
  }

  function editTasks(id) {
    const wo = WorkOrderModel.get(id);
    if (!wo) return;
    UI.mountModal({
      id: 'woTasksModal',
      size: 'lg',
      icon: 'list-plus',
      title: `Tareas · ${wo.company}`,
      subtitle: 'Una tarea por línea. Las tareas ya marcadas por el técnico conservan su estado.',
      body: `
        <div class="field"><label for="woTasksText">Lista de chequeo</label>
          <textarea id="woTasksText" rows="10">${esc((wo.tasks || []).map(t => t.text).join('\n'))}</textarea></div>
        <div class="field" style="margin-top:12px"><label for="woInstr">Instrucciones para el técnico</label>
          <textarea id="woInstr" rows="3">${esc(wo.instructions || '')}</textarea></div>`,
      foot: `<button type="button" class="btn" data-close-modal>Cancelar</button>
        <button type="button" class="btn btn--primary" onclick="WorkOrders.saveTasks('${esc(id)}')">${UI.icon('check')}<span>Guardar</span></button>`
    });
  }

  function saveTasks(id) {
    const lines = document.getElementById('woTasksText').value.split('\n').map(s => s.trim()).filter(Boolean);
    if (!lines.length) {
      UI.toast('Deja al menos una tarea.', 'error');
      return;
    }
    AssignmentService.updateTasks(id, lines, Forms.value('woInstr'));
    UI.closeModal('woTasksModal');
    refreshPanel();
    UI.toast('Tareas actualizadas. El técnico las verá de inmediato.');
  }

  function reschedule(id) {
    const wo = WorkOrderModel.get(id);
    if (!wo) return;
    UI.mountModal({
      id: 'woRescheduleModal',
      icon: 'calendar-cog',
      tone: 'blue',
      title: `Reprogramar · ${wo.company}`,
      subtitle: 'Cambia el técnico, la fecha o la hora de la visita.',
      body: `
        <div class="form-grid">
          <div class="field span-2"><label for="rsTech">Técnico</label>
            <select id="rsTech" onchange="WorkOrders.checkReschedule('${esc(id)}')">${UserModel.technicians().map(t => `<option value="${esc(t.id)}" ${t.id === wo.technicianId ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
          <div class="field"><label for="rsDate">Fecha</label><input type="date" id="rsDate" value="${esc(wo.date)}" onchange="WorkOrders.checkReschedule('${esc(id)}')"></div>
          <div class="field"><label for="rsStart">Hora</label><input type="time" id="rsStart" value="${esc(wo.start)}" onchange="WorkOrders.checkReschedule('${esc(id)}')"></div>
          <div class="field span-2"><label for="rsDuration">Duración</label>
            <select id="rsDuration" onchange="WorkOrders.checkReschedule('${esc(id)}')">${AppConfig.visitDurations.map(d => `<option value="${d}" ${d === Number(wo.durationMin) ? 'selected' : ''}>${d} min</option>`).join('')}</select></div>
          <div class="field span-2" id="rsCheck"></div>
        </div>`,
      foot: `<button type="button" class="btn" data-close-modal>Cancelar</button>
        <button type="button" class="btn btn--primary" onclick="WorkOrders.saveReschedule('${esc(id)}')">${UI.icon('check')}<span>Guardar</span></button>`
    });
    checkReschedule(id);
  }

  function checkReschedule(id) {
    const wo = WorkOrderModel.get(id);
    const box = document.getElementById('rsCheck');
    if (!wo || !box) return null;
    const res = Availability.check(Forms.value('rsTech'), Forms.value('rsDate'), Forms.value('rsStart'), Number(Forms.value('rsDuration')) || 60, {
      ignoreAppointmentId: wo.appointmentId,
      ignoreWorkOrderId: wo.id
    });
    box.innerHTML = res.ok
      ? `<div class="callout callout--green">${UI.icon('check-circle-2')}<div>Horario disponible.</div></div>`
      : `<div class="callout callout--amber">${UI.icon('alert-triangle')}<div>${res.reasons.map(r => esc(r)).join('<br>')}</div></div>`;
    UI.refreshIcons();
    return res;
  }

  function saveReschedule(id) {
    const res = AssignmentService.reschedule(id, {
      technicianId: Forms.value('rsTech'),
      date: Forms.value('rsDate'),
      start: Forms.value('rsStart'),
      durationMin: Number(Forms.value('rsDuration'))
    });
    if (!res) {
      UI.toast('No se pudo reprogramar.', 'error');
      return;
    }
    UI.closeModal('woRescheduleModal');
    refreshPanel();
    UI.toast(`Visita reprogramada: ${Utils.formatDateLong(res.date)}, ${Utils.formatTime12h(res.start)} · ${res.technicianName}.`);
  }

  function init() {
    Nav.register('work-orders', render);
  }

  return {
    init, render, setFilter, setTech, onSearch, exportCsv,
    open, refreshPanel, isPanelOpen, closePanel, currentId, viewPhoto, previewReport, loadEvidence,
    cancel, editTasks, saveTasks, reschedule, checkReschedule, saveReschedule
  };
})();
