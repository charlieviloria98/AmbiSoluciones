/**
 * VISTA · TÉCNICO
 * "Trabajos del día" y "Mis asignaciones". Solo datos operativos: nunca valores.
 */
const TechnicianView = {
  pageHead(title, desc, icon) {
    return `
      <div class="page-head">
        <div>
          <div class="page-head__eyebrow">${UI.icon(icon)}Mi trabajo</div>
          <h1 class="page-head__title">${esc(title)}</h1>
          <p class="page-head__desc">${desc}</p>
        </div>
      </div>`;
  },

  myDay(orders) {
    const today = Utils.todayISO();
    const user = Session.current() || {};
    const todayList = orders.filter(w => w.date === today && w.status !== 'cancelada');
    const late = orders.filter(w => w.date < today && (w.status === 'asignada' || w.status === 'en_progreso'));
    const next = orders.filter(w => w.date > today && w.status === 'asignada').slice(0, 5);
    const pending = todayList.filter(w => w.status !== 'completada').length;

    const section = (title, icon, list, empty) => `
      <section class="tech-section">
        <h2 class="tech-section__title">${UI.icon(icon)}${esc(title)}<span class="badge badge--gray">${list.length}</span></h2>
        ${list.length ? `<div class="wo-cards">${list.map(WorkOrdersView.card).join('')}</div>` : empty}
      </section>`;

    return `
      <div class="hero hero--tech">
        <div>
          <div class="hero__date">${esc(Utils.formatTodayLong())}</div>
          <h1 class="hero__title">${esc(Utils.greeting())}, ${esc(String(user.name || '').split(' ')[0])}</h1>
          <p class="hero__text">${pending
            ? `Tienes <strong>${pending} ${pending === 1 ? 'trabajo pendiente' : 'trabajos pendientes'}</strong> hoy.`
            : todayList.length ? 'Terminaste todos los trabajos de hoy. ¡Buen trabajo!' : 'No tienes trabajos asignados para hoy.'}</p>
        </div>
        <div class="hero__actions">
          <button class="btn" onclick="Nav.go('my-calendar')">${UI.icon('calendar-range')}<span>Mi calendario</span></button>
        </div>
      </div>
      ${late.length ? section('Pendientes de días anteriores', 'alert-circle', late, '') : ''}
      ${section('Trabajos de hoy', 'sun', todayList, UI.emptyState({ icon: 'coffee', title: 'Sin trabajos hoy', text: 'Cuando la gerencia te asigne una visita aparecerá aquí.', compact: true }))}
      ${next.length ? section('Próximas visitas', 'calendar-clock', next, '') : ''}`;
  },

  myOrders(orders, filter) {
    const counts = {
      open: orders.filter(w => w.status === 'asignada' || w.status === 'en_progreso').length,
      completada: orders.filter(w => w.status === 'completada').length,
      all: orders.filter(w => w.status !== 'cancelada').length
    };
    const list = orders.filter(w => filter === 'all' ? w.status !== 'cancelada'
      : filter === 'open' ? (w.status === 'asignada' || w.status === 'en_progreso') : w.status === filter);
    if (filter === 'completada') list.sort((a, b) => String(b.completedAt || b.date).localeCompare(String(a.completedAt || a.date)));
    const tab = (id, label, icon) => `<button class="tab ${filter === id ? 'is-active' : ''}" onclick="TechWork.setFilter('${id}')">${UI.icon(icon)}${label}<span class="tab__count">${counts[id]}</span></button>`;
    return `
      ${this.pageHead('Mis asignaciones', 'Solicitudes que te asignó la gerencia, con su lista de chequeo.', 'clipboard-list')}
      <div class="toolbar"><div class="tabs">${tab('open', 'Pendientes', 'loader')}${tab('completada', 'Completadas', 'check-circle-2')}${tab('all', 'Todas', 'list')}</div></div>
      ${list.length ? `<div class="wo-cards">${list.map(WorkOrdersView.card).join('')}</div>`
        : UI.emptyState({ icon: 'clipboard-check', title: 'Nada por aquí', text: 'No hay asignaciones en este filtro.' })}`;
  },

  // Resumen que el técnico muestra al cliente antes de que firme
  finishBody(wo) {
    const tasks = wo.tasks || [];
    const done = tasks.filter(t => t.done).length;
    return `
      <div class="callout ${done === tasks.length ? 'callout--green' : 'callout--amber'}" style="margin-bottom:14px">
        ${UI.icon(done === tasks.length ? 'check-circle-2' : 'alert-triangle')}
        <div>Se realizaron <strong>${done} de ${tasks.length}</strong> tareas de la lista de chequeo. Muéstrale este resumen al cliente para que firme en señal de conformidad.</div>
      </div>
      ${ActivityLogView.timesHtml(wo)}
      <div class="sign-summary">
        ${ActivityLogView.summaryHtml(wo)}
        ${tasks.map(t => `
          <div class="sign-summary__row ${t.done ? 'is-done' : ''}">
            ${UI.icon(t.done ? 'check-circle-2' : 'circle-dashed')}
            <span>${esc(t.text)}${t.note ? `<small>${esc(t.note)}</small>` : ''}</span>
          </div>`).join('')}
        ${wo.observations ? `<div class="sign-summary__obs"><small>Anotaciones / recomendaciones</small><p>${esc(wo.observations)}</p></div>` : ''}
      </div>
      <div class="form-grid" style="margin-top:16px">
        <div class="field"><label for="signClientName">Nombre de quien recibe <span class="req">*</span></label><input type="text" id="signClientName" value="${esc(wo.contactPerson || '')}" required></div>
        <div class="field"><label for="signClientId">Cédula / documento</label><input type="text" id="signClientId" inputmode="numeric" placeholder="Opcional"></div>
      </div>
      <div class="sign-pads">
        <div class="sign-pad">
          <div class="sign-pad__head"><span>Firma del cliente <span class="req">*</span></span><button type="button" class="btn btn--sm btn--ghost" onclick="TechWork.clearPad('client')">${UI.icon('eraser')}<span>Borrar</span></button></div>
          <canvas id="padClient" class="sign-pad__canvas"></canvas>
        </div>
        <div class="sign-pad">
          <div class="sign-pad__head"><span>Firma del técnico <span class="req">*</span></span><button type="button" class="btn btn--sm btn--ghost" onclick="TechWork.clearPad('tech')">${UI.icon('eraser')}<span>Borrar</span></button></div>
          <canvas id="padTech" class="sign-pad__canvas"></canvas>
        </div>
      </div>
      <p class="muted" style="font-size:var(--fs-sm); margin-top:10px">La firma de la gerencia se agrega automáticamente al acta.</p>`;
  }
};
