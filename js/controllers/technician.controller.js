/**
 * CONTROLADOR · TRABAJO DEL TÉCNICO
 * Rutas "my-day" y "my-orders" y la ejecución de una orden:
 * iniciar (hora de entrada) → registro de actividades y productos → marcar tareas →
 * fotos/evidencias → anotaciones →
 * resumen al cliente → firmas (cliente y técnico) → acta PDF con las 3 firmas.
 * Las reglas de la nube solo le permiten cambiar campos de ejecución de SUS órdenes.
 */
const TechWork = (() => {
  let filter = 'open';
  let pads = {};
  const MAX_PHOTOS = 60; // tope de firestore.rules

  function myOrders() {
    return WorkOrderModel.forTechnician(Session.uid());
  }

  function renderDay() {
    const root = document.getElementById('root-my-day');
    if (root) root.innerHTML = TechnicianView.myDay(myOrders());
    UI.refreshIcons();
  }

  function renderOrders() {
    const root = document.getElementById('root-my-orders');
    if (root) root.innerHTML = TechnicianView.myOrders(myOrders(), filter);
    UI.refreshIcons();
  }

  function setFilter(id) { filter = id; renderOrders(); }

  function own(woId) {
    const wo = WorkOrderModel.get(woId);
    return wo && wo.technicianId === Session.uid() ? wo : null;
  }

  // ---------------- Ejecución ----------------
  function start(woId) {
    const wo = own(woId);
    if (!wo || wo.status !== 'asignada') return;
    WorkOrderModel.update(woId, { status: 'en_progreso', startedAt: Utils.nowISO() });
    WorkOrders.open(woId);
    UI.toast('Trabajo iniciado. Marca cada tarea a medida que la realices.');
  }

  function toggleTask(woId, taskId, checked) {
    const wo = own(woId);
    if (!wo || wo.status !== 'en_progreso') return;
    const tasks = (wo.tasks || []).map(t => t.id === taskId ? { ...t, done: !!checked, doneAt: checked ? Utils.nowISO() : null } : t);
    WorkOrderModel.update(woId, { tasks });
    const row = document.getElementById(`task-${taskId}`);
    if (row) row.classList.toggle('is-done', !!checked);
    const label = document.getElementById('woProgressLabel');
    if (label) label.innerHTML = WorkOrdersView.progressBar(WorkOrderModel.get(woId));
  }

  function taskNote(woId, taskId, note) {
    const wo = own(woId);
    if (!wo || wo.status !== 'en_progreso') return;
    const tasks = (wo.tasks || []).map(t => t.id === taskId ? { ...t, note: String(note || '').trim().slice(0, 300) } : t);
    WorkOrderModel.update(woId, { tasks });
  }

  const saveObservations = Utils.debounce((woId, text) => {
    const wo = own(woId);
    if (wo && wo.status === 'en_progreso') WorkOrderModel.update(woId, { observations: String(text || '').slice(0, 4000) });
  }, 600);

  function onObservations(woId, text) {
    saveObservations(woId, text);
  }

  // ---------------- Registro de actividades y productos ----------------
  // Se guarda al salir de cada campo y, mientras escribe, tras una breve pausa
  let pendingActivity = null; // { woId, data, timer }

  function flushActivity() {
    if (!pendingActivity) return;
    const { woId, data, timer } = pendingActivity;
    clearTimeout(timer);
    pendingActivity = null;
    const wo = own(woId);
    if (wo && wo.status === 'en_progreso') WorkOrderModel.update(woId, { activity: data });
  }

  function queueActivity(immediate) {
    const root = document.getElementById('woActivity');
    if (!root) return;
    const woId = root.dataset.wo;
    if (pendingActivity && pendingActivity.woId !== woId) flushActivity();
    if (pendingActivity) clearTimeout(pendingActivity.timer);
    pendingActivity = { woId, data: ActivityLog.read(root), timer: setTimeout(flushActivity, 600) };
    if (immediate) flushActivity();
  }

  function onActivity(event) {
    const el = event.target;
    if (el.dataset.actGroup) {
      el.closest('.act-group').querySelector('.act-group__body').hidden = !el.checked;
    } else if (event.type === 'input' && el.type !== 'checkbox' && el.value.trim()) {
      // Escribir el área o la cantidad marca la actividad
      const item = el.closest('[data-act-item]');
      if (item) item.querySelector('input[type=checkbox]').checked = true;
    }
    queueActivity(event.type === 'change');
  }

  function addActivityRow(list) {
    const box = document.querySelector(`#woActivity [data-act-list="${list}"]`);
    if (!box) return;
    if (box.children.length >= ActivityForm.maxRows) { UI.toast(`Máximo ${ActivityForm.maxRows} filas.`, 'info'); return; }
    box.insertAdjacentHTML('beforeend', ActivityLogView.listRow(list));
    UI.refreshIcons();
    box.lastElementChild.querySelector('[data-act-name]').focus();
  }

  function removeActivityRow(btn) {
    btn.closest('[data-act-row]').remove();
    queueActivity(true);
  }

  async function addEvidence(woId, input) {
    const wo = own(woId);
    const files = [...(input.files || [])];
    input.value = '';
    if (!wo || wo.status !== 'en_progreso' || !files.length) return;
    if ((Number(wo.evidenceCount) || 0) + files.length > MAX_PHOTOS) {
      UI.toast(`Cada visita admite hasta ${MAX_PHOTOS} fotos.`, 'error');
      return;
    }
    const kind = Forms.value('evKind') || 'evidencia';
    const note = Forms.value('evNote');
    const box = document.getElementById('woEvidence');
    if (box) box.insertAdjacentHTML('afterbegin', '<div class="evidence-grid__loading" id="evUploading"><div class="spinner"></div><span>Subiendo…</span></div>');
    let added = 0;
    for (const file of files) {
      try {
        const dataUrl = await compressImage(file);
        await EvidenceStore.add(wo, { dataUrl, note, kind });
        added++;
      } catch (err) {
        console.error(err);
        UI.toast(err.message || 'No se pudo guardar la foto.', 'error');
      }
    }
    if (added) {
      const fresh = WorkOrderModel.get(woId);
      WorkOrderModel.update(woId, { evidenceCount: (Number(fresh.evidenceCount) || 0) + added });
      const noteInput = document.getElementById('evNote');
      if (noteInput) noteInput.value = '';
      UI.toast(added === 1 ? 'Foto guardada.' : `${added} fotos guardadas.`);
    }
    WorkOrders.loadEvidence(WorkOrderModel.get(woId), true);
  }

  async function removeEvidence(woId, evId) {
    const wo = own(woId);
    if (!wo || wo.status !== 'en_progreso') return;
    const ok = await UI.confirm({
      title: 'Eliminar foto',
      message: 'La foto se borrará de las evidencias de esta visita.',
      actions: [{ value: 'ok', label: 'Eliminar', variant: 'danger', icon: 'trash-2' }]
    });
    if (!ok) return;
    await EvidenceStore.remove(evId);
    WorkOrderModel.update(woId, { evidenceCount: Math.max(0, (Number(wo.evidenceCount) || 1) - 1) });
    WorkOrders.loadEvidence(WorkOrderModel.get(woId), true);
  }

  // ---------------- Cierre con firmas ----------------
  async function openFinish(woId) {
    const wo = own(woId);
    if (!wo || wo.status !== 'en_progreso') return;
    // Guarda lo último que escribió en observaciones antes de mostrar el resumen
    const obs = document.getElementById('woObservations');
    if (obs && obs.value !== (wo.observations || '')) WorkOrderModel.update(woId, { observations: obs.value.slice(0, 4000) });
    flushActivity();
    const fresh = WorkOrderModel.get(woId);
    if (!ActivityLog.summary(fresh).length) {
      const go = await UI.confirm({
        title: 'Registro de actividades vacío',
        message: 'No has marcado ninguna actividad en <strong>Modalidad de servicio y actividades realizadas</strong>. El acta saldrá sin esa información.',
        icon: 'alert-triangle',
        tone: 'amber',
        actions: [{ value: 'ok', label: 'Continuar sin registrarlas', variant: 'primary' }]
      });
      if (!go) return;
    }
    const pending = (fresh.tasks || []).filter(t => !t.done).length;
    if (pending) {
      const go = await UI.confirm({
        title: 'Hay tareas sin marcar',
        message: `Quedan <strong>${pending}</strong> tarea(s) sin realizar. Aparecerán como "No realizada" en el acta. ¿Deseas continuar?`,
        icon: 'alert-triangle',
        tone: 'amber',
        actions: [{ value: 'ok', label: 'Continuar a firmas', variant: 'primary' }]
      });
      if (!go) return;
    }
    UI.mountModal({
      id: 'signModal',
      size: 'lg',
      icon: 'pen-line',
      title: `Conformidad del cliente · ${fresh.company}`,
      subtitle: 'Resumen de lo realizado y firmas.',
      dismissable: false,
      body: TechnicianView.finishBody(fresh),
      foot: `<button type="button" class="btn" data-close-modal>Volver</button>
        <button type="button" class="btn btn--primary" id="signSubmit" onclick="TechWork.complete('${esc(woId)}')">${UI.icon('file-check-2')}<span>Firmar y generar acta</span></button>`
    });
    // Los lienzos necesitan su tamaño real: se crean cuando el modal ya es visible
    requestAnimationFrame(() => {
      pads = {
        client: new SignaturePad(document.getElementById('padClient')),
        tech: new SignaturePad(document.getElementById('padTech'))
      };
    });
  }

  function clearPad(which) {
    if (pads[which]) pads[which].clear();
  }

  async function complete(woId) {
    const wo = own(woId);
    if (!wo || wo.status !== 'en_progreso') return;
    const clientName = Forms.value('signClientName');
    if (!clientName) { UI.toast('Escribe el nombre de quien recibe el servicio.', 'error'); return; }
    if (!pads.client || pads.client.isEmpty()) { UI.toast('Falta la firma del cliente.', 'error'); return; }
    if (!pads.tech || pads.tech.isEmpty()) { UI.toast('Falta tu firma.', 'error'); return; }

    const restore = UI.setButtonBusy(document.getElementById('signSubmit'), 'Generando acta…');
    const now = Utils.nowISO();
    const manager = Settings.get('manager_signature') || {};
    const user = Session.current() || {};
    WorkOrderModel.update(woId, {
      status: 'completada',
      completedAt: now,
      signatures: {
        client: { name: clientName.slice(0, 120), idNumber: Forms.value('signClientId').slice(0, 30), dataUrl: pads.client.toDataURL(), at: now },
        technician: { name: user.name || wo.technicianName, dataUrl: pads.tech.toDataURL(), at: now }
      },
      // Copia de la firma de la gerencia vigente al momento del cierre
      managerSignature: { name: manager.name || '', title: manager.title || 'Gerencia · Ambisoluciones S.A.S.', dataUrl: Utils.safeDataImage(manager.dataUrl) }
    });
    try {
      await ServiceReport.download(WorkOrderModel.get(woId));
      UI.toast('Servicio completado. Acta descargada con las firmas.');
    } catch (err) {
      console.error('Error al generar el acta:', err);
      UI.toast('Servicio completado. No se pudo descargar el acta; puedes generarla desde la orden.', 'info');
    } finally {
      restore();
      pads = {};
      UI.closeModal('signModal');
      WorkOrders.open(woId);
    }
  }

  function init() {
    Nav.register('my-day', renderDay);
    Nav.register('my-orders', renderOrders);
  }

  return { init, setFilter, start, toggleTask, taskNote, onObservations, onActivity, addActivityRow, removeActivityRow, addEvidence, removeEvidence, openFinish, clearPad, complete };
})();
