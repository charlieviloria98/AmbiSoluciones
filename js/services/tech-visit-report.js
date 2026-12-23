/**
 * AMBISOLUCIONES CRM · ACTA DE VISITA TÉCNICA (PDF)
 * Documento con membrete oficial de la visita técnica previa a la cotización:
 * área, hora de inicio y fin, tiempo transcurrido, ubicación al iniciar,
 * todo lo diligenciado en la lista de chequeo y la firma del cliente.
 */
const TechVisitReport = (() => {
  const P = PdfEngine.parts;
  const e = P.esc;

  function row(label, value) {
    return `<tr class="kt"><td style="text-align:left"><b>${label}</b></td><td style="text-align:left">${value}</td></tr>`;
  }

  function dateTime(iso) {
    if (!iso) return 'Sin registro';
    return `${e(Utils.formatDateLong(TechVisit.dateOf(iso)))} · ${e(Utils.formatTime12h(TechVisit.timeOf(iso)))}`;
  }

  function locationText(loc) {
    if (!loc) return 'Sin registro';
    if (loc.error) return e(loc.error);
    const lat = Number(loc.lat), lng = Number(loc.lng);
    if (!isFinite(lat) || !isFinite(lng)) return 'Sin registro';
    return `${lat.toFixed(6)}, ${lng.toFixed(6)}${loc.accuracy ? ` (precisión ±${Math.round(Number(loc.accuracy))} m)` : ''}<br>
      <span style="font-size:9pt">https://www.google.com/maps?q=${lat},${lng}</span>`;
  }

  function signatureCell(name, role, dataUrl, extra = '') {
    const img = Utils.safeDataImage(dataUrl)
      ? `<img src="${Utils.safeDataImage(dataUrl)}" alt="" style="height:20mm; max-width:100%; object-fit:contain; display:block; margin:0 auto 1mm;">`
      : '<div style="height:21mm"></div>';
    return `
      <td style="border:0; padding:0 3mm; vertical-align:bottom; text-align:center; width:50%;">
        ${img}
        <p style="border-top:0.75pt solid #000; padding-top:3pt; font-size:10pt; line-height:12pt; text-align:center"><b>${e(name || '')}</b></p>
        <p style="font-size:9pt; line-height:11pt; text-align:center">${e(role)}</p>
        ${extra ? `<p style="font-size:9pt; line-height:11pt; text-align:center">${extra}</p>` : ''}
      </td>`;
  }

  // Tablas por sección con lo diligenciado
  function sectionsHtml(visit) {
    const groups = [];
    TechVisit.summaryRows(visit).forEach(r => {
      let g = groups.find(x => x.title === r.section);
      if (!g) { g = { title: r.section, rows: [] }; groups.push(g); }
      g.rows.push(r);
    });
    if (!groups.length) return P.para('Sin datos diligenciados.');
    return groups.map((g, i) => `
      ${i ? P.GAP8 : ''}
      <table class="wt">
        <colgroup><col style="width:62mm"><col></colgroup>
        <thead><tr class="kt kn"><th colspan="2">${e(g.title)}</th></tr></thead>
        <tbody>${g.rows.map(r => `<tr class="kt"><td style="text-align:left">${e(r.label)}</td><td style="text-align:left">${e(r.value).replace(/\n/g, '<br>')}</td></tr>`).join('')}</tbody>
      </table>`).join('');
  }

  /**
   * @param {object} entity  prospecto o cliente
   * @param {object} visit   visita técnica (technicalVisits[])
   */
  function buildHtml(entity, visit) {
    const form = TechVisit.formOf(visit.area);
    const sig = visit.signature || {};
    const duration = visit.durationMs !== null && visit.durationMs !== undefined ? TechVisit.durationLabel(visit.durationMs) : 'Sin registro';
    return `
      <div class="qdoc">
        ${P.para(P.formatLetterDate('Barranquilla'), 'tl')}
        ${P.GAP}
        ${P.para(`<b>Señores: ${e(entity.company)}</b>`, 'tl')}
        ${entity.contactPerson ? P.para(`<b>Atn:</b> ${e(entity.contactPerson)}`, 'tl') : ''}
        ${P.GAP}
        ${P.heading(`<b>ACTA DE VISITA TÉCNICA${form ? ' · ' + e(form.label.toUpperCase()) + ' (' + e(form.code) + ')' : ''}</b>`, 'tl')}
        ${P.GAP8}
        ${P.para(`<b>Ambisoluciones S.A.S.</b> deja constancia de la visita técnica realizada en las instalaciones de <b>${e(entity.company)}</b> para levantar la información necesaria para la propuesta de servicio.`)}
        ${P.GAP}
        <table class="wt">
          <colgroup><col style="width:52mm"><col></colgroup>
          <tbody>
            ${row('Cliente', e(entity.company))}
            ${entity.nit ? row('NIT', e(entity.nit)) : ''}
            ${row('Formato', e(form ? form.title : 'Visita técnica'))}
            ${row('Fecha de la visita', e(Utils.formatDateLong(visit.date)))}
            ${row('Inicio de la visita', dateTime(visit.startedAt))}
            ${row('Finalización', dateTime(visit.finishedAt))}
            ${row('Tiempo transcurrido', e(duration))}
            ${row('Ubicación al iniciar', locationText(visit.location))}
            ${row('Realizada por', e(visit.createdBy || ''))}
          </tbody>
        </table>
        ${P.GAP}
        ${P.heading('<b>Información levantada en la visita</b>', 'tl')}
        ${P.GAP8}
        ${sectionsHtml(visit)}
        ${P.GAP}
        ${P.para(`El cliente declara que revisó la información anterior y que corresponde a lo observado durante la visita.${sig.at ? ` Firmado el ${e(Utils.formatDateLong(TechVisit.dateOf(sig.at)))} a las ${e(Utils.formatTime12h(TechVisit.timeOf(sig.at)))}.` : ''}`)}
        ${P.GAP}
        ${P.GAP8}
        <div class="kt">
          <table class="wt" style="border-spacing:0">
            <tbody><tr>
              ${signatureCell(visit.createdBy, 'Realizó la visita · Ambisoluciones S.A.S.', '')}
              ${signatureCell(sig.name, `Cliente · ${entity.company}`, sig.dataUrl, sig.idNumber ? `C.C. / NIT ${e(sig.idNumber)}` : '')}
            </tr></tbody>
          </table>
        </div>
      </div>`;
  }

  function fileName(entity, visit) {
    const form = TechVisit.formOf(visit.area);
    return `Visita_tecnica_${form ? form.code + '_' : ''}${Utils.safeFileName(entity.company)}_${visit.date || ''}_AmbiSoluciones.pdf`;
  }

  async function download(entity, visit) {
    const rendered = await PdfEngine.renderDocument(buildHtml(entity, visit));
    const pdf = await PdfEngine.buildPdfFromPages(rendered);
    pdf.save(fileName(entity, visit));
  }

  return { buildHtml, download, fileName };
})();
