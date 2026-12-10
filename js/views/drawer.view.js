/**
 * VISTA · FICHAS LATERALES (prospecto, cliente activo, cliente finalizado)
 * Solo genera HTML; las acciones están en controllers/drawer.controller.js (objeto Drawer).
 */
const DrawerView = (() => {
  function head(entity, typeBadge) {
    const wa = Utils.whatsappUrl(entity.phone);
    const tel = Utils.cleanPhone(entity.phone);
    return `
      <div class="drawer__head">
        ${UI.avatar(entity.company, 'lg')}
        <div class="drawer__titles">
          <div class="drawer__meta">${typeBadge}<span class="drawer__id">ID ${esc(entity.id)}</span></div>
          <h2 class="drawer__title">${esc(entity.company)}</h2>
          <div class="drawer__contact">
            ${entity.contactPerson ? `<span>${UI.icon('user')}${esc(entity.contactPerson)}</span>` : ''}
            ${tel ? `<a href="tel:${tel}">${UI.icon('phone')}${esc(entity.phone)}</a>` : ''}
            ${wa ? `<a href="${wa}" target="_blank" rel="noopener">${UI.icon('message-circle')}WhatsApp</a>` : ''}
            ${entity.email ? `<a href="mailto:${esc(entity.email)}">${UI.icon('mail')}${esc(entity.email)}</a>` : ''}
          </div>
        </div>
        <button class="icon-btn" onclick="Drawer.close()" aria-label="Cerrar">${UI.icon('x')}</button>
      </div>`;
  }

  function field(id, label, value, { type = 'text', span = false, placeholder = '', money = false, readonly = false } = {}) {
    return `
      <div class="field ${span ? 'span-2' : ''}">
        <label for="${id}">${label}</label>
        <input type="${type}" id="${id}" value="${esc(value || '')}" placeholder="${esc(placeholder)}"
          ${money ? 'inputmode="numeric" oninput="Forms.moneyInput(this)"' : ''} ${readonly ? 'readonly' : ''}>
      </div>`;
  }

  function historyHtml(entityType, entity) {
    const history = CrmService.appointmentHistory(entityType, entity);
    if (history.length === 0) return '';
    const pending = history.filter(h => !h.attended).length;
    return `
      <div class="timeline">
        <div class="timeline__label"><span>Histórico de citas (${history.length})</span><span>${pending} pendiente(s) · ${history.length - pending} atendida(s)</span></div>
        ${history.map(h => `
          <div class="apt ${h.attended ? 'is-done' : ''}">
            <div class="apt__icon">${UI.icon(h.attended ? 'check-circle-2' : 'calendar')}</div>
            <div class="apt__info">
              <div class="apt__date">${esc(Utils.formatDateShort(h.date))} · ${esc(Utils.formatTime12h(h.time) || '')}</div>
              <div class="apt__type">${esc(h.meetingType || 'Cita')}</div>
              ${h.objective ? `<div class="apt__note">${esc(h.objective)}</div>` : ''}
              ${h.attended ? `<div class="apt__done">Atendida${h.attendedDateFormatted ? ' el ' + esc(h.attendedDateFormatted) : ''}</div>` : ''}
            </div>
            <div class="apt__actions">
              ${h.attended ? '' : `<button class="btn btn--sm btn--soft" onclick="Drawer.markAttended('${esc(h.id)}')">${UI.icon('check')}<span>Atendida</span></button>`}
              <button class="icon-btn icon-btn--sm icon-btn--danger" onclick="Drawer.deleteAppointment('${esc(h.id)}')" data-tip="Eliminar">${UI.icon('trash-2')}</button>
            </div>
          </div>`).join('')}
      </div>`;
  }

  // Visitas técnicas de un cliente: se asignan con el asistente (técnico + disponibilidad)
  function clientVisitsPanel(c) {
    const orders = WorkOrderModel.forClient(c.id).filter(w => w.entityType === 'client');
    const av = c.availability ? Availability.describe(c.availability) : 'Sin registrar';
    return `
      <div class="panel">
        <div class="panel__title">${UI.icon('calendar-clock')}Visitas técnicas</div>
        <div class="spec" style="margin-bottom:12px"><small>Disponibilidad del cliente</small><span>${esc(av)}</span></div>
        <button type="button" class="btn btn--primary btn--sm btn--block" onclick="Assignment.open('client', '${esc(c.id)}')">${UI.icon('user-cog')}<span>Asignar técnico y agendar visita</span></button>
        ${orders.length ? `<div class="wo-mini-list">${orders.map(w => {
          const st = WorkOrderModel.statusConfig(w.status);
          const pr = WorkOrderModel.progress(w);
          return `<button type="button" class="wo-mini" onclick="WorkOrders.open('${esc(w.id)}')">
            <span class="tech-dot" style="background:${esc(UserModel.colorOf(w.technicianId))}"></span>
            <span class="wo-mini__main"><b>${esc(Utils.formatDateShort(w.date))} · ${esc(Utils.formatTime12h(w.start))}</b><small>${w.site && w.site.name ? esc(w.site.name) + ' · ' : ''}${esc(w.technicianName)} · ${pr.done}/${pr.total} tareas</small></span>
            ${UI.badge(st.label, st.badge)}
          </button>`;
        }).join('')}</div>` : ''}
        ${clientMeetingAccordion()}
        <div id="drawerHistory">${historyHtml('client', c)}</div>
      </div>`;
  }

  // Sedes de la empresa: cada una puede recibir la visita de un técnico distinto
  function clientSitesPanel(c) {
    const sites = ClientSites.ordered(c);
    const canEdit = Session.is('admin', 'gerente');
    const orders = WorkOrderModel.forClient(c.id).filter(w => w.entityType === 'client' && !['cancelada', 'completada'].includes(w.status));
    const nextOf = site => orders
      .filter(w => w.site && (w.site.id === site.id || Utils.normalize(w.site.name) === Utils.normalize(site.name)))
      .sort((a, b) => `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`))[0];
    return `
      <div class="panel">
        <div class="panel__title">${UI.icon('building-2')}Sedes de la empresa
          ${canEdit ? `<button type="button" class="btn btn--sm panel__title-action" onclick="SitesEditor.openManager('client', '${esc(c.id)}')">${UI.icon(sites.length ? 'pencil' : 'plus')}<span>${sites.length ? 'Editar sedes' : 'Agregar sedes'}</span></button>` : ''}
        </div>
        ${sites.length ? `<div class="site-list">${sites.map(s => {
          const w = nextOf(s);
          return `
          <div class="site-item">
            <div class="site-item__main">
              <b>${esc(s.name)}</b>
              <small>${esc(s.address || 'Sin dirección')}</small>
              ${s.contact || s.phone ? `<small>${esc([s.contact, s.phone].filter(Boolean).join(' · '))}</small>` : ''}
              ${w ? `<small class="site-item__visit"><span class="tech-dot" style="background:${esc(UserModel.colorOf(w.technicianId))}"></span>${esc(w.technicianName)} · ${esc(Utils.formatDateShort(w.date))}, ${esc(Utils.formatTime12h(w.start))}</small>` : '<small class="site-item__visit is-empty">Sin visita asignada</small>'}
            </div>
            ${canEdit ? `<button type="button" class="btn btn--sm" onclick="Assignment.open('client', '${esc(c.id)}', { siteId: '${esc(s.id)}' })">${UI.icon('user-cog')}<span>Asignar técnico</span></button>` : ''}
          </div>`;
        }).join('')}</div>` : `<p class="muted" style="font-size:var(--fs-sm)">Sin sedes registradas. ${canEdit ? 'Agrega las sedes para asignar un técnico a cada una.' : ''}</p>`}
      </div>`;
  }

  // Cita sin técnico (reunión comercial, revisión de contrato…): usa los mismos campos que Drawer.schedule()
  function clientMeetingAccordion() {
    return `
        <div class="accordion" id="scheduleAccordion" style="margin-top:10px">
          <button type="button" class="accordion__toggle" onclick="this.parentElement.classList.toggle('is-open')">
            ${UI.icon('calendar-plus')}<span>Agendar cita sin técnico (reunión)</span>${UI.icon('chevron-down', 'class="chev"')}
          </button>
          <div class="accordion__body">
            <div class="form-grid">
              <div class="field"><label for="dfAptDate">Fecha</label><input type="date" id="dfAptDate"></div>
              <div class="field"><label for="dfAptTime">Hora</label><input type="time" id="dfAptTime" value="09:00"></div>
              <div class="field span-2"><label for="dfAptType">Tipo</label>
                <select id="dfAptType">${AppConfig.meetingTypes.client.map(t => `<option>${esc(t)}</option>`).join('')}</select>
              </div>
              <div class="field span-2"><label for="dfAptNote">Nota (opcional)</label><input type="text" id="dfAptNote" placeholder="Ej: Revisión del contrato con administración"></div>
            </div>
            <div style="display:flex; justify-content:flex-end; margin-top:12px">
              <button type="button" class="btn btn--sm" onclick="Drawer.schedule()">${UI.icon('calendar-check')}<span>Agendar cita</span></button>
            </div>
          </div>
        </div>`;
  }

  function schedulePanel(entityType, entity) {
    const types = AppConfig.meetingTypes[entityType === 'client' ? 'client' : 'prospect'];
    return `
      <div class="panel">
        <div class="panel__title">${UI.icon('calendar-clock')}${entityType === 'client' ? 'Visitas técnicas' : 'Reuniones y seguimiento'}</div>
        <div class="accordion" id="scheduleAccordion">
          <button type="button" class="accordion__toggle" onclick="this.parentElement.classList.toggle('is-open')">
            ${UI.icon('calendar-plus')}<span>${entityType === 'client' ? 'Programar nueva visita' : 'Agendar nueva cita'}</span>${UI.icon('chevron-down', 'class="chev"')}
          </button>
          <div class="accordion__body">
            <div class="form-grid">
              <div class="field"><label for="dfAptDate">Fecha</label><input type="date" id="dfAptDate"></div>
              <div class="field"><label for="dfAptTime">Hora</label><input type="time" id="dfAptTime" value="${entityType === 'client' ? '08:00' : '09:00'}"></div>
              <div class="field span-2">
                <div class="chips">
                  <button type="button" class="chip" onclick="Forms.quickDate('dfAptDate', 0)">Hoy</button>
                  <button type="button" class="chip" onclick="Forms.quickDate('dfAptDate', 1)">Mañana</button>
                  <button type="button" class="chip" onclick="Forms.quickDate('dfAptDate', 3)">En 3 días</button>
                  <button type="button" class="chip" onclick="Forms.quickDate('dfAptDate', 7)">En 1 semana</button>
                </div>
              </div>
              <div class="field span-2"><label for="dfAptType">Tipo</label>
                <select id="dfAptType">${types.map(t => `<option>${esc(t)}</option>`).join('')}</select>
              </div>
              <div class="field span-2"><label for="dfAptNote">Nota (opcional)</label><input type="text" id="dfAptNote" placeholder="Ej: Revisar trampa de grasa y zonas comunes"></div>
            </div>
            <div style="display:flex; justify-content:flex-end; margin-top:12px">
              <button type="button" class="btn btn--primary btn--sm" onclick="Drawer.schedule()">${UI.icon('calendar-check')}<span>Agendar</span></button>
            </div>
          </div>
        </div>
        <div id="drawerHistory">${historyHtml(entityType, entity)}</div>
      </div>`;
  }

  function quotePanel(entityType, entity) {
    const q = entity.quoteData;
    return `
      <div class="panel panel--highlight">
        <div class="panel__title">${UI.icon('file-spreadsheet')}Cotización formal</div>
        ${q ? `
          <div style="display:flex; align-items:baseline; justify-content:space-between; gap:10px; margin-bottom:6px">
            <span style="font-size:1.4rem; font-weight:800; color:var(--ink-900)">${esc(Utils.formatMoney(q.totals ? q.totals.total : entity.estimatedValue))}</span>
            ${UI.badge(`${(q.items || []).length} ítem(s)`, 'green')}
          </div>
          ${QuoteNumber.code(entity) ? `<div class="quote-code quote-code--sm">${esc(QuoteNumber.code(entity))}</div>` : ''}
          <p class="muted" style="font-size:var(--fs-sm)">Actualizada ${esc(Utils.formatTimestamp(q.updatedAt || q.createdAt))}${q.totals && q.totals.includeIva !== false ? ' · IVA incluido' : ''}</p>
          <div style="display:flex; gap:8px; margin-top:14px; flex-wrap:wrap">
            <button class="btn btn--primary btn--sm" onclick="QuotePdf.openQuote('${entityType}', '${esc(entity.id)}')">${UI.icon('file-text')}<span>Ver PDF</span></button>
            <button class="btn btn--sm" onclick="QuoteEditor.open('${entityType}', '${esc(entity.id)}')">${UI.icon('pencil')}<span>Editar</span></button>
          </div>` : `
          <p style="font-size:var(--fs-sm); color:var(--brand-800)">Crea una propuesta con servicios, valores, IVA y cronograma. Se genera en PDF con el membrete oficial.</p>
          <button class="btn btn--primary btn--sm" style="margin-top:14px" onclick="QuoteEditor.open('${entityType}', '${esc(entity.id)}')">${UI.icon('file-plus-2')}<span>Crear cotización</span></button>`}
      </div>`;
  }

  // ---------------- Prospecto ----------------
  function prospect(p) {
    return `
      ${head(p, UI.badge('Prospecto', 'amber', 'target'))}
      <div class="drawer__body">
        <div class="drawer__grid">
          <div class="drawer__col">
            <div class="panel">
              <div class="panel__title">${UI.icon('filter')}Etapa del embudo</div>
              <div class="status-picker">
                ${StatusModel.all().map(st => {
                  const cfg = StatusModel.config(st.id);
                  return `<button type="button" class="status-option ${p.status === st.id ? 'is-selected' : ''}" data-status="${esc(st.id)}" onclick="Drawer.pickStatus(this)">
                    <span class="dot ${cfg.dot}"></span><span>${esc(st.name)}</span>${UI.icon('check', 'class="status-option__check"')}</button>`;
                }).join('')}
              </div>
            </div>
            ${schedulePanel('prospect', p)}
            <div class="panel">
              <div class="panel__title">${UI.icon('notebook-pen')}Seguimiento</div>
              <div class="form-grid">
                <div class="field span-2"><label for="dfNextAction">Próxima acción</label>
                  <input type="text" id="dfNextAction" value="${esc(p.nextAction || '')}" placeholder="Ej: Llamar el jueves para respuesta"></div>
                <div class="field span-2"><label for="dfNotes">Notas y bitácora</label>
                  <textarea id="dfNotes" rows="5" placeholder="Acuerdos, objeciones, necesidades del cliente…">${esc(p.notes || '')}</textarea></div>
              </div>
            </div>
          </div>
          <div class="drawer__col">
            ${quotePanel('prospect', p)}
            <div class="panel">
              <div class="panel__title">${UI.icon('building')}Datos de la empresa</div>
              <div class="form-grid">
                ${field('dfCompany', 'Empresa / razón social', p.company, { span: true })}
                ${field('dfContact', 'Persona de contacto', p.contactPerson)}
                ${field('dfPhone', 'Teléfono', p.phone, { type: 'tel' })}
                ${field('dfEmail', 'Correo electrónico', p.email, { type: 'email', span: true, placeholder: 'contacto@empresa.com' })}
                ${field('dfNit', 'NIT', p.nit, { placeholder: 'Opcional' })}
                ${field('dfValue', 'Valor estimado', Utils.parseMoney(p.estimatedValue) ? Utils.formatMoney(p.estimatedValue) : '', { money: true, placeholder: '$ 0' })}
                ${field('dfAddress', 'Dirección', p.address, { span: true, placeholder: 'Opcional' })}
                ${field('dfSource', 'Origen', p.source, { span: true, placeholder: 'Referido, web, redes…' })}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="drawer__foot">
        <button class="btn btn--danger-ghost" onclick="Prospects.remove('${esc(p.id)}')">${UI.icon('trash-2')}<span>Eliminar</span></button>
        <div class="drawer__foot-group">
          <button class="btn" onclick="Drawer.convert()">${UI.icon('user-check')}<span>Convertir en cliente</span></button>
          <button class="btn btn--primary" onclick="Drawer.save()">${UI.icon('save')}<span>Guardar cambios</span></button>
        </div>
      </div>`;
  }

  // ---------------- Cliente activo ----------------
  function client(c) {
    return `
      ${head(c, UI.badge('Cliente activo', 'blue', 'building-2'))}
      <div class="drawer__body">
        <div class="drawer__grid">
          <div class="drawer__col">
            <div class="panel">
              <div class="panel__title">${UI.icon('hard-hat')}Estado operativo</div>
              <div class="status-picker">
                ${AppConfig.clientStatuses.map(st => {
                  const cfg = ClientModel.statusConfig(st.id);
                  return `<button type="button" class="status-option ${c.operationalStatus === st.id ? 'is-selected' : ''}" data-status="${st.id}" onclick="Drawer.pickStatus(this)">
                    <span class="dot ${cfg.dot}"></span><span>${esc(st.name)}</span>${UI.icon('check', 'class="status-option__check"')}</button>`;
                }).join('')}
              </div>
            </div>
            ${Session.is('contador') ? `<div class="panel"><div class="panel__title">${UI.icon('history')}Histórico de visitas</div><div id="drawerHistory">${historyHtml('client', c)}</div></div>` : clientVisitsPanel(c)}
            <div class="panel">
              <div class="panel__title">${UI.icon('clipboard-list')}Notas técnicas para la cuadrilla</div>
              <div class="field"><textarea id="dfNotes" rows="5" placeholder="Permisos de ingreso, EPP requeridos, persona que recibe…">${esc(c.notes || '')}</textarea></div>
            </div>
          </div>
          <div class="drawer__col">
            <div class="panel panel--highlight">
              <div class="panel__title">${UI.icon('file-text')}Documentos</div>
              <div style="display:flex; flex-direction:column; gap:8px">
                <button class="btn btn--primary btn--sm" style="justify-content:flex-start" onclick="QuotePdf.openWorkOrder('${esc(c.id)}')">${UI.icon('file-down')}<span>Orden de trabajo (sin precios)</span></button>
                ${c.quoteData ? `<button class="btn btn--sm" style="justify-content:flex-start" onclick="QuotePdf.openQuote('client', '${esc(c.id)}')">${UI.icon('file-text')}<span>Cotización aceptada</span></button>` : ''}
              </div>
            </div>
            ${ClientDocsView.panel('client', c)}
            ${clientSitesPanel(c)}
            <div class="panel">
              <div class="panel__title">${UI.icon('receipt')}Datos comerciales y facturación</div>
              <div class="form-grid">
                ${field('dfCompany', 'Empresa / razón social', c.company, { span: true })}
                ${field('dfNit', 'NIT / cédula', c.nit)}
                ${field('dfValue', 'Valor contratado', Utils.formatMoney(c.contractedValue), { money: true })}
                ${field('dfContact', 'Persona de contacto', c.contactPerson)}
                ${field('dfPhone', 'Teléfono', c.phone, { type: 'tel' })}
                ${field('dfEmail', 'Correo electrónico', c.email, { type: 'email', span: true })}
                ${field('dfService', 'Servicios contratados', Utils.servicesOf(c).join(' • '), { span: true })}
                ${field('dfAddress', 'Dirección de ejecución', c.address, { span: true })}
                ${field('dfLastService', 'Resumen de programación', c.lastServiceDate, { span: true })}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="drawer__foot">
        <button class="btn btn--danger-ghost" onclick="Clients.remove('${esc(c.id)}')">${UI.icon('trash-2')}<span>Eliminar</span></button>
        <div class="drawer__foot-group">
          <button class="btn" onclick="Clients.finish('${esc(c.id)}')">${UI.icon('check-check')}<span>Finalizar servicio</span></button>
          <button class="btn btn--primary" onclick="Drawer.save()">${UI.icon('save')}<span>Guardar cambios</span></button>
        </div>
      </div>`;
  }

  // ---------------- Cliente finalizado (solo lectura) ----------------
  function finished(fc) {
    const info = (label, value) => `<div class="spec"><small>${label}</small><span>${esc(value || '—')}</span></div>`;
    const history = CrmService.appointmentHistory('finished-client', fc);
    return `
      ${head(fc, UI.badge('Servicio finalizado', 'purple', 'badge-check'))}
      <div class="drawer__body">
        <div class="drawer__grid">
          <div class="drawer__col">
            <div class="panel panel--highlight" style="background:linear-gradient(135deg,#F5F3FF,#FBFAFF); border-color:var(--purple-100)">
              <div class="panel__title" style="color:var(--purple-700)">${UI.icon('award')}Resumen del servicio</div>
              <div style="font-size:1.4rem; font-weight:800; color:var(--ink-900)">${esc(Utils.formatMoney(fc.contractedValue))}</div>
              <p class="muted" style="font-size:var(--fs-sm); margin-top:2px">${esc(fc.completionDate || 'Servicio culminado')}</p>
            </div>
            <div class="panel">
              <div class="panel__title">${UI.icon('file-text')}Notas y antecedentes</div>
              <p style="font-size:var(--fs-md); color:var(--ink-700); white-space:pre-line">${esc(fc.notes || 'Sin notas registradas.')}</p>
            </div>
            ${history.length ? `<div class="panel"><div class="panel__title">${UI.icon('history')}Histórico de citas</div>${historyHtml('finished-client', fc)}</div>` : ''}
          </div>
          <div class="drawer__col">
            <div class="panel">
              <div class="panel__title">${UI.icon('building')}Datos del cliente</div>
              <div class="spec-list">
                ${info('NIT', fc.nit)}
                ${info('Contacto', fc.contactPerson)}
                ${info('Teléfono', fc.phone)}
                ${info('Correo', fc.email)}
              </div>
              <div class="spec" style="margin-top:12px">${'<small>Dirección</small>'}<span>${esc(fc.address || '—')}</span></div>
              <div class="spec" style="margin-top:12px"><small>Servicios realizados</small><span>${esc(Utils.servicesOf(fc).join(' • ') || '—')}</span></div>
            </div>
            <div class="panel">
              <div class="panel__title">${UI.icon('folder-open')}Documentos</div>
              <div style="display:flex; flex-direction:column; gap:8px">
                <button class="btn btn--sm" style="justify-content:flex-start" onclick="QuotePdf.openWorkOrder('${esc(fc.id)}', 'finished-client')">${UI.icon('file-down')}<span>Orden de trabajo</span></button>
                ${fc.quoteData ? `<button class="btn btn--sm" style="justify-content:flex-start" onclick="QuotePdf.openQuote('finished-client', '${esc(fc.id)}')">${UI.icon('file-text')}<span>Cotización</span></button>` : ''}
              </div>
            </div>
            ${ClientDocsView.panel('finished-client', fc)}
          </div>
        </div>
      </div>
      <div class="drawer__foot">
        <button class="btn btn--danger-ghost" onclick="Finished.remove('${esc(fc.id)}')">${UI.icon('trash-2')}<span>Eliminar</span></button>
        <div class="drawer__foot-group">
          <button class="btn btn--purple" onclick="Finished.reactivate('${esc(fc.id)}')">${UI.icon('rotate-ccw')}<span>Reactivar como prospecto</span></button>
        </div>
      </div>`;
  }

  return { prospect, client, finished, historyHtml };
})();
