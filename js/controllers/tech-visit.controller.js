/**
 * CONTROLADOR · VISITA TÉCNICA (lista de chequeo previa a la cotización)
 * Al abrir una cita de "Visita técnica" de un prospecto (desde la notificación,
 * el recordatorio o el histórico de la ficha) se elige el área de la visita
 * (AMB, AMIU o AMBC) y se diligencia su lista de chequeo.
 * Lo diligenciado queda en el registro (campo technicalVisits) y se consulta
 * en la ficha y al armar la cotización. Si el prospecto pasa a cliente, la
 * información lo acompaña.
 *
 * technicalVisits[]: { id, appointmentId, area, date, answers, createdBy, createdAt, updatedAt }
 *  answers[key]: string  |  checks → { selected: [], qty: {opción: valor}, other: '' }
 */
const TechVisit = (() => {
  const MAX_SIGNATURE_BYTES = 200 * 1024;
  const MAX_VISITS_BYTES = 700 * 1024;

  const MODAL_ID = 'techVisitModal';
  const OTHER = '__other';
  let ctx = null; // { entityType, entityId, appointmentId, visitId, area, drafts, readonly }

  // ---------------- Reglas ----------------
  function isTechnicalType(meetingType) {
    return /visita\s+t[eé]cnica|inspecci[oó]n/i.test(String(meetingType || ''));
  }

  // ¿Esta cita abre la lista de chequeo? (visitas técnicas de prospectos)
  function applies(apt) {
    return !!apt && apt.entityType === 'prospect' && isTechnicalType(apt.meetingType);
  }

  function visitsOf(entity) {
    return entity && Array.isArray(entity.technicalVisits) ? entity.technicalVisits : [];
  }

  function formOf(area) {
    return Object.prototype.hasOwnProperty.call(TechVisitForms, area) ? TechVisitForms[area] : null;
  }

  // ---------------- Apertura ----------------
  // Desde una notificación o recordatorio: abre la ficha y encima la visita técnica
  function openFromAppointment(aptId) {
    const apt = AppointmentModel.get(aptId);
    if (!apt) {
      UI.toast('La cita ya no existe (pudo atenderse o eliminarse).', 'info');
      return;
    }
    Drawer.openEntity(apt.entityType, apt.entityId);
    open(apt.entityType, apt.entityId, { appointmentId: apt.id });
  }

  /**
   * Etapas de la visita (campo status):
   *  sin registro → "Iniciar visita" (toma hora y ubicación; hasta entonces el formato está bloqueado)
   *  en_curso     → se diligencia el formato; "Guardar avance" o "Revisar y firmar"
   *  (revisión)   → resumen + firma del cliente → "Finalizar visita"
   *  finalizada   → solo lectura, con tiempo transcurrido y "Descargar PDF"
   * Las visitas guardadas antes del control de tiempos (sin status) se abren como en curso.
   * @param {'prospect'|'client'} entityType
   * @param {string} entityId
   * @param {{appointmentId?:string, visitId?:string}} [opts]
   */
  function open(entityType, entityId, { appointmentId = '', visitId = '' } = {}) {
    const entity = CrmService.findEntity(entityType, entityId);
    if (!entity) {
      UI.toast('El registro ya no existe.', 'info');
      return;
    }
    const visits = visitsOf(entity);
    const existing = (visitId && visits.find(v => v.id === visitId))
      || (appointmentId && visits.find(v => v.appointmentId === appointmentId))
      || null;
    const apt = appointmentId ? AppointmentModel.get(appointmentId) : null;
    const historyEntry = appointmentId ? (entity.appointmentsHistory || []).find(h => h.id === appointmentId) : null;
    const canEdit = Session.is('admin', 'gerente');
    const stage = !existing ? 'idle' : existing.status === 'finalizada' ? 'done' : 'work';

    stopTimer();
    ctx = {
      entityType,
      entityId,
      appointmentId: (existing && existing.appointmentId) || appointmentId || '',
      visitId: existing ? existing.id : '',
      area: existing ? existing.area : '',
      drafts: existing && existing.area ? { [existing.area]: Utils.clone(existing.answers || {}) } : {},
      canEdit,
      readonly: !canEdit || stage === 'done',
      stage,
      startedAt: existing ? existing.startedAt || '' : '',
      location: existing ? existing.location || null : null,
      pad: null
    };

    const date = (existing && existing.date) || (apt && apt.date) || (historyEntry && historyEntry.date) || Utils.todayISO();
    const when = apt || historyEntry;
    const subtitle = `${entity.company}${when ? ' · cita del ' + Utils.formatDateShort(when.date) + (when.time ? ', ' + Utils.formatTime12h(when.time) : '') : ''}`;
    const pending = !!apt && canEdit;

    UI.mountModal({
      id: MODAL_ID,
      size: 'lg',
      icon: 'clipboard-check',
      title: 'Visita técnica',
      subtitle,
      dismissable: false,
      body: `
        <div id="tvTimebar"></div>
        <fieldset class="tv-work" id="tvWork" ${stage === 'idle' ? 'disabled' : ''} ${stage === 'done' ? 'hidden' : ''}>
          <div class="tv-step">
            <div class="tv-step__title"><span class="qe-step">1</span>¿De qué área es la visita técnica?</div>
            <div class="tv-areas" role="radiogroup" aria-label="Área de la visita">
              ${Object.values(TechVisitForms).map(f => `
                <button type="button" class="tv-area tv-area--${f.tone} ${ctx.area === f.code ? 'is-selected' : ''}" data-area="${f.code}" role="radio"
                  aria-checked="${ctx.area === f.code}" onclick="TechVisit.pickArea('${f.code}')" ${ctx.readonly ? 'disabled' : ''}>
                  <span class="tv-area__icon">${UI.icon(f.icon)}</span>
                  <span class="tv-area__text"><b>${esc(f.label)}</b><small>${esc(f.code)}</small></span>
                  ${UI.icon('check', 'class="tv-area__check"')}
                </button>`).join('')}
            </div>
          </div>
          <div class="tv-meta form-grid">
            <div class="field"><label for="tvDate">Fecha de la visita</label><input type="date" id="tvDate" value="${esc(date)}" ${ctx.readonly ? 'disabled' : ''}></div>
            <div class="field"><label>Realizada por</label><input type="text" value="${esc((existing && existing.createdBy) || (Session.current() || {}).name || '')}" disabled></div>
          </div>
          <div id="tvForm"></div>
          ${pending ? `
            <label class="tv-attended">
              <input type="checkbox" id="tvMarkAttended" checked>
              <span>Marcar la cita como atendida al finalizar</span>
            </label>` : ''}
        </fieldset>
        <div id="tvReview" hidden></div>`,
      foot: '<div id="tvFoot" class="tv-foot"></div>'
    });
    renderForm();
    if (stage === 'done') renderDone(existing);
    renderTimebar();
    renderFoot();
    if (stage === 'work' && ctx.startedAt) startTimer();
  }

  // ---------------- Barra de tiempo y ubicación ----------------
  function locationHtml(loc) {
    if (!loc) return '';
    if (loc.pending) return `<span class="tv-chip">${UI.icon('loader')}Obteniendo ubicación…</span>`;
    if (loc.error) return `<span class="tv-chip tv-chip--warn">${UI.icon('map-pin-off')}${esc(loc.error)}</span>`;
    const lat = Number(loc.lat), lng = Number(loc.lng);
    if (!isFinite(lat) || !isFinite(lng)) return '';
    return `<a class="tv-chip" href="https://www.google.com/maps?q=${lat},${lng}" target="_blank" rel="noopener" title="Ver en el mapa">
      ${UI.icon('map-pin')}${lat.toFixed(5)}, ${lng.toFixed(5)}${loc.accuracy ? ` · ±${Math.round(Number(loc.accuracy))} m` : ''}</a>`;
  }

  function renderTimebar() {
    const bar = document.getElementById('tvTimebar');
    if (!bar || !ctx) return;
    if (ctx.stage === 'idle') {
      bar.innerHTML = ctx.canEdit ? `
        <div class="tv-start">
          <div class="tv-start__text">
            <b>La visita aún no ha iniciado</b>
            <span>Al iniciar se registra la hora y la ubicación del equipo (el navegador pedirá permiso; se guarda solo en esta ficha). Después se habilita el formato.</span>
          </div>
          <button type="button" class="btn btn--primary tv-start__btn" onclick="TechVisit.startVisit()">${UI.icon('play')}<span>Iniciar visita</span></button>
        </div>` : `<div class="callout">${UI.icon('clock')}<div>La visita aún no ha iniciado.</div></div>`;
    } else if (ctx.stage === 'done') {
      bar.innerHTML = '';
    } else {
      bar.innerHTML = `
        <div class="tv-clock">
          <span class="tv-clock__icon">${UI.icon('timer')}</span>
          <div class="tv-clock__main">
            ${ctx.startedAt
              ? `<small>En curso desde ${esc(Utils.formatTime12h(timeOf(ctx.startedAt)))} · ${esc(Utils.formatDateShort(dateOf(ctx.startedAt)))}</small><b id="tvElapsed">${esc(clock(Date.now() - Date.parse(ctx.startedAt)))}</b>`
              : '<small>Visita registrada antes del control de tiempos</small><b>Sin hora de inicio</b>'}
          </div>
          <div class="tv-clock__loc">${locationHtml(ctx.location)}</div>
        </div>`;
    }
    UI.refreshIcons();
  }

  function renderFoot() {
    const foot = document.getElementById('tvFoot');
    if (!foot || !ctx) return;
    const del = ctx.visitId && ctx.canEdit ? `<button type="button" class="btn btn--danger-ghost" onclick="TechVisit.remove()">${UI.icon('trash-2')}<span>Eliminar</span></button>` : '';
    let actions = '';
    if (ctx.stage === 'idle') {
      actions = `<button type="button" class="btn" data-close-modal>Cancelar</button>
        ${ctx.canEdit ? `<button type="button" class="btn btn--primary" onclick="TechVisit.startVisit()">${UI.icon('play')}<span>Iniciar visita</span></button>` : ''}`;
    } else if (ctx.stage === 'work') {
      actions = `<button type="button" class="btn" data-close-modal>${ctx.canEdit ? 'Cerrar' : 'Cerrar'}</button>
        ${ctx.canEdit ? `<button type="button" class="btn" onclick="TechVisit.saveDraft()">${UI.icon('save')}<span>Guardar avance</span></button>
        <button type="button" class="btn btn--primary" onclick="TechVisit.review()">${UI.icon('clipboard-check')}<span>Revisar y firmar</span></button>` : ''}`;
    } else if (ctx.stage === 'review') {
      actions = `<button type="button" class="btn" data-close-modal>Cerrar</button>
        <button type="button" class="btn" onclick="TechVisit.backToEdit()">${UI.icon('arrow-left')}<span>Volver a editar</span></button>
        <button type="button" class="btn btn--primary" onclick="TechVisit.finish()">${UI.icon('pen-line')}<span>Finalizar visita</span></button>`;
    } else {
      actions = `<button type="button" class="btn" data-close-modal>Cerrar</button>
        <button type="button" class="btn btn--primary" id="tvPdfBtn" onclick="TechVisit.downloadPdf()">${UI.icon('file-down')}<span>Descargar PDF</span></button>`;
    }
    foot.innerHTML = `${del}<div class="drawer__foot-group" style="margin-left:auto">${actions}</div>`;
    UI.refreshIcons();
  }

  // ---------------- Tiempo ----------------
  let timer = null;
  function startTimer() {
    stopTimer();
    timer = setInterval(() => {
      const el = document.getElementById('tvElapsed');
      if (!ctx || !ctx.startedAt || !UI.isModalOpen(MODAL_ID)) { stopTimer(); return; }
      if (el) el.textContent = clock(Date.now() - Date.parse(ctx.startedAt));
    }, 1000);
  }
  function stopTimer() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  // YYYY-MM-DD en la hora local del equipo (no en UTC)
  function dateOf(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function timeOf(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  // 01:05:09
  function clock(ms) {
    const t = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    return [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60].map(n => String(n).padStart(2, '0')).join(':');
  }

  // "1 h 05 min" · "12 min" · "45 s"
  function durationLabel(ms) {
    const t = Math.max(0, Math.round((Number(ms) || 0) / 1000));
    const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60;
    if (h) return `${h} h ${String(m).padStart(2, '0')} min`;
    if (m) return `${m} min${s ? ' ' + s + ' s' : ''}`;
    return `${s} s`;
  }

  // ---------------- Ubicación ----------------
  function getLocation() {
    return new Promise(resolve => {
      if (!('geolocation' in navigator)) { resolve({ error: 'Este equipo no permite obtener la ubicación' }); return; }
      navigator.geolocation.getCurrentPosition(
        pos => resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy || 0),
          at: Utils.nowISO()
        }),
        err => resolve({ error: err && err.code === 1 ? 'Ubicación no autorizada en el navegador' : 'No se pudo obtener la ubicación' }),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    });
  }

  // ---------------- Etapas ----------------
  async function startVisit() {
    if (!ctx || !ctx.canEdit || ctx.stage !== 'idle') return;
    ctx.stage = 'work';
    ctx.startedAt = Utils.nowISO();
    ctx.location = { pending: true };
    const dateInput = document.getElementById('tvDate');
    if (dateInput) dateInput.value = dateOf(ctx.startedAt);
    document.getElementById('tvWork').disabled = false;
    persist({ status: 'en_curso' });
    renderTimebar();
    renderFoot();
    startTimer();
    UI.toast('Visita iniciada. Ya puedes diligenciar el formato.');
    const myCtx = ctx;
    const { entityType, entityId, visitId } = myCtx;
    const loc = await getLocation();
    // Se guarda solo la ubicación en SU visita (aunque el modal se haya cerrado o se abriera otra)
    saveLocation(entityType, entityId, visitId, loc);
    if (ctx !== myCtx || !UI.isModalOpen(MODAL_ID)) return;
    ctx.location = loc;
    renderTimebar();
  }

  function saveLocation(entityType, entityId, visitId, loc) {
    const model = CrmService.modelFor(entityType);
    const entity = model.get(entityId);
    if (!entity || !visitId) return;
    const visits = visitsOf(entity).map(v => (v.id === visitId ? { ...v, location: loc, updatedAt: Utils.nowISO() } : v));
    model.update(entityId, { technicalVisits: visits });
    refreshDrawer(entityType, entityId);
  }

  // Guarda el estado actual de la visita en el registro (crea la visita si no existe)
  function persist(extra = {}) {
    const model = CrmService.modelFor(ctx.entityType);
    const entity = model && model.get(ctx.entityId);
    if (!entity) return null;
    const now = Utils.nowISO();
    const visits = visitsOf(entity).map(v => ({ ...v }));
    const answers = ctx.stage === 'idle' ? {} : (ctx.answers || collect());
    const base = {
      area: ctx.area || '',
      date: Forms.value('tvDate') || Utils.todayISO(),
      answers,
      startedAt: ctx.startedAt || '',
      location: ctx.location && !ctx.location.pending ? ctx.location : null,
      updatedAt: now
    };
    const idx = visits.findIndex(v => v.id === ctx.visitId);
    let record;
    if (idx >= 0) {
      record = { ...visits[idx], ...base, ...extra };
      visits[idx] = record;
    } else {
      record = {
        id: Utils.uid('TV'),
        appointmentId: ctx.appointmentId || '',
        createdBy: (Session.current() || {}).name || '',
        createdById: Session.uid() || '',
        createdAt: now,
        ...base,
        ...extra
      };
      visits.unshift(record);
      ctx.visitId = record.id;
    }
    // Firestore admite documentos de hasta 1 MiB: se deja margen para el resto de la ficha
    if (JSON.stringify(visits).length > MAX_VISITS_BYTES) {
      UI.toast('La ficha ya no admite más información de visitas técnicas. Reduce textos o elimina visitas antiguas.', 'error');
      return false;
    }
    model.update(entity.id, { technicalVisits: visits });
    refreshDrawer(ctx.entityType, ctx.entityId);
    return record;
  }

  function saveDraft() {
    if (!ctx || !ctx.canEdit || ctx.stage !== 'work') return;
    ctx.answers = null;
    const rec = persist({ status: 'en_curso' });
    if (rec === false) return;
    if (!rec) { UI.toast('El registro ya no existe.', 'error'); return; }
    UI.closeModal(MODAL_ID);
    stopTimer();
    ctx = null;
    UI.toast('Avance guardado. La visita sigue en curso.');
  }

  function review() {
    if (!ctx || !ctx.canEdit || ctx.stage !== 'work') return;
    if (!ctx.area) { UI.toast('Elige el área de la visita técnica.', 'error'); return; }
    const answers = collect();
    if (!Object.keys(answers).length) { UI.toast('La lista de chequeo está vacía.', 'error'); return; }
    ctx.answers = answers;
    ctx.drafts[ctx.area] = answers;
    ctx.stage = 'review';
    persist({ status: 'en_curso' });
    const entity = CrmService.findEntity(ctx.entityType, ctx.entityId) || {};
    document.getElementById('tvWork').hidden = true;
    const box = document.getElementById('tvReview');
    box.hidden = false;
    box.innerHTML = `
      <div class="tv-step__title"><span class="qe-step">3</span>Revisión con el cliente</div>
      ${factsHtml({ startedAt: ctx.startedAt, location: ctx.location, live: true })}
      <div class="tv-review__summary">${summaryHtml({ area: ctx.area, answers })}</div>
      <div class="tv-sign">
        <div class="tv-step__title"><span class="qe-step">4</span>Firma del cliente</div>
        <p class="muted" style="font-size:var(--fs-sm); margin-bottom:10px">El cliente revisa el resumen anterior y firma en señal de conformidad con la información de la visita.</p>
        <div class="form-grid">
          <div class="field"><label for="tvSignName">Nombre de quien firma *</label><input type="text" id="tvSignName" value="${esc(entity.contactPerson || '')}"></div>
          <div class="field"><label for="tvSignId">C.C. / NIT</label><input type="text" id="tvSignId" placeholder="Opcional"></div>
        </div>
        <div class="tv-sign__pad">
          <canvas id="tvSignCanvas" aria-label="Firma del cliente"></canvas>
          <span class="tv-sign__hint">Firme aquí con el dedo o el mouse</span>
          <button type="button" class="btn btn--sm tv-sign__clear" onclick="TechVisit.clearSignature()">${UI.icon('eraser')}<span>Borrar firma</span></button>
        </div>
      </div>`;
    renderFoot();
    UI.refreshIcons();
    ctx.pad = new SignaturePad(document.getElementById('tvSignCanvas'));
    box.scrollIntoView({ block: 'start' });
  }

  function clearSignature() {
    if (ctx && ctx.pad) ctx.pad.clear();
  }

  function backToEdit() {
    if (!ctx || ctx.stage !== 'review') return;
    ctx.stage = 'work';
    ctx.answers = null;
    ctx.pad = null;
    document.getElementById('tvReview').hidden = true;
    document.getElementById('tvReview').innerHTML = '';
    document.getElementById('tvWork').hidden = false;
    renderFoot();
  }

  async function finish() {
    if (!ctx || !ctx.canEdit || ctx.stage !== 'review') return;
    const name = Forms.value('tvSignName');
    if (!name) { UI.toast('Escribe el nombre de quien firma.', 'error'); return; }
    if (!ctx.pad || ctx.pad.isEmpty()) { UI.toast('Falta la firma del cliente.', 'error'); return; }
    const dataUrl = ctx.pad.toDataURL();
    if (dataUrl.length > MAX_SIGNATURE_BYTES) { UI.toast('La firma es demasiado grande. Bórrala y firma de nuevo.', 'error'); return; }
    const markBox = document.getElementById('tvMarkAttended');
    const markAttended = !!(markBox && markBox.checked && ctx.appointmentId && AppointmentModel.get(ctx.appointmentId));
    if (markAttended && !(await AssignmentService.confirmAttended(ctx.appointmentId))) return;

    const finishedAt = Utils.nowISO();
    const durationMs = ctx.startedAt ? Date.parse(finishedAt) - Date.parse(ctx.startedAt) : null;
    const record = persist({
      status: 'finalizada',
      finishedAt,
      durationMs,
      signature: { name, idNumber: Forms.value('tvSignId'), dataUrl, at: finishedAt }
    });
    if (record === false) return;
    if (!record) { UI.toast('El registro ya no existe.', 'error'); return; }
    if (markAttended) CrmService.markAttended(ctx.appointmentId, ctx.entityType, ctx.entityId);
    stopTimer();
    ctx.stage = 'done';
    ctx.readonly = true;
    ctx.pad = null;
    renderDone(record);
    renderTimebar();
    renderFoot();
    refreshDrawer(ctx.entityType, ctx.entityId);
    UI.toast(`Visita finalizada y firmada · ${durationMs !== null ? durationLabel(durationMs) : 'sin hora de inicio'}.`);
  }

  // Datos de tiempo y ubicación (revisión, visita finalizada)
  function factsHtml({ startedAt, finishedAt, durationMs, location, live = false }) {
    const fact = (label, value) => `<div class="tv-fact"><small>${label}</small><b>${value}</b></div>`;
    const startTxt = startedAt ? `${esc(Utils.formatTime12h(timeOf(startedAt)))} · ${esc(Utils.formatDateShort(dateOf(startedAt)))}` : 'Sin registro';
    let elapsed;
    if (live) elapsed = startedAt ? `<span id="tvElapsedReview">${esc(durationLabel(Date.now() - Date.parse(startedAt)))}</span> <small class="muted">(al momento de revisar)</small>` : '—';
    else elapsed = durationMs !== null && durationMs !== undefined ? esc(durationLabel(durationMs)) : '—';
    return `
      <div class="tv-facts">
        ${fact('Inicio', startTxt)}
        ${finishedAt ? fact('Finalización', `${esc(Utils.formatTime12h(timeOf(finishedAt)))} · ${esc(Utils.formatDateShort(dateOf(finishedAt)))}`) : ''}
        ${fact(live ? 'Tiempo transcurrido' : 'Duración de la visita', elapsed)}
        ${fact('Ubicación al iniciar', locationHtml(location) || 'Sin registro')}
      </div>`;
  }

  function renderDone(v) {
    const box = document.getElementById('tvReview');
    const work = document.getElementById('tvWork');
    if (!box || !v) return;
    if (work) work.hidden = true;
    const form = formOf(v.area);
    const sig = v.signature || {};
    const img = Utils.safeDataImage(sig.dataUrl);
    box.hidden = false;
    box.innerHTML = `
      <div class="tv-done-banner">${UI.icon('badge-check')}<div><b>Visita finalizada y firmada</b><span>${form ? esc(form.label) + ' · ' + esc(form.code) : ''}${v.createdBy ? ' · realizada por ' + esc(v.createdBy) : ''}</span></div></div>
      ${factsHtml(v)}
      <div class="tv-review__summary">${summaryHtml(v)}</div>
      <div class="tv-sign tv-sign--done">
        <small>Firma del cliente</small>
        ${img ? `<img src="${img}" alt="Firma del cliente">` : '<p class="muted">Sin firma</p>'}
        <b>${esc(sig.name || '')}</b>
        ${sig.idNumber ? `<span>C.C. / NIT ${esc(sig.idNumber)}</span>` : ''}
        ${sig.at ? `<span>Firmado el ${esc(Utils.formatDateShort(dateOf(sig.at)))} · ${esc(Utils.formatTime12h(timeOf(sig.at)))}</span>` : ''}
      </div>`;
    UI.refreshIcons();
  }

  async function downloadPdf(entityType, entityId, visitId) {
    const type = entityType || (ctx && ctx.entityType);
    const id = entityId || (ctx && ctx.entityId);
    const vid = visitId || (ctx && ctx.visitId);
    const entity = CrmService.findEntity(type, id);
    const visit = entity && visitsOf(entity).find(v => v.id === vid);
    if (!visit) { UI.toast('No se encontró la visita.', 'error'); return; }
    const btn = document.getElementById('tvPdfBtn');
    if (btn) btn.disabled = true;
    UI.toast('Generando el PDF…', 'info');
    try {
      await TechVisitReport.download(entity, visit);
    } catch (err) {
      console.error(err);
      UI.toast('No se pudo generar el PDF.', 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function downloadFromButton(btn) {
    const d = btn.dataset;
    downloadPdf(d.type, d.id, d.visit);
  }

  // Botones de la ficha: los ids viajan en atributos data-*
  function openFromButton(btn) {
    const d = btn.dataset;
    open(d.type, d.id, { appointmentId: d.apt || '', visitId: d.visit || '' });
  }

  // ---------------- Formulario ----------------
  function pickArea(code) {
    if (!ctx || ctx.readonly || !formOf(code)) return;
    if (ctx.area) ctx.drafts[ctx.area] = collect(); // al cambiar de área no se pierde lo escrito
    ctx.area = code;
    document.querySelectorAll(`#${MODAL_ID} .tv-area`).forEach(b => {
      const on = b.dataset.area === code;
      b.classList.toggle('is-selected', on);
      b.setAttribute('aria-checked', String(on));
    });
    renderForm();
  }

  function prefillValue(kind) {
    const entity = CrmService.findEntity(ctx.entityType, ctx.entityId) || {};
    const apt = ctx.appointmentId ? AppointmentModel.get(ctx.appointmentId) : null;
    const site = apt && apt.site ? apt.site : null;
    if (kind === 'company') return entity.company || '';
    if (kind === 'contact') {
      const person = (site && site.contact) || entity.contactPerson || '';
      const phone = (site && site.phone) || entity.phone || '';
      return [person, phone].filter(Boolean).join(' · ');
    }
    if (kind === 'address') {
      const addr = (site && site.address) || entity.address || '';
      return site && site.name ? `${addr}${addr ? ' · ' : ''}${site.name}` : addr;
    }
    return '';
  }

  function renderForm() {
    const box = document.getElementById('tvForm');
    if (!box) return;
    const form = formOf(ctx.area);
    if (!form) {
      box.innerHTML = `<div class="callout">${UI.icon('mouse-pointer-click')}<div>Elige el área para ver su lista de chequeo.</div></div>`;
      UI.refreshIcons();
      return;
    }
    const draft = ctx.drafts[ctx.area] || null;
    const extras = (draft && draft.__extra) || {};
    const customSections = (draft && Array.isArray(draft.__sections)) ? draft.__sections : [];
    box.innerHTML = `
      <div class="tv-step__title tv-step__title--form"><span class="qe-step">2</span>${esc(form.title)}</div>
      ${form.sections.map((s, i) => `
        <section class="tv-section" data-section="${esc(sectionId(s, i))}">
          <h4 class="tv-section__title">${i + 1}. ${esc(s.title)}</h4>
          <div class="tv-section__body">
            <div class="form-grid">${s.fields.map(f => fieldHtml(f, draft ? draft[f.key] : (f.prefill ? prefillValue(f.prefill) : undefined))).join('')}</div>
            ${extrasBlockHtml(extras[sectionId(s, i)])}
          </div>
        </section>`).join('')}
      <div id="tvCustomSections">${customSections.map(cs => customSectionHtml(cs)).join('')}</div>
      ${ctx.readonly ? '' : `<button type="button" class="tv-add tv-add--section" onclick="TechVisit.addSection()">${UI.icon('list-plus')}<span>Añadir checklist (sección nueva)</span></button>`}`;
    if (ctx.readonly) box.querySelectorAll('input, textarea, select').forEach(el => { el.disabled = true; });
    markManualTotals(form, box);
    UI.refreshIcons();
  }

  // Un total guardado que no coincide con su cálculo se escribió a mano: no se recalcula encima
  function markManualTotals(form, root) {
    form.sections.forEach(s => s.fields.forEach(f => {
      if (!f.calc) return;
      const target = root.querySelector(`[data-tv="${f.key}"]`);
      if (!target || !target.value) return;
      const product = f.calc.reduce((acc, k) => {
        const el = root.querySelector(`[data-tv="${k}"]`);
        return acc * (el ? Utils.parseMoney(el.value) : 0);
      }, 1);
      if (Utils.parseMoney(target.value) !== product) target.dataset.manual = '1';
    }));
  }

  function sectionId(s, i) {
    return s.id || `s${i + 1}`;
  }

  // ---- Ítems añadidos por el usuario (casilla · concepto · detalle) ----
  function extraRowHtml(row = {}) {
    return `
      <div class="tv-extra" data-extra-row>
        <input type="checkbox" ${row.done !== false ? 'checked' : ''} aria-label="Marcar ítem">
        <input type="text" class="input input--sm" data-extra-label value="${esc(row.label || '')}" placeholder="Ítem / concepto">
        <input type="text" class="input input--sm" data-extra-value value="${esc(row.value || '')}" placeholder="Detalle, cantidad o valor">
        ${ctx.readonly ? '' : `<button type="button" class="icon-btn icon-btn--sm" onclick="TechVisit.removeRow(this)" data-tip="Quitar">${UI.icon('x')}</button>`}
      </div>`;
  }

  function extrasBlockHtml(rows) {
    const list = Array.isArray(rows) ? rows : [];
    return `
      <div class="tv-extras" data-extras>${list.map(r => extraRowHtml(r)).join('')}</div>
      ${ctx.readonly ? '' : `<button type="button" class="tv-add" onclick="TechVisit.addItem(this)">${UI.icon('plus')}<span>Añadir ítem</span></button>`}`;
  }

  function customSectionHtml(cs = {}) {
    return `
      <section class="tv-section tv-section--custom" data-custom-section>
        <div class="tv-section__title tv-section__title--custom">
          ${UI.icon('list-checks')}
          <input type="text" data-custom-title value="${esc(cs.title || '')}" placeholder="Nombre del checklist (ej: Cuarto de basuras)">
          ${ctx.readonly ? '' : `<button type="button" class="icon-btn icon-btn--sm" onclick="TechVisit.removeSection(this)" data-tip="Quitar sección">${UI.icon('trash-2')}</button>`}
        </div>
        <div class="tv-section__body">${extrasBlockHtml(cs.rows && cs.rows.length ? cs.rows : [{}])}</div>
      </section>`;
  }

  function addItem(btn) {
    const list = btn.previousElementSibling;
    if (!list) return;
    list.insertAdjacentHTML('beforeend', extraRowHtml());
    UI.refreshIcons();
    const input = list.lastElementChild.querySelector('[data-extra-label]');
    if (input) input.focus();
  }

  function addSection() {
    const box = document.getElementById('tvCustomSections');
    if (!box) return;
    box.insertAdjacentHTML('beforeend', customSectionHtml());
    UI.refreshIcons();
    const input = box.lastElementChild.querySelector('[data-custom-title]');
    if (input) input.focus();
  }

  function removeRow(btn) {
    const row = btn.closest('[data-extra-row], [data-custom-option]');
    if (row) row.remove();
  }

  function removeSection(btn) {
    const sec = btn.closest('[data-custom-section]');
    if (sec) sec.remove();
  }

  // ---- Campos ----
  function fieldHtml(f, value) {
    const id = `tv_${f.key}`;
    const span = f.span ? 'span-2' : '';
    switch (f.type) {
      case 'textarea':
        return `<div class="field ${span}"><label for="${id}">${esc(f.label)}</label><textarea id="${id}" data-tv="${f.key}" rows="3">${esc(value || '')}</textarea></div>`;
      case 'number':
        return `<div class="field ${span}"><label for="${id}">${esc(f.label)}</label><input type="number" min="0" step="any" inputmode="decimal" id="${id}" data-tv="${f.key}" value="${esc(value || '')}" ${calcHook(f)}></div>`;
      case 'money':
        return `<div class="field ${span}"><label for="${id}">${esc(f.label)}</label><input type="text" inputmode="numeric" id="${id}" data-tv="${f.key}" value="${esc(value || '')}" placeholder="$ 0" oninput="Forms.moneyInput(this); TechVisit.recalc(this)" ${f.calc ? 'data-calc-target' : ''}></div>`;
      case 'yesno':
        return radioHtml(f, ['Sí', 'No'], value, span, false);
      case 'radio':
        return radioHtml(f, f.options, value, span, true);
      case 'checks':
        return checksHtml(f, value || {}, span);
      default:
        return `<div class="field ${span}"><label for="${id}">${esc(f.label)}</label><input type="text" id="${id}" data-tv="${f.key}" value="${esc(value || '')}"></div>`;
    }
  }

  // Los campos que alimentan un total (ej: días × valor día de hotel) lo recalculan al escribir
  function calcHook(f) {
    return f.feeds ? 'oninput="TechVisit.recalc(this)"' : '';
  }

  function recalc(input) {
    const form = formOf(ctx && ctx.area);
    const root = document.getElementById('tvForm');
    if (!form || !root) return;
    form.sections.forEach(s => s.fields.forEach(f => {
      if (!f.calc) return;
      if (input && input.dataset.tv === f.key) { input.dataset.manual = input.value ? '1' : ''; return; }
      const target = root.querySelector(`[data-tv="${f.key}"]`);
      if (!target || target.dataset.manual === '1') return;
      const nums = f.calc.map(k => {
        const el = root.querySelector(`[data-tv="${k}"]`);
        return el ? Utils.parseMoney(el.value) : 0;
      });
      const total = nums.every(n => n > 0) ? nums.reduce((a, b) => a * b, 1) : 0;
      target.value = total ? Utils.formatMoney(total) : '';
    }));
  }

  function radioHtml(f, options, value, span, allowOther) {
    const hasValue = value !== undefined && value !== null && value !== '';
    const isOther = allowOther && hasValue && !options.includes(value);
    return `
      <div class="field ${span}" data-tv-radio="${f.key}">
        <span class="field__label">${esc(f.label)}</span>
        <div class="tv-choices">
          ${options.map(o => `<label class="tv-choice"><input type="radio" name="tv_${f.key}" value="${esc(o)}" ${value === o ? 'checked' : ''} onclick="TechVisit.toggleRadio(this)"><span>${esc(o)}</span></label>`).join('')}
          ${allowOther ? `
            <label class="tv-choice"><input type="radio" name="tv_${f.key}" value="${OTHER}" ${isOther ? 'checked' : ''} onclick="TechVisit.toggleRadio(this)"><span>${UI.icon('plus')}Otra</span></label>
            <input type="text" class="input input--sm tv-choice-other" data-radio-other value="${esc(isOther ? value : '')}" placeholder="¿Cuál?" ${isOther ? '' : 'hidden'}>` : ''}
        </div>
      </div>`;
  }

  function checkRowHtml(f, label, { checked = false, qty = '', custom = false } = {}) {
    const qtyHtml = f.qty ? `<span class="tv-qty"><input type="number" min="0" step="any" inputmode="decimal" data-qty value="${esc(qty || '')}" ${checked ? '' : 'disabled'} placeholder="0"><small>${esc(f.qty)}</small></span>` : '';
    if (custom) {
      return `
        <div class="tv-check tv-check--custom ${f.qty ? 'tv-check--qty' : ''}" data-custom-option>
          <input type="checkbox" ${checked ? 'checked' : ''} onchange="TechVisit.syncQty(this)">
          <input type="text" class="input input--sm" data-option-label value="${esc(label)}" placeholder="Nueva opción">
          ${qtyHtml}
          ${ctx.readonly ? '' : `<button type="button" class="icon-btn icon-btn--sm" onclick="TechVisit.removeRow(this)" data-tip="Quitar">${UI.icon('x')}</button>`}
        </div>`;
    }
    return `
      <label class="tv-check ${f.qty ? 'tv-check--qty' : ''}">
        <input type="checkbox" value="${esc(label)}" ${checked ? 'checked' : ''} onchange="TechVisit.syncQty(this)">
        <span class="tv-check__label">${esc(label)}</span>
        ${qtyHtml}
      </label>`;
  }

  function checksHtml(f, value, span) {
    const selected = Array.isArray(value.selected) ? value.selected : [];
    const qty = value.qty && typeof value.qty === 'object' ? value.qty : {};
    // Opciones añadidas antes (y las que ya no están en el formato) se muestran como editables
    const custom = [...new Set([...(Array.isArray(value.custom) ? value.custom : []), ...selected.filter(o => !f.options.includes(o))])];
    if (!f.other && value.other) custom.push(value.other);
    const opts = f.options.map(o => checkRowHtml(f, o, { checked: selected.includes(o), qty: qty[o] })).join('');
    const customRows = custom.map(o => checkRowHtml(f, o, { checked: selected.includes(o) || o === value.other, qty: qty[o], custom: true })).join('');
    const other = f.other ? `
      <label class="tv-check tv-check--other">
        <input type="checkbox" value="${OTHER}" ${value.other ? 'checked' : ''} onchange="TechVisit.syncQty(this)">
        <span class="tv-check__label">Otro:</span>
        <input type="text" class="input input--sm" data-other value="${esc(value.other || '')}" placeholder="Especificar" ${value.other ? '' : 'disabled'}>
      </label>` : '';
    return `
      <div class="field ${span}" data-tv-checks="${f.key}">
        <span class="field__label">${esc(f.label)}</span>
        <div class="tv-checks ${f.qty ? 'tv-checks--qty' : ''}">${opts}<div class="tv-checks__custom" data-custom-list>${customRows}</div>${other}</div>
        ${ctx.readonly ? '' : `<button type="button" class="tv-add" onclick="TechVisit.addOption(this, '${f.key}')">${UI.icon('plus')}<span>Añadir opción</span></button>`}
      </div>`;
  }

  function addOption(btn, key) {
    const form = formOf(ctx && ctx.area);
    const f = form && form.sections.flatMap(s => s.fields).find(x => x.key === key);
    const list = btn.closest('[data-tv-checks]').querySelector('[data-custom-list]');
    if (!f || !list) return;
    list.insertAdjacentHTML('beforeend', checkRowHtml(f, '', { checked: true, custom: true }));
    const row = list.lastElementChild;
    const q = row.querySelector('[data-qty]');
    if (q) q.disabled = false;
    UI.refreshIcons();
    row.querySelector('[data-option-label]').focus();
  }

  // Activa la cantidad u "Otro" al marcar la casilla
  function syncQty(checkbox) {
    const row = checkbox.closest('.tv-check');
    const input = row && row.querySelector('[data-qty], [data-other]');
    if (!input) return;
    input.disabled = !checkbox.checked;
    if (checkbox.checked) input.focus();
  }

  // Un segundo clic sobre la opción marcada la desmarca (las preguntas no son obligatorias)
  function toggleRadio(radio) {
    if (radio.dataset.was === '1') {
      radio.checked = false;
      radio.dataset.was = '';
    } else {
      document.querySelectorAll(`#${MODAL_ID} input[name="${radio.name}"]`).forEach(r => { r.dataset.was = ''; });
      radio.dataset.was = '1';
    }
    const other = radio.closest('.tv-choices').querySelector('[data-radio-other]');
    if (other) {
      const on = radio.value === OTHER && radio.checked;
      other.hidden = !on;
      if (on) other.focus();
    }
  }

  function readExtras(container) {
    return [...container.querySelectorAll(':scope > [data-extra-row]')].map(row => ({
      done: row.querySelector('input[type=checkbox]').checked,
      label: row.querySelector('[data-extra-label]').value.trim(),
      value: row.querySelector('[data-extra-value]').value.trim()
    })).filter(r => r.label || r.value);
  }

  function collect() {
    const form = formOf(ctx && ctx.area);
    const root = document.getElementById('tvForm');
    if (!form || !root) return {};
    const answers = {};
    form.sections.forEach((s, i) => {
      s.fields.forEach(f => {
        if (f.type === 'checks') {
          const box = root.querySelector(`[data-tv-checks="${f.key}"]`);
          if (!box) return;
          const selected = [];
          const qty = {};
          const custom = [];
          let other = '';
          box.querySelectorAll('.tv-check').forEach(row => {
            const c = row.querySelector('input[type=checkbox]');
            if (c.value === OTHER) {
              if (c.checked) other = (row.querySelector('[data-other]').value || '').trim();
              return;
            }
            const labelInput = row.querySelector('[data-option-label]');
            const label = labelInput ? labelInput.value.trim() : c.value;
            if (!label) return;
            if (labelInput && !custom.includes(label)) custom.push(label);
            if (!c.checked || selected.includes(label)) return;
            selected.push(label);
            const q = row.querySelector('[data-qty]');
            if (q && q.value !== '') qty[label] = q.value;
          });
          if (selected.length || other || custom.length) answers[f.key] = { selected, qty, other, custom };
        } else if (f.type === 'radio' || f.type === 'yesno') {
          const r = root.querySelector(`input[name="tv_${f.key}"]:checked`);
          if (!r) return;
          if (r.value === OTHER) {
            const t = r.closest('.tv-choices').querySelector('[data-radio-other]');
            const v = t ? t.value.trim() : '';
            if (v) answers[f.key] = v;
          } else {
            answers[f.key] = r.value;
          }
        } else {
          const el = root.querySelector(`[data-tv="${f.key}"]`);
          const v = el ? el.value.trim() : '';
          if (v) answers[f.key] = v;
        }
      });
      const sec = root.querySelector(`[data-section="${sectionId(s, i)}"] [data-extras]`);
      const rows = sec ? readExtras(sec) : [];
      if (rows.length) (answers.__extra = answers.__extra || {})[sectionId(s, i)] = rows;
    });
    const customs = [...root.querySelectorAll('[data-custom-section]')].map(sec => ({
      title: sec.querySelector('[data-custom-title]').value.trim(),
      rows: readExtras(sec.querySelector('[data-extras]'))
    })).filter(cs => cs.title || cs.rows.length);
    if (customs.length) answers.__sections = customs;
    return answers;
  }

  // ---------------- Eliminar ----------------
  async function remove() {
    if (!ctx || !ctx.canEdit || !ctx.visitId) return;
    const ok = await UI.confirm({
      title: '¿Eliminar esta visita técnica?',
      message: 'Se borrará la lista de chequeo diligenciada de este registro.',
      icon: 'clipboard-x',
      actions: [{ value: 'ok', label: 'Eliminar', variant: 'danger', icon: 'trash-2' }]
    });
    if (!ok) return;
    const model = CrmService.modelFor(ctx.entityType);
    const entity = model && model.get(ctx.entityId);
    if (entity) model.update(entity.id, { technicalVisits: visitsOf(entity).filter(v => v.id !== ctx.visitId) });
    const { entityType, entityId } = ctx;
    stopTimer();
    UI.closeModal(MODAL_ID);
    ctx = null;
    refreshDrawer(entityType, entityId);
    UI.toast('Visita técnica eliminada.');
  }

  // Eliminar desde la tarjeta de la ficha (botón con la caneca)
  async function removeFromButton(btn) {
    if (!Session.is('admin', 'gerente')) return;
    const { type: entityType, id: entityId, visit: visitId } = btn.dataset;
    const model = CrmService.modelFor(entityType);
    const entity = model && model.get(entityId);
    const visit = entity && visitsOf(entity).find(v => v.id === visitId);
    if (!visit) return;
    const form = formOf(visit.area);
    const signed = visit.status === 'finalizada';
    const ok = await UI.confirm({
      title: '¿Eliminar esta visita técnica?',
      message: `<b>${esc(form ? form.label + ' · ' : '')}${esc(Utils.formatDateShort(visit.date))}</b><br>${signed
        ? 'Está firmada por el cliente: se borrarán la lista de chequeo, los tiempos, la ubicación y la firma. No se puede deshacer.'
        : 'Se borrará la lista de chequeo diligenciada. No se puede deshacer.'}`,
      icon: 'clipboard-x',
      actions: [{ value: 'ok', label: 'Eliminar', variant: 'danger', icon: 'trash-2' }]
    });
    if (!ok) return;
    const fresh = model.get(entityId);
    if (!fresh) return;
    model.update(entityId, { technicalVisits: visitsOf(fresh).filter(v => v.id !== visitId) });
    if (ctx && ctx.visitId === visitId) { stopTimer(); UI.closeModal(MODAL_ID); ctx = null; }
    refreshDrawer(entityType, entityId);
    UI.toast('Visita técnica eliminada.');
  }

  // Actualiza solo los bloques de la ficha abierta (no borra lo que se esté editando en ella)
  function refreshDrawer(entityType, entityId) {
    const st = Drawer.current();
    if (!st || st.type !== entityType || st.id !== entityId) return;
    const entity = CrmService.findEntity(entityType, entityId);
    if (!entity) return;
    const panel = document.getElementById('drawerTechVisits');
    if (panel) panel.outerHTML = panelHtml(entityType, entity);
    const history = document.getElementById('drawerHistory');
    if (history) history.innerHTML = DrawerView.historyHtml(entityType, entity);
    UI.refreshIcons();
  }

  // ---------------- Resumen (ficha y cotización) ----------------
  function formatAnswer(f, a) {
    if (a === undefined || a === null || a === '') return '';
    if (f.type === 'checks') {
      const qty = a.qty && typeof a.qty === 'object' ? a.qty : {};
      const parts = (Array.isArray(a.selected) ? a.selected : []).map(o => (qty[o] ? `${o} (${qty[o]} ${f.qty || ''})`.replace(/\s+\)/, ')') : o));
      if (a.other) parts.push(`Otro: ${a.other}`);
      return parts.join(' · ');
    }
    return String(a);
  }

  /** Filas { section, label, value } con lo diligenciado */
  function summaryRows(visit) {
    const form = formOf(visit && visit.area);
    if (!form) return [];
    const rows = [];
    const answers = visit.answers || {};
    const extraRow = (section, r) => ({
      section,
      label: r.label || 'Ítem',
      value: r.value ? `${r.done ? '✓ ' : ''}${r.value}` : (r.done ? '✓' : '—')
    });
    form.sections.forEach((s, i) => {
      s.fields.forEach(f => {
        const value = formatAnswer(f, answers[f.key]);
        if (value) rows.push({ section: s.title, label: f.label, value });
      });
      const extra = answers.__extra && answers.__extra[sectionId(s, i)];
      if (Array.isArray(extra)) extra.forEach(r => rows.push(extraRow(s.title, r)));
    });
    (Array.isArray(answers.__sections) ? answers.__sections : []).forEach(cs => {
      (Array.isArray(cs.rows) ? cs.rows : []).forEach(r => rows.push(extraRow(cs.title || 'Checklist adicional', r)));
    });
    return rows;
  }

  function summaryHtml(visit) {
    const rows = summaryRows(visit);
    if (!rows.length) return '<p class="muted">Sin datos diligenciados.</p>';
    let last = '';
    return `<dl class="tv-summary">${rows.map(r => {
      const head = r.section !== last ? `<div class="tv-summary__section">${esc(r.section)}</div>` : '';
      last = r.section;
      return `${head}<div class="tv-summary__row"><dt>${esc(r.label)}</dt><dd>${esc(r.value)}</dd></div>`;
    }).join('')}</dl>`;
  }

  const NO_AREA = { label: 'Área por elegir', code: '', icon: 'clipboard-check', tone: '' };

  function statusBadge(v) {
    if (v.status === 'finalizada') return UI.badge(v.durationMs !== null && v.durationMs !== undefined ? `Firmada · ${durationLabel(v.durationMs)}` : 'Firmada', 'green');
    if (v.status === 'en_curso') return UI.badge('En curso', 'amber');
    return '';
  }

  function visitCard(entityType, entity, v, { open: isOpen = false, actions = true } = {}) {
    const form = formOf(v.area) || NO_AREA;
    const canEdit = Session.is('admin', 'gerente');
    const done = v.status === 'finalizada';
    const ids = `data-type="${esc(entityType)}" data-id="${esc(entity.id)}" data-visit="${esc(v.id)}"`;
    const openLabel = done || !canEdit ? 'Ver' : (v.status === 'en_curso' ? 'Continuar visita' : 'Ver / editar');
    return `
      <details class="tv-card" ${isOpen ? 'open' : ''}>
        <summary class="tv-card__head">
          <span class="tv-card__icon tv-area--${form.tone}">${UI.icon(form.icon)}</span>
          <span class="tv-card__main"><b>${esc(form.label)} <small>${esc(form.code)}</small></b><small>${esc(Utils.formatDateShort(v.date))}${v.createdBy ? ' · ' + esc(v.createdBy) : ''}</small>${statusBadge(v) ? `<span class="tv-card__badge">${statusBadge(v)}</span>` : ''}</span>
          ${UI.icon('chevron-down', 'class="tv-card__chev"')}
        </summary>
        <div class="tv-card__body">
          ${summaryHtml(v)}
          ${actions ? `<div class="tv-card__actions">
            ${done ? `<button type="button" class="btn btn--sm" ${ids} onclick="TechVisit.downloadFromButton(this)">${UI.icon('file-down')}<span>PDF</span></button>` : ''}
            <button type="button" class="btn btn--sm ${!done && canEdit ? 'btn--soft' : ''}" ${ids} onclick="TechVisit.openFromButton(this)">${UI.icon(done || !canEdit ? 'eye' : 'pencil')}<span>${openLabel}</span></button>
            ${canEdit ? `<button type="button" class="icon-btn icon-btn--sm icon-btn--danger" ${ids} onclick="TechVisit.removeFromButton(this)" data-tip="Eliminar visita técnica" aria-label="Eliminar visita técnica">${UI.icon('trash-2')}</button>` : ''}
          </div>` : ''}
        </div>
      </details>`;
  }

  /** Panel de la ficha lateral (prospecto o cliente) */
  function panelHtml(entityType, entity) {
    const visits = visitsOf(entity);
    const canEdit = Session.is('admin', 'gerente');
    if (!visits.length && !canEdit) return '<div id="drawerTechVisits"></div>';
    return `
      <div class="panel" id="drawerTechVisits">
        <div class="panel__title">${UI.icon('clipboard-check')}${visits.length > 1 ? `Visitas técnicas (${visits.length})` : 'Visita técnica'}</div>
        ${visits.length
          ? `<div class="tv-cards">${visits.map((v, i) => visitCard(entityType, entity, v, { open: i === 0 })).join('')}</div>`
          : '<p class="muted" style="font-size:var(--fs-sm)">Aún no hay visita técnica. Se inicia al abrir la notificación de la visita, o aquí mismo.</p>'}
        ${canEdit ? `<button type="button" class="btn btn--sm ${visits.length ? '' : 'btn--primary'}" style="margin-top:12px" data-type="${esc(entityType)}" data-id="${esc(entity.id)}" onclick="TechVisit.openFromButton(this)">${UI.icon('clipboard-plus')}<span>${visits.length ? 'Otra visita técnica' : 'Iniciar visita técnica'}</span></button>` : ''}
      </div>`;
  }

  /** Bloque de referencia dentro del editor de cotización */
  function quoteReferenceHtml(entity) {
    const visits = visitsOf(entity);
    if (!visits.length) return '';
    return `
      <div class="qe-section tv-quote-ref">
        <div class="qe-section__head">
          <div class="qe-section__title">${UI.icon('clipboard-check')}Información de la visita técnica</div>
          <span class="muted" style="font-size:var(--fs-sm)">Solo de consulta · no sale en el PDF</span>
        </div>
        <div class="tv-cards">${visits.map((v, i) => visitCard('', entity, v, { open: i === 0, actions: false })).join('')}</div>
      </div>`;
  }

  /** Botón para el histórico de citas de la ficha */
  function historyButton(entityType, entity, h) {
    if (!h || !isTechnicalType(h.meetingType) || (entityType !== 'prospect' && entityType !== 'client')) return '';
    const done = visitsOf(entity).find(v => v.appointmentId === h.id);
    // En clientes solo se consulta la que traía como prospecto (sus visitas son operativas, no pre-cotización)
    if (!done && (entityType !== 'prospect' || !Session.is('admin', 'gerente'))) return '';
    const label = !done ? 'Iniciar visita' : done.status === 'finalizada' ? 'Visita firmada' : 'Continuar visita';
    return `<button class="btn btn--sm ${done && done.status === 'finalizada' ? '' : 'btn--soft'}" data-type="${esc(entityType)}" data-id="${esc(entity.id)}" data-apt="${esc(h.id)}" onclick="TechVisit.openFromButton(this)">${UI.icon(!done ? 'play' : done.status === 'finalizada' ? 'badge-check' : 'clipboard-pen')}<span>${label}</span></button>`;
  }

  return {
    isTechnicalType, applies, visitsOf, open, openFromButton, openFromAppointment, pickArea, syncQty, toggleRadio,
    addItem, addSection, addOption, removeRow, removeSection, recalc,
    startVisit, saveDraft, review, backToEdit, finish, clearSignature, downloadPdf, downloadFromButton, removeFromButton,
    remove, summaryRows, summaryHtml, formOf, durationLabel, timeOf, dateOf, panelHtml, quoteReferenceHtml, historyButton
  };
})();
