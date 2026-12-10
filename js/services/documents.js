/**
 * AMBISOLUCIONES CRM · DOCUMENTOS DE NEGOCIO
 * Arma los documentos que se imprimen con el membrete oficial:
 *  - Cotización (plantillas "Control de plagas" y "Control de aseo") → PdfEngine.renderQuote
 *  - Orden de trabajo / especificación técnica para clientes (sin precios)
 */
const Documents = (() => {
  const P = PdfEngine.parts;

  // Plantilla sugerida para una cotización según sus servicios
  function detectQuoteTemplate(entity) {
    const q = (entity && entity.quoteData) || {};
    // La línea de la cotización (plagas, aseo, asesorías) define la plantilla
    if (QuoteNumber.isLine(q.line)) return QuoteNumber.LINES[q.line].template;
    if (q.pdfTemplate === 'plagas' || q.pdfTemplate === 'aseo') return q.pdfTemplate;
    const text = Utils.normalize([
      ...Utils.servicesOf(entity),
      ...(Array.isArray(q.items) ? q.items.map(i => i.desc || '') : [])
    ].join(' '));
    if (/plaga|fumig|roedor|desratiz|insect|mip\b/.test(text)) return 'plagas';
    if (/aseo|limpieza/.test(text)) return 'aseo';
    return 'plagas';
  }

  // Ficha técnica de un servicio (del catálogo o valores por defecto según el tipo)
  function serviceDetails(name) {
    const found = ServiceModel.resolve(name);
    if (found) {
      return {
        title: found.title,
        category: found.category || 'Servicio ambiental certificado',
        includes: found.includes || 'Procedimiento técnico ejecutado bajo la normativa ambiental vigente y protocolos de bioseguridad.',
        durability: found.durability || 'Garantía técnica de conformidad',
        materials: found.materials || 'Insumos con registro sanitario vigente',
        staff: found.staff || 'Personal técnico certificado',
        schedule: found.schedule || 'A convenir con el cliente'
      };
    }
    const n = Utils.normalize(name);
    if (/plaga|fumiga/.test(n)) {
      return {
        title: 'Manejo y Control Integral de Plagas',
        category: 'Desinfección y fumigación',
        includes: 'Inspección perimetral, aspersión focalizada, termonebulización en cielo raso y ductos, cebado de estaciones de control y expedición de certificado oficial de salubridad.',
        durability: '3 meses de garantía técnica',
        materials: 'Piretroides ecológicos biodegradables y geles sin olor',
        staff: '2 técnicos certificados en control de vectores',
        schedule: 'Nocturno o fines de semana (4 horas aprox.)'
      };
    }
    if (/residuo/.test(n)) {
      return {
        title: 'Gestión y Manejo Integral de Residuos',
        category: 'Recolección y disposición',
        includes: 'Recolección de residuos ordinarios y peligrosos (RESPEL), pesaje en sitio, transporte con manifiesto de carga y certificado de disposición final.',
        durability: 'Certificado de disposición final por manifiesto',
        materials: 'Contenedores rotulados, bolsas de alta densidad y precintos',
        staff: 'Conductor + 2 operarios con EPP completo',
        schedule: 'Rutas programadas de 6:00 a. m. a 2:00 p. m.'
      };
    }
    if (/ambiental|asesor/.test(n)) {
      return {
        title: 'Asesorías y Consultorías Ambientales',
        category: 'Auditorías y permisos',
        includes: 'Diagnóstico de cumplimiento normativo, asesoría en vertimientos, revisión documental y radicación del plan de manejo ante la autoridad ambiental.',
        durability: 'Concepto técnico con vigencia anual',
        materials: 'Formatos normativos homologados',
        staff: '1 ingeniero ambiental senior',
        schedule: 'Lunes a viernes, jornada diurna'
      };
    }
    return {
      title: name,
      category: 'Servicio especializado de saneamiento',
      includes: 'Inspección técnica preliminar, ejecución de actividades según protocolo corporativo e informe técnico final.',
      durability: 'Garantía técnica de conformidad',
      materials: 'Insumos certificados con ficha técnica (FDS/MSDS)',
      staff: 'Personal técnico calificado',
      schedule: 'A convenir según disponibilidad'
    };
  }

  function workOrderCode(entity) {
    const digits = String(entity.id || '').replace(/[^0-9A-Z]/gi, '').slice(-6).toUpperCase();
    return `OT-AMB-${new Date().getFullYear()}-${digits || '0001'}`;
  }

  // Orden de trabajo (especificación técnica sin precios) para un cliente
  function buildWorkOrderHtml(client) {
    const names = Utils.servicesOf(client).flatMap(s => s.split(/[•&,]/)).map(s => s.trim()).filter(Boolean);
    const services = (names.length ? names : ['Manejo y Control Integral de Plagas']).map(serviceDetails);
    const city = (client.quoteData && client.quoteData.city) || 'Barranquilla';
    const e = P.esc;

    const clientTable = `
      <table class="wt">
        <colgroup><col style="width:46mm"><col></colgroup>
        <tbody>
          <tr class="kt"><td style="text-align:left"><b>Cliente</b></td><td style="text-align:left">${e(client.company)}</td></tr>
          <tr class="kt"><td style="text-align:left"><b>NIT</b></td><td style="text-align:left">${e(client.nit || 'Por registrar')}</td></tr>
          <tr class="kt"><td style="text-align:left"><b>Contacto</b></td><td style="text-align:left">${e(client.contactPerson || '')}${client.phone ? ' · ' + e(client.phone) : ''}</td></tr>
          <tr class="kt"><td style="text-align:left"><b>Lugar del servicio</b></td><td style="text-align:left">${e(client.address || 'Instalaciones del cliente')}</td></tr>
          <tr class="kt"><td style="text-align:left"><b>Código</b></td><td style="text-align:left">${e(workOrderCode(client))}</td></tr>
        </tbody>
      </table>`;

    const serviceBlocks = services.map((s, i) => `
      ${P.GAP}
      ${P.heading(`<b>${i + 1}. ${e(s.title)}</b>`, 'tl')}
      ${P.para(`<i>${e(s.category)}</i>`, 'tl')}
      ${P.GAP8}
      ${P.para(`<b>Alcance del procedimiento:</b> ${e(s.includes)}`)}
      ${P.GAP8}
      <table class="wt">
        <colgroup><col style="width:46mm"><col></colgroup>
        <tbody>
          <tr class="kt"><td style="text-align:left"><b>Garantía</b></td><td style="text-align:left">${e(s.durability)}</td></tr>
          <tr class="kt"><td style="text-align:left"><b>Materiales e insumos</b></td><td style="text-align:left">${e(s.materials)}</td></tr>
          <tr class="kt"><td style="text-align:left"><b>Personal asignado</b></td><td style="text-align:left">${e(s.staff)}</td></tr>
          <tr class="kt"><td style="text-align:left"><b>Horario / duración</b></td><td style="text-align:left">${e(s.schedule)}</td></tr>
        </tbody>
      </table>`).join('');

    return `
      <div class="qdoc">
        ${P.para(P.formatLetterDate(city), 'tl')}
        ${P.GAP}
        ${P.para(`<b>Señores: ${e(client.company)}</b>`, 'tl')}
        ${client.contactPerson ? P.para(`<b>Atn:</b> ${e(client.contactPerson)}`, 'tl') : ''}
        ${P.para(`<b>Ciudad:</b> ${e(city)}`, 'tl')}
        ${P.GAP}
        ${P.heading('<b>ORDEN DE TRABAJO Y ESPECIFICACIÓN TÉCNICA DEL SERVICIO</b>', 'tl')}
        ${P.GAP}
        ${P.para(`Por medio del presente documento, <b>Ambisoluciones S.A.S.</b> relaciona el alcance técnico de los servicios contratados por <b>${e(client.company)}</b>, con el fin de coordinar su ejecución en sitio.`)}
        ${P.GAP}
        ${clientTable}
        ${serviceBlocks}
        ${client.notes ? `${P.GAP}${P.heading('<b>Condiciones operativas y requerimientos de planta</b>', 'tl')}${P.GAP8}${P.para(e(client.notes))}` : ''}
        ${P.GAP}
        ${P.heading('<b>Normativa y cumplimiento</b>', 'tl')}
        ${P.GAP8}
        ${P.bullet('Protocolos conforme al Decreto 1076 de 2015, la Resolución 2184 de 2019 y los lineamientos de salud pública vigentes.')}
        ${P.bullet('Productos con registro sanitario vigente, formulados para bajo impacto ambiental.')}
        ${P.bullet('Al finalizar cada labor se expide el certificado de ejecución técnica y se entregan las fichas técnicas de los insumos.')}
        ${P.GAP}
        ${P.GAP8}
        <div class="kt">
          <table class="wt" style="border-spacing:0">
            <colgroup><col><col></colgroup>
            <tbody>
              <tr>
                <td style="border:0; padding:0 8mm 0 0; vertical-align:top;">
                  <p style="border-top:0.75pt solid #000; padding-top:4pt;" class="tl"><b>${e(PdfEngine.COMPANY.signer)}</b></p>
                  <p class="tl">Director Comercial</p>
                  <p class="tl">AMBISOLUCIONES S.A.S.</p>
                </td>
                <td style="border:0; padding:0 0 0 8mm; vertical-align:top;">
                  <p style="border-top:0.75pt solid #000; padding-top:4pt;" class="tl"><b>${e(client.contactPerson || 'Representante del cliente')}</b></p>
                  <p class="tl">${e(client.company)}</p>
                  <p class="tl">Aceptación del alcance técnico</p>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function renderWorkOrder(client) {
    return PdfEngine.renderDocument(buildWorkOrderHtml(client));
  }

  return { detectQuoteTemplate, serviceDetails, workOrderCode, buildWorkOrderHtml, renderWorkOrder };
})();
