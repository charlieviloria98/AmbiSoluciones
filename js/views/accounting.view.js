/**
 * VISTAS · MÓDULO CONTABLE (rol "contador")
 * Generan el HTML de cada ruta contable. No modifican datos: las acciones
 * llaman a los controladores (FinanceDash, Billing, TechPay, Ledger,
 * Statements, Taxes, Payroll, AccSettings) mediante onclick en línea.
 * Todo dato de usuario se escapa con esc().
 */

// ---------------- Piezas compartidas ----------------
const AccUI = {
  // Texto de moneda con signo (−$ 1.234)
  money(n) {
    const v = Math.round(Number(n) || 0);
    return (v < 0 ? '−' : '') + '$ ' + Math.abs(v).toLocaleString('es-CO');
  },

  m(n) { return esc(AccUI.money(n)); },

  // Argumento seguro para onclick="Fn(...)": literal JSON escapado para atributo HTML
  js(value) { return esc(JSON.stringify(String(value === null || value === undefined ? '' : value))); },

  short(n) {
    const v = Math.round(Number(n) || 0);
    return (v < 0 ? '−' : '') + Utils.formatMoneyShort(Math.abs(v));
  },

  pageHead({ eyebrow, icon, title, desc = '', actions = '' }) {
    return `
      <div class="page-head">
        <div>
          <div class="page-head__eyebrow">${UI.icon(icon)}${esc(eyebrow)}</div>
          <h1 class="page-head__title">${esc(title)}</h1>
          ${desc ? `<p class="page-head__desc">${desc}</p>` : ''}
        </div>
        ${actions ? `<div class="page-head__actions">${actions}</div>` : ''}
      </div>`;
  },

  kpi({ label, value, icon, tone = '', meta = '', route = '' }) {
    const tag = route ? 'button' : 'div';
    return `
      <${tag} class="kpi"${route ? ` onclick="Nav.go(${AccUI.js(route)})"` : ''}>
        <div class="kpi__top">
          <span class="kpi__label">${esc(label)}</span>
          <span class="kpi__icon ${tone ? 'kpi__icon--' + tone : ''}">${UI.icon(icon)}</span>
        </div>
        <div class="kpi__value acc-kpi-value">${esc(value)}</div>
        <div class="kpi__meta">${meta}</div>
      </${tag}>`;
  },

  card({ icon, title, desc = '', body, actions = '', extraClass = '' }) {
    return `
      <div class="card ${extraClass}">
        <div class="card__head">
          <div>
            <h3 class="card__title">${UI.icon(icon)}${esc(title)}</h3>
            ${desc ? `<p class="card__desc">${desc}</p>` : ''}
          </div>
          ${actions}
        </div>
        <div class="card__body">${body}</div>
      </div>`;
  },

  btn(label, onclick, { icon = '', variant = '', sm = true, title = '' } = {}) {
    return `<button type="button" class="btn ${variant ? 'btn--' + variant : ''} ${sm ? 'btn--sm' : ''}" onclick="${onclick}"${title ? ` title="${esc(title)}"` : ''}>${icon ? UI.icon(icon) : ''}<span>${esc(label)}</span></button>`;
  },

  invoiceBadge(inv) {
    const st = Accounting.displayStatus(inv);
    const cfg = Accounting.INVOICE_STATUS[st] || Accounting.INVOICE_STATUS.borrador;
    return UI.badge(cfg.label, cfg.badge);
  },

  typeBadge(type) {
    const cfg = Accounting.TYPES[type] || { label: type || '—', badge: 'gray' };
    return UI.badge(cfg.label, cfg.badge);
  },

  // Opciones del PUC agrupadas por clase
  accountOptions(selected = '', { all = false } = {}) {
    const groups = {};
    Accounting.PUC.forEach(a => {
      const c = a.code.charAt(0);
      (groups[c] = groups[c] || []).push(a);
    });
    const known = Accounting.PUC.some(a => a.code === String(selected));
    return (all ? '<option value="">Todas las cuentas</option>' : '') +
      (!known && selected ? `<option value="${esc(selected)}" selected>${esc(selected)} · ${esc(Accounting.accountName(selected) || 'Cuenta personalizada')}</option>` : '') +
      Object.keys(groups).sort().map(c => `
        <optgroup label="${esc(c + ' · ' + (Accounting.CLASS_NAMES[c] || ''))}">
          ${groups[c].map(a => `<option value="${esc(a.code)}" ${a.code === String(selected) ? 'selected' : ''}>${esc(a.code)} · ${esc(a.name)}</option>`).join('')}
        </optgroup>`).join('');
  },

  bankOptions(selected = '') {
    const list = Accounting.settings().bankAccounts;
    return '<option value="">— Sin cuenta específica —</option>' + list.map(b => {
      const label = `${b.name || 'Cuenta'}${b.number ? ' · ' + b.number : ''}`;
      return `<option value="${esc(label)}" ${label === selected ? 'selected' : ''}>${esc(label)}</option>`;
    }).join('');
  },

  methodOptions(selected = 'transferencia') {
    const list = { transferencia: 'Transferencia', consignacion: 'Consignación', efectivo: 'Efectivo', tarjeta: 'Tarjeta', cheque: 'Cheque' };
    return Object.keys(list).map(k => `<option value="${k}" ${k === selected ? 'selected' : ''}>${list[k]}</option>`).join('');
  },

  methodLabel(m) {
    return { transferencia: 'Transferencia', consignacion: 'Consignación', efectivo: 'Efectivo', tarjeta: 'Tarjeta', cheque: 'Cheque' }[m] || m || '—';
  },

  // Fila de totales tipo "concepto ……… valor"
  row(label, value, { strong = false, total = false, muted = false } = {}) {
    return `<div class="totals__row ${total ? 'totals__row--total' : ''} ${muted ? 'acc-muted' : ''}"><span>${esc(label)}</span>${strong || total ? `<strong>${AccUI.m(value)}</strong>` : `<span>${AccUI.m(value)}</span>`}</div>`;
  },

  closedNote(period) {
    return Accounting.isClosed(period) ? `<div class="callout callout--amber acc-mb">${UI.icon('lock')}<div>El período <strong>${esc(Accounting.periodLabel(period))}</strong> está cerrado: no se pueden crear ni modificar movimientos con fecha en ese mes.</div></div>` : '';
  }
};

// =====================================================================
// RESUMEN FINANCIERO
// =====================================================================
const FinanceDashView = (() => {
  let chart = null;

  function kpis() {
    const period = Accounting.currentPeriod();
    const month = Accounting.entries(Accounting.monthRange(period));
    const income = Accounting.revenueOf(month);
    const expense = Accounting.expenseOf(month);
    const receivable = Accounting.sum(Accounting.receivables(), i => Accounting.balanceOf(i));
    const overdue = Accounting.overdueTotal();
    const cash = Accounting.cashBalance();
    const bim = Accounting.bimesterOf(Utils.todayISO());
    const bimList = Accounting.entries(Accounting.bimesterRange(bim.year, bim.n));
    const ivaDue = Accounting.ivaGenerated(bimList) - Accounting.ivaDeductible(bimList);
    const techPending = TechPaymentModel.pending();
    const techDue = Accounting.sum(techPending, p => p.net);
    const unpaidVisits = Accounting.unpaidWorkOrders({}).length;
    return `
      <div class="kpi-grid">
        ${AccUI.kpi({ label: 'Ingresos del mes', value: AccUI.short(income), icon: 'trending-up', route: 'ledger', meta: esc(Accounting.periodLabel(period)) })}
        ${AccUI.kpi({ label: 'Gastos y costos del mes', value: AccUI.short(expense), icon: 'trending-down', tone: 'amber', route: 'ledger', meta: 'Clases 5, 6 y 7 del PUC' })}
        ${AccUI.kpi({ label: 'Utilidad del mes', value: AccUI.short(income - expense), icon: 'scale', tone: 'purple', route: 'statements', meta: income ? `Margen <strong>${Math.round(((income - expense) / income) * 100)} %</strong>` : 'Sin ingresos registrados' })}
        ${AccUI.kpi({ label: 'Saldo de caja y bancos', value: AccUI.short(cash), icon: 'landmark', tone: 'blue', route: 'payroll', meta: 'Saldo inicial + movimientos en efectivo/banco' })}
      </div>
      <div class="kpi-grid acc-mt">
        ${AccUI.kpi({ label: 'Cartera por cobrar', value: AccUI.short(receivable), icon: 'receipt', tone: 'blue', route: 'billing', meta: `<strong>${Accounting.receivables().length}</strong> facturas con saldo` })}
        ${AccUI.kpi({ label: 'Cartera vencida', value: AccUI.short(overdue), icon: 'alarm-clock', tone: 'amber', route: 'billing', meta: overdue ? '<span class="acc-neg">Requiere gestión de cobro</span>' : 'Sin facturas vencidas' })}
        ${AccUI.kpi({ label: 'IVA del bimestre (estimado)', value: AccUI.short(ivaDue), icon: 'landmark', tone: 'purple', route: 'taxes', meta: esc(Accounting.bimesterRange(bim.year, bim.n).label) })}
        ${AccUI.kpi({ label: 'Pagos pendientes a técnicos', value: AccUI.short(techDue), icon: 'hand-coins', route: 'tech-payments', meta: `<strong>${techPending.length}</strong> liquidaciones · <strong>${unpaidVisits}</strong> visitas sin liquidar` })}
      </div>`;
  }

  function chartCard(series) {
    const rows = series.map(s => `<tr><td>${esc(Accounting.periodLabel(s.period))}</td><td class="r">${AccUI.m(s.income)}</td><td class="r">${AccUI.m(s.expense)}</td><td class="r">${AccUI.m(s.income - s.expense)}</td></tr>`).join('');
    return AccUI.card({
      icon: 'bar-chart-3', title: 'Ingresos vs. gastos', desc: 'Últimos 6 meses según el libro diario',
      body: `<div class="chart-box"><canvas id="accIncomeChart" aria-label="Ingresos y gastos de los últimos 6 meses"></canvas></div>
        <details class="acc-details"><summary>Ver tabla de datos</summary>
          <div class="qe-table-wrap acc-mt-sm"><table class="qe-table acc-table acc-table--compact"><thead><tr><th>Mes</th><th class="r">Ingresos</th><th class="r">Gastos</th><th class="r">Resultado</th></tr></thead><tbody>${rows}</tbody></table></div>
        </details>`
    });
  }

  function agingCard() {
    const buckets = Accounting.aging();
    const total = Math.max(1, Accounting.sum(buckets, b => b.amount));
    const tones = ['acc-bar--green', 'acc-bar--blue', 'acc-bar--amber', 'acc-bar--red'];
    const body = buckets.map((b, i) => `
      <div class="acc-aging">
        <div class="acc-aging__top"><span>${esc(b.label)} <small class="muted">(${b.count})</small></span><strong>${AccUI.m(b.amount)}</strong></div>
        <div class="acc-bar"><div class="acc-bar__fill ${tones[i]}" style="width:${Math.round((b.amount / total) * 100)}%"></div></div>
      </div>`).join('');
    return AccUI.card({ icon: 'hourglass', title: 'Antigüedad de cartera', desc: 'Saldo por cobrar según días desde la emisión', body,
      actions: `<a class="card__link" href="#billing">Facturación ${UI.icon('arrow-right')}</a>` });
  }

  function pendingCard() {
    const list = Accounting.pendingBilling();
    const body = list.length ? `<div class="mini-list">${list.slice(0, 8).map(g => `
      <div class="mini" onclick="Billing.invoiceFromPending(${AccUI.js(g.key)})">
        ${UI.avatar(g.company, 'sm')}
        <div class="mini__main">
          <div class="mini__title truncate">${esc(g.company)}</div>
          <div class="mini__sub truncate">${g.workOrders.length ? `${g.workOrders.length} visita(s) completada(s)` : 'Marcado como "Por facturar"'}${g.since ? ' · desde ' + esc(Utils.formatDateShort(g.since)) : ''}</div>
        </div>
        <strong class="acc-num">${g.estimate ? AccUI.m(g.estimate) : ''}</strong>
      </div>`).join('')}</div>`
      : UI.emptyState({ icon: 'check-circle-2', title: 'Todo facturado', text: 'No hay visitas completadas ni clientes pendientes de facturar.', compact: true });
    return AccUI.card({ icon: 'file-plus-2', title: 'Trabajos por facturar', desc: `${list.length} cliente(s) con trabajo pendiente de facturar`, body,
      actions: `<a class="card__link" href="#billing">Facturar ${UI.icon('arrow-right')}</a>` });
  }

  function upcomingCard() {
    const soon = Accounting.receivables().filter(i => i.dueDate).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 6);
    const body = soon.length ? `<div class="mini-list">${soon.map(i => `
      <div class="mini" onclick="Billing.view(${AccUI.js(i.id)})">
        <div class="mini__main">
          <div class="mini__title truncate">${esc(i.number || 'Borrador')} · ${esc(i.company)}</div>
          <div class="mini__sub">Vence ${esc(Utils.relativeDayLabel(i.dueDate).toLowerCase())}</div>
        </div>
        ${AccUI.invoiceBadge(i)}
        <strong class="acc-num">${AccUI.m(Accounting.balanceOf(i))}</strong>
      </div>`).join('')}</div>`
      : UI.emptyState({ icon: 'calendar-check', title: 'Sin cobros pendientes', compact: true });
    return AccUI.card({ icon: 'calendar-clock', title: 'Próximos cobros', desc: 'Facturas con saldo ordenadas por vencimiento', body });
  }

  function render() {
    const root = document.getElementById('root-accounting');
    if (!root) return;
    const series = Accounting.monthlySeries(Accounting.lastPeriods(6));
    root.innerHTML = `
      ${AccUI.pageHead({ eyebrow: 'Contabilidad', icon: 'calculator', title: 'Resumen financiero',
        desc: 'Indicadores clave de ingresos, gastos, cartera, caja e impuestos. Cifras de apoyo para la gestión; la contabilidad oficial la certifica el contador público.',
        actions: AccUI.btn('Nueva factura', 'Billing.openEditor()', { icon: 'file-plus-2', variant: 'primary', sm: false }) + AccUI.btn('Registrar movimiento', 'Ledger.openEditor()', { icon: 'plus', sm: false }) })}
      ${kpis()}
      <div class="dash-grid acc-mt">
        ${chartCard(series)}
        ${agingCard()}
      </div>
      <div class="dash-grid dash-grid--even">
        ${pendingCard()}
        ${upcomingCard()}
      </div>`;
    UI.refreshIcons();
    renderChart(series);
  }

  // Barras agrupadas: ingresos (verde de marca) vs. gastos (azul) con leyenda y tooltip
  function renderChart(series) {
    const canvas = document.getElementById('accIncomeChart');
    if (chart) { chart.destroy(); chart = null; }
    if (!canvas || typeof Chart === 'undefined') return;
    const font = { family: 'Plus Jakarta Sans', size: 11 };
    chart = new Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: series.map(s => Accounting.periodLabel(s.period).replace(/ \d{4}$/, '').slice(0, 3)),
        datasets: [
          { label: 'Ingresos', data: series.map(s => s.income), backgroundColor: '#23964D', borderRadius: 4, borderSkipped: 'start', maxBarThickness: 26 },
          { label: 'Gastos y costos', data: series.map(s => s.expense), backgroundColor: '#2563EB', borderRadius: 4, borderSkipped: 'start', maxBarThickness: 26 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        datasets: { bar: { categoryPercentage: 0.7, barPercentage: 0.9 } },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { boxWidth: 10, boxHeight: 10, color: '#374151', font } },
          tooltip: {
            backgroundColor: '#111827', padding: 10, cornerRadius: 8,
            titleFont: { family: 'Plus Jakarta Sans', weight: '700' }, bodyFont: { family: 'Plus Jakarta Sans' },
            callbacks: {
              title: items => Accounting.periodLabel(series[items[0].dataIndex].period),
              label: ctx => ` ${ctx.dataset.label}: ${AccUI.money(ctx.raw)}`
            }
          }
        },
        scales: {
          x: { ticks: { color: '#6B7280', font }, grid: { display: false }, border: { display: false } },
          y: { beginAtZero: true, ticks: { color: '#6B7280', font, callback: v => AccUI.short(v) }, grid: { color: '#F0F2F5' }, border: { display: false } }
        }
      }
    });
  }

  return { render };
})();

// =====================================================================
// FACTURACIÓN
// =====================================================================
const BillingView = {
  FILTERS: [
    { id: 'todas', label: 'Todas' },
    { id: 'borrador', label: 'Borrador' },
    { id: 'emitida', label: 'Emitidas' },
    { id: 'vencida', label: 'Vencidas' },
    { id: 'pagada', label: 'Pagadas' },
    { id: 'anulada', label: 'Anuladas' }
  ],

  matchesFilter(inv, filter) {
    if (filter === 'todas') return true;
    if (filter === 'emitida') return inv.status === 'emitida';
    return Accounting.displayStatus(inv) === filter;
  },

  tabs(active) {
    return this.FILTERS.map(f => `
      <button class="tab ${active === f.id ? 'is-active' : ''}" onclick="Billing.setFilter('${f.id}')">
        ${esc(f.label)}<span class="tab__count">${InvoiceModel.count(i => this.matchesFilter(i, f.id))}</span>
      </button>`).join('');
  },

  pendingPanel() {
    const list = Accounting.pendingBilling();
    if (!list.length) return '';
    const rows = list.map(g => `
      <tr>
        <td><strong>${esc(g.company)}</strong>${g.ref ? `<div class="acc-sub">${ClientDocsView.chip(g.ref.type, g.ref.entity)}</div>` : '<div class="acc-sub">Cliente no encontrado en el CRM</div>'}</td>
        <td>${g.workOrders.length ? g.workOrders.slice(0, 3).map(w => `<span class="service-tag" title="${esc(w.technicianName || '')}">${esc(WorkOrderModel.code(w))} · ${esc(Utils.formatDateShort(Accounting.woDate(w)))}</span>`).join(' ') + (g.workOrders.length > 3 ? ` <span class="service-tag">+${g.workOrders.length - 3}</span>` : '') : '<span class="acc-sub">Sin visitas registradas</span>'}</td>
        <td>${g.flagged ? UI.badge('Por facturar', 'purple') : UI.badge('Visitas completadas', 'blue')}</td>
        <td class="r acc-num">${g.estimate ? AccUI.m(g.estimate) : '<span class="acc-sub">Sin valor</span>'}</td>
        <td class="r">${AccUI.btn('Facturar', `Billing.invoiceFromPending(${AccUI.js(g.key)})`, { icon: 'file-plus-2', variant: 'primary' })}</td>
      </tr>`).join('');
    return AccUI.card({
      icon: 'file-plus-2', title: 'Por facturar', extraClass: 'acc-mb',
      desc: 'Visitas completadas por los técnicos sin factura y clientes marcados como "Listo para facturar".',
      body: `<div class="qe-table-wrap"><table class="qe-table acc-table"><thead><tr><th>Cliente</th><th>Visitas</th><th>Origen</th><th class="r">Valor de referencia</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
    });
  },

  actions(inv) {
    const id = AccUI.js(inv.id);
    const b = [];
    if (inv.status === 'borrador') {
      b.push(`<button class="icon-btn icon-btn--sm" onclick="Billing.openEditor(${id})" data-tip="Editar">${UI.icon('pencil')}</button>`);
      b.push(AccUI.btn('Emitir', `Billing.issue(${id})`, { icon: 'send', variant: 'primary' }));
      b.push(`<button class="icon-btn icon-btn--sm icon-btn--danger" onclick="Billing.removeDraft(${id})" data-tip="Eliminar borrador">${UI.icon('trash-2')}</button>`);
    } else {
      b.push(`<button class="icon-btn icon-btn--sm" onclick="Billing.view(${id})" data-tip="Ver / imprimir">${UI.icon('printer')}</button>`);
      if (inv.status === 'emitida') {
        b.push(AccUI.btn('Pago', `Billing.openPayment(${id})`, { icon: 'banknote' }));
        b.push(`<button class="icon-btn icon-btn--sm icon-btn--danger" onclick="Billing.cancel(${id})" data-tip="Anular">${UI.icon('ban')}</button>`);
      }
    }
    return `<div class="acc-actions">${b.join('')}</div>`;
  },

  table(list) {
    if (!list.length) return UI.emptyState({ icon: 'receipt', title: 'No hay facturas en esta vista', text: 'Crea una factura nueva o factura un trabajo pendiente.' });
    const rows = list.map(i => `
      <tr class="${i.status === 'anulada' ? 'acc-row--void' : ''}">
        <td><strong>${esc(i.number || 'Borrador')}</strong><div class="acc-sub">${esc(i.clientType === 'finished-client' ? 'Cliente finalizado' : 'Cliente')}</div></td>
        <td><strong>${esc(i.company)}</strong><div class="acc-sub">NIT ${esc(i.nit || 'pendiente')} ${this.rutChip(i.clientId)}</div></td>
        <td>${esc(Utils.formatDateShort(i.issueDate))}</td>
        <td>${esc(Utils.formatDateShort(i.dueDate))}</td>
        <td class="r acc-num">${AccUI.m(i.total)}</td>
        <td class="r acc-num">${i.status === 'emitida' ? AccUI.m(Accounting.balanceOf(i)) : '<span class="acc-sub">—</span>'}</td>
        <td>${AccUI.invoiceBadge(i)}</td>
        <td class="r">${this.actions(i)}</td>
      </tr>`).join('');
    return `<div class="qe-table-wrap acc-surface"><table class="qe-table acc-table"><thead><tr><th>Número</th><th>Cliente</th><th>Emisión</th><th>Vence</th><th class="r">Total</th><th class="r">Saldo</th><th>Estado</th><th class="r">Acciones</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  },

  render(state, list) {
    const root = document.getElementById('root-billing');
    if (!root) return;
    const receivable = Accounting.sum(Accounting.receivables(), i => Accounting.balanceOf(i));
    root.innerHTML = `
      ${AccUI.pageHead({ eyebrow: 'Contabilidad', icon: 'receipt', title: 'Facturación',
        desc: `Pre-facturas y cuentas de cobro. Cartera vigente: <strong>${AccUI.m(receivable)}</strong>. La factura electrónica válida ante la DIAN se expide en el proveedor tecnológico autorizado.`,
        actions: AccUI.btn('Exportar CSV', 'Billing.exportCsv()', { icon: 'download', sm: false }) + AccUI.btn('Nueva factura', 'Billing.openEditor()', { icon: 'file-plus-2', variant: 'primary', sm: false }) })}
      ${this.pendingPanel()}
      <div class="toolbar">
        <div class="tabs">${this.tabs(state.filter)}</div>
        <div class="toolbar__group">
          <label class="search">${UI.icon('search')}<input type="search" placeholder="Buscar número, cliente o NIT…" value="${esc(state.query)}" oninput="Billing.setQuery(this.value)"></label>
        </div>
      </div>
      <div id="accBillingList">${this.table(list)}</div>`;
    UI.refreshIcons();
  },

  renderList(list) {
    const el = document.getElementById('accBillingList');
    if (!el) return;
    el.innerHTML = this.table(list);
    UI.refreshIcons();
  },

  itemRow(item = {}) {
    const price = Utils.parseMoney(item.unitPrice);
    return `
      <tr>
        <td><textarea class="qe-input acc-inv-desc" rows="1" placeholder="Descripción del servicio">${esc(item.desc || '')}</textarea></td>
        <td><input type="number" min="0" step="any" class="qe-input acc-inv-qty acc-c" value="${esc(item.qty || 1)}" oninput="Billing.recalc()"></td>
        <td><input type="text" inputmode="numeric" class="qe-input acc-inv-price acc-r" value="${price ? esc(Utils.formatMoney(price)) : ''}" placeholder="$ 0" oninput="Forms.moneyInput(this); Billing.recalc()"></td>
        <td><span class="qe-subtotal acc-inv-line">$ 0</span></td>
        <td class="c"><button type="button" class="icon-btn icon-btn--sm icon-btn--danger" onclick="Billing.removeItem(this)" data-tip="Quitar">${UI.icon('trash-2')}</button></td>
      </tr>`;
  },

  // RUT del cliente vinculado a la factura (abre el documento)
  rutChip(clientId) {
    const ref = Accounting.findClient(clientId);
    return ref ? ClientDocsView.chip(ref.type, ref.entity) : '';
  },

  clientOptions(selectedId) {
    const opt = (c, type) => `<option value="${esc(type + ':' + c.id)}" ${c.id === selectedId ? 'selected' : ''}>${esc(c.company)}${c.nit ? ' · NIT ' + esc(c.nit) : ''}</option>`;
    return `<option value="">— Seleccionar cliente (opcional) —</option>
      <optgroup label="Clientes activos">${ClientModel.all().map(c => opt(c, 'client')).join('')}</optgroup>
      <optgroup label="Clientes finalizados">${FinishedClientModel.all().map(c => opt(c, 'finished-client')).join('')}</optgroup>`;
  },

  editorBody(inv, s) {
    const linked = (inv.workOrderIds || []).map(id => WorkOrderModel.get(id)).filter(Boolean);
    return `
      ${linked.length ? `<div class="callout callout--green acc-mb">${UI.icon('link')}<div>Esta factura incluye <strong>${linked.length}</strong> visita(s): ${linked.map(w => esc(WorkOrderModel.code(w))).join(', ')}.</div></div>` : ''}
      <div class="qe-section">
        <div class="qe-section__head"><div class="qe-section__title"><span class="qe-step">1</span>Cliente y fechas</div></div>
        <div class="form-grid form-grid--3">
          <div class="field span-2"><label for="accInvClient">Cliente del CRM</label>
            <select id="accInvClient" onchange="Billing.pickClient(this.value)">${this.clientOptions(inv.clientId)}</select>
            <div class="acc-inv-rut" id="accInvRut">${this.rutChip(inv.clientId)}</div></div>
          <div class="field"><label for="accInvNit">NIT / C.C.</label><input id="accInvNit" type="text" value="${esc(inv.nit || '')}"></div>
          <div class="field span-2"><label for="accInvCompany">Razón social <span class="req">*</span></label><input id="accInvCompany" type="text" value="${esc(inv.company || '')}"></div>
          <div class="field"><label for="accInvEmail">Correo</label><input id="accInvEmail" type="email" value="${esc(inv.email || '')}"></div>
          <div class="field span-2"><label for="accInvAddress">Dirección</label><input id="accInvAddress" type="text" value="${esc(inv.address || '')}"></div>
          <div class="field"><label for="accInvIssue">Fecha de emisión</label><input id="accInvIssue" type="date" value="${esc(inv.issueDate || Utils.todayISO())}"></div>
          <div class="field"><label for="accInvDue">Fecha de vencimiento</label><input id="accInvDue" type="date" value="${esc(inv.dueDate || Utils.todayISO(s.invoiceDueDays || 30))}"></div>
        </div>
      </div>
      <div class="qe-section">
        <div class="qe-section__head">
          <div class="qe-section__title"><span class="qe-step">2</span>Conceptos</div>
          ${AccUI.btn('Agregar línea', 'Billing.addItem()', { icon: 'plus' })}
        </div>
        <div class="qe-table-wrap">
          <table class="qe-table">
            <thead><tr><th>Descripción</th><th class="c" style="width:90px">Cant.</th><th class="r" style="width:160px">Vr. unitario</th><th class="r" style="width:140px">Subtotal</th><th style="width:44px"></th></tr></thead>
            <tbody id="accInvItems">${(inv.items && inv.items.length ? inv.items : [{}]).map(i => this.itemRow(i)).join('')}</tbody>
          </table>
        </div>
        <div class="qe-bottom">
          <div class="field"><label for="accInvNotes">Notas y condiciones</label><textarea id="accInvNotes" rows="5" placeholder="Forma de pago, cuenta bancaria, observaciones…">${esc(inv.notes || '')}</textarea></div>
          <div class="totals">
            <div class="totals__row"><span>Subtotal</span><strong id="accInvSubtotal">$ 0</strong></div>
            <div class="totals__row"><label class="check"><input type="checkbox" id="accInvIva" ${inv.ivaRate > 0 || (inv.ivaRate === undefined && s.regime === 'responsable_iva') ? 'checked' : ''} onchange="Billing.recalc()"><span>IVA</span></label>
              <span class="acc-rate"><input type="number" step="any" min="0" id="accInvIvaRate" class="input input--sm" value="${esc(+(((inv.ivaRate || s.ivaRate) * 100).toFixed(3)))}" oninput="Billing.recalc()">%</span><strong id="accInvIvaVal">$ 0</strong></div>
            <div class="totals__row totals__row--total"><span>Total factura</span><span id="accInvTotal">$ 0</span></div>
            <div class="totals__row"><label class="check"><input type="checkbox" id="accInvRtf" ${inv.retefuenteRate > 0 ? 'checked' : ''} onchange="Billing.recalc()"><span>Retefuente</span></label>
              <span class="acc-rate"><input type="number" step="any" min="0" id="accInvRtfRate" class="input input--sm" value="${esc(+(((inv.retefuenteRate || s.retefuenteRate) * 100).toFixed(3)))}" oninput="Billing.recalc()">%</span><strong id="accInvRtfVal">$ 0</strong></div>
            <div class="totals__row"><label class="check"><input type="checkbox" id="accInvIca" ${inv.reteicaRate > 0 ? 'checked' : ''} onchange="Billing.recalc()"><span>ReteICA</span></label>
              <span class="acc-rate"><input type="number" step="any" min="0" id="accInvIcaRate" class="input input--sm" value="${esc(+(((inv.reteicaRate || s.reteicaRate) * 100).toFixed(4)))}" oninput="Billing.recalc()">%</span><strong id="accInvIcaVal">$ 0</strong></div>
            <div class="totals__row totals__row--total"><span>Neto a recibir</span><span id="accInvNet">$ 0</span></div>
          </div>
        </div>
        <p class="field__hint acc-mt-sm">Las retenciones las practica el cliente cuando es agente retenedor; verifica bases mínimas y tarifas vigentes.</p>
      </div>`;
  },

  paymentBody(inv) {
    const balance = Accounting.balanceOf(inv);
    return `
      <div class="totals acc-mb">
        ${AccUI.row('Neto a recibir', inv.netReceivable)}
        ${AccUI.row('Pagado', inv.paidAmount || 0)}
        ${AccUI.row('Saldo pendiente', balance, { total: true })}
      </div>
      <div class="form-grid">
        <div class="field"><label for="accPayDate">Fecha del pago</label><input id="accPayDate" type="date" value="${esc(Utils.todayISO())}"></div>
        <div class="field"><label for="accPayAmount">Valor recibido <span class="req">*</span></label><input id="accPayAmount" type="text" inputmode="numeric" value="${esc(Utils.formatMoney(balance))}" oninput="Forms.moneyInput(this)"></div>
        <div class="field"><label for="accPayMethod">Medio de pago</label><select id="accPayMethod">${AccUI.methodOptions('transferencia')}</select></div>
        <div class="field"><label for="accPayBank">Cuenta bancaria</label><select id="accPayBank">${AccUI.bankOptions()}</select></div>
        <div class="field span-2"><label for="accPayRef">Referencia / soporte</label><input id="accPayRef" type="text" placeholder="N.º de transacción, recibo de caja…"></div>
      </div>
      ${(inv.payments || []).length ? `<h4 class="acc-h4">Pagos registrados</h4><div class="qe-table-wrap"><table class="qe-table acc-table acc-table--compact"><thead><tr><th>Fecha</th><th>Medio</th><th>Referencia</th><th class="r">Valor</th></tr></thead><tbody>
        ${inv.payments.map(p => `<tr><td>${esc(Utils.formatDateShort(p.date))}</td><td>${esc(AccUI.methodLabel(p.method))}</td><td>${esc(p.reference || '—')}</td><td class="r">${AccUI.m(p.amount)}</td></tr>`).join('')}
      </tbody></table></div>` : ''}`;
  },

  // Documento imprimible (pre-factura / cuenta de cobro). Todo escapado.
  printable(inv, s) {
    const rows = (inv.items || []).map(i => `<tr><td>${esc(i.desc)}</td><td class="c">${esc(i.qty)}</td><td class="r">${AccUI.m(i.unitPrice)}</td><td class="r">${AccUI.m((Number(i.qty) || 0) * Utils.parseMoney(i.unitPrice))}</td></tr>`).join('');
    const line = (label, v, cls = '') => `<tr class="${cls}"><td>${esc(label)}</td><td class="r">${AccUI.m(v)}</td></tr>`;
    return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc('Pre-factura ' + (inv.number || ''))}</title>
      <style>
        body{font-family:'Segoe UI',Arial,sans-serif;color:#111827;margin:32px;font-size:13px}
        h1{font-size:20px;margin:0 0 4px} .muted{color:#6B7280} .r{text-align:right} .c{text-align:center}
        .head{display:flex;justify-content:space-between;gap:24px;border-bottom:2px solid #157C3B;padding-bottom:14px;margin-bottom:16px}
        .warn{border:1px solid #F59E0B;background:#FFFBEB;color:#78350F;padding:10px 12px;border-radius:8px;margin:14px 0;font-size:12px}
        table{width:100%;border-collapse:collapse} th,td{padding:8px;border-bottom:1px solid #E5E7EB;vertical-align:top}
        th{background:#F9FAFB;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#4B5563}
        .tot{width:320px;margin-left:auto;margin-top:12px} .tot td{border:0;padding:4px 8px} .strong td{font-weight:800;border-top:1px solid #D1D5DB}
        .grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 24px;margin-bottom:14px}
        @media print{.noprint{display:none} body{margin:12mm}}
      </style></head><body>
      <div class="noprint" style="text-align:right;margin-bottom:12px"><button onclick="window.print()">Imprimir</button></div>
      <div class="head">
        <div><h1>${esc(s.companyName)}</h1><div class="muted">NIT ${esc(s.nit || '—')} · ${esc(s.address || '')} ${esc(s.city || '')}</div><div class="muted">${esc(s.phone || '')} · ${esc(s.email || '')}</div></div>
        <div class="r"><h1>PRE-FACTURA / CUENTA DE COBRO</h1><div><strong>N.º ${esc(inv.number || 'BORRADOR')}</strong></div><div class="muted">Estado: ${esc((Accounting.INVOICE_STATUS[Accounting.displayStatus(inv)] || {}).label || '')}</div></div>
      </div>
      <div class="warn"><strong>Documento de apoyo, no es factura electrónica.</strong> La factura electrónica de venta con validez fiscal debe expedirse a través del proveedor tecnológico autorizado por la DIAN.</div>
      <div class="grid">
        <div><span class="muted">Cliente:</span> <strong>${esc(inv.company)}</strong></div><div><span class="muted">NIT / C.C.:</span> ${esc(inv.nit || '—')}</div>
        <div><span class="muted">Dirección:</span> ${esc(inv.address || '—')}</div><div><span class="muted">Correo:</span> ${esc(inv.email || '—')}</div>
        <div><span class="muted">Fecha de emisión:</span> ${esc(Utils.formatDateShort(inv.issueDate))}</div><div><span class="muted">Vencimiento:</span> ${esc(Utils.formatDateShort(inv.dueDate))}</div>
      </div>
      <table><thead><tr><th>Descripción</th><th class="c">Cant.</th><th class="r">Vr. unitario</th><th class="r">Subtotal</th></tr></thead><tbody>${rows}</tbody></table>
      <table class="tot"><tbody>
        ${line('Subtotal', inv.subtotal)}
        ${line(`IVA ${Accounting.pct(inv.ivaRate)}`, inv.iva)}
        ${line('Total', inv.total, 'strong')}
        ${inv.retefuente ? line(`Retención en la fuente ${Accounting.pct(inv.retefuenteRate)}`, -inv.retefuente) : ''}
        ${inv.reteica ? line(`ReteICA ${Accounting.pct(inv.reteicaRate)}`, -inv.reteica) : ''}
        ${line('Neto a pagar', inv.netReceivable, 'strong')}
        ${inv.paidAmount ? line('Abonos recibidos', -inv.paidAmount) : ''}
      </tbody></table>
      ${inv.notes ? `<p style="margin-top:18px;white-space:pre-wrap"><strong>Notas:</strong> ${esc(inv.notes)}</p>` : ''}
      </body></html>`;
  }
};

// =====================================================================
// PAGOS A TÉCNICOS
// =====================================================================
const TechPayView = {
  techGroups(range) {
    const groups = {};
    Accounting.unpaidWorkOrders(range).forEach(w => {
      if (!groups[w.technicianId]) groups[w.technicianId] = { uid: w.technicianId, name: w.technicianName || UserModel.nameOf(w.technicianId), list: [] };
      groups[w.technicianId].list.push(w);
    });
    return Object.values(groups).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  },

  unpaidTable(groups) {
    if (!groups.length) return UI.emptyState({ icon: 'check-circle-2', title: 'Sin visitas por liquidar', text: 'No hay visitas completadas en el período que no estén en una liquidación.', compact: true });
    const rows = groups.map(g => {
      const rate = Accounting.rateFor(g.uid);
      return `<tr>
        <td>${UI.avatar(g.name, 'sm')} <strong>${esc(g.name)}</strong></td>
        <td class="c">${g.list.length}</td>
        <td class="r">${AccUI.m(rate)}</td>
        <td class="r acc-num">${AccUI.m(rate * g.list.length)}</td>
        <td class="r">${AccUI.btn('Generar liquidación', `TechPay.openSettlement(${AccUI.js(g.uid)})`, { icon: 'calculator', variant: 'primary' })}</td>
      </tr>`;
    }).join('');
    return `<div class="qe-table-wrap"><table class="qe-table acc-table"><thead><tr><th>Técnico</th><th class="c">Visitas</th><th class="r">Tarifa por visita</th><th class="r">Bruto estimado</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
  },

  historyTable(list) {
    if (!list.length) return UI.emptyState({ icon: 'hand-coins', title: 'Sin liquidaciones', compact: true });
    const rows = list.map(p => `<tr>
      <td><strong>${esc(p.technicianName)}</strong><div class="acc-sub">${esc(Utils.formatDateShort(p.periodStart))} – ${esc(Utils.formatDateShort(p.periodEnd))}</div></td>
      <td class="c">${esc(p.visits)}</td>
      <td class="r">${AccUI.m(p.gross)}</td>
      <td class="r">${AccUI.m(Accounting.sum(p.deductions || [], d => d.amount))}</td>
      <td class="r acc-num">${AccUI.m(p.net)}</td>
      <td>${p.status === 'pagado' ? UI.badge('Pagado', 'green') : UI.badge('Pendiente', 'amber')}${p.paidAt ? `<div class="acc-sub">${esc(Utils.formatDateShort(p.paidAt))} · ${esc(AccUI.methodLabel(p.method))}</div>` : ''}</td>
      <td class="r"><div class="acc-actions">
        <button class="icon-btn icon-btn--sm" onclick="TechPay.view(${AccUI.js(p.id)})" data-tip="Ver detalle">${UI.icon('eye')}</button>
        ${p.status === 'pendiente' ? AccUI.btn('Marcar pagado', `TechPay.openPay(${AccUI.js(p.id)})`, { icon: 'banknote', variant: 'primary' }) + `<button class="icon-btn icon-btn--sm icon-btn--danger" onclick="TechPay.remove(${AccUI.js(p.id)})" data-tip="Eliminar liquidación">${UI.icon('trash-2')}</button>` : ''}
      </div></td>
    </tr>`).join('');
    return `<div class="qe-table-wrap"><table class="qe-table acc-table"><thead><tr><th>Técnico / período</th><th class="c">Visitas</th><th class="r">Bruto</th><th class="r">Descuentos</th><th class="r">Neto</th><th>Estado</th><th class="r">Acciones</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  },

  render(state) {
    const root = document.getElementById('root-tech-payments');
    if (!root) return;
    const range = Accounting.monthRange(state.period);
    const groups = this.techGroups(range);
    const all = TechPaymentModel.all();
    const history = all.filter(p => state.filter === 'todas' || p.status === state.filter);
    const pending = TechPaymentModel.pending();
    const paidInPeriod = all.filter(p => p.status === 'pagado' && Accounting.inRange(p.paidAt, range));
    const s = Accounting.settings();
    const tab = (id, label, n) => `<button class="tab ${state.filter === id ? 'is-active' : ''}" onclick="TechPay.setFilter(${AccUI.js(id)})">${esc(label)}<span class="tab__count">${n}</span></button>`;
    root.innerHTML = `
      ${AccUI.pageHead({ eyebrow: 'Contabilidad', icon: 'hand-coins', title: 'Pagos a técnicos',
        desc: `Liquida las visitas completadas por cada técnico. Tarifa general: <strong>${AccUI.m(s.techRatePerVisit)}</strong> por visita (editable por técnico en Sistema contable). El pago se registra en la cuenta <strong>${esc(s.techPaymentAccount)} · ${esc(Accounting.accountName(s.techPaymentAccount))}</strong>.`,
        actions: AccUI.btn('Exportar CSV', 'TechPay.exportCsv()', { icon: 'download', sm: false }) })}
      <div class="toolbar">
        <div class="toolbar__group">
          <label class="field__label" for="accTechPeriod">Período</label>
          <input id="accTechPeriod" class="input input--sm acc-w-auto" type="month" value="${esc(state.period)}" onchange="TechPay.setPeriod(this.value)">
        </div>
      </div>
      <div class="kpi-grid acc-mb">
        ${AccUI.kpi({ label: 'Visitas por liquidar', value: String(Accounting.sum(groups, g => g.list.length)), icon: 'clipboard-check', meta: `${groups.length} técnico(s) en ${esc(Accounting.periodLabel(state.period))}` })}
        ${AccUI.kpi({ label: 'Valor estimado por liquidar', value: AccUI.short(Accounting.sum(groups, g => g.list.length * Accounting.rateFor(g.uid))), icon: 'calculator', tone: 'blue', meta: 'Según tarifas vigentes' })}
        ${AccUI.kpi({ label: 'Liquidaciones pendientes', value: AccUI.short(Accounting.sum(pending, p => p.net)), icon: 'hourglass', tone: 'amber', meta: `<strong>${pending.length}</strong> por pagar` })}
        ${AccUI.kpi({ label: 'Pagado en el período', value: AccUI.short(Accounting.sum(paidInPeriod, p => p.net)), icon: 'check-circle-2', tone: 'purple', meta: `${paidInPeriod.length} pago(s)` })}
      </div>
      ${AccUI.card({ icon: 'users-round', title: 'Visitas completadas por liquidar', desc: `Período ${esc(Accounting.periodLabel(state.period))}`, body: this.unpaidTable(groups), extraClass: 'acc-mb' })}
      ${AccUI.card({ icon: 'history', title: 'Liquidaciones', body: `<div class="tabs acc-mb">${tab('todas', 'Todas', all.length)}${tab('pendiente', 'Pendientes', pending.length)}${tab('pagado', 'Pagadas', all.length - pending.length)}</div>${this.historyTable(history)}` })}`;
    UI.refreshIcons();
  },

  settlementBody(g, rate) {
    return `
      <div class="qe-section">
        <div class="qe-section__head"><div class="qe-section__title"><span class="qe-step">1</span>Visitas incluidas</div></div>
        <div class="qe-table-wrap"><table class="qe-table acc-table acc-table--compact"><thead><tr><th style="width:40px"></th><th>Orden</th><th>Cliente</th><th>Fecha</th></tr></thead><tbody>
          ${g.list.map(w => `<tr><td class="c"><input type="checkbox" class="acc-tp-wo" value="${esc(w.id)}" checked onchange="TechPay.recalc()"></td><td>${esc(WorkOrderModel.code(w))}</td><td>${esc(w.company || '')}</td><td>${esc(Utils.formatDateShort(Accounting.woDate(w)))}</td></tr>`).join('')}
        </tbody></table></div>
      </div>
      <div class="qe-section">
        <div class="qe-section__head"><div class="qe-section__title"><span class="qe-step">2</span>Tarifa y descuentos</div>${AccUI.btn('Agregar descuento', 'TechPay.addDeduction()', { icon: 'plus' })}</div>
        <div class="form-grid acc-mb"><div class="field"><label for="accTpRate">Tarifa por visita</label><input id="accTpRate" type="text" inputmode="numeric" value="${esc(Utils.formatMoney(rate))}" oninput="Forms.moneyInput(this); TechPay.recalc()"></div></div>
        <div id="accTpDeductions"></div>
        <p class="field__hint">Si el concepto contiene "rete" (p. ej. "Retención en la fuente") se registra como retención por pagar; los demás descuentos reducen el gasto.</p>
      </div>
      <div class="totals">
        <div class="totals__row"><span>Visitas</span><strong id="accTpVisits">0</strong></div>
        <div class="totals__row"><span>Bruto</span><strong id="accTpGross">$ 0</strong></div>
        <div class="totals__row"><span>Descuentos</span><strong id="accTpDed">$ 0</strong></div>
        <div class="totals__row totals__row--total"><span>Neto a pagar</span><span id="accTpNet">$ 0</span></div>
      </div>`;
  },

  deductionRow(d = {}) {
    return `<div class="acc-inline-row">
      <input type="text" class="input input--sm acc-tp-concept" placeholder="Concepto (p. ej. Retención en la fuente)" value="${esc(d.concept || '')}">
      <input type="text" inputmode="numeric" class="input input--sm acc-tp-amount acc-w-160" placeholder="$ 0" value="${d.amount ? esc(Utils.formatMoney(d.amount)) : ''}" oninput="Forms.moneyInput(this); TechPay.recalc()">
      <button type="button" class="icon-btn icon-btn--sm icon-btn--danger" onclick="this.parentElement.remove(); TechPay.recalc()" data-tip="Quitar">${UI.icon('x')}</button>
    </div>`;
  },

  detailBody(p) {
    const wos = (p.workOrderIds || []).map(id => WorkOrderModel.get(id));
    return `
      <div class="totals acc-mb">
        ${AccUI.row(`Visitas (${p.visits}) × ${AccUI.money(p.ratePerVisit)}`, p.gross)}
        ${(p.deductions || []).map(d => AccUI.row(d.concept || 'Descuento', -Utils.parseMoney(d.amount))).join('')}
        ${AccUI.row('Neto', p.net, { total: true })}
      </div>
      <div class="qe-table-wrap"><table class="qe-table acc-table acc-table--compact"><thead><tr><th>Orden</th><th>Cliente</th><th>Fecha</th></tr></thead><tbody>
        ${wos.map((w, i) => w ? `<tr><td>${esc(WorkOrderModel.code(w))}</td><td>${esc(w.company || '')}</td><td>${esc(Utils.formatDateShort(Accounting.woDate(w)))}</td></tr>` : `<tr><td colspan="3" class="acc-sub">Orden ${esc(p.workOrderIds[i])} (no disponible)</td></tr>`).join('')}
      </tbody></table></div>
      ${p.status === 'pagado' ? `<p class="acc-sub acc-mt-sm">Pagado el ${esc(Utils.formatDateShort(p.paidAt))} por ${esc(AccUI.methodLabel(p.method))}${p.reference ? ' · Ref. ' + esc(p.reference) : ''}.</p>` : ''}`;
  },

  payBody(p) {
    return `
      <div class="totals acc-mb">${AccUI.row('Neto a pagar a ' + (p.technicianName || 'técnico'), p.net, { total: true })}</div>
      <div class="form-grid">
        <div class="field"><label for="accTpPayDate">Fecha de pago</label><input id="accTpPayDate" type="date" value="${esc(Utils.todayISO())}"></div>
        <div class="field"><label for="accTpPayMethod">Medio de pago</label><select id="accTpPayMethod">${AccUI.methodOptions('transferencia')}</select></div>
        <div class="field"><label for="accTpPayBank">Cuenta bancaria de origen</label><select id="accTpPayBank">${AccUI.bankOptions()}</select></div>
        <div class="field"><label for="accTpPayRef">Referencia / soporte</label><input id="accTpPayRef" type="text" placeholder="N.º de transacción, comprobante de egreso…"></div>
      </div>`;
  }
};

// =====================================================================
// LIBROS Y REGISTROS
// =====================================================================
const LedgerView = {
  filters(state) {
    const types = Object.keys(Accounting.TYPES).map(t => `<option value="${t}" ${state.type === t ? 'selected' : ''}>${esc(Accounting.TYPES[t].label)}</option>`).join('');
    return `
      <div class="toolbar">
        <div class="toolbar__group">
          <div class="segmented" role="tablist" aria-label="Libro">
            <button class="segmented__btn ${state.view === 'diario' ? 'is-active' : ''}" onclick="Ledger.setView('diario')">${UI.icon('list')}<span>Libro diario</span></button>
            <button class="segmented__btn ${state.view === 'mayor' ? 'is-active' : ''}" onclick="Ledger.setView('mayor')">${UI.icon('book-open')}<span>Libro mayor</span></button>
          </div>
          <input class="input input--sm acc-w-auto" type="month" value="${esc(state.period)}" onchange="Ledger.setPeriod(this.value)" aria-label="Período">
          <button class="btn btn--sm ${state.period ? 'btn--ghost' : 'btn--soft'}" onclick="Ledger.setPeriod('')">Todo</button>
        </div>
        <div class="toolbar__group">
          <select class="input input--sm acc-w-auto" onchange="Ledger.setType(this.value)" aria-label="Tipo"><option value="">Todos los tipos</option>${types}</select>
          <select class="input input--sm acc-w-220" onchange="Ledger.setAccount(this.value)" aria-label="Cuenta">${AccUI.accountOptions(state.account, { all: true })}</select>
          <label class="search">${UI.icon('search')}<input type="search" placeholder="Buscar descripción, tercero, referencia…" value="${esc(state.query)}" oninput="Ledger.setQuery(this.value)"></label>
        </div>
      </div>`;
  },

  typeTotals(list) {
    const chips = Object.keys(Accounting.TYPES).map(t => {
      const items = list.filter(e => e.type === t);
      if (!items.length) return '';
      return `<div class="acc-chip"><span>${esc(Accounting.TYPES[t].label)} <small>(${items.length})</small></span><strong>${AccUI.m(Accounting.sum(items, Accounting.grossOf))}</strong></div>`;
    }).join('');
    const inflow = Accounting.sum(list.filter(e => Accounting.flowOf(e) === 'entrada'), Accounting.grossOf);
    const outflow = Accounting.sum(list.filter(e => Accounting.flowOf(e) === 'salida'), Accounting.grossOf);
    return `<div class="acc-chips">${chips}<div class="acc-chip acc-chip--in"><span>Entradas</span><strong>${AccUI.m(inflow)}</strong></div><div class="acc-chip acc-chip--out"><span>Salidas</span><strong>${AccUI.m(outflow)}</strong></div></div>`;
  },

  journal(list) {
    if (!list.length) return UI.emptyState({ icon: 'book-open', title: 'Sin movimientos', text: 'No hay movimientos con estos filtros.' });
    const rows = list.map(e => {
      const locked = Accounting.isClosed(e.date);
      const editable = e.source === 'manual' && !locked;
      return `<tr>
        <td>${esc(Utils.formatDateShort(e.date))}${locked ? ` <span title="Período cerrado">${UI.icon('lock', 'class="acc-ico-sm"')}</span>` : ''}</td>
        <td>${AccUI.typeBadge(e.type)}<div class="acc-sub">${Accounting.flowOf(e) === 'entrada' ? 'Entrada' : 'Salida'}</div></td>
        <td><strong>${esc(e.account)}</strong><div class="acc-sub">${esc(e.accountName || Accounting.accountName(e.account))}</div></td>
        <td>${esc(e.description || '')}<div class="acc-sub">${esc(e.thirdParty || '')}${e.reference ? ' · Ref. ' + esc(e.reference) : ''}</div></td>
        <td>${esc(Accounting.PAYMENT_METHODS[e.paymentMethod] || e.paymentMethod || '')}<div class="acc-sub">${esc(e.bankAccount || '')}</div></td>
        <td class="r">${AccUI.m(e.amount)}</td>
        <td class="r">${AccUI.m(e.iva)}</td>
        <td class="r">${AccUI.m(e.retention)}</td>
        <td class="r acc-num">${AccUI.m(Accounting.grossOf(e))}</td>
        <td class="r">${editable ? `<div class="acc-actions">
            <button class="icon-btn icon-btn--sm" onclick="Ledger.openEditor(${AccUI.js(e.id)})" data-tip="Editar">${UI.icon('pencil')}</button>
            <button class="icon-btn icon-btn--sm icon-btn--danger" onclick="Ledger.remove(${AccUI.js(e.id)})" data-tip="Eliminar">${UI.icon('trash-2')}</button>
          </div>` : UI.badge(e.source === 'manual' ? 'Cerrado' : 'Automático', 'gray')}</td>
      </tr>`;
    }).join('');
    return `<div class="qe-table-wrap acc-surface"><table class="qe-table acc-table"><thead><tr><th>Fecha</th><th>Tipo</th><th>Cuenta</th><th>Descripción / tercero</th><th>Medio</th><th class="r">Base</th><th class="r">IVA</th><th class="r">Retención</th><th class="r">Total</th><th class="r"></th></tr></thead><tbody>${rows}</tbody></table></div>`;
  },

  ledgerBook(list) {
    const totals = Accounting.accountTotals(list);
    if (!totals.length) return UI.emptyState({ icon: 'book-open', title: 'Sin saldos', text: 'No hay movimientos con estos filtros.' });
    const rows = totals.map(t => `<tr>
      <td><strong>${esc(t.code)}</strong></td><td>${esc(t.name)}<div class="acc-sub">${esc(Accounting.CLASS_NAMES[t.code.charAt(0)] || '')}</div></td>
      <td class="c">${t.count}</td><td class="r">${AccUI.m(t.inflow)}</td><td class="r">${AccUI.m(t.outflow)}</td>
      <td class="r">${AccUI.m(t.iva)}</td><td class="r">${AccUI.m(t.retention)}</td><td class="r acc-num">${AccUI.m(t.net)}</td>
    </tr>`).join('');
    return `<div class="qe-table-wrap acc-surface"><table class="qe-table acc-table"><thead><tr><th>Cuenta</th><th>Nombre</th><th class="c">Mov.</th><th class="r">Entradas</th><th class="r">Salidas</th><th class="r">IVA</th><th class="r">Retenciones</th><th class="r">Neto (entradas − salidas)</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="field__hint acc-mt-sm">Valores sobre la base (sin IVA). Libro mayor simplificado: cada movimiento se registra contra caja, bancos o cartera/cuentas por pagar según el medio de pago.</p>`;
  },

  render(state, list) {
    const root = document.getElementById('root-ledger');
    if (!root) return;
    root.innerHTML = `
      ${AccUI.pageHead({ eyebrow: 'Contabilidad', icon: 'book-open', title: 'Libros y registros',
        desc: 'Libro diario de ingresos, gastos, compras, ventas, bancos, nómina e impuestos, y libro mayor por cuenta del PUC. Los movimientos automáticos (facturas, pagos, nómina) se corrigen desde su módulo.',
        actions: AccUI.btn('Exportar CSV', 'Ledger.exportCsv()', { icon: 'download', sm: false }) + AccUI.btn('Nuevo movimiento', 'Ledger.openEditor()', { icon: 'plus', variant: 'primary', sm: false }) })}
      ${state.period ? AccUI.closedNote(state.period) : ''}
      ${this.filters(state)}
      <div id="accLedgerList">${this.listBody(state, list)}</div>`;
    UI.refreshIcons();
  },

  listBody(state, list) {
    return this.typeTotals(list) + (state.view === 'mayor' ? this.ledgerBook(list) : this.journal(list));
  },

  renderList(state, list) {
    const el = document.getElementById('accLedgerList');
    if (!el) return;
    el.innerHTML = this.listBody(state, list);
    UI.refreshIcons();
  },

  editorBody(e) {
    const types = Object.keys(Accounting.TYPES).map(t => `<option value="${t}" ${e.type === t ? 'selected' : ''}>${esc(Accounting.TYPES[t].label)}</option>`).join('');
    const methods = Object.keys(Accounting.PAYMENT_METHODS).map(m => `<option value="${m}" ${e.paymentMethod === m ? 'selected' : ''}>${esc(Accounting.PAYMENT_METHODS[m])}</option>`).join('');
    const flow = Accounting.flowOf(e);
    return `
      <div class="form-grid form-grid--3">
        <div class="field"><label for="accLgDate">Fecha <span class="req">*</span></label><input id="accLgDate" type="date" value="${esc(e.date || Utils.todayISO())}"></div>
        <div class="field"><label for="accLgType">Tipo</label><select id="accLgType" onchange="Ledger.onTypeChange(this.value)">${types}</select></div>
        <div class="field"><label for="accLgFlow">Sentido</label><select id="accLgFlow">
          <option value="entrada" ${flow === 'entrada' ? 'selected' : ''}>Entrada (aumenta caja / ingreso)</option>
          <option value="salida" ${flow === 'salida' ? 'selected' : ''}>Salida (gasto / pago)</option></select></div>
        <div class="field span-2"><label for="accLgAccount">Cuenta PUC <span class="req">*</span></label><select id="accLgAccount">${AccUI.accountOptions(e.account || '5195')}</select></div>
        <div class="field"><label for="accLgMethod">Medio de pago</label><select id="accLgMethod">${methods}</select></div>
        <div class="field span-2"><label for="accLgDesc">Descripción <span class="req">*</span></label><input id="accLgDesc" type="text" value="${esc(e.description || '')}" placeholder="Ej: Compra de insumos químicos"></div>
        <div class="field"><label for="accLgThird">Tercero (NIT / nombre)</label><input id="accLgThird" type="text" value="${esc(e.thirdParty || '')}"></div>
        <div class="field"><label for="accLgAmount">Base (sin IVA) <span class="req">*</span></label><input id="accLgAmount" type="text" inputmode="numeric" value="${e.amount ? esc(Utils.formatMoney(e.amount)) : ''}" placeholder="$ 0" oninput="Forms.moneyInput(this); Ledger.recalc()"></div>
        <div class="field"><label for="accLgIva">IVA <button type="button" class="acc-link" onclick="Ledger.fillIva()">calcular</button></label><input id="accLgIva" type="text" inputmode="numeric" value="${e.iva ? esc(Utils.formatMoney(e.iva)) : ''}" placeholder="$ 0" oninput="Forms.moneyInput(this); Ledger.recalc()"></div>
        <div class="field"><label for="accLgRet">Retención practicada</label><input id="accLgRet" type="text" inputmode="numeric" value="${e.retention ? esc(Utils.formatMoney(e.retention)) : ''}" placeholder="$ 0" oninput="Forms.moneyInput(this); Ledger.recalc()"></div>
        <div class="field"><label for="accLgBank">Cuenta bancaria</label><select id="accLgBank">${AccUI.bankOptions(e.bankAccount || '')}</select></div>
        <div class="field span-2"><label for="accLgRef">Referencia / soporte</label><input id="accLgRef" type="text" value="${esc(e.reference || '')}" placeholder="N.º factura del proveedor, comprobante…"></div>
      </div>
      <div class="totals acc-mt"><div class="totals__row totals__row--total"><span>Total del movimiento (base + IVA − retención)</span><span id="accLgTotal">$ 0</span></div></div>
      <p class="field__hint acc-mt-sm">Pagos de impuestos: tipo "Impuesto" con la cuenta 2408 (IVA), 2365/2367/2368 (retenciones). Pago de aportes o prestaciones: tipo "Nómina" con cuenta 2370 o 25xx.</p>`;
  }
};

// =====================================================================
// ESTADOS FINANCIEROS
// =====================================================================
const StatementsView = {
  section(title, rows) {
    return `<div class="acc-statement"><h3 class="acc-statement__title">${esc(title)}</h3><div class="totals">${rows}</div></div>`;
  },

  documentHtml(state) {
    const s = Accounting.settings();
    const range = state.mode === 'year' ? Accounting.yearRange(state.year) : Accounting.monthRange(state.period);
    const label = state.mode === 'year' ? `Año ${state.year}` : Accounting.periodLabel(state.period);
    const is = Accounting.incomeStatement(range);
    const bs = Accounting.balanceSheet(range.end);
    const cf = Accounting.cashFlow(range);
    const R = AccUI.row;
    const group = s.niifGroup === 'grupo3' ? '3' : '2';
    return `
      <div class="acc-doc-head">
        <div><strong>${esc(s.companyName)}</strong> · NIT ${esc(s.nit || '—')}</div>
        <div>Período: <strong>${esc(label)}</strong> (${esc(Utils.formatDateShort(range.start))} – ${esc(Utils.formatDateShort(range.end))})</div>
        <div class="acc-doc-note">Bajo NIIF para Pymes (grupo ${esc(group)}) – documento de apoyo, sujeto a revisión del contador público.</div>
      </div>
      <div class="acc-statements">
        ${this.section('Estado de resultados', `
          ${R('Ingresos operacionales', is.operatingIncome)}
          ${R('(−) Costos de ventas y de operación', -is.costs)}
          ${R('Utilidad bruta', is.grossProfit, { strong: true })}
          ${R('(−) Gastos operacionales', -is.opex)}
          ${R('Utilidad operacional', is.operatingProfit, { strong: true })}
          ${R('(+) Otros ingresos (no operacionales)', is.otherIncome)}
          ${R('(−) Otros gastos (financieros y no operacionales)', -is.otherExpense)}
          ${R('Utilidad antes de impuestos', is.preTax, { total: true })}
          ${is.incomeTax ? R('(−) Impuesto de renta registrado', -is.incomeTax) + R('Utilidad neta', is.netProfit, { total: true }) : ''}`)}
        ${this.section(`Balance general simplificado al ${Utils.formatDateShort(range.end)}`, `
          <div class="acc-statement__group">Activo</div>
          ${R('Caja y bancos', bs.cash)}
          ${R('Cuentas por cobrar a clientes (facturas)', bs.invoiceReceivables)}
          ${bs.otherReceivables ? R('Otras cuentas por cobrar', bs.otherReceivables) : ''}
          ${R('Anticipo de impuestos (retenciones a favor)', bs.taxAdvances)}
          ${bs.otherAssets ? R('Inventarios, equipos y otros activos', bs.otherAssets) : ''}
          ${R('Total activo', bs.assets, { total: true })}
          <div class="acc-statement__group">Pasivo</div>
          ${R('IVA por pagar', bs.ivaPayable)}
          ${R('Retenciones por pagar', bs.retentionsPayable)}
          ${R('Pagos a técnicos pendientes', bs.techPending)}
          ${R('Nómina, aportes y prestaciones por pagar', bs.laborPayable)}
          ${R('Proveedores y otras cuentas por pagar', bs.supplierPayable)}
          ${R('Total pasivo', bs.liabilities, { total: true })}
          <div class="acc-statement__group">Patrimonio</div>
          ${R('Utilidad del ejercicio (año en curso)', bs.profit)}
          ${R('Capital y resultados acumulados', bs.retainedAndCapital)}
          ${R('Total patrimonio (activo − pasivo)', bs.equity, { total: true })}`)}
        ${this.section('Flujo de efectivo (método directo)', `
          ${R('Efectivo al inicio del período', cf.start, { strong: true })}
          <div class="acc-statement__group">Actividades de operación</div>
          ${R('Cobros a clientes', cf.opDetail.cobros)}
          ${R('Otros cobros', cf.opDetail.otrosIngresos)}
          ${R('Pagos a proveedores y gastos', -cf.opDetail.proveedores)}
          ${R('Pagos a personal y técnicos', -cf.opDetail.personal)}
          ${R('Pagos de impuestos', -cf.opDetail.impuestos)}
          ${R('Flujo neto de operación', cf.net.operacion, { strong: true })}
          <div class="acc-statement__group">Actividades de inversión</div>
          ${R('Entradas', cf.groups.inversion.in)}${R('Salidas (compra de activos)', -cf.groups.inversion.out)}
          ${R('Flujo neto de inversión', cf.net.inversion, { strong: true })}
          <div class="acc-statement__group">Actividades de financiación</div>
          ${R('Entradas (préstamos, aportes)', cf.groups.financiacion.in)}${R('Salidas (abonos, retiros)', -cf.groups.financiacion.out)}
          ${R('Flujo neto de financiación', cf.net.financiacion, { strong: true })}
          ${R('Variación neta del efectivo', cf.change, { strong: true })}
          ${R('Efectivo al final del período', cf.end, { total: true })}`)}
      </div>
      <p class="field__hint acc-mt">Cifras calculadas desde el libro diario, la cartera de facturas, las liquidaciones de técnicos y la nómina registrados en el sistema. La conciliación bancaria, depreciaciones, provisiones y ajustes NIIF son responsabilidad del contador público.</p>`;
  },

  render(state) {
    const root = document.getElementById('root-statements');
    if (!root) return;
    root.innerHTML = `
      ${AccUI.pageHead({ eyebrow: 'Contabilidad', icon: 'file-bar-chart', title: 'Estados financieros',
        desc: 'Estado de resultados, balance general simplificado y flujo de efectivo del período elegido.',
        actions: AccUI.btn('Imprimir', 'Statements.print()', { icon: 'printer', variant: 'primary', sm: false }) })}
      <div class="toolbar">
        <div class="toolbar__group">
          <div class="segmented" role="tablist" aria-label="Período">
            <button class="segmented__btn ${state.mode === 'month' ? 'is-active' : ''}" onclick="Statements.setMode('month')"><span>Mensual</span></button>
            <button class="segmented__btn ${state.mode === 'year' ? 'is-active' : ''}" onclick="Statements.setMode('year')"><span>Anual</span></button>
          </div>
          ${state.mode === 'year'
            ? `<input class="input input--sm acc-w-120" type="number" min="2000" max="2100" value="${esc(state.year)}" onchange="Statements.setYear(this.value)" aria-label="Año">`
            : `<input class="input input--sm acc-w-auto" type="month" value="${esc(state.period)}" onchange="Statements.setPeriod(this.value)" aria-label="Mes">`}
        </div>
      </div>
      <div class="card"><div class="card__body" id="accStatementsDoc">${this.documentHtml(state)}</div></div>`;
    UI.refreshIcons();
  },

  printable(state) {
    const doc = document.getElementById('accStatementsDoc');
    return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Estados financieros</title>
      <style>
        body{font-family:'Segoe UI',Arial,sans-serif;color:#111827;margin:28px;font-size:12.5px}
        .acc-doc-head{border-bottom:2px solid #157C3B;padding-bottom:10px;margin-bottom:16px}
        .acc-doc-note{margin-top:6px;font-style:italic;color:#4B5563}
        .acc-statement{margin-bottom:22px;page-break-inside:avoid}
        .acc-statement__title{font-size:15px;margin:0 0 8px}
        .acc-statement__group{font-weight:800;text-transform:uppercase;font-size:11px;color:#4B5563;margin-top:10px;letter-spacing:.05em}
        .totals__row{display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px dotted #E5E7EB}
        .totals__row--total{font-weight:800;border-top:1px solid #9CA3AF;border-bottom:0;padding-top:6px}
        .field__hint{color:#6B7280;font-size:11px}
        @media print{.noprint{display:none}}
      </style></head><body>
      <div class="noprint" style="text-align:right"><button onclick="window.print()">Imprimir</button></div>
      <h1 style="font-size:18px;margin:0 0 8px">Estados financieros</h1>
      ${doc ? doc.innerHTML : this.documentHtml(state)}
      </body></html>`;
  }
};

// =====================================================================
// IMPUESTOS
// =====================================================================
const TaxesView = {
  render(state) {
    const root = document.getElementById('root-taxes');
    if (!root) return;
    const s = Accounting.settings();
    const range = Accounting.bimesterRange(state.year, state.bimester);
    const list = Accounting.entries(range);
    const generated = Accounting.ivaGenerated(list);
    const deductible = Accounting.ivaDeductible(list);
    const ivaPaid = Accounting.taxPayments(list, ['2408']);
    const invoices = InvoiceModel.filter(i => i.status !== 'borrador' && i.status !== 'anulada' && Accounting.inRange(i.issueDate, range));
    const R = AccUI.row;
    const years = [];
    for (let y = new Date().getFullYear() + 1; y >= new Date().getFullYear() - 4; y--) years.push(y);
    const bims = [1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${state.bimester === n ? 'selected' : ''}>${esc(Accounting.bimesterRange(state.year, n).label.replace(/ \d{4}$/, ''))}</option>`).join('');

    const monthRows = range.periods.map(p => {
      const ml = Accounting.entries(Accounting.monthRange(p));
      const mi = invoices.filter(i => Accounting.periodOf(i.issueDate) === p);
      return `<tr><td>${esc(Accounting.periodLabel(p))}</td>
        <td class="r">${AccUI.m(Accounting.retentionsWithheld(ml))}</td>
        <td class="r">${AccUI.m(Accounting.sum(mi, i => i.retefuente))}</td>
        <td class="r">${AccUI.m(Accounting.sum(mi, i => i.reteica))}</td>
        <td class="r">${AccUI.m(Accounting.taxPayments(ml, ['2365', '2367', '2368']))}</td></tr>`;
    }).join('');

    const income = Accounting.revenueOf(list);
    const cal = [...s.taxCalendar].sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || '')));
    const calRows = cal.length ? cal.map(t => {
      const overdue = !t.done && t.dueDate && t.dueDate < Utils.todayISO();
      return `<tr class="${t.done ? 'acc-row--done' : ''}">
        <td class="c"><input type="checkbox" ${t.done ? 'checked' : ''} onchange="Taxes.toggleDone(${AccUI.js(t.id)})" aria-label="Marcar como presentada"></td>
        <td><strong>${esc(t.title)}</strong>${t.notes ? `<div class="acc-sub">${esc(t.notes)}</div>` : ''}</td>
        <td>${esc(Utils.formatDateShort(t.dueDate))}<div class="acc-sub ${overdue ? 'acc-neg' : ''}">${t.done ? 'Presentada' : esc(Utils.relativeDayLabel(t.dueDate))}</div></td>
        <td class="r"><button class="icon-btn icon-btn--sm icon-btn--danger" onclick="Taxes.removeObligation(${AccUI.js(t.id)})" data-tip="Eliminar">${UI.icon('trash-2')}</button></td>
      </tr>`;
    }).join('') : `<tr><td colspan="4">${UI.emptyState({ icon: 'calendar-plus', title: 'Sin obligaciones registradas', text: 'Agrega las fechas de vencimiento según el último dígito del NIT.', compact: true })}</td></tr>`;

    root.innerHTML = `
      ${AccUI.pageHead({ eyebrow: 'Contabilidad', icon: 'landmark', title: 'Impuestos',
        desc: 'IVA por bimestre, retenciones en la fuente, ReteICA y calendario de obligaciones tributarias.' })}
      <div class="callout callout--amber acc-mb">${UI.icon('alert-triangle')}<div>Las tarifas, bases y fechas de vencimiento deben verificarse con el calendario tributario vigente de la DIAN y del municipio. Estas cifras son una ayuda para preparar las declaraciones, no las reemplazan.${s.regime === 'no_responsable' ? ' <strong>La empresa está configurada como no responsable de IVA.</strong>' : ''}</div></div>
      <div class="toolbar">
        <div class="toolbar__group">
          <select class="input input--sm acc-w-auto" onchange="Taxes.setYear(this.value)" aria-label="Año">${years.map(y => `<option value="${y}" ${state.year === y ? 'selected' : ''}>${y}</option>`).join('')}</select>
          <select class="input input--sm acc-w-auto" onchange="Taxes.setBimester(this.value)" aria-label="Bimestre">${bims}</select>
        </div>
      </div>
      <div class="dash-grid dash-grid--even">
        ${AccUI.card({ icon: 'percent', title: 'IVA del bimestre', desc: esc(range.label), body: `
          <div class="totals">
            ${R('IVA generado (ventas)', generated)}
            ${R('(−) IVA descontable (compras y gastos)', -deductible)}
            ${R(generated - deductible >= 0 ? 'Saldo a pagar estimado' : 'Saldo a favor estimado', generated - deductible, { total: true })}
            ${R('Pagos de IVA registrados (2408)', ivaPaid, { muted: true })}
          </div>
          ${invoices.length ? `<details class="acc-details acc-mt"><summary>Facturas del bimestre (${invoices.length})</summary>
            <div class="qe-table-wrap acc-mt-sm"><table class="qe-table acc-table acc-table--compact"><thead><tr><th>Número</th><th>Cliente</th><th class="r">Base</th><th class="r">IVA</th></tr></thead><tbody>
            ${invoices.map(i => `<tr><td>${esc(i.number)}</td><td>${esc(i.company)}</td><td class="r">${AccUI.m(i.subtotal)}</td><td class="r">${AccUI.m(i.iva)}</td></tr>`).join('')}
            </tbody></table></div></details>` : ''}` })}
        ${AccUI.card({ icon: 'scissors', title: 'Retenciones (mensual)', desc: 'La retención en la fuente se declara cada mes', body: `
          <div class="qe-table-wrap"><table class="qe-table acc-table acc-table--compact"><thead><tr><th>Mes</th><th class="r">Practicadas a terceros</th><th class="r">Retefuente que nos practicaron</th><th class="r">ReteICA que nos practicaron</th><th class="r">Pagos registrados</th></tr></thead><tbody>${monthRows}</tbody></table></div>
          <div class="totals acc-mt">
            ${R('Ingresos del bimestre (base ICA)', income)}
            ${R(`ICA estimado (tarifa configurada ${Accounting.pct(s.reteicaRate)})`, Math.round(income * s.reteicaRate))}
          </div>
          <p class="field__hint acc-mt-sm">Las retenciones que nos practicaron son anticipo de impuestos (renta e ICA) y se descuentan en la declaración correspondiente.</p>` })}
      </div>
      ${AccUI.card({ icon: 'calendar-days', title: 'Calendario tributario', desc: 'Obligaciones por presentar y pagar', body: `
        <div class="acc-inline-row acc-mb">
          <input id="accTaxTitle" class="input input--sm" type="text" placeholder="Obligación (p. ej. Declaración de IVA bimestre 6)">
          <input id="accTaxDate" class="input input--sm acc-w-auto" type="date" value="${esc(Utils.todayISO(15))}">
          <input id="accTaxNotes" class="input input--sm" type="text" placeholder="Notas (formulario, valor aproximado…)">
          ${AccUI.btn('Agregar', 'Taxes.addObligation()', { icon: 'plus', variant: 'primary' })}
        </div>
        <div class="qe-table-wrap"><table class="qe-table acc-table"><thead><tr><th class="c" style="width:44px">Hecha</th><th>Obligación</th><th>Vence</th><th></th></tr></thead><tbody>${calRows}</tbody></table></div>` })}`;
    UI.refreshIcons();
  }
};

// =====================================================================
// NÓMINA Y TESORERÍA
// =====================================================================
const PayrollView = {
  // Celdas calculadas de una fila (se actualizan en sitio mientras se escribe)
  employeeRow(emp, line, i, editable) {
    const dis = editable ? '' : 'disabled';
    return `<tr>
      <td><input class="qe-input" type="text" value="${esc(emp.name || '')}" placeholder="Nombre completo" ${dis} oninput="Payroll.setField(${i}, 'name', this.value)"></td>
      <td><input class="qe-input" type="text" value="${esc(emp.document || '')}" placeholder="C.C." ${dis} oninput="Payroll.setField(${i}, 'document', this.value)"></td>
      <td><input class="qe-input" type="text" value="${esc(emp.position || '')}" placeholder="Cargo" ${dis} oninput="Payroll.setField(${i}, 'position', this.value)"></td>
      <td><input class="qe-input acc-r" type="text" inputmode="numeric" value="${emp.salary ? esc(Utils.formatMoney(emp.salary)) : ''}" placeholder="$ 0" ${dis} oninput="Forms.moneyInput(this); Payroll.setField(${i}, 'salary', this.value)"></td>
      <td><input class="qe-input acc-c" type="number" min="0" max="30" value="${esc(emp.daysWorked)}" ${dis} oninput="Payroll.setField(${i}, 'daysWorked', this.value)"></td>
      <td><input class="qe-input acc-r" type="text" inputmode="numeric" value="${emp.otherDeductions ? esc(Utils.formatMoney(emp.otherDeductions)) : ''}" placeholder="$ 0" ${dis} oninput="Forms.moneyInput(this); Payroll.setField(${i}, 'otherDeductions', this.value)"></td>
      <td class="r acc-num" id="accPrDev${i}">${AccUI.m(line.devengado)}</td>
      <td class="r" id="accPrDed${i}">${AccUI.m(line.deductions)}</td>
      <td class="r acc-num" id="accPrNet${i}">${AccUI.m(line.net)}</td>
      <td class="c">${editable ? `<button type="button" class="icon-btn icon-btn--sm icon-btn--danger" onclick="Payroll.removeEmployee(${i})" data-tip="Quitar">${UI.icon('trash-2')}</button>` : ''}</td>
    </tr>`;
  },

  totalsBlock(t) {
    const R = AccUI.row;
    return `
      ${R('Total devengado (salarios + auxilio de transporte)', t.devengado)}
      ${R('(−) Deducciones empleados (salud, pensión, FSP, otras)', -t.deductions)}
      ${R('Neto a pagar a empleados', t.net, { total: true })}
      ${R('Aportes del empleador (salud, pensión, ARL, CCF, ICBF, SENA)', t.contributions)}
      ${R('Prestaciones (cesantías, intereses, prima, vacaciones)', t.benefits)}
      ${R('Costo total para la empresa', t.employerCost, { total: true })}`;
  },

  detailTable(lines) {
    const cols = [['Salud 4 %', 'health'], ['Pensión 4 %', 'pension'], ['FSP 1 %', 'solidarityFund'], ['Salud emp.', 'employerHealth'], ['Pensión emp.', 'employerPension'], ['ARL', 'arl'], ['CCF', 'ccf'], ['ICBF', 'icbf'], ['SENA', 'sena'], ['Cesantías', 'cesantias'], ['Int. cesantías', 'interesesCesantias'], ['Prima', 'prima'], ['Vacaciones', 'vacaciones']];
    return `<div class="qe-table-wrap"><table class="qe-table acc-table acc-table--compact"><thead><tr><th>Empleado</th><th class="r">Aux. transp.</th>${cols.map(c => `<th class="r">${esc(c[0])}</th>`).join('')}</tr></thead><tbody>
      ${lines.map(l => `<tr><td>${esc(l.name || '—')}</td><td class="r">${AccUI.m(l.transportAid)}</td>${cols.map(c => `<td class="r">${AccUI.m(l[c[1]])}</td>`).join('')}</tr>`).join('')}
    </tbody></table></div>`;
  },

  payrollCard(state, draft, lines, totals) {
    const p = Accounting.settings().payroll;
    const editable = draft.status !== 'pagada';
    const saved = !!PayrollRunModel.get(draft.id);
    const actions = editable ? [
      AccUI.btn('Agregar empleado', 'Payroll.addEmployee()', { icon: 'user-plus' }),
      AccUI.btn('Copiar del mes anterior', 'Payroll.copyPrevious()', { icon: 'copy' }),
      AccUI.btn('Guardar borrador', 'Payroll.save()', { icon: 'save' }),
      saved ? AccUI.btn('Marcar pagada', 'Payroll.openPay()', { icon: 'banknote', variant: 'primary' }) : '',
      saved ? `<button class="icon-btn icon-btn--sm icon-btn--danger" onclick="Payroll.remove()" data-tip="Eliminar borrador">${UI.icon('trash-2')}</button>` : ''
    ].join('') : UI.badge(`Pagada ${draft.paidAt ? Utils.formatDateShort(draft.paidAt) : ''}`, 'green');
    return AccUI.card({
      icon: 'wallet', title: `Nómina de ${Accounting.periodLabel(draft.period)}`,
      desc: `SMMLV ${AccUI.m(p.minWage)} · Aux. transporte ${AccUI.m(p.transportAid)} (salarios ≤ 2 SMMLV) · ARL ${esc(Accounting.pct(p.arlRate))}${p.exonerated ? ' · Exonerado Art. 114-1 E.T.' : ''}`,
      actions: `<div class="acc-actions">${actions}</div>`,
      body: `
        ${!saved && editable ? `<div class="callout acc-mb">${UI.icon('info')}<div>Nómina sin guardar. Agrega los empleados y pulsa "Guardar borrador".</div></div>` : ''}
        <div class="qe-table-wrap"><table class="qe-table acc-table"><thead><tr><th>Nombre</th><th style="width:120px">Documento</th><th style="width:130px">Cargo</th><th class="r" style="width:140px">Salario mensual</th><th class="c" style="width:70px">Días</th><th class="r" style="width:130px">Otras deducc.</th><th class="r">Devengado</th><th class="r">Deducciones</th><th class="r">Neto</th><th style="width:44px"></th></tr></thead>
          <tbody>${draft.employees.length ? draft.employees.map((e, i) => this.employeeRow(e, lines[i], i, editable)).join('') : `<tr><td colspan="10">${UI.emptyState({ icon: 'users-round', title: 'Sin empleados en esta nómina', compact: true })}</td></tr>`}</tbody>
        </table></div>
        <div class="qe-bottom">
          <details class="acc-details"><summary>Detalle de aportes y prestaciones por empleado</summary><div id="accPrDetail" class="acc-mt-sm">${this.detailTable(lines)}</div></details>
          <div class="totals" id="accPrTotals">${this.totalsBlock(totals)}</div>
        </div>`
    });
  },

  treasuryCard() {
    const cash = Accounting.cashBalance();
    const today = Utils.todayISO();
    const in30 = Utils.todayISO(30);
    const recs = Accounting.receivables();
    const collect = Accounting.sum(recs.filter(i => !i.dueDate || i.dueDate <= in30), i => Accounting.balanceOf(i));
    const techPending = TechPaymentModel.pending();
    const techDue = Accounting.sum(techPending, p => p.net);
    const drafts = PayrollRunModel.filter(r => r.status === 'borrador');
    const payrollDue = Accounting.sum(drafts, r => (r.totals || {}).net);
    const bs = Accounting.balanceSheet(today);
    const taxDue = Math.max(0, bs.ivaPayable) + Math.max(0, bs.retentionsPayable);
    // Promedio mensual de egresos en efectivo de los últimos 3 meses cerrados
    const prev = Accounting.lastPeriods(3, Accounting.shiftPeriod(Accounting.currentPeriod(), -1));
    const avgOut = Math.round(Accounting.sum(prev, p => Accounting.sum(Accounting.entries(Accounting.monthRange(p)).filter(e => Accounting.isCash(e) && Accounting.flowOf(e) === 'salida' && e.source === 'manual'), e => Accounting.grossOf(e))) / 3);
    const projected = cash + collect - techDue - payrollDue - taxDue - avgOut;
    const R = AccUI.row;
    const upcoming = [
      ...techPending.map(p => ({ label: `Técnico: ${p.technicianName}`, sub: `${Utils.formatDateShort(p.periodStart)} – ${Utils.formatDateShort(p.periodEnd)}`, amount: p.net, route: 'tech-payments' })),
      ...drafts.map(r => ({ label: `Nómina ${Accounting.periodLabel(r.period)}`, sub: `${(r.employees || []).length} empleado(s) · borrador`, amount: (r.totals || {}).net, route: 'payroll' })),
      ...Accounting.settings().taxCalendar.filter(t => !t.done && t.dueDate && t.dueDate <= in30).map(t => ({ label: t.title, sub: `Vence ${Utils.relativeDayLabel(t.dueDate).toLowerCase()}`, amount: null, route: 'taxes' }))
    ];
    const aging = Accounting.aging();
    return `
      <div class="dash-grid dash-grid--three acc-mt">
        ${AccUI.card({ icon: 'landmark', title: 'Caja y cartera', body: `
          <div class="totals">${R('Saldo de caja y bancos', cash, { total: true })}</div>
          <div class="acc-mt">${aging.map(b => `<div class="totals__row"><span>${esc(b.label)} <small class="muted">(${b.count})</small></span><span>${AccUI.m(b.amount)}</span></div>`).join('')}
          ${R('Total cartera por cobrar', Accounting.sum(aging, b => b.amount), { total: true })}</div>` })}
        ${AccUI.card({ icon: 'calendar-clock', title: 'Pagos próximos', desc: 'Técnicos, nómina y obligaciones a 30 días', body: upcoming.length ? `<div class="mini-list">${upcoming.map(u => `
          <div class="mini" onclick="Nav.go(${AccUI.js(u.route)})"><div class="mini__main"><div class="mini__title truncate">${esc(u.label)}</div><div class="mini__sub truncate">${esc(u.sub)}</div></div>${u.amount !== null ? `<strong class="acc-num">${AccUI.m(u.amount)}</strong>` : UI.badge('Impuesto', 'amber')}</div>`).join('')}</div>`
          : UI.emptyState({ icon: 'check-circle-2', title: 'Sin pagos próximos', compact: true }) })}
        ${AccUI.card({ icon: 'line-chart', title: 'Proyección de liquidez a 30 días', desc: 'Estimación simple, no incluye ventas nuevas', body: `
          <div class="totals">
            ${R('Saldo actual de caja y bancos', cash)}
            ${R('(+) Cartera que vence en 30 días o vencida', collect)}
            ${R('(−) Pagos pendientes a técnicos', -techDue)}
            ${R('(−) Nóminas en borrador (neto)', -payrollDue)}
            ${R('(−) IVA y retenciones por pagar', -taxDue)}
            ${R('(−) Egresos promedio mensuales (3 meses)', -avgOut)}
            ${R('Saldo proyectado', projected, { total: true })}
          </div>
          ${projected < 0 ? `<div class="callout callout--amber acc-mt">${UI.icon('alert-triangle')}<div>La proyección es negativa: prioriza el cobro de cartera o reprograma pagos.</div></div>` : ''}` })}
      </div>`;
  },

  historyCard(currentPeriod) {
    const runs = PayrollRunModel.all();
    if (!runs.length) return '';
    return AccUI.card({ icon: 'history', title: 'Nóminas registradas', extraClass: 'acc-mt', body: `
      <div class="qe-table-wrap"><table class="qe-table acc-table acc-table--compact"><thead><tr><th>Período</th><th class="c">Empleados</th><th class="r">Neto</th><th class="r">Costo empresa</th><th>Estado</th><th></th></tr></thead><tbody>
      ${runs.map(r => `<tr class="${r.period === currentPeriod ? 'acc-row--active' : ''}"><td>${esc(Accounting.periodLabel(r.period))}</td><td class="c">${(r.employees || []).length}</td><td class="r">${AccUI.m((r.totals || {}).net)}</td><td class="r">${AccUI.m((r.totals || {}).employerCost)}</td>
        <td>${r.status === 'pagada' ? UI.badge('Pagada', 'green') : UI.badge('Borrador', 'gray')}</td>
        <td class="r">${AccUI.btn('Abrir', `Payroll.setPeriod(${AccUI.js(r.period)})`, { icon: 'folder-open' })}</td></tr>`).join('')}
      </tbody></table></div>` });
  },

  render(state, draft, lines, totals) {
    const root = document.getElementById('root-payroll');
    if (!root) return;
    root.innerHTML = `
      ${AccUI.pageHead({ eyebrow: 'Contabilidad', icon: 'wallet', title: 'Nómina y tesorería',
        desc: 'Liquidación de nómina mensual con deducciones, aportes y prestaciones sociales (parámetros editables en Sistema contable), y panel de liquidez.' })}
      <div class="toolbar">
        <div class="toolbar__group">
          <label class="field__label" for="accPrPeriod">Período de nómina</label>
          <input id="accPrPeriod" class="input input--sm acc-w-auto" type="month" value="${esc(state.period)}" onchange="Payroll.setPeriod(this.value)">
        </div>
      </div>
      ${AccUI.closedNote(state.period)}
      ${this.payrollCard(state, draft, lines, totals)}
      ${this.treasuryCard()}
      ${this.historyCard(state.period)}`;
    UI.refreshIcons();
  },

  payBody(draft) {
    return `
      <div class="totals acc-mb">${AccUI.row('Neto a pagar a empleados', (draft.totals || {}).net, { total: true })}</div>
      <div class="form-grid">
        <div class="field"><label for="accPrPayDate">Fecha de pago</label><input id="accPrPayDate" type="date" value="${esc(Utils.todayISO())}"></div>
        <div class="field"><label for="accPrPayMethod">Medio de pago</label><select id="accPrPayMethod">${AccUI.methodOptions('transferencia')}</select></div>
        <div class="field span-2"><label for="accPrPayBank">Cuenta bancaria de origen</label><select id="accPrPayBank">${AccUI.bankOptions()}</select></div>
      </div>
      <p class="field__hint acc-mt-sm">Se registran en el libro: salarios pagados (5105, con las deducciones como retenciones de nómina por pagar), aportes del empleador (5105, por pagar vía PILA) y provisión de prestaciones sociales (5105, por pagar).</p>`;
  }
};

// =====================================================================
// SISTEMA CONTABLE (configuración)
// =====================================================================
const AccSettingsView = {
  pctInput(id, value, label, digits = 3) {
    return `<div class="field"><label for="${id}">${esc(label)}</label><div class="acc-rate acc-rate--block"><input id="${id}" type="number" step="any" min="0" value="${esc(+((Number(value) || 0) * 100).toFixed(digits))}"><span>%</span></div></div>`;
  },

  moneyInput(id, value, label) {
    return `<div class="field"><label for="${id}">${esc(label)}</label><input id="${id}" type="text" inputmode="numeric" value="${esc(Utils.formatMoney(value))}" oninput="Forms.moneyInput(this)"></div>`;
  },

  bankRow(b = {}) {
    return `<div class="acc-inline-row acc-bank-row">
      <input type="text" class="input input--sm acc-bank-name" placeholder="Banco y tipo (p. ej. Bancolombia ahorros)" value="${esc(b.name || '')}">
      <input type="text" class="input input--sm acc-bank-number acc-w-220" placeholder="Número de cuenta" value="${esc(b.number || '')}">
      <button type="button" class="icon-btn icon-btn--sm icon-btn--danger" onclick="this.parentElement.remove(); AccSettings.markDirty()" data-tip="Quitar">${UI.icon('x')}</button>
    </div>`;
  },

  render(s) {
    const root = document.getElementById('root-accounting-settings');
    if (!root) return;
    const techs = UserModel.technicians({ includeInactive: true });
    const p = s.payroll;
    const sel = (v, cur) => v === cur ? 'selected' : '';
    const closed = [...s.closedPeriods].sort().reverse();
    root.innerHTML = `
      ${AccUI.pageHead({ eyebrow: 'Contabilidad', icon: 'settings-2', title: 'Sistema contable',
        desc: 'Datos de la empresa, numeración, tarifas, parámetros de nómina, políticas contables y cierre de períodos.',
        actions: AccUI.btn('Descartar cambios', 'AccSettings.discard()', { icon: 'rotate-ccw', sm: false }) + AccUI.btn('Guardar configuración', 'AccSettings.save(this)', { icon: 'save', variant: 'primary', sm: false }) })}
      <div id="accSettingsNotice"></div>
      <form id="accSettingsForm" onsubmit="event.preventDefault()" oninput="AccSettings.markDirty()" onchange="AccSettings.markDirty()">
        <div class="dash-grid dash-grid--even">
          ${AccUI.card({ icon: 'building', title: 'Empresa', body: `
            <div class="form-grid">
              <div class="field span-2"><label for="accSetCompany">Razón social</label><input id="accSetCompany" type="text" value="${esc(s.companyName)}"></div>
              <div class="field"><label for="accSetNit">NIT</label><input id="accSetNit" type="text" value="${esc(s.nit)}" placeholder="900.000.000-0"></div>
              <div class="field"><label for="accSetCity">Ciudad</label><input id="accSetCity" type="text" value="${esc(s.city)}"></div>
              <div class="field span-2"><label for="accSetAddress">Dirección</label><input id="accSetAddress" type="text" value="${esc(s.address)}"></div>
              <div class="field"><label for="accSetPhone">Teléfono</label><input id="accSetPhone" type="text" value="${esc(s.phone)}"></div>
              <div class="field"><label for="accSetEmail">Correo de facturación</label><input id="accSetEmail" type="email" value="${esc(s.email)}"></div>
              <div class="field"><label for="accSetRegime">Régimen de IVA</label><select id="accSetRegime">
                <option value="responsable_iva" ${sel('responsable_iva', s.regime)}>Responsable de IVA</option>
                <option value="no_responsable" ${sel('no_responsable', s.regime)}>No responsable de IVA</option></select></div>
              <div class="field"><label for="accSetNiif">Grupo NIIF</label><select id="accSetNiif">
                <option value="grupo2" ${sel('grupo2', s.niifGroup)}>Grupo 2 · NIIF para Pymes</option>
                <option value="grupo3" ${sel('grupo3', s.niifGroup)}>Grupo 3 · Microempresas</option></select></div>
              <div class="field"><label for="accSetFiscal">Inicio del año fiscal (MM-DD)</label><input id="accSetFiscal" type="text" value="${esc(s.fiscalYearStart)}" placeholder="01-01"></div>
            </div>` })}
          ${AccUI.card({ icon: 'receipt', title: 'Facturación y tarifas', body: `
            <div class="form-grid">
              <div class="field"><label for="accSetPrefix">Prefijo de factura</label><input id="accSetPrefix" type="text" maxlength="8" value="${esc(s.invoicePrefix)}"></div>
              <div class="field"><label for="accSetNext">Siguiente consecutivo</label><input id="accSetNext" type="number" min="1" step="1" value="${esc(s.nextInvoiceNumber)}"></div>
              <div class="field"><label for="accSetDueDays">Días de plazo por defecto</label><input id="accSetDueDays" type="number" min="0" step="1" value="${esc(s.invoiceDueDays)}"></div>
              ${this.pctInput('accSetIva', s.ivaRate, 'Tarifa de IVA')}
              ${this.pctInput('accSetRtf', s.retefuenteRate, 'Retención en la fuente (servicios)')}
              ${this.pctInput('accSetIca', s.reteicaRate, 'ReteICA / tarifa ICA', 4)}
            </div>
            <p class="field__hint acc-mt-sm">El consecutivo debe coincidir con la resolución de facturación de la DIAN y con el proveedor de factura electrónica.</p>` })}
        </div>
        <div class="dash-grid dash-grid--even">
          ${AccUI.card({ icon: 'hand-coins', title: 'Pagos a técnicos', body: `
            <div class="form-grid acc-mb">
              ${this.moneyInput('accSetTechRate', s.techRatePerVisit, 'Tarifa general por visita')}
              <div class="field"><label for="accSetTechAcc">Cuenta contable del pago</label><select id="accSetTechAcc">
                <option value="7205" ${sel('7205', s.techPaymentAccount)}>7205 · Mano de obra directa (costo del servicio)</option>
                <option value="5110" ${sel('5110', s.techPaymentAccount)}>5110 · Honorarios (gasto)</option></select></div>
            </div>
            ${techs.length ? `<div class="qe-table-wrap"><table class="qe-table acc-table acc-table--compact"><thead><tr><th>Técnico</th><th class="r" style="width:200px">Tarifa propia (vacío = general)</th></tr></thead><tbody>
              ${techs.map(t => `<tr><td>${esc(t.name)}${t.active ? '' : ' <span class="acc-sub">(inactivo)</span>'}</td><td><input type="text" inputmode="numeric" class="qe-input acc-r acc-tech-rate" data-uid="${esc(t.id)}" value="${Utils.parseMoney(s.techRates[t.id]) ? esc(Utils.formatMoney(s.techRates[t.id])) : ''}" placeholder="${esc(Utils.formatMoney(s.techRatePerVisit))}" oninput="Forms.moneyInput(this)"></td></tr>`).join('')}
            </tbody></table></div>` : '<p class="acc-sub">No hay técnicos registrados.</p>'}` })}
          ${AccUI.card({ icon: 'landmark', title: 'Bancos y saldo inicial', body: `
            <div class="form-grid acc-mb">
              ${this.moneyInput('accSetOpening', s.openingCash, 'Saldo inicial de caja y bancos')}
              <div class="field"><label for="accSetOpeningDate">Fecha del saldo inicial</label><input id="accSetOpeningDate" type="date" value="${esc(s.openingCashDate)}"></div>
            </div>
            <div class="field__label acc-mb-sm">Cuentas bancarias</div>
            <div id="accSetBanks">${(s.bankAccounts.length ? s.bankAccounts : [{}]).map(b => this.bankRow(b)).join('')}</div>
            ${AccUI.btn('Agregar cuenta', 'AccSettings.addBank()', { icon: 'plus' })}` })}
        </div>
        ${AccUI.card({ icon: 'wallet', title: 'Parámetros de nómina', extraClass: 'acc-mb', desc: 'Valores legales del año en curso. Verifica el decreto de salario mínimo y auxilio de transporte vigente.', body: `
          <div class="form-grid form-grid--3">
            ${this.moneyInput('accSetMinWage', p.minWage, 'Salario mínimo (SMMLV)')}
            ${this.moneyInput('accSetTransport', p.transportAid, 'Auxilio de transporte')}
            ${this.pctInput('accSetArl', p.arlRate, 'ARL (riesgo)', 3)}
            ${this.pctInput('accSetHealthEmp', p.healthEmployee, 'Salud empleado')}
            ${this.pctInput('accSetPensionEmp', p.pensionEmployee, 'Pensión empleado')}
            ${this.pctInput('accSetHealthEr', p.healthEmployer, 'Salud empleador')}
            ${this.pctInput('accSetPensionEr', p.pensionEmployer, 'Pensión empleador')}
            ${this.pctInput('accSetCcf', p.ccfRate, 'Caja de compensación')}
            ${this.pctInput('accSetIcbf', p.icbfRate, 'ICBF')}
            ${this.pctInput('accSetSena', p.senaRate, 'SENA')}
            <div class="field span-2"><label class="check acc-mt"><input type="checkbox" id="accSetExonerated" ${p.exonerated ? 'checked' : ''}><span>Exonerado de salud empleador, SENA e ICBF para salarios menores a 10 SMMLV (Art. 114-1 E.T.)</span></label></div>
          </div>` })}
        <div class="dash-grid dash-grid--even">
          ${AccUI.card({ icon: 'scroll-text', title: 'Políticas contables', body: `<div class="field"><textarea id="accSetPolicies" rows="9" placeholder="Bases de medición, reconocimiento de ingresos, depreciación, cartera, provisiones…">${esc(s.policies)}</textarea></div>` })}
          ${AccUI.card({ icon: 'shield-check', title: 'Control interno', body: `<div class="field"><textarea id="accSetControl" rows="9" placeholder="Autorizaciones, segregación de funciones, conciliaciones, soportes, custodia…">${esc(s.internalControl)}</textarea></div>` })}
        </div>
      </form>
      ${AccUI.card({ icon: 'lock', title: 'Cierre de períodos', desc: 'Un período cerrado no admite movimientos nuevos ni cambios con fecha en ese mes.', body: `
        <div class="acc-inline-row acc-mb">
          <input id="accSetClosePeriod" class="input input--sm acc-w-auto" type="month" value="${esc(Accounting.shiftPeriod(Accounting.currentPeriod(), -1))}">
          ${AccUI.btn('Cerrar período', 'AccSettings.closePeriod()', { icon: 'lock', variant: 'primary' })}
        </div>
        ${closed.length ? `<div class="acc-chips">${closed.map(c => `<div class="acc-chip"><span>${UI.icon('lock', 'class="acc-ico-sm"')} ${esc(Accounting.periodLabel(c))}</span><button class="acc-link" onclick="AccSettings.reopenPeriod(${AccUI.js(c)})">Reabrir</button></div>`).join('')}</div>` : '<p class="acc-sub">No hay períodos cerrados.</p>'}` })}`;
    UI.refreshIcons();
  }
};
