/**
 * VISTA · DASHBOARD EJECUTIVO
 * Saludo, indicadores clave, embudo por etapa, demanda de servicios,
 * próximas citas, prospectos recientes y estado operativo de clientes.
 */
const DashboardView = (() => {
  let demandChart = null;

  function hero(stats) {
    const agendaText = stats.appointmentsToday > 0
      ? `Tienes <strong>${stats.appointmentsToday} ${stats.appointmentsToday === 1 ? 'cita' : 'citas'} hoy</strong>`
      : 'No tienes citas para hoy';
    const overdueText = stats.appointmentsOverdue > 0
      ? ` y <strong>${stats.appointmentsOverdue} pendiente${stats.appointmentsOverdue === 1 ? '' : 's'} por cerrar</strong>`
      : '';
    return `
      <div class="hero">
        <div>
          <div class="hero__date">${esc(Utils.formatTodayLong())}</div>
          <h1 class="hero__title">${esc(Utils.greeting())}, ${esc(AppConfig.user.name.split(' ')[0])}</h1>
          <p class="hero__text">${agendaText}${overdueText}. Tu pipeline suma <strong>${esc(Utils.formatMoney(stats.pipelineValue))}</strong> en ${stats.prospects} oportunidades abiertas.</p>
        </div>
        <div class="hero__actions">
          <button class="btn" onclick="Nav.go('calendar')">${UI.icon('calendar-days')}<span>Ver agenda</span></button>
          <button class="btn btn--white" onclick="Prospects.openCreate()">${UI.icon('user-plus')}<span>Nuevo prospecto</span></button>
        </div>
      </div>`;
  }

  function kpis(stats) {
    const card = ({ route, label, value, icon, tone = '', meta }) => `
      <button class="kpi" onclick="Nav.go('${route}')">
        <div class="kpi__top">
          <span class="kpi__label">${label}</span>
          <span class="kpi__icon ${tone ? 'kpi__icon--' + tone : ''}">${UI.icon(icon)}</span>
        </div>
        <div class="kpi__value">${value}</div>
        <div class="kpi__meta">${meta}</div>
      </button>`;
    return `
      <div class="kpi-grid">
        ${card({ route: 'prospects', label: 'Valor del pipeline', value: esc(Utils.formatMoneyShort(stats.pipelineValue)), icon: 'trending-up',
          meta: `<strong>${stats.prospects}</strong> prospectos · <strong>${stats.quotedCount}</strong> cotizados` })}
        ${card({ route: 'clients', label: 'Clientes activos', value: stats.clients, icon: 'building-2', tone: 'blue',
          meta: `<strong>${esc(Utils.formatMoneyShort(stats.contractedValue))}</strong> contratados` })}
        ${card({ route: 'calendar', label: 'Citas programadas', value: stats.appointmentsTotal, icon: 'calendar-check', tone: 'amber',
          meta: `<strong>${stats.appointmentsToday}</strong> hoy${stats.appointmentsOverdue ? ` · <span style="color:var(--red-600)"><strong>${stats.appointmentsOverdue}</strong> vencidas</span>` : ''}` })}
        ${card({ route: 'finished-clients', label: 'Tasa de conversión', value: `${stats.conversionRate}%`, icon: 'award', tone: 'purple',
          meta: `<strong>${stats.finished}</strong> servicios finalizados` })}
      </div>`;
  }

  function stagesCard() {
    const statuses = StatusModel.all();
    const total = Math.max(1, ProspectModel.count());
    const rows = statuses.map(st => {
      const list = ProspectModel.byStatus(st.id);
      const cfg = StatusModel.config(st.id);
      const pct = Math.round((list.length / total) * 100);
      return `
        <div class="stage" onclick="Prospects.showStage('${esc(st.id)}')" title="Ver prospectos en ${esc(st.name)}">
          <span class="stage__name"><span class="dot ${cfg.dot}"></span><span class="truncate">${esc(st.name)}</span></span>
          <span class="stage__values"><strong>${list.length}</strong> · ${esc(Utils.formatMoneyShort(ProspectModel.pipelineValue(list)))}</span>
          <div class="stage__track"><div class="stage__fill" style="width:${pct}%; background:${cfg.hex}"></div></div>
        </div>`;
    }).join('');
    return `
      <div class="card">
        <div class="card__head">
          <div>
            <h3 class="card__title">${UI.icon('filter')}Embudo comercial</h3>
            <p class="card__desc">Prospectos y valor estimado por etapa</p>
          </div>
          <a class="card__link" href="#prospects" onclick="event.preventDefault(); Prospects.setView('board'); Nav.go('prospects')">Pipeline ${UI.icon('arrow-right')}</a>
        </div>
        <div class="card__body">
          ${statuses.length ? `<div class="stage-list">${rows}</div>` : UI.emptyState({ icon: 'filter', title: 'Sin etapas configuradas', compact: true })}
        </div>
      </div>`;
  }

  function upcomingCard() {
    const list = AppointmentModel.upcoming(5);
    const overdue = AppointmentModel.overdue().length;
    const items = list.map(a => {
      const parts = Utils.dayParts(a.date);
      const isToday = a.date === Utils.todayISO();
      return `
        <div class="mini" onclick="Drawer.openEntity('${a.entityType}', '${esc(a.entityId)}')">
          <div class="mini__date ${isToday ? 'is-today' : ''}"><b>${parts.day}</b><small>${parts.month}</small></div>
          <div class="mini__main">
            <div class="mini__title truncate">${esc(a.company)}</div>
            <div class="mini__sub truncate">${esc(a.time || '')} · ${esc(a.meetingType || 'Cita')}</div>
          </div>
          ${UI.badge(a.entityType === 'client' ? 'Cliente' : 'Prospecto', a.entityType === 'client' ? 'blue' : 'amber')}
        </div>`;
    }).join('');
    return `
      <div class="card">
        <div class="card__head">
          <div>
            <h3 class="card__title">${UI.icon('calendar-clock')}Próximas citas</h3>
            <p class="card__desc">${overdue ? `<span style="color:var(--red-600); font-weight:700">${overdue} cita(s) vencida(s) sin cerrar</span>` : 'Reuniones y visitas programadas'}</p>
          </div>
          <a class="card__link" href="#calendar">Agenda ${UI.icon('arrow-right')}</a>
        </div>
        <div class="card__body">
          ${list.length ? `<div class="mini-list">${items}</div>` : UI.emptyState({ icon: 'calendar-check', title: 'Agenda despejada', text: 'No hay citas próximas.', compact: true,
            action: `<button class="btn btn--sm btn--soft" onclick="Agenda.openCreate()">${UI.icon('calendar-plus')}<span>Agendar cita</span></button>` })}
        </div>
      </div>`;
  }

  function demandCard() {
    return `
      <div class="card">
        <div class="card__head">
          <div>
            <h3 class="card__title">${UI.icon('bar-chart-3')}Demanda de servicios</h3>
            <p class="card__desc">Prospectos y clientes interesados en cada servicio del catálogo</p>
          </div>
          <a class="card__link" href="#catalog">Catálogo ${UI.icon('arrow-right')}</a>
        </div>
        <div class="card__body"><div class="chart-box"><canvas id="chartServicesDemand" aria-label="Demanda de servicios"></canvas></div></div>
      </div>`;
  }

  function recentProspectsCard() {
    const list = ProspectModel.all().slice(0, 5);
    const items = list.map(p => `
      <div class="mini" onclick="Drawer.openEntity('prospect', '${esc(p.id)}')">
        ${UI.avatar(p.company, 'sm')}
        <div class="mini__main">
          <div class="mini__title truncate">${esc(p.company)}</div>
          <div class="mini__sub truncate">${esc(p.contactPerson || '')}</div>
        </div>
        ${UI.statusBadge(p.status)}
      </div>`).join('');
    return `
      <div class="card">
        <div class="card__head">
          <div>
            <h3 class="card__title">${UI.icon('sparkles')}Prospectos recientes</h3>
            <p class="card__desc">Últimas oportunidades registradas</p>
          </div>
          <a class="card__link" href="#prospects">Ver todos ${UI.icon('arrow-right')}</a>
        </div>
        <div class="card__body">
          ${list.length ? `<div class="mini-list">${items}</div>` : UI.emptyState({ icon: 'target', title: 'Aún no hay prospectos', compact: true })}
        </div>
      </div>`;
  }

  function operationsCard() {
    const stats = AppConfig.clientStatuses.map(st => {
      const cfg = ClientModel.statusConfig(st.id);
      return `
        <div class="ops-stat" style="cursor:pointer" onclick="Clients.showStatus('${st.id}')">
          <div class="ops-stat__label"><span class="dot ${cfg.dot}"></span>${esc(st.short)}</div>
          <div class="ops-stat__value">${ClientModel.byStatus(st.id).length}</div>
        </div>`;
    }).join('');
    return `
      <div class="card">
        <div class="card__head">
          <div>
            <h3 class="card__title">${UI.icon('hard-hat')}Operación en curso</h3>
            <p class="card__desc">Clientes activos según su estado operativo</p>
          </div>
          <a class="card__link" href="#clients">Clientes ${UI.icon('arrow-right')}</a>
        </div>
        <div class="card__body"><div class="ops-split">${stats}</div></div>
      </div>`;
  }

  function render() {
    const root = document.getElementById('dashboardRoot');
    if (!root) return;
    const stats = CrmService.stats();
    root.innerHTML = `
      ${hero(stats)}
      ${kpis(stats)}
      <div class="dash-grid">
        ${stagesCard()}
        ${upcomingCard()}
      </div>
      <div class="dash-grid">
        ${demandCard()}
        ${recentProspectsCard()}
      </div>
      ${operationsCard()}`;
    UI.refreshIcons();
    renderDemandChart();
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (demandChart) renderDemandChart(); });
  }

  // Barras horizontales de una sola serie (un color: la magnitud es lo que importa)
  function renderDemandChart() {
    const canvas = document.getElementById('chartServicesDemand');
    if (!canvas || typeof Chart === 'undefined') return;
    if (demandChart) { demandChart.destroy(); demandChart = null; }
    const data = CrmService.serviceDemand();
    if (data.length === 0) {
      canvas.parentElement.innerHTML = UI.emptyState({ icon: 'package', title: 'Sin servicios en el catálogo', compact: true });
      UI.refreshIcons();
      return;
    }
    const wrap = s => {
      const words = s.split(' ');
      const lines = [];
      let line = '';
      words.forEach(w => {
        if ((line + ' ' + w).trim().length > 20) { lines.push(line.trim()); line = w; } else line += ' ' + w;
      });
      if (line.trim()) lines.push(line.trim());
      return lines;
    };
    canvas.parentElement.style.height = Math.max(200, data.length * 64) + 'px';
    demandChart = new Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: data.map(d => wrap(d.title)),
        datasets: [{
          data: data.map(d => d.count),
          backgroundColor: '#23964D',
          hoverBackgroundColor: '#157C3B',
          borderRadius: 4,
          borderSkipped: 'start',
          barThickness: 22
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { right: 8 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#111827',
            padding: 10,
            cornerRadius: 8,
            titleFont: { family: 'Plus Jakarta Sans', weight: '700' },
            bodyFont: { family: 'Plus Jakarta Sans' },
            displayColors: false,
            callbacks: {
              title: items => data[items[0].dataIndex].title,
              label: ctx => ` ${ctx.raw} ${ctx.raw === 1 ? 'empresa interesada' : 'empresas interesadas'}`
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: { precision: 0, color: '#6B7280', font: { family: 'Plus Jakarta Sans', size: 11 } },
            grid: { color: '#F0F2F5' },
            border: { display: false }
          },
          y: {
            afterFit: scale => { scale.width = Math.max(scale.width, 150); },
            ticks: { color: '#374151', padding: 6, font: { family: 'Plus Jakarta Sans', size: 12, weight: '600' } },
            grid: { display: false },
            border: { display: false }
          }
        }
      }
    });
  }

  return { render };
})();
