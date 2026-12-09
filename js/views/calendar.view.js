/**
 * VISTA · CALENDARIO (semana y mes)
 * Muestra los espacios ocupados: cada cita/visita se pinta con el color del técnico
 * asignado (gris = reunión sin técnico). Lo usan la gerencia/administración
 * (todas las citas) y el técnico (solo sus órdenes de servicio).
 */
const CalendarView = (() => {
  const HOUR_START = 6;
  const HOUR_END = 20;
  const PX_PER_HOUR = 52;

  function startOfWeek(iso) {
    const d = Utils.parseISODate(iso) || new Date();
    const offset = (d.getDay() + 6) % 7; // semana inicia el lunes
    d.setDate(d.getDate() - offset);
    return d;
  }

  function addDays(date, n) {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d;
  }

  function monthLabel(iso) {
    const d = Utils.parseISODate(iso) || new Date();
    return Utils.capitalize(d.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }));
  }

  function rangeLabel(view, iso) {
    if (view === 'month') return monthLabel(iso);
    const s = startOfWeek(iso);
    const e = addDays(s, 6);
    const fmt = d => d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
    return `${fmt(s)} – ${fmt(e)} ${e.getFullYear()}`;
  }

  // ---------------- Cabecera y controles ----------------
  function toolbar({ view, date, techFilter, showTechFilter }) {
    const techs = UserModel.technicians();
    return `
      <div class="cal-toolbar">
        <div class="cal-toolbar__nav">
          <button class="btn btn--sm" onclick="CalendarCtrl.today()">Hoy</button>
          <button class="icon-btn icon-btn--sm" onclick="CalendarCtrl.move(-1)" aria-label="Anterior">${UI.icon('chevron-left')}</button>
          <button class="icon-btn icon-btn--sm" onclick="CalendarCtrl.move(1)" aria-label="Siguiente">${UI.icon('chevron-right')}</button>
          <span class="cal-toolbar__label">${esc(rangeLabel(view, date))}</span>
        </div>
        <div class="toolbar__group">
          ${showTechFilter ? `
            <select class="input input--sm" style="width:auto" onchange="CalendarCtrl.setTech(this.value)" aria-label="Filtrar por técnico">
              <option value="">Todos los técnicos</option>
              <option value="__none" ${techFilter === '__none' ? 'selected' : ''}>Sin técnico (reuniones)</option>
              ${techs.map(t => `<option value="${esc(t.id)}" ${techFilter === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
            </select>` : ''}
          <div class="segmented" role="tablist" aria-label="Vista del calendario">
            <button class="segmented__btn ${view === 'week' ? 'is-active' : ''}" onclick="CalendarCtrl.setView('week')">${UI.icon('columns-3')}<span>Semana</span></button>
            <button class="segmented__btn ${view === 'month' ? 'is-active' : ''}" onclick="CalendarCtrl.setView('month')">${UI.icon('calendar-days')}<span>Mes</span></button>
          </div>
        </div>
      </div>`;
  }

  // ---------------- Vista semanal (bloques por hora) ----------------
  function week(events, { date, canCreate, availabilityFor }) {
    const start = startOfWeek(date);
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    const today = Utils.todayISO();
    const hours = Array.from({ length: HOUR_END - HOUR_START }, (_, i) => HOUR_START + i);
    const height = (HOUR_END - HOUR_START) * PX_PER_HOUR;

    const cols = days.map(d => {
      const iso = Utils.toISODate(d);
      const dayEvents = layoutOverlaps(events.filter(ev => ev.date === iso));
      // Sombreado de horas fuera de la disponibilidad (si se filtró un técnico)
      const av = availabilityFor ? Availability.windowFor(availabilityFor, iso) : null;
      const off = availabilityFor ? offHoursBands(av) : '';
      return `
        <div class="cal-week__col ${iso === today ? 'is-today' : ''}" style="height:${height}px"
          ${canCreate ? `onclick="CalendarCtrl.createAt(event, '${iso}')"` : ''}>
          ${off}
          ${dayEvents.map(ev => block(ev)).join('')}
        </div>`;
    }).join('');

    return `
      <div class="cal-week">
        <div class="cal-week__head">
          <div class="cal-week__corner"></div>
          ${days.map(d => {
            const iso = Utils.toISODate(d);
            return `<div class="cal-week__day ${iso === today ? 'is-today' : ''}"><small>${AppConfig.weekDays[d.getDay()]}</small><b>${d.getDate()}</b></div>`;
          }).join('')}
        </div>
        <div class="cal-week__body">
          <div class="cal-week__hours">${hours.map(h => `<div class="cal-week__hour" style="height:${PX_PER_HOUR}px">${esc(Utils.formatTime12h(`${h}:00`).replace(':00', ''))}</div>`).join('')}</div>
          <div class="cal-week__grid" style="background-size:100% ${PX_PER_HOUR}px">${cols}</div>
        </div>
      </div>`;
  }

  function offHoursBands(win) {
    const top = HOUR_START * 60;
    const bottom = HOUR_END * 60;
    const toPx = m => ((m - top) / 60) * PX_PER_HOUR;
    if (!win) return `<div class="cal-off" style="top:0; height:100%"></div>`;
    let html = '';
    if (win.start > top) html += `<div class="cal-off" style="top:0; height:${toPx(Math.min(win.start, bottom))}px"></div>`;
    if (win.end < bottom) html += `<div class="cal-off" style="top:${toPx(Math.max(win.end, top))}px; bottom:0"></div>`;
    return html;
  }

  // Distribuye en columnas los eventos que se cruzan en el mismo día
  function layoutOverlaps(list) {
    const items = list.map(ev => ({ ev, iv: Availability.interval(ev) || { start: HOUR_START * 60, end: HOUR_START * 60 + 60 } }))
      .sort((a, b) => a.iv.start - b.iv.start);
    const groups = [];
    items.forEach(it => {
      const g = groups.find(gr => gr.end > it.iv.start);
      if (g) { g.items.push(it); g.end = Math.max(g.end, it.iv.end); } else groups.push({ items: [it], end: it.iv.end });
    });
    const out = [];
    groups.forEach(g => {
      const lanes = [];
      const placed = [];
      g.items.forEach(it => {
        let lane = lanes.findIndex(end => end <= it.iv.start);
        if (lane === -1) { lane = lanes.length; lanes.push(0); }
        lanes[lane] = it.iv.end;
        placed.push({ ...it, lane });
      });
      placed.forEach(p => out.push({ ...p, lanes: lanes.length }));
    });
    return out;
  }

  function block({ ev, iv, lane = 0, lanes = 1 }) {
    const top = Math.max(0, ((iv.start - HOUR_START * 60) / 60) * PX_PER_HOUR);
    const h = Math.max(22, ((iv.end - iv.start) / 60) * PX_PER_HOUR - 2);
    const width = 100 / lanes;
    return `
      <button type="button" class="cal-block ${ev.done ? 'is-done' : ''} ${ev.cancelled ? 'is-cancelled' : ''}"
        style="top:${top}px; height:${h}px; left:calc(${lane * width}% + 2px); width:calc(${width}% - 4px); --c:${esc(ev.color)}"
        onclick="event.stopPropagation(); CalendarCtrl.openEvent('${esc(ev.kind)}', '${esc(ev.id)}')"
        title="${esc(`${ev.title} · ${Availability.fromMinutes(iv.start)}–${Availability.fromMinutes(iv.end)}${ev.techName ? ' · ' + ev.techName : ''}`)}">
        <span class="cal-block__time">${esc(Utils.formatTime12h(Availability.fromMinutes(iv.start)))}</span>
        <span class="cal-block__title">${esc(ev.title)}</span>
        ${h > 44 && ev.subtitle ? `<span class="cal-block__sub">${esc(ev.subtitle)}</span>` : ''}
      </button>`;
  }

  // ---------------- Vista mensual ----------------
  function month(events, { date, canCreate }) {
    const ref = Utils.parseISODate(date) || new Date();
    const first = new Date(ref.getFullYear(), ref.getMonth(), 1);
    const start = startOfWeek(Utils.toISODate(first));
    const today = Utils.todayISO();
    const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
    const head = [1, 2, 3, 4, 5, 6, 0].map(d => `<div class="cal-month__wd">${AppConfig.weekDays[d]}</div>`).join('');
    return `
      <div class="cal-month">
        ${head}
        ${cells.map(d => {
          const iso = Utils.toISODate(d);
          const list = events.filter(ev => ev.date === iso).sort((a, b) => String(a.start).localeCompare(String(b.start)));
          const outside = d.getMonth() !== ref.getMonth();
          return `
            <div class="cal-month__cell ${outside ? 'is-outside' : ''} ${iso === today ? 'is-today' : ''}"
              ${canCreate ? `ondblclick="CalendarCtrl.createAt(null, '${iso}')"` : ''}>
              <div class="cal-month__num">${d.getDate()}</div>
              ${list.slice(0, 4).map(ev => `
                <button type="button" class="cal-chip ${ev.done ? 'is-done' : ''}" style="--c:${esc(ev.color)}" onclick="CalendarCtrl.openEvent('${esc(ev.kind)}', '${esc(ev.id)}')" title="${esc(ev.title + (ev.techName ? ' · ' + ev.techName : ''))}">
                  <b>${esc(Utils.formatTime12h(ev.start).replace(':00', ''))}</b>${esc(ev.title)}
                </button>`).join('')}
              ${list.length > 4 ? `<button type="button" class="cal-more" onclick="CalendarCtrl.goDay('${iso}')">+${list.length - 4} más</button>` : ''}
            </div>`;
        }).join('')}
      </div>`;
  }

  // ---------------- Leyenda de técnicos (color y disponibilidad) ----------------
  function legend({ canManage, techFilter }) {
    const techs = UserModel.technicians();
    return `
      <aside class="cal-legend card">
        <div class="card__head">
          <div><h3 class="card__title">${UI.icon('users-round')}Técnicos</h3><p class="card__desc">Color y disponibilidad laboral</p></div>
        </div>
        <div class="card__body">
          ${techs.length ? techs.map(t => {
            const today = Utils.todayISO();
            const busy = Availability.busyFor(t.id, today).length;
            return `
              <div class="cal-legend__item ${techFilter === t.id ? 'is-active' : ''}">
                <button type="button" class="cal-legend__main" onclick="CalendarCtrl.setTech('${techFilter === t.id ? '' : esc(t.id)}')">
                  <span class="tech-dot tech-dot--lg" style="background:${esc(UserModel.colorOf(t.id))}"></span>
                  <span><b>${esc(t.name)}</b><small>${esc(Availability.describe(t.availability))}</small><small>${busy} visita(s) hoy</small></span>
                </button>
                ${canManage ? `<button type="button" class="icon-btn icon-btn--sm" onclick="CalendarCtrl.editTechnician('${esc(t.id)}')" data-tip="Color y disponibilidad">${UI.icon('palette')}</button>` : ''}
              </div>`;
          }).join('') : UI.emptyState({ icon: 'user-x', title: 'Sin técnicos', text: 'El administrador crea los técnicos en Usuarios y roles.', compact: true })}
          <div class="cal-legend__item cal-legend__item--static">
            <span class="tech-dot tech-dot--lg" style="background:#9CA3AF"></span><span><b>Sin técnico</b><small>Reuniones comerciales</small></span>
          </div>
        </div>
      </aside>`;
  }

  return { HOUR_START, PX_PER_HOUR, startOfWeek, addDays, toolbar, week, month, legend, rangeLabel };
})();
