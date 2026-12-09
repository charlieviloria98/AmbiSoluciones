/**
 * CONTROLADORES · MÓDULO CONTABLE (rol "contador")
 * Un controlador por ruta, cada uno con init() que registra su vista en Nav:
 *  FinanceDash (accounting) · Billing (billing) · TechPay (tech-payments) · Ledger (ledger)
 *  Statements (statements) · Taxes (taxes) · Payroll (payroll) · AccSettings (accounting-settings)
 * Las acciones se invocan con onclick en línea desde las vistas de accounting.view.js.
 */

// ---------------- Ayudas compartidas ----------------
const AccCtl = {
  PERIOD_RE: /^\d{4}-(0[1-9]|1[0-2])$/,
  DATE_RE: /^\d{4}-\d{2}-\d{2}$/,

  val(id) {
    const el = document.getElementById(id);
    return el ? String(el.value || '').trim() : '';
  },

  checked(id) {
    const el = document.getElementById(id);
    return !!(el && el.checked);
  },

  money(id) { return Utils.parseMoney(AccCtl.val(id)); },

  // Porcentaje escrito por el usuario (19) → tasa (0.19)
  rate(id) {
    const n = parseFloat(String(AccCtl.val(id)).replace(',', '.'));
    return isNaN(n) || n < 0 ? 0 : Math.round(n * 1000000) / 100000000;
  },

  // Bloquea movimientos con fecha en un período cerrado
  ensureOpen(date) {
    if (!Accounting.isClosed(date)) return true;
    UI.toast(`El período ${Accounting.periodLabel(Accounting.periodOf(date))} está cerrado. Reábrelo en Sistema contable para registrar movimientos.`, 'error');
    return false;
  },

  // Medio de pago del recaudo/egreso → medio del libro
  ledgerMethod(method) { return method === 'efectivo' ? 'efectivo' : 'banco'; },

  // Movimiento del libro con valores por defecto normalizados
  ledgerEntry(fields) {
    const e = {
      id: Utils.uid('LG'),
      date: Utils.todayISO(),
      type: 'gasto',
      account: '5195',
      description: '',
      thirdParty: '',
      paymentMethod: 'banco',
      bankAccount: '',
      reference: '',
      source: 'manual',
      sourceId: '',
      createdBy: Session.uid(),
      createdAt: Utils.nowISO(),
      ...fields
    };
    e.flow = fields.flow || (Accounting.TYPES[e.type] || Accounting.TYPES.gasto).flow;
    e.accountName = fields.accountName || Accounting.accountName(e.account) || 'Cuenta personalizada';
    e.amount = Math.round(Number(fields.amount) || 0);
    e.iva = Math.round(Number(fields.iva) || 0);
    e.retention = Math.round(Number(fields.retention) || 0);
    return e;
  },

  addLedger(fields) {
    return LedgerModel.add(AccCtl.ledgerEntry(fields));
  },

  /**
   * Guarda cambios en settings/accounting sin perder lo existente:
   * si el documento aún no llegó de la nube, se lee primero para no sobrescribirlo con valores por defecto.
   */
  async saveSettings(patch) {
    let base = Settings.get('accounting');
    if (!base && CloudSync.isReady()) {
      try { base = await CloudSync.getDoc('settings', 'accounting'); } catch (err) { console.warn('No se pudo leer settings/accounting:', err); }
    }
    const d = Accounting.DEFAULT_SETTINGS;
    const merged = { ...Utils.clone(d), ...(base || {}), ...patch };
    merged.payroll = { ...d.payroll, ...((base || {}).payroll || {}), ...(patch.payroll || {}) };
    return Settings.save('accounting', merged);
  },

  openWindow(html) {
    const w = window.open('', '_blank');
    if (!w) {
      UI.toast('El navegador bloqueó la ventana emergente. Permite ventanas emergentes para imprimir.', 'error');
      return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
  },

  cancelBtn() { return '<button type="button" class="btn" data-close-modal>Cancelar</button>'; }
};

// =====================================================================
// RESUMEN FINANCIERO
// =====================================================================
const FinanceDash = {
  init() {
    Nav.register('accounting', () => FinanceDashView.render());
  }
};

// =====================================================================
// FACTURACIÓN
// =====================================================================
const Billing = (() => {
  const state = { filter: 'todas', query: '' };
  let editing = null; // { id, clientId, clientType, workOrderIds }

  function filtered() {
    return InvoiceModel.all().filter(i => BillingView.matchesFilter(i, state.filter) && Utils.matches(state.query, i.number, i.company, i.nit));
  }

  function render() { BillingView.render(state, filtered()); }
  function setFilter(f) { state.filter = f; render(); }
  function setQuery(q) { state.query = q; BillingView.renderList(filtered()); }

  // ---------- Editor ----------
  function openEditor(id, prefill) {
    const s = Accounting.settings();
    const inv = id ? Utils.clone(InvoiceModel.get(id)) : (prefill || {});
    if (!inv) return;
    if (id && inv.status !== 'borrador') {
      UI.toast('Solo se pueden editar facturas en borrador.', 'error');
      return;
    }
    editing = { id: inv.id || null, clientId: inv.clientId || '', clientType: inv.clientType || 'client', workOrderIds: inv.workOrderIds || [] };
    UI.mountModal({
      id: 'accInvoiceModal', size: 'xl', icon: 'receipt',
      title: id ? 'Editar factura (borrador)' : 'Nueva factura',
      subtitle: 'Pre-factura / cuenta de cobro. La factura electrónica se expide en el proveedor autorizado por la DIAN.',
      body: BillingView.editorBody(inv, s),
      foot: `${AccCtl.cancelBtn()}<div class="modal__foot-group">
        <button type="button" class="btn" onclick="Billing.saveDraft(false)">${UI.icon('save')}<span>Guardar borrador</span></button>
        <button type="button" class="btn btn--primary" onclick="Billing.saveDraft(true)">${UI.icon('send')}<span>Guardar y emitir</span></button></div>`
    });
    recalc();
  }

  function pickClient(value) {
    const [type, ...rest] = String(value || '').split(':');
    const id = rest.join(':');
    const rutBox = document.getElementById('accInvRut');
    if (rutBox) { rutBox.innerHTML = id ? BillingView.rutChip(id) : ''; UI.refreshIcons(); }
    if (!id) { editing.clientId = ''; return; }
    const ref = Accounting.findClient(id);
    if (!ref) return;
    editing.clientId = id;
    editing.clientType = type === 'finished-client' ? 'finished-client' : 'client';
    const c = ref.entity;
    const set = (elId, v) => { const el = document.getElementById(elId); if (el) el.value = v || ''; };
    set('accInvCompany', c.company);
    set('accInvNit', c.nit);
    set('accInvAddress', c.address);
    set('accInvEmail', c.email);
  }

  function itemsBody() { return document.getElementById('accInvItems'); }

  function addItem(item) {
    itemsBody().insertAdjacentHTML('beforeend', BillingView.itemRow(item || {}));
    UI.refreshIcons();
    recalc();
  }

  function removeItem(btn) {
    const tr = btn.closest('tr');
    if (itemsBody().querySelectorAll('tr').length > 1) tr.remove();
    else tr.querySelectorAll('input, textarea').forEach(i => { i.value = i.classList.contains('acc-inv-qty') ? '1' : ''; });
    recalc();
  }

  function readItems() {
    return [...itemsBody().querySelectorAll('tr')].map(tr => ({
      desc: tr.querySelector('.acc-inv-desc').value.trim(),
      qty: Math.max(0, parseFloat(tr.querySelector('.acc-inv-qty').value) || 0),
      unitPrice: Utils.parseMoney(tr.querySelector('.acc-inv-price').value)
    }));
  }

  function readOptions() {
    return {
      includeIva: AccCtl.checked('accInvIva'), ivaRate: AccCtl.rate('accInvIvaRate'),
      applyRetefuente: AccCtl.checked('accInvRtf'), retefuenteRate: AccCtl.rate('accInvRtfRate'),
      applyReteica: AccCtl.checked('accInvIca'), reteicaRate: AccCtl.rate('accInvIcaRate')
    };
  }

  function recalc() {
    if (!itemsBody()) return null;
    itemsBody().querySelectorAll('tr').forEach(tr => {
      const qty = parseFloat(tr.querySelector('.acc-inv-qty').value) || 0;
      tr.querySelector('.acc-inv-line').textContent = AccUI.money(Math.round(qty * Utils.parseMoney(tr.querySelector('.acc-inv-price').value)));
    });
    const t = Accounting.invoiceTotals(readItems(), readOptions());
    UI.setText('accInvSubtotal', AccUI.money(t.subtotal));
    UI.setText('accInvIvaVal', AccUI.money(t.iva));
    UI.setText('accInvTotal', AccUI.money(t.total));
    UI.setText('accInvRtfVal', AccUI.money(-t.retefuente));
    UI.setText('accInvIcaVal', AccUI.money(-t.reteica));
    UI.setText('accInvNet', AccUI.money(t.netReceivable));
    return t;
  }

  function saveDraft(issueAfter) {
    if (!editing) return;
    const items = readItems().filter(i => i.desc || i.unitPrice > 0);
    const company = AccCtl.val('accInvCompany');
    const issueDate = AccCtl.val('accInvIssue');
    const dueDate = AccCtl.val('accInvDue');
    if (!company) return UI.toast('Escribe la razón social del cliente.', 'error');
    if (!items.length || items.some(i => !i.desc)) return UI.toast('Cada línea necesita una descripción.', 'error');
    if (!AccCtl.DATE_RE.test(issueDate) || !AccCtl.DATE_RE.test(dueDate)) return UI.toast('Revisa las fechas de emisión y vencimiento.', 'error');
    if (dueDate < issueDate) return UI.toast('El vencimiento no puede ser anterior a la emisión.', 'error');
    const t = Accounting.invoiceTotals(items, readOptions());
    if (t.subtotal <= 0) return UI.toast('El subtotal debe ser mayor a cero.', 'error');

    const existing = editing.id ? InvoiceModel.get(editing.id) : null;
    const record = {
      ...(existing || { id: Utils.uid('FV'), number: '', status: 'borrador', payments: [], paidAmount: 0, createdBy: Session.uid(), createdAt: Utils.nowISO() }),
      clientId: editing.clientId,
      clientType: editing.clientType,
      company,
      nit: AccCtl.val('accInvNit'),
      address: AccCtl.val('accInvAddress'),
      email: AccCtl.val('accInvEmail'),
      workOrderIds: editing.workOrderIds,
      issueDate, dueDate,
      items: items.map(i => ({ desc: i.desc, qty: i.qty, unitPrice: i.unitPrice })),
      subtotal: t.subtotal, ivaRate: t.ivaRate, iva: t.iva,
      retefuenteRate: t.retefuenteRate, retefuente: t.retefuente,
      reteicaRate: t.reteicaRate, reteica: t.reteica,
      total: t.total, netReceivable: t.netReceivable,
      notes: AccCtl.val('accInvNotes')
    };
    InvoiceModel.save(record);
    UI.closeModal('accInvoiceModal');
    editing = null;
    if (issueAfter) issue(record.id);
    else UI.toast('Factura guardada como borrador.');
  }

  // ---------- Emitir ----------
  async function issue(id) {
    const inv = InvoiceModel.get(id);
    if (!inv || inv.status !== 'borrador') return;
    if (!AccCtl.ensureOpen(inv.issueDate)) return;
    const { n, number } = Accounting.nextInvoiceNumber();
    const ok = await UI.confirm({
      title: `Emitir factura ${number}`,
      message: `Se asignará el consecutivo <strong>${esc(number)}</strong> a la factura de <strong>${esc(inv.company)}</strong> por <strong>${esc(AccUI.money(inv.total))}</strong> y se registrará la venta en el libro (cuenta 4135).<br><br>Recuerda expedir la factura electrónica en el proveedor autorizado por la DIAN con el mismo número.`,
      icon: 'send', tone: 'blue',
      actions: [{ value: 'ok', label: 'Emitir', variant: 'primary', icon: 'send' }]
    });
    if (ok !== 'ok') return;
    InvoiceModel.update(id, { status: 'emitida', number, issuedAt: Utils.nowISO(), issuedBy: Session.uid() });
    AccCtl.addLedger({
      date: inv.issueDate, type: 'venta', flow: 'entrada', account: '4135',
      description: `Factura ${number} · ${inv.company}`, thirdParty: [inv.company, inv.nit].filter(Boolean).join(' · '),
      amount: inv.subtotal, iva: inv.iva, retention: (inv.retefuente || 0) + (inv.reteica || 0),
      paymentMethod: 'credito', reference: number, source: 'invoice', sourceId: id
    });
    await AccCtl.saveSettings({ nextInvoiceNumber: n + 1 });
    UI.toast(`Factura ${number} emitida y registrada en el libro.`);
  }

  // ---------- Pagos ----------
  function openPayment(id) {
    const inv = InvoiceModel.get(id);
    if (!inv || inv.status !== 'emitida') return;
    UI.mountModal({
      id: 'accPaymentModal', size: 'lg', icon: 'banknote', tone: 'blue',
      title: `Registrar pago · ${inv.number}`, subtitle: inv.company,
      body: BillingView.paymentBody(inv),
      foot: `${AccCtl.cancelBtn()}<button type="button" class="btn btn--primary" onclick="Billing.registerPayment(${AccUI.js(id)})">${UI.icon('check')}<span>Registrar pago</span></button>`
    });
  }

  function registerPayment(id) {
    const inv = InvoiceModel.get(id);
    if (!inv || inv.status !== 'emitida') return;
    const date = AccCtl.val('accPayDate');
    const amount = AccCtl.money('accPayAmount');
    const balance = Accounting.balanceOf(inv);
    const method = AccCtl.val('accPayMethod') || 'transferencia';
    if (!AccCtl.DATE_RE.test(date)) return UI.toast('Indica la fecha del pago.', 'error');
    if (amount <= 0) return UI.toast('El valor del pago debe ser mayor a cero.', 'error');
    if (amount > balance) return UI.toast(`El pago supera el saldo pendiente (${AccUI.money(balance)}).`, 'error');
    if (!AccCtl.ensureOpen(date)) return;
    const payment = { id: Utils.uid('PAY'), date, amount, method, reference: AccCtl.val('accPayRef'), bankAccount: AccCtl.val('accPayBank') };
    const payments = [...(inv.payments || []), payment];
    const paidAmount = Accounting.sum(payments, p => p.amount);
    const fully = paidAmount >= Math.round(inv.netReceivable);
    InvoiceModel.update(id, { payments, paidAmount, status: fully ? 'pagada' : 'emitida', paidAt: fully ? date : (inv.paidAt || '') });
    const lm = AccCtl.ledgerMethod(method);
    AccCtl.addLedger({
      date, type: 'ingreso', flow: 'entrada', account: lm === 'efectivo' ? '1105' : '1110',
      description: `Recaudo factura ${inv.number} · ${inv.company}`, thirdParty: [inv.company, inv.nit].filter(Boolean).join(' · '),
      amount, paymentMethod: lm, bankAccount: payment.bankAccount, reference: payment.reference || inv.number,
      source: 'invoice', sourceId: id
    });
    UI.closeModal('accPaymentModal');
    UI.toast(fully ? `Factura ${inv.number} pagada en su totalidad.` : `Abono registrado. Saldo: ${AccUI.money(balance - amount)}.`);
  }

  // ---------- Anular / eliminar ----------
  async function cancel(id) {
    const inv = InvoiceModel.get(id);
    if (!inv || inv.status !== 'emitida') return;
    if ((inv.payments || []).length) return UI.toast('La factura tiene pagos registrados: no se puede anular. Emite una nota crédito en el proveedor de facturación.', 'error');
    const today = Utils.todayISO();
    if (!AccCtl.ensureOpen(today)) return;
    const ok = await UI.confirm({
      title: `Anular factura ${inv.number}`,
      message: `Se marcará como anulada y se reversará la venta en el libro con fecha de hoy. El consecutivo <strong>${esc(inv.number)}</strong> no se reutiliza.<br><br>Recuerda emitir la nota crédito en el proveedor de factura electrónica.`,
      actions: [{ value: 'ok', label: 'Anular factura', variant: 'danger', icon: 'ban' }]
    });
    if (ok !== 'ok') return;
    InvoiceModel.update(id, { status: 'anulada', cancelledAt: Utils.nowISO(), cancelledBy: Session.uid() });
    const sale = LedgerModel.find(e => e.source === 'invoice' && e.sourceId === id && e.type === 'venta' && Accounting.flowOf(e) === 'entrada');
    if (sale) {
      AccCtl.addLedger({
        date: today, type: 'venta', flow: 'salida', account: sale.account,
        description: `Anulación factura ${inv.number} · ${inv.company}`, thirdParty: sale.thirdParty,
        amount: sale.amount, iva: sale.iva, retention: sale.retention,
        paymentMethod: 'credito', reference: inv.number, source: 'invoice', sourceId: id
      });
    }
    UI.toast(`Factura ${inv.number} anulada.`);
  }

  async function removeDraft(id) {
    const inv = InvoiceModel.get(id);
    if (!inv || inv.status !== 'borrador') return;
    const ok = await UI.confirm({ title: 'Eliminar borrador', message: `Se eliminará el borrador de <strong>${esc(inv.company)}</strong>. Las visitas vinculadas volverán a "Por facturar".` });
    if (ok !== 'ok') return;
    InvoiceModel.remove(id);
    UI.toast('Borrador eliminado.');
  }

  // ---------- Desde trabajos por facturar ----------
  function invoiceFromPending(key) {
    const g = Accounting.pendingBilling().find(x => x.key === key);
    if (!g) return UI.toast('Este trabajo ya no está pendiente de facturar.', 'info');
    const s = Accounting.settings();
    const c = g.ref ? g.ref.entity : null;
    const q = c && c.quoteData;
    let items = q && Array.isArray(q.items) ? q.items.filter(i => i && (i.desc || Utils.parseMoney(i.unitPrice || i.price))).map(i => ({
      desc: i.desc || '', qty: Number(i.qty) || 1, unitPrice: Utils.parseMoney(i.unitPrice || i.price)
    })) : [];
    if (!items.length) {
      const services = c ? Utils.servicesOf(c) : [...new Set(g.workOrders.flatMap(w => w.services || []))];
      items = [{ desc: `${services.length ? services.join(' • ') : 'Servicios ambientales'} – ${g.company}`, qty: 1, unitPrice: c ? Utils.parseMoney(c.contractedValue) : 0 }];
    }
    const includeIva = q && q.totals ? q.totals.includeIva !== false : s.regime === 'responsable_iva';
    const visits = g.workOrders.map(w => `${WorkOrderModel.code(w)} (${Utils.formatDateShort(Accounting.woDate(w))})`);
    openEditor(null, {
      clientId: g.clientId, clientType: g.ref ? g.ref.type : 'client',
      company: g.company, nit: c ? c.nit : '', address: c ? c.address : '', email: c ? c.email : '',
      workOrderIds: g.workOrders.map(w => w.id),
      issueDate: Utils.todayISO(), dueDate: Utils.todayISO(s.invoiceDueDays || 30),
      items, ivaRate: includeIva ? s.ivaRate : 0,
      notes: visits.length ? `Visitas realizadas: ${visits.join(', ')}.` : ''
    });
  }

  // ---------- Ver / exportar ----------
  function view(id) {
    const inv = InvoiceModel.get(id);
    if (!inv) return;
    AccCtl.openWindow(BillingView.printable(inv, Accounting.settings()));
  }

  function exportCsv() {
    const list = filtered();
    if (!list.length) return UI.toast('No hay facturas para exportar.', 'info');
    Utils.exportCsv(`facturas_${Utils.todayISO()}.csv`, [
      { label: 'Número', value: 'number' }, { label: 'Estado', value: i => (Accounting.INVOICE_STATUS[Accounting.displayStatus(i)] || {}).label },
      { label: 'Cliente', value: 'company' }, { label: 'NIT', value: 'nit' },
      { label: 'Emisión', value: 'issueDate' }, { label: 'Vencimiento', value: 'dueDate' },
      { label: 'Subtotal', value: 'subtotal' }, { label: 'IVA', value: 'iva' }, { label: 'Total', value: 'total' },
      { label: 'Retefuente', value: 'retefuente' }, { label: 'ReteICA', value: 'reteica' },
      { label: 'Neto a recibir', value: 'netReceivable' }, { label: 'Pagado', value: i => i.paidAmount || 0 },
      { label: 'Saldo', value: i => Accounting.balanceOf(i) }, { label: 'Notas', value: 'notes' }
    ], list);
  }

  function init() {
    Nav.register('billing', render);
  }

  return { init, render, setFilter, setQuery, openEditor, pickClient, addItem, removeItem, recalc, saveDraft, issue, openPayment, registerPayment, cancel, removeDraft, invoiceFromPending, view, exportCsv };
})();

// =====================================================================
// PAGOS A TÉCNICOS
// =====================================================================
const TechPay = (() => {
  const state = { period: Accounting.currentPeriod(), filter: 'todas' };
  let settlement = null; // { uid, name, list }

  function render() { TechPayView.render(state); }

  function setPeriod(v) {
    if (!AccCtl.PERIOD_RE.test(v)) return;
    state.period = v;
    render();
  }

  function setFilter(f) { state.filter = f; render(); }

  function openSettlement(uid) {
    const g = TechPayView.techGroups(Accounting.monthRange(state.period)).find(x => x.uid === uid);
    if (!g) return UI.toast('No hay visitas por liquidar para este técnico.', 'info');
    settlement = g;
    UI.mountModal({
      id: 'accTechSettleModal', size: 'lg', icon: 'calculator',
      title: `Liquidación · ${g.name}`, subtitle: `Visitas completadas en ${Accounting.periodLabel(state.period)}`,
      body: TechPayView.settlementBody(g, Accounting.rateFor(uid)),
      foot: `${AccCtl.cancelBtn()}<button type="button" class="btn btn--primary" onclick="TechPay.saveSettlement()">${UI.icon('save')}<span>Generar liquidación</span></button>`
    });
    recalc();
  }

  function addDeduction(d) {
    const box = document.getElementById('accTpDeductions');
    if (!box) return;
    box.insertAdjacentHTML('beforeend', TechPayView.deductionRow(d || {}));
    UI.refreshIcons();
  }

  function readDeductions() {
    return [...document.querySelectorAll('#accTpDeductions .acc-inline-row')].map(r => ({
      concept: r.querySelector('.acc-tp-concept').value.trim() || 'Descuento',
      amount: Utils.parseMoney(r.querySelector('.acc-tp-amount').value)
    })).filter(d => d.amount > 0);
  }

  function selectedIds() {
    return [...document.querySelectorAll('.acc-tp-wo:checked')].map(i => i.value);
  }

  function recalc() {
    const ids = selectedIds();
    const rate = AccCtl.money('accTpRate');
    const t = Accounting.techPaymentTotals(ids.length, rate, readDeductions());
    UI.setText('accTpVisits', String(ids.length));
    UI.setText('accTpGross', AccUI.money(t.gross));
    UI.setText('accTpDed', AccUI.money(-t.deductionsTotal));
    UI.setText('accTpNet', AccUI.money(t.net));
    return { ids, rate, ...t };
  }

  function saveSettlement() {
    if (!settlement) return;
    const r = recalc();
    if (!r.ids.length) return UI.toast('Selecciona al menos una visita.', 'error');
    if (r.rate <= 0) return UI.toast('La tarifa por visita debe ser mayor a cero.', 'error');
    if (r.net < 0) return UI.toast('Los descuentos superan el valor bruto.', 'error');
    const paid = TechPaymentModel.paidWorkOrderIds();
    if (r.ids.some(id => paid.has(id))) return UI.toast('Alguna visita ya fue liquidada. Cierra y vuelve a intentarlo.', 'error');
    const range = Accounting.monthRange(state.period);
    TechPaymentModel.add({
      id: Utils.uid('TP'),
      technicianId: settlement.uid, technicianName: settlement.name,
      periodStart: range.start, periodEnd: range.end,
      workOrderIds: r.ids, visits: r.ids.length, ratePerVisit: r.rate,
      gross: r.gross, deductions: readDeductions(), net: r.net,
      status: 'pendiente', paidAt: '', method: '', reference: '',
      createdBy: Session.uid()
    });
    UI.closeModal('accTechSettleModal');
    settlement = null;
    UI.toast(`Liquidación generada por ${AccUI.money(r.net)}.`);
  }

  function view(id) {
    const p = TechPaymentModel.get(id);
    if (!p) return;
    UI.mountModal({ id: 'accTechViewModal', size: 'lg', icon: 'hand-coins', title: `Liquidación · ${p.technicianName}`,
      subtitle: `${Utils.formatDateShort(p.periodStart)} – ${Utils.formatDateShort(p.periodEnd)}`, body: TechPayView.detailBody(p),
      foot: '<button type="button" class="btn" data-close-modal>Cerrar</button>' });
  }

  function openPay(id) {
    const p = TechPaymentModel.get(id);
    if (!p || p.status !== 'pendiente') return;
    UI.mountModal({ id: 'accTechPayModal', icon: 'banknote', tone: 'blue', title: 'Registrar pago al técnico', subtitle: p.technicianName,
      body: TechPayView.payBody(p),
      foot: `${AccCtl.cancelBtn()}<button type="button" class="btn btn--primary" onclick="TechPay.pay(${AccUI.js(id)})">${UI.icon('check')}<span>Marcar pagado</span></button>` });
  }

  // Registra el egreso: base = bruto − descuentos no tributarios; retención = descuentos tipo "rete…"
  function pay(id) {
    const p = TechPaymentModel.get(id);
    if (!p || p.status !== 'pendiente') return;
    const date = AccCtl.val('accTpPayDate');
    if (!AccCtl.DATE_RE.test(date)) return UI.toast('Indica la fecha del pago.', 'error');
    if (!AccCtl.ensureOpen(date)) return;
    const method = AccCtl.val('accTpPayMethod') || 'transferencia';
    const reference = AccCtl.val('accTpPayRef');
    const bankAccount = AccCtl.val('accTpPayBank');
    const ded = p.deductions || [];
    const retention = Accounting.sum(ded.filter(d => Accounting.isRetentionConcept(d.concept)), d => Utils.parseMoney(d.amount));
    const other = Accounting.sum(ded.filter(d => !Accounting.isRetentionConcept(d.concept)), d => Utils.parseMoney(d.amount));
    const account = Accounting.settings().techPaymentAccount || '7205';
    TechPaymentModel.update(id, { status: 'pagado', paidAt: date, method, reference, bankAccount, paidBy: Session.uid() });
    AccCtl.addLedger({
      date, type: 'gasto', flow: 'salida', account,
      description: `Pago a técnico ${p.technicianName} · ${p.visits} visita(s) ${Utils.formatDateShort(p.periodStart)} – ${Utils.formatDateShort(p.periodEnd)}`,
      thirdParty: p.technicianName, amount: Math.max(0, Math.round(p.gross) - other), retention,
      paymentMethod: AccCtl.ledgerMethod(method), bankAccount, reference, source: 'tech-payment', sourceId: id
    });
    UI.closeModal('accTechPayModal');
    UI.toast(`Pago a ${p.technicianName} registrado.`);
  }

  async function remove(id) {
    const p = TechPaymentModel.get(id);
    if (!p || p.status !== 'pendiente') return;
    const ok = await UI.confirm({ title: 'Eliminar liquidación', message: `Las ${esc(p.visits)} visita(s) de <strong>${esc(p.technicianName)}</strong> volverán a quedar por liquidar.` });
    if (ok !== 'ok') return;
    TechPaymentModel.remove(id);
    UI.toast('Liquidación eliminada.');
  }

  function exportCsv() {
    const list = TechPaymentModel.all();
    if (!list.length) return UI.toast('No hay liquidaciones para exportar.', 'info');
    Utils.exportCsv(`pagos_tecnicos_${Utils.todayISO()}.csv`, [
      { label: 'Técnico', value: 'technicianName' }, { label: 'Desde', value: 'periodStart' }, { label: 'Hasta', value: 'periodEnd' },
      { label: 'Visitas', value: 'visits' }, { label: 'Tarifa', value: 'ratePerVisit' }, { label: 'Bruto', value: 'gross' },
      { label: 'Descuentos', value: p => Accounting.sum(p.deductions || [], d => Utils.parseMoney(d.amount)) },
      { label: 'Detalle descuentos', value: p => (p.deductions || []).map(d => `${d.concept}: ${d.amount}`).join(' | ') },
      { label: 'Neto', value: 'net' }, { label: 'Estado', value: 'status' }, { label: 'Fecha de pago', value: 'paidAt' },
      { label: 'Medio', value: p => AccUI.methodLabel(p.method) }, { label: 'Referencia', value: 'reference' }
    ], list);
  }

  function init() {
    Nav.register('tech-payments', render);
  }

  return { init, render, setPeriod, setFilter, openSettlement, addDeduction, recalc, saveSettlement, view, openPay, pay, remove, exportCsv };
})();

// =====================================================================
// LIBROS Y REGISTROS
// =====================================================================
const Ledger = (() => {
  const state = { view: 'diario', period: Accounting.currentPeriod(), type: '', account: '', query: '' };
  let editingId = null;

  function filtered() {
    const range = state.period ? Accounting.monthRange(state.period) : null;
    return Accounting.entries(range).filter(e =>
      (!state.type || e.type === state.type) &&
      (!state.account || String(e.account || '').startsWith(state.account)) &&
      Utils.matches(state.query, e.description, e.thirdParty, e.reference, e.account, e.accountName));
  }

  function render() { LedgerView.render(state, filtered()); }
  function refreshList() { LedgerView.renderList(state, filtered()); }

  function setView(v) { state.view = v === 'mayor' ? 'mayor' : 'diario'; render(); }
  function setPeriod(v) { if (v && !AccCtl.PERIOD_RE.test(v)) return; state.period = v; render(); }
  function setType(v) { state.type = v; refreshList(); }
  function setAccount(v) { state.account = v; refreshList(); }
  function setQuery(q) { state.query = q; refreshList(); }

  function openEditor(id) {
    let e = { type: 'gasto', paymentMethod: 'banco', date: Utils.todayISO(), account: '5195' };
    if (id) {
      const found = LedgerModel.get(id);
      if (!found) return;
      if (found.source !== 'manual') return UI.toast('Este movimiento es automático: corrígelo desde su módulo (facturación, técnicos o nómina).', 'error');
      if (!AccCtl.ensureOpen(found.date)) return;
      e = found;
    }
    editingId = id || null;
    UI.mountModal({
      id: 'accLedgerModal', size: 'lg', icon: 'book-open',
      title: id ? 'Editar movimiento' : 'Nuevo movimiento contable',
      subtitle: 'Registro manual en el libro diario',
      body: LedgerView.editorBody(e),
      foot: `${AccCtl.cancelBtn()}<button type="button" class="btn btn--primary" onclick="Ledger.save()">${UI.icon('save')}<span>Guardar</span></button>`
    });
    recalc();
  }

  function onTypeChange(type) {
    const flow = document.getElementById('accLgFlow');
    if (flow && Accounting.TYPES[type]) flow.value = Accounting.TYPES[type].flow;
  }

  function fillIva() {
    const el = document.getElementById('accLgIva');
    if (!el) return;
    el.value = Utils.formatMoney(Math.round(AccCtl.money('accLgAmount') * Accounting.settings().ivaRate));
    recalc();
  }

  function recalc() {
    UI.setText('accLgTotal', AccUI.money(AccCtl.money('accLgAmount') + AccCtl.money('accLgIva') - AccCtl.money('accLgRet')));
  }

  function save() {
    const date = AccCtl.val('accLgDate');
    const type = AccCtl.val('accLgType');
    const account = AccCtl.val('accLgAccount');
    const description = AccCtl.val('accLgDesc');
    const amount = AccCtl.money('accLgAmount');
    if (!AccCtl.DATE_RE.test(date)) return UI.toast('Indica una fecha válida.', 'error');
    if (!Accounting.TYPES[type]) return UI.toast('Selecciona el tipo de movimiento.', 'error');
    if (!account) return UI.toast('Selecciona la cuenta contable.', 'error');
    if (!description) return UI.toast('Escribe una descripción.', 'error');
    if (amount <= 0) return UI.toast('La base debe ser mayor a cero.', 'error');
    if (!AccCtl.ensureOpen(date)) return;
    const fields = {
      date, type, account, description, amount,
      flow: AccCtl.val('accLgFlow') === 'salida' ? 'salida' : 'entrada',
      accountName: Accounting.accountName(account),
      thirdParty: AccCtl.val('accLgThird'),
      iva: AccCtl.money('accLgIva'),
      retention: AccCtl.money('accLgRet'),
      paymentMethod: Accounting.PAYMENT_METHODS[AccCtl.val('accLgMethod')] ? AccCtl.val('accLgMethod') : 'banco',
      bankAccount: AccCtl.val('accLgBank'),
      reference: AccCtl.val('accLgRef')
    };
    if (editingId) {
      const current = LedgerModel.get(editingId);
      if (!current || !AccCtl.ensureOpen(current.date)) return;
      LedgerModel.update(editingId, { ...fields, updatedBy: Session.uid() });
      UI.toast('Movimiento actualizado.');
    } else {
      AccCtl.addLedger({ ...fields, source: 'manual' });
      UI.toast('Movimiento registrado.');
    }
    UI.closeModal('accLedgerModal');
    editingId = null;
  }

  async function remove(id) {
    const e = LedgerModel.get(id);
    if (!e || e.source !== 'manual') return;
    if (!AccCtl.ensureOpen(e.date)) return;
    const ok = await UI.confirm({ title: 'Eliminar movimiento', message: `Se eliminará <strong>${esc(e.description)}</strong> por <strong>${esc(AccUI.money(Accounting.grossOf(e)))}</strong>.` });
    if (ok !== 'ok') return;
    LedgerModel.remove(id);
    UI.toast('Movimiento eliminado.');
  }

  function exportCsv() {
    const list = filtered();
    if (!list.length) return UI.toast('No hay movimientos para exportar.', 'info');
    if (state.view === 'mayor') {
      Utils.exportCsv(`libro_mayor_${state.period || 'todo'}.csv`, [
        { label: 'Cuenta', value: 'code' }, { label: 'Nombre', value: 'name' }, { label: 'Movimientos', value: 'count' },
        { label: 'Entradas', value: 'inflow' }, { label: 'Salidas', value: 'outflow' }, { label: 'IVA', value: 'iva' },
        { label: 'Retenciones', value: 'retention' }, { label: 'Neto', value: 'net' }
      ], Accounting.accountTotals(list));
      return;
    }
    Utils.exportCsv(`libro_diario_${state.period || 'todo'}.csv`, [
      { label: 'Fecha', value: 'date' }, { label: 'Tipo', value: e => (Accounting.TYPES[e.type] || {}).label || e.type },
      { label: 'Sentido', value: e => Accounting.flowOf(e) }, { label: 'Cuenta', value: 'account' }, { label: 'Nombre cuenta', value: 'accountName' },
      { label: 'Descripción', value: 'description' }, { label: 'Tercero', value: 'thirdParty' },
      { label: 'Base', value: 'amount' }, { label: 'IVA', value: 'iva' }, { label: 'Retención', value: 'retention' },
      { label: 'Total', value: e => Accounting.grossOf(e) }, { label: 'Medio de pago', value: 'paymentMethod' },
      { label: 'Cuenta bancaria', value: 'bankAccount' }, { label: 'Referencia', value: 'reference' }, { label: 'Origen', value: 'source' }
    ], list);
  }

  function init() {
    Nav.register('ledger', render);
  }

  return { init, render, setView, setPeriod, setType, setAccount, setQuery, openEditor, onTypeChange, fillIva, recalc, save, remove, exportCsv };
})();

// =====================================================================
// ESTADOS FINANCIEROS
// =====================================================================
const Statements = (() => {
  const state = { mode: 'month', period: Accounting.currentPeriod(), year: new Date().getFullYear() };

  function render() { StatementsView.render(state); }
  function setMode(m) { state.mode = m === 'year' ? 'year' : 'month'; render(); }
  function setPeriod(v) { if (!AccCtl.PERIOD_RE.test(v)) return; state.period = v; render(); }
  function setYear(v) {
    const y = parseInt(v, 10);
    if (!y || y < 2000 || y > 2100) return;
    state.year = y;
    render();
  }
  function print() { AccCtl.openWindow(StatementsView.printable(state)); }

  function init() {
    Nav.register('statements', render);
  }

  return { init, render, setMode, setPeriod, setYear, print };
})();

// =====================================================================
// IMPUESTOS
// =====================================================================
const Taxes = (() => {
  const now = Accounting.bimesterOf(Utils.todayISO());
  const state = { year: now.year, bimester: now.n };

  function render() { TaxesView.render(state); }
  function setYear(v) { const y = parseInt(v, 10); if (y) { state.year = y; render(); } }
  function setBimester(v) { const n = parseInt(v, 10); if (n >= 1 && n <= 6) { state.bimester = n; render(); } }

  async function addObligation() {
    const title = AccCtl.val('accTaxTitle');
    const dueDate = AccCtl.val('accTaxDate');
    if (!title) return UI.toast('Escribe el nombre de la obligación.', 'error');
    if (!AccCtl.DATE_RE.test(dueDate)) return UI.toast('Indica la fecha de vencimiento.', 'error');
    const list = Accounting.settings().taxCalendar;
    await AccCtl.saveSettings({ taxCalendar: [...list, { id: Utils.uid('TX'), title: title.slice(0, 160), dueDate, notes: AccCtl.val('accTaxNotes').slice(0, 300), done: false }] });
    UI.toast('Obligación agregada al calendario.');
  }

  async function toggleDone(id) {
    const list = Accounting.settings().taxCalendar.map(t => t.id === id ? { ...t, done: !t.done, doneAt: !t.done ? Utils.nowISO() : '' } : t);
    await AccCtl.saveSettings({ taxCalendar: list });
  }

  async function removeObligation(id) {
    const item = Accounting.settings().taxCalendar.find(t => t.id === id);
    if (!item) return;
    const ok = await UI.confirm({ title: 'Eliminar obligación', message: `Se quitará <strong>${esc(item.title)}</strong> del calendario.` });
    if (ok !== 'ok') return;
    await AccCtl.saveSettings({ taxCalendar: Accounting.settings().taxCalendar.filter(t => t.id !== id) });
  }

  function init() {
    Nav.register('taxes', render);
  }

  return { init, render, setYear, setBimester, addObligation, toggleDone, removeObligation };
})();

// =====================================================================
// NÓMINA Y TESORERÍA
// =====================================================================
const Payroll = (() => {
  const state = { period: Accounting.currentPeriod() };
  let draft = null;
  let dirty = false;

  function params() { return Accounting.settings().payroll; }

  // Copia editable de la nómina del período (o una nueva)
  function loadDraft() {
    const existing = PayrollRunModel.forPeriod(state.period);
    draft = existing ? Utils.clone(existing) : { id: Utils.uid('PR'), period: state.period, employees: [], status: 'borrador' };
    if (!Array.isArray(draft.employees)) draft.employees = [];
    dirty = false;
  }

  function compute() {
    const p = params();
    const lines = draft.employees.map(e => Accounting.payrollLine(e, p));
    return { lines, totals: Accounting.payrollTotals(lines) };
  }

  function render() {
    if (!draft || draft.period !== state.period || !dirty) loadDraft();
    const { lines, totals } = compute();
    PayrollView.render(state, draft, lines, totals);
  }

  async function setPeriod(v) {
    if (!AccCtl.PERIOD_RE.test(v) || v === state.period) return;
    if (dirty) {
      const ok = await UI.confirm({ title: 'Cambios sin guardar', message: 'La nómina actual tiene cambios sin guardar. ¿Deseas descartarlos?', icon: 'alert-triangle', tone: 'amber',
        actions: [{ value: 'ok', label: 'Descartar', variant: 'danger' }] });
      if (ok !== 'ok') { const el = document.getElementById('accPrPeriod'); if (el) el.value = state.period; return; }
    }
    state.period = v;
    dirty = false;
    render();
  }

  // Actualiza un campo y refresca las celdas calculadas sin redibujar la tabla (no se pierde el foco)
  function setField(i, field, value) {
    const emp = draft && draft.employees[i];
    if (!emp || draft.status === 'pagada') return;
    if (field === 'salary' || field === 'otherDeductions') emp[field] = Utils.parseMoney(value);
    else if (field === 'daysWorked') emp[field] = Math.min(30, Math.max(0, parseInt(value, 10) || 0));
    else emp[field] = String(value || '').slice(0, 120);
    dirty = true;
    const { lines, totals } = compute();
    UI.setText(`accPrDev${i}`, AccUI.money(lines[i].devengado));
    UI.setText(`accPrDed${i}`, AccUI.money(lines[i].deductions));
    UI.setText(`accPrNet${i}`, AccUI.money(lines[i].net));
    const tot = document.getElementById('accPrTotals');
    if (tot) tot.innerHTML = PayrollView.totalsBlock(totals);
    const det = document.getElementById('accPrDetail');
    if (det) det.innerHTML = PayrollView.detailTable(lines);
  }

  function addEmployee() {
    if (draft.status === 'pagada') return;
    draft.employees.push({ name: '', document: '', position: '', salary: Utils.parseMoney(params().minWage), daysWorked: 30, otherDeductions: 0 });
    dirty = true;
    render();
  }

  function removeEmployee(i) {
    if (draft.status === 'pagada') return;
    draft.employees.splice(i, 1);
    dirty = true;
    render();
  }

  function copyPrevious() {
    const prev = PayrollRunModel.all().filter(r => r.period < state.period && (r.employees || []).length).sort((a, b) => b.period.localeCompare(a.period))[0];
    if (!prev) return UI.toast('No hay una nómina anterior para copiar.', 'info');
    const existing = new Set(draft.employees.map(e => e.document).filter(Boolean));
    prev.employees.filter(e => !e.document || !existing.has(e.document)).forEach(e => draft.employees.push({
      name: e.name, document: e.document, position: e.position, salary: e.salary, daysWorked: 30, otherDeductions: 0
    }));
    dirty = true;
    render();
    UI.toast(`Empleados copiados de ${Accounting.periodLabel(prev.period)}.`);
  }

  function validate() {
    if (!draft.employees.length) { UI.toast('Agrega al menos un empleado.', 'error'); return false; }
    if (draft.employees.some(e => !String(e.name || '').trim() || Utils.parseMoney(e.salary) <= 0)) {
      UI.toast('Cada empleado necesita nombre y salario.', 'error');
      return false;
    }
    return AccCtl.ensureOpen(`${state.period}-01`);
  }

  function save(silent) {
    if (!draft || draft.status === 'pagada' || !validate()) return false;
    const { lines, totals } = compute();
    const existing = PayrollRunModel.get(draft.id);
    PayrollRunModel.save({
      ...(existing || { createdBy: Session.uid(), createdAt: Utils.nowISO() }),
      id: draft.id, period: state.period, status: 'borrador', paidAt: '',
      employees: lines, totals
    });
    dirty = false;
    if (!silent) UI.toast(`Nómina de ${Accounting.periodLabel(state.period)} guardada.`);
    return true;
  }

  function openPay() {
    if (dirty && !save(true)) return;
    const run = PayrollRunModel.get(draft.id);
    if (!run || run.status !== 'borrador') return;
    UI.mountModal({ id: 'accPayrollPayModal', icon: 'banknote', tone: 'blue', title: `Pagar nómina de ${Accounting.periodLabel(run.period)}`,
      subtitle: `${(run.employees || []).length} empleado(s)`, body: PayrollView.payBody(run),
      foot: `${AccCtl.cancelBtn()}<button type="button" class="btn btn--primary" onclick="Payroll.pay()">${UI.icon('check')}<span>Marcar pagada</span></button>` });
  }

  // Asientos: salarios (pagados), aportes del empleador (por pagar) y provisión de prestaciones (por pagar)
  function pay() {
    const run = PayrollRunModel.get(draft && draft.id);
    if (!run || run.status !== 'borrador') return;
    const date = AccCtl.val('accPrPayDate');
    if (!AccCtl.DATE_RE.test(date)) return UI.toast('Indica la fecha de pago.', 'error');
    if (!AccCtl.ensureOpen(date)) return;
    const method = AccCtl.val('accPrPayMethod') || 'transferencia';
    const bankAccount = AccCtl.val('accPrPayBank');
    const t = run.totals || {};
    const label = Accounting.periodLabel(run.period);
    const base = { date, type: 'nomina', flow: 'salida', account: '5105', source: 'payroll', sourceId: run.id, reference: `Nómina ${run.period}` };
    if (t.devengado > 0) AccCtl.addLedger({ ...base, description: `Nómina ${label} · salarios y auxilio de transporte`, amount: t.devengado, retention: t.deductions, paymentMethod: AccCtl.ledgerMethod(method), bankAccount });
    if (t.contributions > 0) AccCtl.addLedger({ ...base, description: `Nómina ${label} · aportes seguridad social y parafiscales (empleador)`, amount: t.contributions, paymentMethod: 'credito' });
    if (t.benefits > 0) AccCtl.addLedger({ ...base, description: `Nómina ${label} · provisión prestaciones sociales`, amount: t.benefits, paymentMethod: 'credito' });
    PayrollRunModel.update(run.id, { status: 'pagada', paidAt: date, method, bankAccount, paidBy: Session.uid() });
    UI.closeModal('accPayrollPayModal');
    dirty = false;
    UI.toast(`Nómina de ${label} marcada como pagada y registrada en el libro.`);
  }

  async function remove() {
    const run = PayrollRunModel.get(draft && draft.id);
    if (!run || run.status !== 'borrador') return;
    const ok = await UI.confirm({ title: 'Eliminar nómina', message: `Se eliminará el borrador de nómina de <strong>${esc(Accounting.periodLabel(run.period))}</strong>.` });
    if (ok !== 'ok') return;
    PayrollRunModel.remove(run.id);
    dirty = false;
    UI.toast('Borrador de nómina eliminado.');
  }

  function init() {
    Nav.register('payroll', render);
  }

  return { init, render, setPeriod, setField, addEmployee, removeEmployee, copyPrevious, save, openPay, pay, remove };
})();

// =====================================================================
// SISTEMA CONTABLE (configuración)
// =====================================================================
const AccSettings = (() => {
  let dirty = false;
  let renderedStamp = null;

  function stamp() {
    const d = Settings.get('accounting');
    return d ? String(d.updatedAt || 'loaded') : null;
  }

  // Si hay cambios sin guardar, no se redibuja el formulario: solo se avisa
  function render() {
    if (dirty && document.getElementById('accSettingsForm')) {
      if (stamp() !== renderedStamp) {
        const n = document.getElementById('accSettingsNotice');
        if (n) n.innerHTML = `<div class="callout callout--amber acc-mb">${UI.icon('alert-triangle')}<div>La configuración se actualizó desde otro equipo. Al guardar se conservarán tus cambios del formulario; pulsa "Descartar cambios" para ver la versión más reciente.</div></div>`;
        UI.refreshIcons();
      }
      return;
    }
    renderedStamp = stamp();
    AccSettingsView.render(Accounting.settings());
  }

  function markDirty() { dirty = true; }

  function discard() {
    dirty = false;
    render();
  }

  function addBank() {
    const box = document.getElementById('accSetBanks');
    if (!box) return;
    box.insertAdjacentHTML('beforeend', AccSettingsView.bankRow({}));
    UI.refreshIcons();
    markDirty();
  }

  function read() {
    const v = AccCtl.val;
    const techRates = {};
    document.querySelectorAll('.acc-tech-rate').forEach(i => {
      const n = Utils.parseMoney(i.value);
      if (n > 0) techRates[i.dataset.uid] = n;
    });
    const bankAccounts = [...document.querySelectorAll('#accSetBanks .acc-bank-row')].map(r => ({
      name: r.querySelector('.acc-bank-name').value.trim().slice(0, 80),
      number: r.querySelector('.acc-bank-number').value.trim().slice(0, 40)
    })).filter(b => b.name || b.number);
    return {
      companyName: v('accSetCompany'), nit: v('accSetNit'), city: v('accSetCity'), address: v('accSetAddress'),
      phone: v('accSetPhone'), email: v('accSetEmail'),
      regime: v('accSetRegime') === 'no_responsable' ? 'no_responsable' : 'responsable_iva',
      niifGroup: v('accSetNiif') === 'grupo3' ? 'grupo3' : 'grupo2',
      fiscalYearStart: v('accSetFiscal') || '01-01',
      invoicePrefix: v('accSetPrefix').toUpperCase(),
      nextInvoiceNumber: parseInt(v('accSetNext'), 10) || 1,
      invoiceDueDays: Math.max(0, parseInt(v('accSetDueDays'), 10) || 0),
      ivaRate: AccCtl.rate('accSetIva'), retefuenteRate: AccCtl.rate('accSetRtf'), reteicaRate: AccCtl.rate('accSetIca'),
      techRatePerVisit: AccCtl.money('accSetTechRate'),
      techPaymentAccount: v('accSetTechAcc') === '5110' ? '5110' : '7205',
      techRates, bankAccounts,
      openingCash: AccCtl.money('accSetOpening'), openingCashDate: v('accSetOpeningDate'),
      policies: v('accSetPolicies').slice(0, 20000), internalControl: v('accSetControl').slice(0, 20000),
      payroll: {
        minWage: AccCtl.money('accSetMinWage'), transportAid: AccCtl.money('accSetTransport'),
        arlRate: AccCtl.rate('accSetArl'), healthEmployee: AccCtl.rate('accSetHealthEmp'), pensionEmployee: AccCtl.rate('accSetPensionEmp'),
        healthEmployer: AccCtl.rate('accSetHealthEr'), pensionEmployer: AccCtl.rate('accSetPensionEr'),
        ccfRate: AccCtl.rate('accSetCcf'), icbfRate: AccCtl.rate('accSetIcbf'), senaRate: AccCtl.rate('accSetSena'),
        exonerated: AccCtl.checked('accSetExonerated')
      }
    };
  }

  function validate(d) {
    if (!d.companyName) return 'Escribe la razón social.';
    if (!/^[A-Z0-9]{1,8}$/.test(d.invoicePrefix)) return 'El prefijo de factura solo admite letras y números (máx. 8).';
    if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d.fiscalYearStart)) return 'El inicio del año fiscal debe tener el formato MM-DD (p. ej. 01-01).';
    if (d.payroll.minWage <= 0) return 'Indica el salario mínimo vigente.';
    if (d.ivaRate > 1 || d.retefuenteRate > 1 || d.reteicaRate > 1) return 'Revisa las tarifas: deben estar en porcentaje (p. ej. 19).';
    return '';
  }

  async function save(btn) {
    if (!document.getElementById('accSettingsForm')) return;
    const data = read();
    const error = validate(data);
    if (error) return UI.toast(error, 'error');
    const done = UI.setButtonBusy(btn, 'Guardando…');
    // Se limpia antes de guardar: Settings.save avisa el cambio de inmediato y la vista debe redibujarse
    dirty = false;
    try {
      // Los períodos cerrados y el calendario tributario se gestionan aparte: se conservan los vigentes
      const current = Accounting.settings();
      await AccCtl.saveSettings({ ...data, closedPeriods: current.closedPeriods, taxCalendar: current.taxCalendar });
      UI.toast('Configuración contable guardada.');
    } finally {
      done();
    }
    render();
  }

  async function closePeriod() {
    const p = AccCtl.val('accSetClosePeriod');
    if (!AccCtl.PERIOD_RE.test(p)) return UI.toast('Selecciona el mes a cerrar.', 'error');
    if (p >= Accounting.currentPeriod()) return UI.toast('Solo se pueden cerrar meses ya terminados.', 'error');
    const current = Accounting.settings().closedPeriods;
    if (current.includes(p)) return UI.toast('Ese período ya está cerrado.', 'info');
    const ok = await UI.confirm({ title: `Cerrar ${Accounting.periodLabel(p)}`, icon: 'lock', tone: 'amber',
      message: 'No se podrán registrar, editar ni eliminar movimientos con fecha en ese mes hasta que se reabra.',
      actions: [{ value: 'ok', label: 'Cerrar período', variant: 'primary', icon: 'lock' }] });
    if (ok !== 'ok') return;
    await AccCtl.saveSettings({ closedPeriods: [...current, p].sort() });
    UI.toast(`Período ${Accounting.periodLabel(p)} cerrado.`);
    if (!dirty) render();
  }

  async function reopenPeriod(p) {
    if (!AccCtl.PERIOD_RE.test(p)) return;
    const ok = await UI.confirm({ title: `Reabrir ${Accounting.periodLabel(p)}`, icon: 'unlock', tone: 'amber',
      message: 'Se permitirá de nuevo modificar movimientos de ese mes. Hazlo solo para correcciones autorizadas.',
      actions: [{ value: 'ok', label: 'Reabrir', variant: 'danger', icon: 'unlock' }] });
    if (ok !== 'ok') return;
    await AccCtl.saveSettings({ closedPeriods: Accounting.settings().closedPeriods.filter(c => c !== p) });
    UI.toast(`Período ${Accounting.periodLabel(p)} reabierto.`);
    if (!dirty) render();
  }

  function init() {
    Nav.register('accounting-settings', render);
  }

  return { init, render, markDirty, discard, addBank, save, closePeriod, reopenPeriod };
})();
