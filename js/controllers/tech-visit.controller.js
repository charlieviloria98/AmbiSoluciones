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

    ctx = {
      entityType,
      entityId,
      appointmentId: (existing && existing.appointmentId) || appointmentId || '',
      visitId: existing ? existing.id : '',
      area: existing ? existing.area : '',
      drafts: existing ? { [existing.area]: Utils.clone(existing.answers || {}) } : {},
      readonly: !Session.is('admin', 'gerente')
    };

    const date = (existing && existing.date) || (apt && apt.date) || (historyEntry && historyEntry.date) || Utils.todayISO();
    const when = apt || historyEntry;
    const subtitle = `${entity.company}${when ? ' · cita del ' + Utils.formatDateShort(when.date) + (when.time ? ', ' + Utils.formatTime12h(when.time) : '') : ''}`;
    const pending = !!apt && !ctx.readonly;

    UI.mountModal({
      id: MODAL_ID,
      size: 'lg',
      icon: 'clipboard-check',
      title: 'Visita técnica',
      subtitle,
      dismissable: false,
      body: `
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
            <span>Marcar la cita como atendida al guardar</span>
          </label>` : ''}`,
      foot: `
        ${existing && !ctx.readonly ? `<button type="button" class="btn btn--danger-ghost" onclick="TechVisit.remove()">${UI.icon('trash-2')}<span>Eliminar</span></button>` : ''}
        <div class="drawer__foot-group" style="margin-left:auto">
          <button type="button" class="btn" data-close-modal>${ctx.readonly ? 'Cerrar' : 'Cancelar'}</button>
          ${ctx.readonly ? '' : `<button type="button" class="btn btn--primary" onclick="TechVisit.save()">${UI.icon('save')}<span>Guardar visita técnica</span></button>`}
        </div>`
    });
    renderForm();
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
    box.innerHTML = `
      <div class="tv-step__title tv-step__title--form"><span class="qe-step">2</span>${esc(form.title)}</div>
      ${form.sections.map((s, i) => `
        <section class="tv-section">
          <h4 class="tv-section__title">${i + 1}. ${esc(s.title)}</h4>
          <div class="form-grid">${s.fields.map(f => fieldHtml(f, draft ? draft[f.key] : (f.prefill ? prefillValue(f.prefill) : undefined))).join('')}</div>
        </section>`).join('')}`;
    if (ctx.readonly) box.querySelectorAll('input, textarea, select').forEach(el => { el.disabled = true; });
    UI.refreshIcons();
  }

  function fieldHtml(f, value) {
    const id = `tv_${f.key}`;
    const span = f.span ? 'span-2' : '';
    switch (f.type) {
      case 'textarea':
        return `<div class="field ${span}"><label for="${id}">${esc(f.label)}</label><textarea id="${id}" data-tv="${f.key}" rows="3">${esc(value || '')}</textarea></div>`;
      case 'number':
        return `<div class="field ${span}"><label for="${id}">${esc(f.label)}</label><input type="number" min="0" step="any" inputmode="decimal" id="${id}" data-tv="${f.key}" value="${esc(value || '')}"></div>`;
      case 'yesno':
        return radioHtml(f, ['Sí', 'No'], value, span);
      case 'radio':
        return radioHtml(f, f.options, value, span);
      case 'checks':
        return checksHtml(f, value || {}, span);
      default:
        return `<div class="field ${span}"><label for="${id}">${esc(f.label)}</label><input type="text" id="${id}" data-tv="${f.key}" value="${esc(value || '')}"></div>`;
    }
  }

  function radioHtml(f, options, value, span) {
    return `
      <div class="field ${span}" data-tv-radio="${f.key}">
        <span class="field__label">${esc(f.label)}</span>
        <div class="tv-choices">
          ${options.map(o => `<label class="tv-choice"><input type="radio" name="tv_${f.key}" value="${esc(o)}" ${value === o ? 'checked' : ''} onclick="TechVisit.toggleRadio(this)"><span>${esc(o)}</span></label>`).join('')}
        </div>
      </div>`;
  }

  function checksHtml(f, value, span) {
    const selected = Array.isArray(value.selected) ? value.selected : [];
    const qty = value.qty || {};
    const opts = f.options.map(o => `
      <label class="tv-check ${f.qty ? 'tv-check--qty' : ''}">
        <input type="checkbox" value="${esc(o)}" ${selected.includes(o) ? 'checked' : ''} onchange="TechVisit.syncQty(this)">
        <span class="tv-check__label">${esc(o)}</span>
        ${f.qty ? `<span class="tv-qty"><input type="number" min="0" step="any" inputmode="decimal" data-qty="${esc(o)}" value="${esc(qty[o] || '')}" ${selected.includes(o) ? '' : 'disabled'} placeholder="0"><small>${esc(f.qty)}</small></span>` : ''}
      </label>`).join('');
    const other = f.other ? `
      <label class="tv-check tv-check--other">
        <input type="checkbox" value="${OTHER}" ${value.other ? 'checked' : ''} onchange="TechVisit.syncQty(this)">
        <span class="tv-check__label">Otro:</span>
        <input type="text" class="input input--sm" data-other value="${esc(value.other || '')}" placeholder="Especificar" ${value.other ? '' : 'disabled'}>
      </label>` : '';
    return `
      <div class="field ${span}" data-tv-checks="${f.key}">
        <span class="field__label">${esc(f.label)}</span>
        <div class="tv-checks ${f.qty ? 'tv-checks--qty' : ''}">${opts}${other}</div>
      </div>`;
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
  }

  function collect() {
    const form = formOf(ctx && ctx.area);
    const root = document.getElementById('tvForm');
    if (!form || !root) return {};
    const answers = {};
    form.sections.forEach(s => s.fields.forEach(f => {
      if (f.type === 'checks') {
        const box = root.querySelector(`[data-tv-checks="${f.key}"]`);
        if (!box) return;
        const selected = [];
        const qty = {};
        let other = '';
        box.querySelectorAll('input[type=checkbox]:checked').forEach(c => {
          if (c.value === OTHER) {
            const t = c.closest('.tv-check').querySelector('[data-other]');
            other = t ? t.value.trim() : '';
            return;
          }
          selected.push(c.value);
          const q = c.closest('.tv-check').querySelector('[data-qty]');
          if (q && q.value !== '') qty[c.value] = q.value;
        });
        if (selected.length || other) answers[f.key] = { selected, qty, other };
      } else if (f.type === 'radio' || f.type === 'yesno') {
        const r = root.querySelector(`input[name="tv_${f.key}"]:checked`);
        if (r) answers[f.key] = r.value;
      } else {
        const el = root.querySelector(`[data-tv="${f.key}"]`);
        const v = el ? el.value.trim() : '';
        if (v) answers[f.key] = v;
      }
    }));
    return answers;
  }

  // ---------------- Guardar / eliminar ----------------
  async function save() {
    if (!ctx || ctx.readonly) return;
    if (!ctx.area) {
      UI.toast('Elige el área de la visita técnica.', 'error');
      return;
    }
    const answers = collect();
    if (!Object.keys(answers).length) {
      UI.toast('La lista de chequeo está vacía.', 'error');
      return;
    }
    const model = CrmService.modelFor(ctx.entityType);
    const entity = model && model.get(ctx.entityId);
    if (!entity) {
      UI.toast('El registro ya no existe.', 'error');
      return;
    }
    const markBox = document.getElementById('tvMarkAttended');
    const markAttended = !!(markBox && markBox.checked && ctx.appointmentId);
    if (markAttended && !(await AssignmentService.confirmAttended(ctx.appointmentId))) return;

    const now = Utils.nowISO();
    const visits = visitsOf(entity).map(v => ({ ...v }));
    const date = Forms.value('tvDate') || Utils.todayISO();
    const idx = visits.findIndex(v => v.id === ctx.visitId);
    if (idx >= 0) {
      visits[idx] = { ...visits[idx], area: ctx.area, date, answers, updatedAt: now };
    } else {
      visits.unshift({
        id: Utils.uid('TV'),
        appointmentId: ctx.appointmentId || '',
        area: ctx.area,
        date,
        answers,
        createdBy: (Session.current() || {}).name || '',
        createdById: Session.uid() || '',
        createdAt: now,
        updatedAt: now
      });
    }
    model.update(entity.id, { technicalVisits: visits });
    if (markAttended && AppointmentModel.get(ctx.appointmentId)) CrmService.markAttended(ctx.appointmentId, ctx.entityType, ctx.entityId);

    const form = formOf(ctx.area);
    const company = entity.company;
    const { entityType, entityId } = ctx;
    UI.closeModal(MODAL_ID);
    ctx = null;
    refreshDrawer(entityType, entityId);
    UI.toast(`Visita técnica (${form.label}) guardada en ${company}. La verás en su ficha al cotizar.`);
  }

  async function remove() {
    if (!ctx || ctx.readonly || !ctx.visitId) return;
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
    UI.closeModal(MODAL_ID);
    ctx = null;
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
    form.sections.forEach(s => s.fields.forEach(f => {
      const value = formatAnswer(f, (visit.answers || {})[f.key]);
      if (value) rows.push({ section: s.title, label: f.label, value });
    }));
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

  function visitCard(entityType, entity, v, { open: isOpen = false, actions = true } = {}) {
    const form = formOf(v.area);
    if (!form) return '';
    return `
      <details class="tv-card" ${isOpen ? 'open' : ''}>
        <summary class="tv-card__head">
          <span class="tv-card__icon tv-area--${form.tone}">${UI.icon(form.icon)}</span>
          <span class="tv-card__main"><b>${esc(form.label)} <small>${esc(form.code)}</small></b><small>${esc(Utils.formatDateShort(v.date))}${v.createdBy ? ' · ' + esc(v.createdBy) : ''}</small></span>
          ${UI.icon('chevron-down', 'class="tv-card__chev"')}
        </summary>
        <div class="tv-card__body">
          ${summaryHtml(v)}
          ${actions ? `<div class="tv-card__actions">
            <button type="button" class="btn btn--sm" data-type="${esc(entityType)}" data-id="${esc(entity.id)}" data-visit="${esc(v.id)}" onclick="TechVisit.openFromButton(this)">${UI.icon(Session.is('admin', 'gerente') ? 'pencil' : 'eye')}<span>${Session.is('admin', 'gerente') ? 'Ver / editar' : 'Ver'}</span></button>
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
        <div class="panel__title">${UI.icon('clipboard-check')}Visita técnica${visits.length > 1 ? `s (${visits.length})` : ''}</div>
        ${visits.length
          ? `<div class="tv-cards">${visits.map((v, i) => visitCard(entityType, entity, v, { open: i === 0 })).join('')}</div>`
          : '<p class="muted" style="font-size:var(--fs-sm)">Aún no hay lista de chequeo. Se diligencia al abrir la notificación de la visita técnica, o aquí mismo.</p>'}
        ${canEdit ? `<button type="button" class="btn btn--sm ${visits.length ? '' : 'btn--primary'}" style="margin-top:12px" data-type="${esc(entityType)}" data-id="${esc(entity.id)}" onclick="TechVisit.openFromButton(this)">${UI.icon('clipboard-plus')}<span>${visits.length ? 'Otra visita técnica' : 'Diligenciar visita técnica'}</span></button>` : ''}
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
    return `<button class="btn btn--sm ${done ? '' : 'btn--soft'}" data-type="${esc(entityType)}" data-id="${esc(entity.id)}" data-apt="${esc(h.id)}" onclick="TechVisit.openFromButton(this)">${UI.icon(done ? 'clipboard-check' : 'clipboard-pen')}<span>${done ? 'Checklist' : 'Llenar checklist'}</span></button>`;
  }

  return {
    isTechnicalType, applies, visitsOf, open, openFromButton, openFromAppointment, pickArea, syncQty, toggleRadio,
    save, remove, summaryRows, panelHtml, quoteReferenceHtml, historyButton
  };
})();
