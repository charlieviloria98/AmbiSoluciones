/**
 * AMBISOLUCIONES CRM · REGISTRO DE ACTIVIDADES / ACTA DEL SERVICIO (PDF)
 * Sigue el formato impreso "Registro de actividades": datos del cliente, modalidad y
 * actividades, productos, anotaciones y firmas, más la lista de chequeo y las fotos.
 * Documento con membrete oficial que deja constancia de lo realizado en la visita:
 * lista de chequeo, observaciones, registro fotográfico y las firmas del técnico,
 * el cliente y la gerencia. No incluye precios ni valores.
 */
const ServiceReport = (() => {
  const P = PdfEngine.parts;
  const e = P.esc;

  function row(label, value) {
    return `<tr class="kt"><td style="text-align:left"><b>${label}</b></td><td style="text-align:left">${value}</td></tr>`;
  }

  // Barra verde de cada sección, como en el formato impreso
  function bar(title, cols) {
    return `<tr class="kt kn"><th colspan="${cols}" style="background:#0B4A25; border-color:#0B4A25; color:#FFFFFF; font-size:11pt; padding:1.4mm 3.18mm">${title}</th></tr>`;
  }

  function activityHtml(wo) {
    const groups = ActivityLog.summary(wo);
    if (!groups.length) return '';
    return `
      ${P.GAP}
      <table class="wt">
        <colgroup><col><col style="width:30mm"><col style="width:58mm"></colgroup>
        <thead>${bar('MODALIDAD DE SERVICIO Y ACTIVIDADES REALIZADAS', 3)}
          <tr class="kt kn"><th>Actividad</th><th class="c">Área / cant.</th><th>Área(s) / detalles</th></tr></thead>
        <tbody>${groups.map(g => `
          <tr class="kt kn"><td colspan="3" style="text-align:left; background:#EAF5EC"><b>${e(g.label)}</b></td></tr>
          ${g.rows.map(r => `<tr class="kt"><td style="text-align:left">${e(r.label)}</td><td class="c">${e(r.qty || '')}</td><td style="text-align:left">${e(r.detail || '')}</td></tr>`).join('')}`).join('')}
        </tbody>
      </table>`;
  }

  function productsHtml(wo) {
    const products = ActivityLog.products(wo);
    if (!products.length) return '';
    return `
      ${P.GAP}
      <table class="wt">
        <colgroup><col><col style="width:30mm"><col style="width:58mm"></colgroup>
        <thead>${bar('DETALLE DE PRODUCTOS SUMINISTRADOS / UTILIZADOS', 3)}
          <tr class="kt kn"><th>Producto / insumo / servicio</th><th class="c">Cantidad</th><th>Área de labor / m² / destino</th></tr></thead>
        <tbody>${products.map(p => `<tr class="kt"><td style="text-align:left">${e(p.name || '')}</td><td class="c">${e(p.qty || '')}</td><td style="text-align:left">${e(p.detail || '')}</td></tr>`).join('')}</tbody>
      </table>`;
  }

  function signatureCell(sig, role, extra = '') {
    const img = sig && Utils.safeDataImage(sig.dataUrl)
      ? `<img src="${Utils.safeDataImage(sig.dataUrl)}" alt="" style="height:20mm; max-width:100%; object-fit:contain; display:block; margin:0 auto 1mm;">`
      : '<div style="height:21mm"></div>';
    return `
      <td style="border:0; padding:0 3mm; vertical-align:bottom; text-align:center; width:33%;">
        ${img}
        <p style="border-top:0.75pt solid #000; padding-top:3pt; font-size:10pt; line-height:12pt; text-align:center"><b>${e((sig && sig.name) || '')}</b></p>
        <p style="font-size:9pt; line-height:11pt; text-align:center">${e(role)}</p>
        ${extra ? `<p style="font-size:9pt; line-height:11pt; text-align:center">${extra}</p>` : ''}
      </td>`;
  }

  /**
   * @param {object} wo          orden de servicio completada
   * @param {Array}  evidences   fotos [{dataUrl, note}]
   */
  function buildHtml(wo, evidences = []) {
    const city = 'Barranquilla';
    const tasks = Array.isArray(wo.tasks) ? wo.tasks : [];
    const done = tasks.filter(t => t.done).length;
    const sig = wo.signatures || {};
    const manager = wo.managerSignature || Settings.get('manager_signature') || {};
    const times = ActivityLog.times(wo);
    const company = AppConfig.company;
    const timeRange = `${Utils.formatTime12h(wo.start)}${wo.end ? ' – ' + Utils.formatTime12h(wo.end) : ''}`;

    const taskRows = tasks.map((t, i) => `
      <tr class="kt">
        <td class="c">${i + 1}</td>
        <td style="text-align:left">${e(t.text)}</td>
        <td class="c">${t.done ? 'Realizada' : 'No realizada'}</td>
        <td style="text-align:left">${e(t.note || '')}</td>
      </tr>`).join('');

    const photos = evidences.filter(ev => ev && Utils.safeDataImage(ev.dataUrl));
    const photoRows = [];
    for (let i = 0; i < photos.length; i += 2) {
      const cell = ev => ev ? `
        <td style="vertical-align:top; text-align:center; width:50%">
          <img src="${Utils.safeDataImage(ev.dataUrl)}" alt="" style="max-width:100%; max-height:62mm; object-fit:contain; display:block; margin:0 auto 2mm;">
          <p style="font-size:9pt; line-height:11pt; text-align:left">${ev.kind === 'hallazgo' ? '<b>Hallazgo:</b> ' : ''}${e(ev.note || 'Registro de la visita')}</p>
        </td>` : '<td style="border:0"></td>';
      photoRows.push(`<tr class="kt">${cell(photos[i])}${cell(photos[i + 1])}</tr>`);
    }

    return `
      <div class="qdoc">
        ${P.para(P.formatLetterDate(city), 'tl')}
        ${P.GAP}
        ${P.para(`<b>Señores: ${e(wo.company)}</b>`, 'tl')}
        ${wo.contactPerson ? P.para(`<b>Atn:</b> ${e(wo.contactPerson)}`, 'tl') : ''}
        ${P.GAP}
        ${P.heading('<b>REGISTRO DE ACTIVIDADES Y CONFORMIDAD DEL SERVICIO</b>', 'tl')}
        ${P.GAP8}
        ${P.para(`Por medio de la presente, <b>Ambisoluciones S.A.S.</b> (NIT ${company.nit}) deja constancia de las actividades técnicas ejecutadas en las instalaciones de <b>${e(wo.company)}</b>, verificadas en sitio y firmadas por el cliente.`)}
        ${P.GAP}
        <table class="wt">
          <colgroup><col style="width:46mm"><col></colgroup>
          <thead>${bar('DATOS GENERALES DEL CLIENTE', 2)}</thead>
          <tbody>
            ${row('Registro N°', e(WorkOrderModel.code(wo)))}
            ${row('Cliente', e(wo.company))}
            ${wo.site && wo.site.name ? row('Sede', e(wo.site.name)) : ''}
            ${row('Dirección', e(wo.address || 'Instalaciones del cliente'))}
            ${row('Contacto / responsable', e(wo.contactPerson || '—'))}
            ${row('Teléfono', e(wo.phone || '—'))}
            ${row('Fecha y hora programada', `${e(Utils.formatDateLong(wo.date))} · ${e(timeRange)}`)}
            ${times.entry ? row('Hora de entrada', e(times.entry)) : ''}
            ${times.exit ? row('Hora de salida', `${e(times.exit)}${times.duration ? ` (${e(times.duration)})` : ''}`) : ''}
            ${row('Tipo de visita', e(wo.meetingType || 'Visita técnica'))}
            ${row('Servicios', e((wo.services || []).join(' • ') || 'Servicio contratado'))}
            ${row('Técnico responsable', e(wo.technicianName || ''))}
          </tbody>
        </table>
        ${activityHtml(wo)}
        ${productsHtml(wo)}
        ${P.GAP}
        <table class="wt">
          <colgroup><col style="width:10mm"><col><col style="width:28mm"><col style="width:42mm"></colgroup>
          <thead>${bar(`LISTA DE CHEQUEO (${done} de ${tasks.length})`, 4)}<tr class="kt kn"><th class="c">#</th><th>Tarea</th><th class="c">Estado</th><th>Observación</th></tr></thead>
          <tbody>${taskRows || '<tr class="kt"><td colspan="4">Sin tareas asignadas.</td></tr>'}</tbody>
        </table>
        ${wo.observations ? `${P.GAP}${P.heading('<b>Anotaciones del servicio / recomendaciones</b>', 'tl')}${P.GAP8}${P.para(e(wo.observations).replace(/\n/g, '<br>'))}` : ''}
        ${photoRows.length ? `${P.GAP}${P.heading('<b>Registro fotográfico y evidencias</b>', 'tl')}${P.GAP8}<table class="wt"><colgroup><col><col></colgroup><tbody>${photoRows.join('')}</tbody></table>` : ''}
        ${P.GAP}
        ${P.para(`El cliente declara que revisó la lista de actividades anterior, que el servicio fue ejecutado en la fecha indicada y que recibió las recomendaciones del técnico.${sig.client && sig.client.at ? ` Firmado el ${e(Utils.formatTimestamp(sig.client.at))}.` : ''}`)}
        ${P.GAP}
        ${P.GAP8}
        <div class="kt">
          <table class="wt" style="border-spacing:0">
            <tbody><tr>
              ${signatureCell(sig.technician, 'Técnico responsable')}
              ${signatureCell(sig.client, `Cliente · ${wo.company}`, sig.client && sig.client.idNumber ? `C.C. / NIT ${e(sig.client.idNumber)}` : '')}
              ${signatureCell({ name: manager.name, dataUrl: manager.dataUrl }, manager.title || 'Gerencia · Ambisoluciones S.A.S.')}
            </tr></tbody>
          </table>
        </div>
        ${P.GAP}
        ${P.para(`<span style="font-size:9pt">Cualquier duda o inquietud referente al servicio puede comunicarla a nuestro teléfono <b>${company.servicePhone}</b> o al correo <b>${company.serviceEmail}</b>.</span>`, 'tl')}
      </div>`;
  }

  async function render(wo) {
    const evidences = await EvidenceStore.list(wo);
    return PdfEngine.renderDocument(buildHtml(wo, evidences));
  }

  function fileName(wo) {
    return `Acta_servicio_${Utils.safeFileName(wo.company)}_${wo.date || ''}_AmbiSoluciones.pdf`;
  }

  // Genera y descarga el acta directamente
  async function download(wo) {
    const rendered = await render(wo);
    const pdf = await PdfEngine.buildPdfFromPages(rendered);
    pdf.save(fileName(wo));
  }

  return { buildHtml, render, download, fileName };
})();
