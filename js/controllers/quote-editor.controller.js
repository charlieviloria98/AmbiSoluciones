/**
 * CONTROLADOR · EDITOR DE COTIZACIONES
 * Construye la cotización (ítems, IVA, cronograma) y la guarda en entity.quoteData.
 * Funciona para prospectos y también para clientes (cotización aceptada).
 */
const QuoteEditor = (() => {
  let target = null; // { type, id }

  const DEFAULT_SCOPE = 'El presente valor corresponde al (1) servicio de Control de plagas de las oficinas por método de Aspersión, Nebulización si se requiere con insecticidas de alta residualidad que permitan el control y Control de roedores que de acuerdo a cada característica de las oficinas se hará la aplicación se harán las recomendaciones pertinentes de frecuencia.';
  const DEFAULT_SCHEDULE_TITLE = '1. PLAN Y ALCANCE DEL SERVICIO (Visita Quincenal de Control)';
  const DEFAULT_PHASES = [
    {
      period: 'Semana 1',
      phase: 'Instalación y Saturación',
      actions: 'Control de plagas general, enfocado a insectos rastreros y voladores (cucarachas, hormigas, moscas, mosquitos) además del Control de roedores',
      goal: 'Controlar cucarachas en lokers, zonas de alimentación y sala de ventas y oficinas. Aplicación de cebos para roedores y mantener niveles poblacionales.'
    },
    {
      period: 'Semana 3',
      phase: 'Refuerzo y Relevo',
      actions: 'Revisión de consumos, reposición de cebos y rotación de ingrediente activo (evita recelo al cebo). Retiro de especímenes.',
      goal: 'Eliminar a los individuos dominantes de la colonia.'
    }
  ];

  function entity() {
    return target ? CrmService.findEntity(target.type, target.id) : null;
  }

  function itemsBody() { return document.getElementById('quoteItemsTableBody'); }
  function phasesBody() { return document.getElementById('quoteScheduleTableBody'); }

  // ---------- Filas ----------
  function addItem(item = {}) {
    const tr = document.createElement('tr');
    const price = Utils.parseMoney(item.unitPrice);
    tr.innerHTML = `
      <td><textarea class="qe-input qe-desc" rows="1" placeholder="Ej: SERVICIO CONTROL DE PLAGAS SEDE PRINCIPAL" style="font-weight:600">${esc(item.desc || '')}</textarea></td>
      <td><input type="number" min="1" step="1" class="qe-input qe-qty" value="${esc(item.qty || 1)}" style="text-align:center; font-weight:700"></td>
      <td><input type="text" class="qe-input qe-unit" value="${esc(item.unit || 'Und')}" style="text-align:center"></td>
      <td><input type="text" class="qe-input qe-price" inputmode="numeric" value="${price ? esc(Utils.formatMoney(price)) : ''}" placeholder="$ 0" style="text-align:right; font-weight:700"></td>
      <td><span class="qe-subtotal">$ 0</span></td>
      <td class="c"><button type="button" class="icon-btn icon-btn--sm icon-btn--danger" data-remove-row data-tip="Quitar">${UI.icon('trash-2')}</button></td>`;
    itemsBody().appendChild(tr);
    UI.refreshIcons();
    recalc();
    return tr;
  }

  function addPhase(phase = {}) {
    const body = phasesBody();
    const n = body.querySelectorAll('tr').length;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input type="text" class="qe-input qe-period" value="${esc(phase.period || `Semana ${n * 2 + 1}`)}" style="font-weight:700"></td>
      <td><textarea class="qe-input qe-phase" rows="2" placeholder="Ej: Instalación y saturación" style="font-weight:600">${esc(phase.phase || '')}</textarea></td>
      <td><textarea class="qe-input qe-actions" rows="3" placeholder="Acciones técnicas…">${esc(phase.actions || '')}</textarea></td>
      <td><textarea class="qe-input qe-goal" rows="3" placeholder="Meta de control…">${esc(phase.goal || '')}</textarea></td>
      <td class="c"><button type="button" class="icon-btn icon-btn--sm icon-btn--danger" data-remove-row data-tip="Quitar">${UI.icon('trash-2')}</button></td>`;
    body.appendChild(tr);
    UI.refreshIcons();
    return tr;
  }

  function addFromCatalog(select) {
    const s = ServiceModel.get(select.value);
    select.value = '';
    if (!s) return;
    const e = entity();
    // Si solo hay una fila vacía, se reutiliza
    const rows = [...itemsBody().querySelectorAll('tr')];
    const emptyRow = rows.length === 1 && !rows[0].querySelector('.qe-desc').value.trim() && !Utils.parseMoney(rows[0].querySelector('.qe-price').value) ? rows[0] : null;
    if (emptyRow) emptyRow.remove();
    addItem({ desc: `SERVICIO ${s.title.toUpperCase()}${e ? ' - ' + e.company.toUpperCase() : ''}`, qty: 1, unit: 'Und', unitPrice: Utils.parseMoney(s.price) });
  }

  // ---------- Totales ----------
  function readItems() {
    return [...itemsBody().querySelectorAll('tr')].map(tr => {
      const qty = Math.max(0, parseInt(tr.querySelector('.qe-qty').value, 10) || 0);
      const unitPrice = Utils.parseMoney(tr.querySelector('.qe-price').value);
      return {
        desc: tr.querySelector('.qe-desc').value.trim(),
        qty: qty || 1,
        unit: tr.querySelector('.qe-unit').value.trim() || 'Und',
        unitPrice,
        subtotal: (qty || 1) * unitPrice
      };
    });
  }

  function recalc() {
    let subtotal = 0;
    itemsBody().querySelectorAll('tr').forEach(tr => {
      const qty = parseInt(tr.querySelector('.qe-qty').value, 10) || 0;
      const line = qty * Utils.parseMoney(tr.querySelector('.qe-price').value);
      tr.querySelector('.qe-subtotal').textContent = Utils.formatMoney(line);
      subtotal += line;
    });
    const includeIva = document.getElementById('quoteIncludeIva').checked;
    const iva = includeIva ? Math.round(subtotal * AppConfig.ivaRate) : 0;
    const total = subtotal + iva;
    UI.setText('quoteDisplaySubtotal', Utils.formatMoney(subtotal));
    UI.setText('quoteDisplayIva', Utils.formatMoney(iva));
    UI.setText('quoteDisplayTotal', Utils.formatMoney(total));
    return { subtotal, iva, total, includeIva };
  }

  // ---------- Abrir / guardar ----------
  function open(type, id) {
    const e = CrmService.findEntity(type, id);
    if (!e) return;
    target = { type, id };
    const q = e.quoteData || null;

    UI.setText('quoteEditorTitle', `${q ? 'Editar cotización' : 'Nueva cotización'} · ${e.company}`);
    UI.setText('quoteEditorSubtitle', `Para ${e.contactPerson || e.company}. Se genera en PDF con el membrete oficial.`);
    document.getElementById('quoteLine').value = QuoteNumber.lineOf(e);
    onLineChange();
    document.getElementById('quoteCity').value = (q && q.city) || 'Barranquilla';
    document.getElementById('quoteSubject').value = (q && q.subject) || '';
    document.getElementById('quoteScopeNotes').value = q ? (q.scopeNotes || '') : DEFAULT_SCOPE;
    document.getElementById('quoteScheduleTitle').value = (q && q.scheduleTitle) || DEFAULT_SCHEDULE_TITLE;
    document.getElementById('quoteIncludeIva').checked = q && q.totals ? q.totals.includeIva !== false : true;

    const picker = document.getElementById('quoteCatalogPicker');
    picker.innerHTML = '<option value="">+ Agregar desde catálogo…</option>' +
      ServiceModel.all().map(s => `<option value="${esc(s.id)}">${esc(s.title)} · ${esc(Utils.formatMoney(s.price))}</option>`).join('');

    itemsBody().innerHTML = '';
    phasesBody().innerHTML = '';

    if (q && Array.isArray(q.items) && q.items.length) {
      q.items.forEach(addItem);
    } else {
      const names = Utils.servicesOf(e);
      if (names.length) {
        names.forEach(n => {
          const svc = ServiceModel.resolve(n);
          addItem({ desc: `SERVICIO ${n.toUpperCase()} - ${e.company.toUpperCase()}`, qty: 1, unit: 'Und', unitPrice: svc ? Utils.parseMoney(svc.price) : 0 });
        });
      } else {
        addItem({ desc: `SERVICIO CONTROL DE PLAGAS ${e.company.toUpperCase()}`, qty: 1, unit: 'Und', unitPrice: 250000 });
      }
    }
    ((q && Array.isArray(q.schedule) && q.schedule.length) ? q.schedule : DEFAULT_PHASES).forEach(addPhase);

    recalc();
    UI.openModal('quoteEditorModal');
  }

  // Muestra el consecutivo con el sufijo de la línea elegida (el número se asigna al guardar)
  function onLineChange() {
    const e = entity();
    const line = Forms.value('quoteLine');
    const n = e && e.quoteData && e.quoteData.number;
    const suffix = (QuoteNumber.LINES[line] || QuoteNumber.LINES.plagas).code;
    const box = document.getElementById('quoteCodePreview');
    box.textContent = `COT - ${n ? String(n).padStart(4, '0') : '____'} - ${suffix}`;
    box.title = n ? 'Número asignado a esta cotización' : 'El número se asigna al guardar la cotización';
  }

  function close() {
    UI.closeModal('quoteEditorModal');
  }

  async function save(showPdf) {
    const e = entity();
    if (!e) return;
    const items = readItems().filter(i => i.desc || i.unitPrice > 0);
    if (items.length === 0) {
      UI.toast('Agrega al menos un servicio con su valor.', 'error');
      return;
    }
    const schedule = [...phasesBody().querySelectorAll('tr')].map(tr => ({
      period: tr.querySelector('.qe-period').value.trim(),
      phase: tr.querySelector('.qe-phase').value.trim(),
      actions: tr.querySelector('.qe-actions').value.trim(),
      goal: tr.querySelector('.qe-goal').value.trim()
    })).filter(s => s.period || s.phase || s.actions || s.goal);

    const totals = recalc();
    const quoteData = {
      ...(e.quoteData || {}),
      line: QuoteNumber.isLine(Forms.value('quoteLine')) ? Forms.value('quoteLine') : 'plagas',
      city: Forms.value('quoteCity') || 'Barranquilla',
      subject: Forms.value('quoteSubject'),
      items,
      schedule,
      scopeNotes: Forms.value('quoteScopeNotes'),
      scheduleTitle: Forms.value('quoteScheduleTitle') || DEFAULT_SCHEDULE_TITLE,
      totals,
      createdAt: (e.quoteData && e.quoteData.createdAt) || Utils.nowISO(),
      updatedAt: Utils.nowISO()
    };

    const patch = { quoteData };
    if (target.type === 'prospect') {
      patch.estimatedValue = Utils.formatMoney(totals.total);
      // Pasa a "Cotizando" si estaba en la primera etapa
      if (e.status === StatusModel.firstId() && StatusModel.has('cotizando')) patch.status = 'cotizando';
    } else if (target.type === 'client') {
      patch.contractedValue = Utils.formatMoney(totals.total);
    }
    const { type, id } = target;
    CrmService.modelFor(type).update(e.id, patch);
    close();

    // Consecutivo: se asigna una sola vez, la primera vez que se guarda la cotización
    let code = '';
    try {
      code = await QuoteNumber.ensure(type, id);
    } catch (err) {
      console.error('No se pudo asignar el consecutivo:', err);
    }
    Drawer.refresh();
    UI.toast(code
      ? `Cotización ${code} guardada: ${Utils.formatMoney(totals.total)}.`
      : `Cotización guardada: ${Utils.formatMoney(totals.total)}. El consecutivo se asignará al abrir el PDF (revisa la conexión).`, code ? 'success' : 'info');
    if (showPdf) QuotePdf.openQuote(type, id);
  }

  function init() {
    const modal = document.getElementById('quoteEditorModal');
    modal.addEventListener('input', e => {
      if (e.target.classList.contains('qe-price')) {
        const n = Utils.parseMoney(e.target.value);
        e.target.value = n ? Utils.formatMoney(n) : '';
      }
      if (e.target.matches('.qe-price, .qe-qty')) recalc();
      if (e.target.tagName === 'TEXTAREA' && e.target.classList.contains('qe-desc')) {
        e.target.style.height = 'auto';
        e.target.style.height = e.target.scrollHeight + 'px';
      }
    });
    modal.addEventListener('click', e => {
      const btn = e.target.closest('[data-remove-row]');
      if (!btn) return;
      const tr = btn.closest('tr');
      const body = tr.parentElement;
      if (body.querySelectorAll('tr').length > 1) tr.remove();
      else tr.querySelectorAll('input, textarea').forEach(i => { i.value = i.classList.contains('qe-qty') ? '1' : i.classList.contains('qe-unit') ? 'Und' : ''; });
      recalc();
    });
  }

  return { init, open, close, save, onLineChange, addItem, addPhase, addFromCatalog, recalc };
})();
