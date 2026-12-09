/**
 * MODELOS · MÓDULO CONTABLE (rol "contador")
 * Colecciones en Firestore (sin copia en localStorage: local:false):
 *  - InvoiceModel      'invoices'      → pre-facturas / cuentas de cobro y su cartera
 *  - TechPaymentModel  'tech_payments' → liquidaciones de pagos a técnicos por visitas
 *  - LedgerModel       'ledger'        → movimientos contables (libro diario simplificado)
 *  - PayrollRunModel   'payroll_runs'  → nómina por período
 * Configuración: documento settings/accounting (Settings.get/save), con valores por defecto.
 *
 * "Accounting" reúne los cálculos puros (sin tocar el DOM): totales de factura,
 * cartera, caja, IVA, estados financieros y liquidación de nómina.
 *
 * Convención del libro (partida simple con contrapartida implícita):
 *  - flow 'entrada' (ingreso/venta) o 'salida' (gasto/compra/nómina/impuesto); 'banco' elige el sentido.
 *  - amount = base sin IVA; iva = IVA del movimiento; retention = retención practicada.
 *  - Valor total del movimiento = amount + iva − retention.
 *  - paymentMethod efectivo → 1105 Caja, banco → 1110 Bancos, credito → cartera / cuentas por pagar.
 */
const InvoiceModel = new Collection({
  name: 'invoices',
  cloud: 'invoices',
  storageKey: AppConfig.storagePrefix + 'invoices',
  seed: [],
  seedWhenEmpty: false,
  local: false,
  sort: Collection.newestFirst
});

const TechPaymentModel = new Collection({
  name: 'techPayments',
  cloud: 'tech_payments',
  storageKey: AppConfig.storagePrefix + 'tech_payments',
  seed: [],
  seedWhenEmpty: false,
  local: false,
  sort: Collection.newestFirst
});

const LedgerModel = new Collection({
  name: 'ledger',
  cloud: 'ledger',
  storageKey: AppConfig.storagePrefix + 'ledger',
  seed: [],
  seedWhenEmpty: false,
  local: false,
  // Más recientes primero por fecha contable y luego por creación
  sort: (a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
});

const PayrollRunModel = new Collection({
  name: 'payrollRuns',
  cloud: 'payroll_runs',
  storageKey: AppConfig.storagePrefix + 'payroll_runs',
  seed: [],
  seedWhenEmpty: false,
  local: false,
  sort: (a, b) => String(b.period || '').localeCompare(String(a.period || ''))
});

Object.assign(InvoiceModel, {
  forClient(clientId) {
    return this.filter(i => i.clientId === clientId && i.status !== 'anulada');
  },
  // Órdenes de servicio ya incluidas en alguna factura vigente
  billedWorkOrderIds() {
    const set = new Set();
    this.items.filter(i => i.status !== 'anulada').forEach(i => (i.workOrderIds || []).forEach(id => set.add(id)));
    return set;
  }
});

Object.assign(TechPaymentModel, {
  // Órdenes de servicio ya incluidas en alguna liquidación
  paidWorkOrderIds() {
    const set = new Set();
    this.items.forEach(p => (p.workOrderIds || []).forEach(id => set.add(id)));
    return set;
  },
  pending() {
    return this.filter(p => p.status === 'pendiente');
  }
});

Object.assign(PayrollRunModel, {
  forPeriod(period) {
    return this.find(r => r.period === period);
  }
});

/**
 * SERVICIO CONTABLE · cálculos puros
 */
const Accounting = (() => {
  // ---------------- Catálogo PUC simplificado (Decreto 2650 de 1993, uso de referencia) ----------------
  const PUC = [
    { code: '1105', name: 'Caja' },
    { code: '1110', name: 'Bancos' },
    { code: '1305', name: 'Clientes' },
    { code: '1330', name: 'Anticipos y avances' },
    { code: '1355', name: 'Anticipo de impuestos y contribuciones' },
    { code: '1435', name: 'Inventarios (mercancías e insumos)' },
    { code: '1524', name: 'Equipo de oficina' },
    { code: '1528', name: 'Equipo de computación y comunicación' },
    { code: '1540', name: 'Flota y equipo de transporte' },
    { code: '2105', name: 'Obligaciones financieras (bancos nacionales)' },
    { code: '2205', name: 'Proveedores nacionales' },
    { code: '2335', name: 'Costos y gastos por pagar' },
    { code: '2365', name: 'Retención en la fuente' },
    { code: '2367', name: 'Impuesto a las ventas retenido' },
    { code: '2368', name: 'Impuesto de industria y comercio retenido' },
    { code: '2370', name: 'Retenciones y aportes de nómina' },
    { code: '2408', name: 'Impuesto sobre las ventas por pagar (IVA)' },
    { code: '2505', name: 'Salarios por pagar' },
    { code: '2510', name: 'Cesantías consolidadas' },
    { code: '2515', name: 'Intereses sobre cesantías' },
    { code: '2520', name: 'Prima de servicios' },
    { code: '2525', name: 'Vacaciones consolidadas' },
    { code: '3105', name: 'Capital suscrito y pagado' },
    { code: '3605', name: 'Utilidad del ejercicio' },
    { code: '4135', name: 'Comercio al por mayor y menor / servicios' },
    { code: '4155', name: 'Actividades empresariales de consultoría' },
    { code: '4210', name: 'Ingresos financieros' },
    { code: '4250', name: 'Recuperaciones' },
    { code: '5105', name: 'Gastos de personal' },
    { code: '5110', name: 'Honorarios' },
    { code: '5115', name: 'Impuestos' },
    { code: '5120', name: 'Arrendamientos' },
    { code: '5130', name: 'Seguros' },
    { code: '5135', name: 'Servicios' },
    { code: '5145', name: 'Mantenimiento y reparaciones' },
    { code: '5155', name: 'Gastos de viaje' },
    { code: '5160', name: 'Depreciaciones' },
    { code: '5195', name: 'Diversos' },
    { code: '5305', name: 'Gastos financieros' },
    { code: '5405', name: 'Impuesto de renta y complementarios' },
    { code: '6135', name: 'Costo de ventas (comercio)' },
    { code: '7205', name: 'Mano de obra directa (técnicos)' },
    { code: '7305', name: 'Costos indirectos (insumos y químicos)' }
  ];

  const CLASS_NAMES = { 1: 'Activo', 2: 'Pasivo', 3: 'Patrimonio', 4: 'Ingresos', 5: 'Gastos', 6: 'Costos de ventas', 7: 'Costos de producción u operación' };

  const TYPES = {
    ingreso: { label: 'Ingreso', badge: 'green', flow: 'entrada' },
    venta: { label: 'Venta', badge: 'green', flow: 'entrada' },
    gasto: { label: 'Gasto', badge: 'red', flow: 'salida' },
    compra: { label: 'Compra', badge: 'amber', flow: 'salida' },
    banco: { label: 'Banco', badge: 'blue', flow: 'entrada' },
    nomina: { label: 'Nómina', badge: 'purple', flow: 'salida' },
    impuesto: { label: 'Impuesto', badge: 'gray', flow: 'salida' }
  };

  const PAYMENT_METHODS = { efectivo: 'Efectivo', banco: 'Banco', credito: 'Crédito' };

  const INVOICE_STATUS = {
    borrador: { label: 'Borrador', badge: 'gray' },
    emitida: { label: 'Emitida', badge: 'blue' },
    vencida: { label: 'Vencida', badge: 'red' },
    pagada: { label: 'Pagada', badge: 'green' },
    anulada: { label: 'Anulada', badge: 'gray' }
  };

  // Cuentas de impuestos por pagar y de obligaciones laborales
  const TAX_PAYABLE = ['2365', '2367', '2368'];
  const LABOR_PREFIXES = ['25', '2370', '2380', '2610'];

  // ---------------- Configuración (settings/accounting) ----------------
  const DEFAULT_SETTINGS = {
    companyName: AppConfig.company.name,
    nit: '',
    address: '',
    city: 'Barranquilla',
    phone: AppConfig.company.phone,
    email: AppConfig.company.email,
    regime: 'responsable_iva',
    niifGroup: 'grupo2',
    fiscalYearStart: '01-01',
    invoicePrefix: 'FV',
    nextInvoiceNumber: 1,
    invoiceDueDays: 30,
    ivaRate: 0.19,
    retefuenteRate: 0.04,
    reteicaRate: 0.00966,
    techRatePerVisit: 60000,
    techRates: {},
    techPaymentAccount: '7205',
    bankAccounts: [],
    openingCash: 0,
    openingCashDate: '',
    policies: '',
    internalControl: '',
    closedPeriods: [],
    taxCalendar: [],
    payroll: {
      minWage: 1423500,
      transportAid: 200000,
      arlRate: 0.00522,
      ccfRate: 0.04,
      icbfRate: 0.03,
      senaRate: 0.02,
      healthEmployer: 0.085,
      pensionEmployer: 0.12,
      healthEmployee: 0.04,
      pensionEmployee: 0.04,
      exonerated: false
    }
  };

  // Configuración vigente = valores por defecto + documento guardado
  function settings() {
    const saved = Settings.get('accounting') || {};
    const out = { ...Utils.clone(DEFAULT_SETTINGS), ...saved };
    out.payroll = { ...DEFAULT_SETTINGS.payroll, ...(saved.payroll || {}) };
    out.techRates = { ...(saved.techRates || {}) };
    ['bankAccounts', 'closedPeriods', 'taxCalendar'].forEach(k => { if (!Array.isArray(out[k])) out[k] = []; });
    out.nextInvoiceNumber = Math.max(1, parseInt(out.nextInvoiceNumber, 10) || 1);
    return out;
  }

  // ---------------- Cuentas ----------------
  function accountName(code) {
    const a = PUC.find(x => x.code === String(code));
    return a ? a.name : '';
  }
  function classOf(code) { return String(code || '').charAt(0); }
  function startsWithAny(code, prefixes) { return prefixes.some(p => String(code || '').startsWith(p)); }

  // ---------------- Fechas y períodos ----------------
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  function currentPeriod() { return Utils.todayISO().slice(0, 7); }
  function periodOf(iso) { return String(iso || '').slice(0, 7); }

  function lastDayOf(period) {
    const [y, m] = period.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }

  // { start, end } en ISO de un mes 'YYYY-MM'
  function monthRange(period) {
    return { start: `${period}-01`, end: `${period}-${String(lastDayOf(period)).padStart(2, '0')}` };
  }

  function yearRange(year) {
    return { start: `${year}-01-01`, end: `${year}-12-31` };
  }

  function periodLabel(period) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(period || ''));
    if (!m) return String(period || '');
    return `${Utils.capitalize(MONTHS[Number(m[2]) - 1])} ${m[1]}`;
  }

  function shiftPeriod(period, delta) {
    const [y, m] = period.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function lastPeriods(n, from = currentPeriod()) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) out.push(shiftPeriod(from, -i));
    return out;
  }

  // Bimestre de IVA (1 = ene-feb … 6 = nov-dic)
  function bimesterOf(iso) {
    const d = Utils.parseISODate(iso) || new Date();
    return { year: d.getFullYear(), n: Math.floor(d.getMonth() / 2) + 1 };
  }

  function bimesterRange(year, n) {
    const m1 = (n - 1) * 2 + 1;
    const p1 = `${year}-${String(m1).padStart(2, '0')}`;
    const p2 = `${year}-${String(m1 + 1).padStart(2, '0')}`;
    return { start: monthRange(p1).start, end: monthRange(p2).end, periods: [p1, p2], label: `${Utils.capitalize(MONTHS[m1 - 1])}–${MONTHS[m1]} ${year}` };
  }

  function inRange(iso, range) {
    const d = String(iso || '').slice(0, 10);
    return !!d && (!range.start || d >= range.start) && (!range.end || d <= range.end);
  }

  function addDays(iso, days) {
    const d = Utils.parseISODate(iso) || new Date();
    d.setDate(d.getDate() + days);
    return Utils.toISODate(d);
  }

  function isClosed(isoOrPeriod) {
    return settings().closedPeriods.includes(periodOf(isoOrPeriod));
  }

  // ---------------- Dinero ----------------
  function round(n) { return Math.round(Number(n) || 0); }
  function pct(rate) { return `${(Number(rate || 0) * 100).toLocaleString('es-CO', { maximumFractionDigits: 3 })} %`; }
  function sum(list, fn) { return list.reduce((s, x) => s + (Number(fn(x)) || 0), 0); }

  // ---------------- Facturación ----------------
  /**
   * Totales de una factura.
   * @param {Array} items [{desc, qty, unitPrice}]
   * @param {object} o { includeIva, ivaRate, applyRetefuente, retefuenteRate, applyReteica, reteicaRate }
   */
  function invoiceTotals(items, o) {
    const subtotal = round(sum(items || [], i => (Number(i.qty) || 0) * Utils.parseMoney(i.unitPrice)));
    const ivaRate = o.includeIva ? Number(o.ivaRate) || 0 : 0;
    const retefuenteRate = o.applyRetefuente ? Number(o.retefuenteRate) || 0 : 0;
    const reteicaRate = o.applyReteica ? Number(o.reteicaRate) || 0 : 0;
    const iva = round(subtotal * ivaRate);
    const retefuente = round(subtotal * retefuenteRate);
    const reteica = round(subtotal * reteicaRate);
    const total = subtotal + iva;
    return { subtotal, ivaRate, iva, retefuenteRate, retefuente, reteicaRate, reteica, total, netReceivable: total - retefuente - reteica };
  }

  function paidUntil(inv, end) {
    return sum((inv.payments || []).filter(p => !end || String(p.date || '') <= end), p => p.amount);
  }

  function balanceOf(inv, end) {
    if (!inv || inv.status === 'borrador' || inv.status === 'anulada') return 0;
    if (end && String(inv.issueDate || '') > end) return 0;
    return Math.max(0, round(inv.netReceivable) - paidUntil(inv, end));
  }

  function isOverdue(inv) {
    return inv.status === 'emitida' && balanceOf(inv) > 0 && !!inv.dueDate && inv.dueDate < Utils.todayISO();
  }

  function displayStatus(inv) {
    return isOverdue(inv) ? 'vencida' : inv.status;
  }

  function nextInvoiceNumber() {
    const s = settings();
    const prefix = s.invoicePrefix || 'FV';
    const used = InvoiceModel.all()
      .map(i => String(i.number || ''))
      .filter(n => n.startsWith(prefix + '-'))
      .map(n => parseInt(n.slice(prefix.length + 1), 10) || 0);
    const n = Math.max(s.nextInvoiceNumber, used.length ? Math.max(...used) + 1 : 1);
    return { n, number: `${prefix}-${String(n).padStart(4, '0')}` };
  }

  // Cartera vigente (facturas emitidas con saldo)
  function receivables(end) {
    return InvoiceModel.filter(i => balanceOf(i, end) > 0);
  }

  // Antigüedad de cartera por días desde la fecha de emisión
  function aging(today = Utils.todayISO()) {
    const buckets = [
      { id: 'b30', label: '0 – 30 días', amount: 0, count: 0 },
      { id: 'b60', label: '31 – 60 días', amount: 0, count: 0 },
      { id: 'b90', label: '61 – 90 días', amount: 0, count: 0 },
      { id: 'b90p', label: 'Más de 90 días', amount: 0, count: 0 }
    ];
    const t = Utils.parseISODate(today);
    receivables().forEach(inv => {
      const d = Utils.parseISODate(inv.issueDate) || t;
      const days = Math.max(0, Math.round((t - d) / 86400000));
      const b = days <= 30 ? buckets[0] : days <= 60 ? buckets[1] : days <= 90 ? buckets[2] : buckets[3];
      b.amount += balanceOf(inv);
      b.count++;
    });
    return buckets;
  }

  function overdueTotal() {
    return sum(InvoiceModel.filter(isOverdue), i => balanceOf(i));
  }

  // ---------------- Libro: semántica de cada movimiento ----------------
  function flowOf(e) {
    if (e.flow === 'entrada' || e.flow === 'salida') return e.flow;
    return (TYPES[e.type] || TYPES.gasto).flow;
  }
  function signOf(e) { return flowOf(e) === 'entrada' ? 1 : -1; }
  function grossOf(e) { return round(e.amount) + round(e.iva) - round(e.retention); }
  function isCash(e) { return e.paymentMethod === 'efectivo' || e.paymentMethod === 'banco'; }
  function cashEffect(e) { return isCash(e) ? signOf(e) * grossOf(e) : 0; }

  function entries(range) {
    return range ? LedgerModel.filter(e => inRange(e.date, range)) : LedgerModel.all();
  }

  // Ingresos (clase 4, neto de anulaciones) y egresos de resultados (clases 5, 6, 7)
  function revenueOf(list) {
    return sum(list.filter(e => classOf(e.account) === '4'), e => signOf(e) * round(e.amount));
  }
  function expenseOf(list) {
    return sum(list.filter(e => ['5', '6', '7'].includes(classOf(e.account))), e => -signOf(e) * round(e.amount));
  }

  function cashBalance(end) {
    const s = settings();
    const list = LedgerModel.filter(e => !end || String(e.date || '') <= end);
    return round(s.openingCash) + sum(list, cashEffect);
  }

  // IVA generado (ventas) y descontable (compras/gastos con IVA)
  function ivaGenerated(list) {
    return sum(list.filter(e => classOf(e.account) === '4'), e => signOf(e) * round(e.iva));
  }
  function ivaDeductible(list) {
    return sum(list.filter(e => classOf(e.account) !== '4' && e.type !== 'impuesto'), e => -signOf(e) * round(e.iva));
  }

  // Retenciones que practicamos a terceros (por pagar a la DIAN / municipio); excluye nómina
  function retentionsWithheld(list) {
    return sum(list.filter(e => classOf(e.account) !== '4' && e.source !== 'payroll'), e => -signOf(e) * round(e.retention));
  }
  // Retenciones que nos practicaron los clientes (anticipo de impuestos)
  function retentionsSuffered(list) {
    return sum(list.filter(e => classOf(e.account) === '4'), e => signOf(e) * round(e.retention));
  }

  function taxPayments(list, accounts) {
    return sum(list.filter(e => e.type === 'impuesto' && startsWithAny(e.account, accounts)), e => -signOf(e) * round(e.amount));
  }

  function monthlySeries(periods) {
    return periods.map(p => {
      const list = entries(monthRange(p));
      return { period: p, income: revenueOf(list), expense: expenseOf(list) };
    });
  }

  // ---------------- Estados financieros ----------------
  function incomeStatement(range) {
    const list = entries(range);
    const by = (filter) => list.filter(e => filter(String(e.account || '')));
    const operatingIncome = sum(by(a => a.startsWith('41')), e => signOf(e) * round(e.amount));
    const otherIncome = sum(by(a => a.startsWith('4') && !a.startsWith('41')), e => signOf(e) * round(e.amount));
    const costs = sum(by(a => a.startsWith('6') || a.startsWith('7')), e => -signOf(e) * round(e.amount));
    const opex = sum(by(a => a.startsWith('51') || a.startsWith('52')), e => -signOf(e) * round(e.amount));
    const otherExpense = sum(by(a => a.startsWith('53')), e => -signOf(e) * round(e.amount));
    const incomeTax = sum(by(a => a.startsWith('54')), e => -signOf(e) * round(e.amount));
    const grossProfit = operatingIncome - costs;
    const operatingProfit = grossProfit - opex;
    const preTax = operatingProfit + otherIncome - otherExpense;
    return { operatingIncome, costs, grossProfit, opex, operatingProfit, otherIncome, otherExpense, preTax, incomeTax, netProfit: preTax - incomeTax, detail: accountTotals(list.filter(e => ['4', '5', '6', '7'].includes(classOf(e.account)))) };
  }

  // Totales por cuenta (base) con el signo natural de la cuenta
  function accountTotals(list) {
    const map = {};
    list.forEach(e => {
      const code = String(e.account || '—');
      if (!map[code]) map[code] = { code, name: e.accountName || accountName(code), count: 0, inflow: 0, outflow: 0, iva: 0, retention: 0 };
      const r = map[code];
      r.count++;
      if (flowOf(e) === 'entrada') r.inflow += round(e.amount); else r.outflow += round(e.amount);
      r.iva += round(e.iva);
      r.retention += round(e.retention);
    });
    return Object.values(map).map(r => ({ ...r, net: r.inflow - r.outflow })).sort((a, b) => a.code.localeCompare(b.code));
  }

  function balanceSheet(end) {
    const s = settings();
    const list = LedgerModel.filter(e => String(e.date || '') <= end);
    const manual = list.filter(e => e.source !== 'invoice');

    // ---- Activo ----
    const cash = cashBalance(end);
    const invoiceReceivables = sum(InvoiceModel.all(), i => balanceOf(i, end));
    const otherReceivables = Math.max(0,
      sum(manual.filter(e => classOf(e.account) === '4' && e.paymentMethod === 'credito'), e => signOf(e) * grossOf(e)) -
      sum(list.filter(e => String(e.account).startsWith('1305') && isCash(e)), e => signOf(e) * grossOf(e)));
    const taxAdvances = retentionsSuffered(list) + sum(list.filter(e => String(e.account).startsWith('1355')), e => -signOf(e) * round(e.amount));
    const otherAssets = sum(list.filter(e => classOf(e.account) === '1' && !startsWithAny(e.account, ['11', '1305', '1355'])), e => -signOf(e) * round(e.amount));
    const assets = cash + invoiceReceivables + otherReceivables + taxAdvances + otherAssets;

    // ---- Pasivo ----
    const ivaPayable = ivaGenerated(list) - ivaDeductible(list) - taxPayments(list, ['2408']);
    const retentionsPayable = retentionsWithheld(list) - taxPayments(list, TAX_PAYABLE);
    const payrollCredit = sum(list.filter(e => e.source === 'payroll' && e.paymentMethod === 'credito'), e => -signOf(e) * grossOf(e));
    const payrollWithheld = sum(list.filter(e => e.source === 'payroll'), e => -signOf(e) * round(e.retention));
    const payrollPaid = sum(list.filter(e => startsWithAny(e.account, LABOR_PREFIXES)), e => -signOf(e) * round(e.amount));
    const draftPayroll = sum(PayrollRunModel.filter(r => r.status === 'borrador' && String(r.period || '') <= periodOf(end)), r => (r.totals || {}).net);
    const laborPayable = payrollCredit + payrollWithheld - payrollPaid + draftPayroll;
    const techPending = sum(TechPaymentModel.filter(p => p.status === 'pendiente' && String(p.periodEnd || '') <= end), p => p.net);
    const supplierPayable = sum(list.filter(e => e.paymentMethod === 'credito' && e.source !== 'payroll' && classOf(e.account) !== '4' && flowOf(e) === 'salida' && classOf(e.account) !== '2'), e => grossOf(e)) +
      sum(list.filter(e => classOf(e.account) === '2' && !startsWithAny(e.account, ['2408', ...TAX_PAYABLE, ...LABOR_PREFIXES])), e => signOf(e) * round(e.amount));
    const liabilities = ivaPayable + retentionsPayable + laborPayable + techPending + supplierPayable;

    const fyStart = `${end.slice(0, 4)}-${s.fiscalYearStart && /^\d{2}-\d{2}$/.test(s.fiscalYearStart) ? s.fiscalYearStart : '01-01'}`;
    const profit = incomeStatement({ start: fyStart, end }).netProfit;
    const equity = assets - liabilities;
    return {
      end, cash, invoiceReceivables, otherReceivables, taxAdvances, otherAssets, assets,
      ivaPayable, retentionsPayable, laborPayable, draftPayroll, techPending, supplierPayable, liabilities,
      equity, profit, retainedAndCapital: equity - profit
    };
  }

  // Flujo de efectivo (método directo) por actividad
  function activityOf(e) {
    const a = String(e.account || '');
    if (startsWithAny(a, ['12', '15', '16', '17', '18'])) return 'inversion';
    if (startsWithAny(a, ['21', '3'])) return 'financiacion';
    return 'operacion';
  }

  function cashFlow(range) {
    const before = range.start ? cashBalance(addDays(range.start, -1)) : round(settings().openingCash);
    const list = entries(range).filter(isCash);
    const groups = { operacion: { in: 0, out: 0 }, inversion: { in: 0, out: 0 }, financiacion: { in: 0, out: 0 } };
    const opDetail = { cobros: 0, otrosIngresos: 0, proveedores: 0, personal: 0, impuestos: 0 };
    list.forEach(e => {
      const v = cashEffect(e);
      const g = groups[activityOf(e)];
      if (v >= 0) g.in += v; else g.out += -v;
      if (activityOf(e) !== 'operacion') return;
      if (v >= 0) {
        if (e.source === 'invoice' || String(e.account).startsWith('1305') || String(e.account).startsWith('41')) opDetail.cobros += v;
        else opDetail.otrosIngresos += v;
      } else if (e.type === 'nomina' || e.source === 'payroll' || e.source === 'tech-payment') opDetail.personal += -v;
      else if (e.type === 'impuesto') opDetail.impuestos += -v;
      else opDetail.proveedores += -v;
    });
    const net = k => groups[k].in - groups[k].out;
    const change = net('operacion') + net('inversion') + net('financiacion');
    return { start: before, groups, opDetail, net: { operacion: net('operacion'), inversion: net('inversion'), financiacion: net('financiacion') }, change, end: before + change };
  }

  // ---------------- Pagos a técnicos ----------------
  function rateFor(uid) {
    const s = settings();
    const r = Utils.parseMoney(s.techRates[uid]);
    return r > 0 ? r : Utils.parseMoney(s.techRatePerVisit);
  }

  function woDate(wo) {
    return String(wo.completedAt || wo.date || '').slice(0, 10);
  }

  // Visitas completadas en el rango que aún no están en ninguna liquidación
  function unpaidWorkOrders(range) {
    const paid = TechPaymentModel.paidWorkOrderIds();
    return WorkOrderModel.filter(w => w.status === 'completada' && w.technicianId && !paid.has(w.id) && inRange(woDate(w), range));
  }

  function techPaymentTotals(visits, rate, deductions) {
    const gross = round(visits * Utils.parseMoney(rate));
    const ded = sum(deductions || [], d => Utils.parseMoney(d.amount));
    return { gross, deductionsTotal: ded, net: gross - ded };
  }

  function isRetentionConcept(concept) {
    return /rete|retenc/i.test(Utils.normalize(concept));
  }

  // ---------------- Trabajos por facturar ----------------
  // Cliente activo o finalizado por id → { entity, type }
  function findClient(id) {
    if (!id) return null;
    const c = ClientModel.get(id);
    if (c) return { entity: c, type: 'client' };
    const f = FinishedClientModel.get(id);
    return f ? { entity: f, type: 'finished-client' } : null;
  }

  // Valor de referencia de un cliente (total de la cotización o valor contratado)
  function clientEstimate(entity) {
    if (!entity) return 0;
    const t = entity.quoteData && entity.quoteData.totals;
    return t && Utils.parseMoney(t.total) ? Utils.parseMoney(t.total) : Utils.parseMoney(entity.contractedValue);
  }

  /**
   * Órdenes completadas sin factura (agrupadas por cliente) + clientes "por facturar" sin factura.
   * @returns {Array<{key, clientId, company, workOrders, flagged, ref, estimate, since}>}
   */
  function pendingBilling() {
    const billed = InvoiceModel.billedWorkOrderIds();
    const groups = {};
    WorkOrderModel.filter(w => w.status === 'completada' && !billed.has(w.id)).forEach(w => {
      const cid = w.clientId || (w.entityType === 'client' ? w.entityId : '');
      const key = cid || 'wo:' + w.id;
      if (!groups[key]) groups[key] = { key, clientId: cid, company: w.company || 'Cliente sin nombre', workOrders: [], flagged: false };
      groups[key].workOrders.push(w);
    });
    ClientModel.filter(c => c.operationalStatus === 'por_facturar' && InvoiceModel.forClient(c.id).length === 0).forEach(c => {
      if (!groups[c.id]) groups[c.id] = { key: c.id, clientId: c.id, company: c.company, workOrders: [], flagged: true };
      else groups[c.id].flagged = true;
    });
    return Object.values(groups).map(g => {
      const ref = findClient(g.clientId);
      const dates = g.workOrders.map(woDate).filter(Boolean).sort();
      return { ...g, company: ref ? ref.entity.company : g.company, ref, estimate: ref ? clientEstimate(ref.entity) : 0, since: dates[0] || '' };
    }).sort((a, b) => String(a.since || '9999').localeCompare(String(b.since || '9999')));
  }

  // ---------------- Nómina (Colombia, mensual) ----------------
  function payrollLine(emp, p) {
    const salary = Utils.parseMoney(emp.salary);
    const days = Math.min(30, Math.max(0, parseInt(emp.daysWorked, 10) || 0));
    const minWage = Utils.parseMoney(p.minWage);
    const earned = round(salary * days / 30);
    const transportAid = salary <= 2 * minWage ? round(Utils.parseMoney(p.transportAid) * days / 30) : 0;
    const ibc = earned;
    const health = round(ibc * p.healthEmployee);
    const pension = round(ibc * p.pensionEmployee);
    const solidarityFund = salary >= 4 * minWage ? round(ibc * 0.01) : 0;
    const otherDeductions = Utils.parseMoney(emp.otherDeductions);
    const devengado = earned + transportAid;
    const deductions = health + pension + solidarityFund + otherDeductions;
    // Exoneración Art. 114-1 E.T.: sin salud empleador, SENA ni ICBF para salarios < 10 SMMLV
    const exempt = !!p.exonerated && salary < 10 * minWage;
    const employerHealth = exempt ? 0 : round(ibc * p.healthEmployer);
    const employerPension = round(ibc * p.pensionEmployer);
    const arl = round(ibc * p.arlRate);
    const ccf = round(ibc * p.ccfRate);
    const icbf = exempt ? 0 : round(ibc * p.icbfRate);
    const sena = exempt ? 0 : round(ibc * p.senaRate);
    const prestBase = earned + transportAid;
    const cesantias = round(prestBase * 0.0833);
    const interesesCesantias = round(cesantias * 0.12 / 12);
    const prima = round(prestBase * 0.0833);
    const vacaciones = round(earned * 0.0417);
    const contributions = employerHealth + employerPension + arl + ccf + icbf + sena;
    const benefits = cesantias + interesesCesantias + prima + vacaciones;
    return {
      name: emp.name || '', document: emp.document || '', position: emp.position || '',
      salary, daysWorked: days, earned, transportAid, devengado,
      health, pension, solidarityFund, otherDeductions, deductions, net: devengado - deductions,
      employerHealth, employerPension, arl, ccf, icbf, sena, contributions,
      cesantias, interesesCesantias, prima, vacaciones, benefits,
      employerCost: devengado + contributions + benefits
    };
  }

  const PAYROLL_SUM_FIELDS = ['earned', 'transportAid', 'devengado', 'health', 'pension', 'solidarityFund', 'otherDeductions', 'deductions', 'net',
    'employerHealth', 'employerPension', 'arl', 'ccf', 'icbf', 'sena', 'contributions', 'cesantias', 'interesesCesantias', 'prima', 'vacaciones', 'benefits', 'employerCost'];

  function payrollTotals(lines) {
    const t = { employees: lines.length };
    PAYROLL_SUM_FIELDS.forEach(f => { t[f] = sum(lines, l => l[f]); });
    return t;
  }

  return {
    PUC, CLASS_NAMES, TYPES, PAYMENT_METHODS, INVOICE_STATUS, DEFAULT_SETTINGS,
    settings, accountName, classOf,
    currentPeriod, periodOf, monthRange, yearRange, periodLabel, shiftPeriod, lastPeriods, bimesterOf, bimesterRange, inRange, addDays, isClosed,
    round, pct, sum,
    invoiceTotals, balanceOf, paidUntil, isOverdue, displayStatus, nextInvoiceNumber, receivables, aging, overdueTotal,
    flowOf, signOf, grossOf, isCash, cashEffect, entries, revenueOf, expenseOf, cashBalance,
    ivaGenerated, ivaDeductible, retentionsWithheld, retentionsSuffered, taxPayments, monthlySeries,
    incomeStatement, accountTotals, balanceSheet, cashFlow,
    rateFor, woDate, unpaidWorkOrders, techPaymentTotals, isRetentionConcept,
    findClient, clientEstimate, pendingBilling,
    payrollLine, payrollTotals
  };
})();
