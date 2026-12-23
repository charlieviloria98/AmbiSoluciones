/**
 * VISTA · REGISTRO DE ACTIVIDADES
 * Formulario del técnico (modalidad, actividades y productos) y su resumen
 * de solo lectura para la supervisión y para la firma del cliente.
 */
const ActivityLogView = (() => {
  const max = () => ActivityForm.maxText;

  function itemRow(item, value = {}) {
    return `
      <div class="act-item" data-act-item="${item.key}">
        <label class="act-item__check"><input type="checkbox" ${value.on ? 'checked' : ''}><span>${esc(item.label)}</span></label>
        ${item.qty ? `<input type="text" inputmode="decimal" class="input input--sm act-item__qty" data-act-qty maxlength="${max()}" value="${esc(value.qty || '')}" placeholder="${esc(item.qty)}" aria-label="${esc(item.label)}: ${esc(item.qty)}">` : ''}
        ${item.detail ? `<input type="text" class="input input--sm act-item__detail" data-act-detail maxlength="${max()}" value="${esc(value.detail || '')}" placeholder="${esc(item.detail)}" aria-label="${esc(item.label)}: ${esc(item.detail)}">` : ''}
      </div>`;
  }

  const LISTS = {
    others: { name: 'Actividad realizada', qty: 'Cant. / m²', detail: 'Área(s) o detalles' },
    products: { name: 'Producto / insumo / servicio', qty: 'Cantidad', detail: 'Área de labor / m² / destino' }
  };

  function listRow(list, row = {}) {
    const l = LISTS[list];
    const input = (key, extra) => `<input type="text" class="input input--sm" data-act-${key} maxlength="${max()}" value="${esc(row[key] || '')}" placeholder="${l[key]}" aria-label="${l[key]}" ${extra || ''}>`;
    return `
      <div class="act-row" data-act-row>
        ${input('name')}${input('qty')}${input('detail')}
        <button type="button" class="icon-btn icon-btn--sm" onclick="TechWork.removeActivityRow(this)" aria-label="Quitar fila">${UI.icon('x')}</button>
      </div>`;
  }

  function listHtml(list, rows, addLabel) {
    return `
      <div class="act-rows" data-act-list="${list}">${rows.map(r => listRow(list, r)).join('')}</div>
      <button type="button" class="tv-add" onclick="TechWork.addActivityRow('${list}')">${UI.icon('plus')}<span>${addLabel}</span></button>`;
  }

  function formHtml(wo) {
    const a = ActivityLog.of(wo);
    return `
      <div id="woActivity" data-wo="${esc(wo.id)}" oninput="TechWork.onActivity(event)" onchange="TechWork.onActivity(event)">
        <div class="panel">
          <div class="panel__title">${UI.icon('clipboard-pen')}Modalidad de servicio y actividades realizadas</div>
          <p class="act-hint">Marca la modalidad y lo que hiciste. La hora de entrada quedó registrada: <b>${esc(ActivityLog.times(wo).entry || 'sin registro')}</b>.</p>
          ${ActivityForm.groups.map(g => `
            <div class="act-group">
              <label class="act-group__head"><input type="checkbox" data-act-group="${g.key}" ${a.groups[g.key] ? 'checked' : ''}>${UI.icon(g.icon)}<span>${esc(g.label)}</span></label>
              <div class="act-group__body" ${a.groups[g.key] ? '' : 'hidden'}>${g.items.map(i => itemRow(i, a.items[i.key])).join('')}</div>
            </div>`).join('')}
          ${listHtml('others', a.others, 'Añadir otra actividad')}
        </div>
        <div class="panel">
          <div class="panel__title">${UI.icon('flask-conical')}Productos suministrados / utilizados</div>
          ${listHtml('products', a.products.length ? a.products : [{}], 'Añadir producto')}
        </div>
      </div>`;
  }

  const line = r => `<div class="act-line"><span>${esc(r.label || r.name || '—')}</span><b>${esc(r.qty || '')}</b><small>${esc(r.detail || '')}</small></div>`;

  /** Resumen de solo lectura (sin paneles). '' si no hay nada registrado */
  function summaryHtml(wo) {
    const groups = ActivityLog.summary(wo);
    const products = ActivityLog.products(wo);
    return groups.map(g => `<div class="act-sum"><div class="act-sum__title">${esc(g.label)}</div>${g.rows.map(line).join('')}</div>`).join('')
      + (products.length ? `<div class="act-sum"><div class="act-sum__title">Productos suministrados / utilizados</div>${products.map(line).join('')}</div>` : '');
  }

  function timesHtml(wo) {
    const t = ActivityLog.times(wo);
    if (!t.entry) return '';
    const fact = (label, value) => (value ? `<div class="tv-fact"><small>${label}</small><b>${esc(value)}</b></div>` : '');
    return `<div class="tv-facts">${fact('Hora de entrada', t.entry)}${fact('Hora de salida', t.exit)}${fact('Permanencia', t.duration)}</div>`;
  }

  function panel(wo, editable) {
    if (editable) return formHtml(wo);
    if (wo.status === 'asignada') return '';
    const body = summaryHtml(wo);
    if (!body && !wo.startedAt) return '';
    return `
      <div class="panel">
        <div class="panel__title">${UI.icon('clipboard-pen')}Registro de actividades</div>
        ${timesHtml(wo)}
        ${body || '<p class="muted">Sin actividades registradas en el formato.</p>'}
      </div>`;
  }

  return { panel, listRow, summaryHtml, timesHtml };
})();
