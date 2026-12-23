/**
 * VISTA · ÓRDENES DE SERVICIO
 * Lista para gerencia/administración/contador y panel de detalle de una orden.
 * El panel tiene dos modos: "tech" (el técnico ejecuta: chequea tareas, sube
 * evidencias y firma) y "staff" (supervisión: progreso, evidencias, acta).
 * Nunca muestra precios ni valores.
 */
const WorkOrdersView = (() => {
  function statusBadge(status) {
    const st = WorkOrderModel.statusConfig(status);
    return UI.badge(st.label, st.badge, st.icon);
  }

  function progressBar(wo) {
    const p = WorkOrderModel.progress(wo);
    return `
      <div class="wo-progress" title="${p.done} de ${p.total} tareas">
        <div class="wo-progress__track"><div class="wo-progress__fill" style="width:${p.pct}%"></div></div>
        <span>${p.done}/${p.total}</span>
      </div>`;
  }

  function techChip(wo) {
    return `<span class="tech-chip"><span class="tech-dot" style="background:${esc(UserModel.colorOf(wo.technicianId))}"></span>${esc(wo.technicianName || 'Sin técnico')}</span>`;
  }

  function when(wo) {
    return `${Utils.relativeDayLabel(wo.date)} · ${Utils.formatTime12h(wo.start)}${wo.end ? ' – ' + Utils.formatTime12h(wo.end) : ''}`;
  }

  // ---------------- Lista (gerencia / contador) ----------------
  function row(wo) {
    return `
      <div class="record" onclick="WorkOrders.open('${esc(wo.id)}')">
        <div class="record__main">
          ${UI.avatar(wo.company)}
          <div class="record__titles">
            <div class="record__name" title="${esc(wo.company)}">${esc(wo.company)}</div>
            <div class="record__sub"><span>${esc(WorkOrderModel.code(wo))}</span>${wo.site && wo.site.name ? `<span class="sep">·</span><span class="site-tag">${UI.icon('map-pin')}${esc(wo.site.name)}</span>` : ''}<span class="sep">·</span><span class="truncate">${esc((wo.services || []).join(' • ') || wo.meetingType || '')}</span></div>
          </div>
        </div>
        <div class="record__col">
          ${techChip(wo)}
          <div class="record__note">${UI.icon('calendar-clock')}<span>${esc(when(wo))}</span></div>
        </div>
        <div class="record__col">
          ${statusBadge(wo.status)}
          ${progressBar(wo)}
        </div>
        <div class="record__actions" onclick="event.stopPropagation()">
          ${wo.status === 'completada' ? `<button class="btn btn--sm" onclick="WorkOrders.previewReport('${esc(wo.id)}')">${UI.icon('file-check-2')}<span>Acta</span></button>` : ''}
          <button class="btn btn--sm" onclick="WorkOrders.open('${esc(wo.id)}')">${UI.icon('eye')}<span>Ver</span></button>
        </div>
      </div>`;
  }

  function list(items, hasQuery) {
    if (!items.length) {
      return UI.emptyState({
        icon: hasQuery ? 'search-x' : 'clipboard-check',
        title: hasQuery ? 'Sin resultados' : 'No hay órdenes en este filtro',
        text: hasQuery ? 'Prueba con otro término.' : 'Las órdenes se crean al asignar un técnico a una visita.'
      });
    }
    return `
      <div class="records records--wo">
        <div class="records__head"><span>Cliente</span><span>Técnico y horario</span><span>Estado y avance</span><span>Acciones</span></div>
        ${items.map(row).join('')}
      </div>`;
  }

  // ---------------- Tarjeta (técnico) ----------------
  function card(wo) {
    const p = WorkOrderModel.progress(wo);
    const action = wo.status === 'asignada' ? 'Iniciar' : wo.status === 'en_progreso' ? 'Continuar' : 'Ver';
    return `
      <article class="wo-card wo-card--${esc(wo.status)}" style="--c:${esc(UserModel.colorOf(wo.technicianId))}" onclick="WorkOrders.open('${esc(wo.id)}')">
        <div class="wo-card__time"><b>${esc(Utils.formatTime12h(wo.start))}</b><small>${esc(wo.end ? Utils.formatTime12h(wo.end) : '')}</small></div>
        <div class="wo-card__body">
          <div class="wo-card__head"><span class="wo-card__company">${esc(wo.company)}</span>${statusBadge(wo.status)}</div>
          ${wo.site && wo.site.name ? `<div class="wo-card__site">${UI.icon('building')}<b>${esc(wo.site.name)}</b>${wo.contactPerson ? ` · ${esc(wo.contactPerson)}` : ''}</div>` : ''}
          <div class="wo-card__meta">
            ${wo.address ? `<span>${UI.icon('map-pin')}${esc(wo.address)}</span>` : ''}
            <span>${UI.icon('wrench')}${esc((wo.services || []).join(' • ') || wo.meetingType || 'Visita técnica')}</span>
          </div>
          ${progressBar(wo)}
        </div>
        <div class="wo-card__cta"><button class="btn btn--sm ${wo.status === 'completada' ? '' : 'btn--primary'}">${esc(action)}${UI.icon('chevron-right')}</button></div>
        ${p.total && wo.status !== 'completada' && wo.date < Utils.todayISO() ? `<div class="wo-card__late">${UI.icon('alert-circle')}Pendiente desde ${esc(Utils.formatDateShort(wo.date))}</div>` : ''}
      </article>`;
  }

  // ---------------- Panel de detalle ----------------
  function head(wo) {
    return `
      <div class="drawer__head">
        ${UI.avatar(wo.company, 'lg')}
        <div class="drawer__titles">
          <div class="drawer__meta">${statusBadge(wo.status)}<span class="drawer__id">${esc(WorkOrderModel.code(wo))}</span></div>
          <h2 class="drawer__title">${esc(wo.company)}</h2>
          <div class="drawer__contact">
            ${techChip(wo)}
            <span>${UI.icon('calendar-clock')}${esc(Utils.formatDateLong(wo.date))} · ${esc(Utils.formatTime12h(wo.start))}${wo.end ? ' – ' + esc(Utils.formatTime12h(wo.end)) : ''}</span>
          </div>
        </div>
        <button class="icon-btn" onclick="WorkOrders.closePanel()" aria-label="Cerrar">${UI.icon('x')}</button>
      </div>`;
  }

  function tasksPanel(wo, editable) {
    const tasks = wo.tasks || [];
    return `
      <div class="panel">
        <div class="panel__title">${UI.icon('list-checks')}Lista de chequeo <span class="panel__aside" id="woProgressLabel">${progressBar(wo)}</span></div>
        ${tasks.length ? `<div class="checklist">${tasks.map(t => `
          <div class="checklist__item ${t.done ? 'is-done' : ''}" id="task-${esc(t.id)}">
            <label class="checklist__check">
              <input type="checkbox" ${t.done ? 'checked' : ''} ${editable ? `onchange="TechWork.toggleTask('${esc(wo.id)}', '${esc(t.id)}', this.checked)"` : 'disabled'}>
              <span class="checklist__box">${UI.icon('check')}</span>
              <span class="checklist__text">${esc(t.text)}</span>
            </label>
            ${editable
              ? `<input type="text" class="input input--sm checklist__note" placeholder="Observación (opcional)" value="${esc(t.note || '')}" onchange="TechWork.taskNote('${esc(wo.id)}', '${esc(t.id)}', this.value)">`
              : t.note ? `<div class="checklist__noteview">${esc(t.note)}</div>` : ''}
          </div>`).join('')}</div>` : '<p class="muted">Sin tareas asignadas.</p>'}
      </div>`;
  }

  function observationsPanel(wo, editable) {
    return `
      <div class="panel">
        <div class="panel__title">${UI.icon('notebook-pen')}Anotaciones del servicio / recomendaciones</div>
        ${editable
          ? `<div class="field"><textarea id="woObservations" rows="4" placeholder="Describe lo que no encontraste en orden, recomendaciones al cliente, insumos usados…" oninput="TechWork.onObservations('${esc(wo.id)}', this.value)">${esc(wo.observations || '')}</textarea></div>`
          : `<p class="wo-text">${esc(wo.observations || 'Sin observaciones registradas.')}</p>`}
      </div>`;
  }

  function infoPanel(wo) {
    const tel = Utils.cleanPhone(wo.phone);
    const wa = Utils.whatsappUrl(wo.phone);
    const map = wo.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(wo.address)}` : '';
    return `
      <div class="panel panel--highlight">
        <div class="panel__title">${UI.icon('map-pinned')}Datos de la visita</div>
        <div class="spec-list">
          ${wo.site && wo.site.name ? `<div class="spec"><small>Sede</small><span><b>${esc(wo.site.name)}</b></span></div>` : ''}
          <div class="spec"><small>Dirección</small><span>${esc(wo.address || 'Por confirmar')}</span></div>
          <div class="spec"><small>${wo.site ? 'Responsable en la sede' : 'Contacto'}</small><span>${esc(wo.contactPerson || '—')}</span></div>
          <div class="spec"><small>Celular</small><span>${esc(wo.phone || '—')}</span></div>
          <div class="spec"><small>Servicios</small><span>${esc((wo.services || []).join(' • ') || '—')}</span></div>
          <div class="spec"><small>Tipo de visita</small><span>${esc(wo.meetingType || '—')}</span></div>
        </div>
        <div class="wo-links">
          ${map ? `<a class="btn btn--sm" href="${map}" target="_blank" rel="noopener">${UI.icon('navigation')}<span>Cómo llegar</span></a>` : ''}
          ${tel ? `<a class="btn btn--sm" href="tel:${tel}">${UI.icon('phone')}<span>Llamar</span></a>` : ''}
          ${wa ? `<a class="btn btn--sm" href="${wa}" target="_blank" rel="noopener">${UI.icon('message-circle')}<span>WhatsApp</span></a>` : ''}
        </div>
        ${(wo.ppe && wo.ppe.length) || wo.supplies ? `
        <div class="wo-prep">
          <div class="wo-prep__title">${UI.icon('backpack')}Antes de salir</div>
          ${wo.ppe && wo.ppe.length ? `<div class="wo-prep__row"><small>EPP y requisitos de ingreso</small><div class="wo-prep__chips">${wo.ppe.map(p => `<span class="chip is-active">${UI.icon('shield-check')}${esc(p)}</span>`).join('')}</div></div>` : ''}
          ${wo.supplies ? `<div class="wo-prep__row"><small>Insumos y equipos a llevar</small><p>${esc(wo.supplies)}</p></div>` : ''}
        </div>` : ''}
        ${wo.instructions ? `<div class="wo-instructions"><small>Instrucciones de la gerencia</small><p>${esc(wo.instructions)}</p></div>` : ''}
        ${wo.siteNotes && wo.siteNotes !== wo.instructions ? `<div class="wo-instructions"><small>Notas del sitio</small><p>${esc(wo.siteNotes)}</p></div>` : ''}
      </div>`;
  }

  function evidencePanel(wo, editable) {
    return `
      <div class="panel">
        <div class="panel__title">${UI.icon('camera')}Fotos y evidencias</div>
        ${editable ? `
          <div class="evidence-add">
            <select class="input input--sm" id="evKind" style="width:auto">
              <option value="evidencia">Evidencia del trabajo</option>
              <option value="hallazgo">Hallazgo (algo fuera de orden)</option>
            </select>
            <input type="text" class="input input--sm" id="evNote" placeholder="Descripción de la foto">
            <div class="evidence-add__buttons">
              <label class="btn btn--sm btn--primary evidence-add__btn">
                ${UI.icon('camera')}<span>Tomar foto</span>
                <input type="file" accept="image/*" capture="environment" hidden onchange="TechWork.addEvidence('${esc(wo.id)}', this)">
              </label>
              <label class="btn btn--sm evidence-add__btn">
                ${UI.icon('images')}<span>Galería</span>
                <input type="file" accept="image/*" multiple hidden onchange="TechWork.addEvidence('${esc(wo.id)}', this)">
              </label>
            </div>
          </div>` : ''}
        <div class="evidence-grid" id="woEvidence"><div class="evidence-grid__loading"><div class="spinner"></div></div></div>
      </div>`;
  }

  function evidenceGrid(list, editable) {
    if (!list.length) return `<p class="muted" style="font-size:var(--fs-sm)">Aún no hay fotos.</p>`;
    return list.map(ev => `
      <figure class="evidence ${ev.kind === 'hallazgo' ? 'evidence--finding' : ''}">
        <img src="${Utils.safeDataImage(ev.dataUrl)}" alt="${esc(ev.note || 'Evidencia')}" loading="lazy" onclick="WorkOrders.viewPhoto(this.src)">
        <figcaption>${ev.kind === 'hallazgo' ? '<b>Hallazgo</b> · ' : ''}${esc(ev.note || 'Sin descripción')}</figcaption>
        ${editable ? `<button type="button" class="icon-btn icon-btn--sm icon-btn--danger evidence__del" onclick="TechWork.removeEvidence('${esc(ev.workOrderId)}', '${esc(ev.id)}')" aria-label="Eliminar foto">${UI.icon('trash-2')}</button>` : ''}
      </figure>`).join('');
  }

  function signaturesPanel(wo) {
    const sig = wo.signatures || {};
    const box = (s, role) => `
      <div class="sig-view">
        ${s && Utils.safeDataImage(s.dataUrl) ? `<img src="${Utils.safeDataImage(s.dataUrl)}" alt="Firma">` : '<div class="sig-view__empty">Sin firma</div>'}
        <b>${esc((s && s.name) || '—')}</b><small>${esc(role)}${s && s.idNumber ? ' · ' + esc(s.idNumber) : ''}</small>
      </div>`;
    return `
      <div class="panel">
        <div class="panel__title">${UI.icon('pen-line')}Firmas del acta</div>
        <div class="sig-row">${box(sig.technician, 'Técnico')}${box(sig.client, 'Cliente')}${box(wo.managerSignature, 'Gerencia')}</div>
        <p class="muted" style="font-size:var(--fs-sm); margin-top:8px">Completada ${esc(Utils.formatTimestamp(wo.completedAt))}</p>
      </div>`;
  }

  function foot(wo, mode) {
    const pdf = `<button class="btn btn--primary" onclick="WorkOrders.previewReport('${esc(wo.id)}')">${UI.icon('file-check-2')}<span>Acta en PDF</span></button>`;
    if (mode === 'tech') {
      if (wo.status === 'asignada') return `<span></span><button class="btn btn--primary" onclick="TechWork.start('${esc(wo.id)}')">${UI.icon('play')}<span>Iniciar trabajo</span></button>`;
      if (wo.status === 'en_progreso') return `<span class="muted" style="font-size:var(--fs-sm)">Los cambios se guardan solos</span><button class="btn btn--primary" onclick="TechWork.openFinish('${esc(wo.id)}')">${UI.icon('pen-line')}<span>Finalizar y firmar</span></button>`;
      if (wo.status === 'completada') return `<span></span>${pdf}`;
      return '<span></span>';
    }
    const manage = Session.is('admin', 'gerente') && (wo.status === 'asignada' || wo.status === 'en_progreso');
    return `
      <div class="drawer__foot-group">
        ${manage ? `<button class="btn btn--danger-ghost" onclick="WorkOrders.cancel('${esc(wo.id)}')">${UI.icon('x-circle')}<span>Cancelar orden</span></button>` : ''}
      </div>
      <div class="drawer__foot-group">
        ${manage ? `<button class="btn" onclick="WorkOrders.editTasks('${esc(wo.id)}')">${UI.icon('list-plus')}<span>Editar tareas</span></button>
          <button class="btn" onclick="WorkOrders.reschedule('${esc(wo.id)}')">${UI.icon('calendar-cog')}<span>Reprogramar</span></button>` : ''}
        ${wo.status === 'completada' ? pdf : ''}
      </div>`;
  }

  /**
   * @param {object} wo
   * @param {'tech'|'staff'} mode
   */
  function panel(wo, mode) {
    const editable = mode === 'tech' && wo.status === 'en_progreso';
    return `
      ${head(wo)}
      <div class="drawer__body">
        ${mode === 'tech' && wo.status === 'asignada' ? `<div class="callout callout--green" style="margin-bottom:14px">${UI.icon('info')}<div>Pulsa <strong>Iniciar trabajo</strong> al llegar al sitio para registrar la hora de entrada, llenar el registro de actividades y subir fotos.</div></div>` : ''}
        ${wo.status === 'cancelada' ? `<div class="callout callout--amber" style="margin-bottom:14px">${UI.icon('x-circle')}<div>Orden cancelada: ${esc(wo.cancelReason || '')}</div></div>` : ''}
        <div class="drawer__grid">
          <div class="drawer__col">
            ${ActivityLogView.panel(wo, editable)}
            ${tasksPanel(wo, editable)}
            ${observationsPanel(wo, editable)}
          </div>
          <div class="drawer__col">
            ${infoPanel(wo)}
            ${evidencePanel(wo, editable)}
            ${wo.status === 'completada' ? signaturesPanel(wo) : ''}
          </div>
        </div>
      </div>
      <div class="drawer__foot">${foot(wo, mode)}</div>`;
  }

  return { statusBadge, progressBar, techChip, when, list, card, panel, evidenceGrid };
})();
