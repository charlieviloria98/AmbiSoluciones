/**
 * AMBISOLUCIONES S.A.S - GENERADOR DE COTIZACIONES EN PDF
 * ---------------------------------------------------------------
 * Réplica del formato Word oficial ("Control de Plagas.docx"):
 *  - Hoja tamaño carta (215,9 x 279,4 mm), márgenes laterales de 3 cm.
 *  - Arial 12 pt, interlineado sencillo de Word (14,9 pt), texto justificado.
 *  - Membrete oficial repetido en cada página: logo + redes arriba,
 *    hoja decorativa + datos de contacto abajo (posiciones medidas del Word).
 *  - Las tablas usan el estilo del Word: celdas separadas con borde gris claro.
 *
 * Cómo funciona:
 *  1. Se arma el documento como HTML continuo (sin páginas forzadas).
 *  2. Se calcula dónde cortar cada página sin partir líneas, filas de tabla
 *     ni dejar títulos huérfanos (igual que Word).
 *  3. Se dibuja cada página en un lienzo con su membrete y se genera el PDF.
 *  La vista previa muestra esas mismas páginas, así que lo que se ve es
 *  exactamente lo que se descarga.
 *
 * Depende de: html2pdf.bundle.min.js, membreteData.js y de app.js
 * (prospects, currentQuoteProspectId, showToast, saveProspectsToStorage).
 */
(function () {
  'use strict';

  // ===================================================================
  // MEDIDAS DEL FORMATO (en milímetros, tomadas del documento Word)
  // ===================================================================
  const PX_PER_MM = 96 / 25.4;
  const LAYOUT = {
    pageW: 215.9,
    pageH: 279.4,
    left: 30,
    right: 30,
    top: 47.3,
    bottom: 25,
    header: { x: 7.5, y: 12.5, w: 206.9, h: 30.2 },
    leaf: { x: 132.0, y: 203.6, w: 81.9, h: 62.3 },
    footer: { baseline: 257.98, phoneX: 55.5, emailLabelX: 81.76, emailX: 89.43, sizePt: 8 },
    gutter: 12, // margen extra a cada lado para tablas que sobresalen (como en el Word)
    scale: 2
  };
  LAYOUT.contentW = LAYOUT.pageW - LAYOUT.left - LAYOUT.right; // 155,9 mm
  LAYOUT.contentH = LAYOUT.pageH - LAYOUT.top - LAYOUT.bottom; // 207,1 mm
  LAYOUT.renderW = LAYOUT.contentW + LAYOUT.gutter * 2;

  const COMPANY = {
    signer: 'Diego Martinez',
    phone: '3203414088',
    footerPhone: '+57 3203414088',
    email: 'comercial@ambisoluciones.com'
  };

  const MONTHS_ES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const DEFAULT_ASEO_SUBJECT = 'Propuesta Comercial de Servicio integral de aseo';
  const DEFAULT_PLAGAS_SUBJECT = 'Propuesta técnico-económica manejo y control de plagas.';
  const DEFAULT_SCHEDULE_TITLE = '1. PLAN Y ALCANCE DEL SERVICIO (Visita Quincenal de Control)';

  // ===================================================================
  // HOJA DE ESTILOS DEL DOCUMENTO (equivalente a los estilos del Word)
  // ===================================================================
  const DOC_CSS = `
    .qwrap { width:${LAYOUT.renderW}mm; margin:0; padding:0 ${LAYOUT.gutter}mm; background:#FFFFFF; box-sizing:border-box; }
    .qdoc { width:${LAYOUT.contentW}mm; margin:0; padding:0; background:#FFFFFF; color:#000000;
      font-family: Arial, 'Liberation Sans', Helvetica, sans-serif; font-size:12pt; line-height:14.9pt;
      text-align:justify; font-weight:400; letter-spacing:0; word-spacing:0; }
    .qdoc * { box-sizing:border-box; }
    .qdoc p { margin:0; padding:0; }
    .qdoc b { font-weight:700; }
    .qdoc i { font-style:italic; }
    .qdoc .gap { height:14.9pt; }
    .qdoc .a8 { margin-bottom:8pt; }
    .qdoc .tl { text-align:left; }
    .qdoc .lnk { color:#0563C1; text-decoration:underline; }
    .qdoc .lnk11 { color:#0563C1; text-decoration:underline; font-size:11pt; }
    .qdoc .li { position:relative; padding-left:12.7mm; }
    .qdoc .li > .mk { position:absolute; left:6.35mm; top:0; }
    .qdoc .li > .mk.dot { top:6.3pt; width:4.2pt; height:4.2pt; border-radius:50%; background:#000000; }
    .qdoc .li.l2 { padding-left:25.4mm; }
    .qdoc .li.l2 > .mk { left:19.05mm; font-family:'Courier New', Courier, monospace; font-size:10pt; }
    .qdoc .flow { border:0.5pt solid #000000; background:#B4C6E7; padding:1pt 4pt; margin:0 -4.5pt;
      font-family: Calibri, Carlito, Arial, sans-serif; font-size:9pt; line-height:11.8pt; text-align:justify; }
    .qdoc table.wt { border-collapse:separate; border-spacing:0.53mm; margin:0 -0.53mm; width:calc(100% + 1.06mm); }
    .qdoc table.wt.wide { width:170mm; margin-left:-7.66mm; }
    .qdoc table.wt th, .qdoc table.wt td { border:0.75pt solid #C4C7C5; padding:2.12mm 3.18mm;
      vertical-align:middle; text-align:justify; font-size:12pt; line-height:14.9pt; font-weight:400; }
    .qdoc table.wt th { font-weight:700; text-align:left; }
    .qdoc table.wt .c { text-align:center; }
    .qdoc table.wt .nw { white-space:nowrap; text-align:left; }
    .qdoc table.wt td.notes { vertical-align:top; }
  `;

  function ensureDocStyles() {
    if (document.getElementById('quotePdfDocStyles')) return;
    const style = document.createElement('style');
    style.id = 'quotePdfDocStyles';
    style.textContent = DOC_CSS;
    document.head.appendChild(style);
  }

  // ===================================================================
  // UTILIDADES
  // ===================================================================
  function esc(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function money(value) {
    const n = Math.round(Number(value) || 0);
    return '$ ' + n.toLocaleString('es-CO');
  }

  function formatLetterDate(city) {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    return `${city}, ${day} de ${MONTHS_ES[now.getMonth()]} de ${now.getFullYear()}`;
  }

  const GAP = '<div class="gap"></div>';
  const GAP8 = '<div class="gap a8"></div>';
  const PAGE_BREAK = '<div class="page-break"></div>';

  // Párrafo que puede partirse entre páginas (por líneas, como en Word)
  function para(html, cls = '') {
    return `<p class="sp ${cls}">${html}</p>`;
  }

  // Título que debe quedar en la misma página que el contenido que lo sigue
  function heading(html, cls = '') {
    return `<p class="kt kn ${cls}">${html}</p>`;
  }

  function bullet(html, level = 1) {
    if (level === 2) return `<div class="sp li l2"><span class="mk">o</span>${html}</div>`;
    return `<div class="sp li"><span class="mk dot"></span>${html}</div>`;
  }

  function numbered(n, html) {
    // En Word el número toma el formato del texto (negrita si el texto lo está)
    const bold = /^<b>/.test(html.trim());
    return `<div class="sp li num"><span class="mk">${bold ? `<b>${n}.</b>` : `${n}.`}</span>${html}</div>`;
  }

  function mailLink(email, cls = 'lnk') {
    return `<span class="${cls}">${esc(email)}</span>`;
  }

  // ===================================================================
  // BLOQUES COMUNES DE LAS PLANTILLAS
  // ===================================================================
  function buildRecipientBlock(prospect, city) {
    return `
      ${para(`<b>Señores: ${esc(prospect.company)}</b>`, 'tl')}
      ${prospect.contactPerson ? para(`<b>Atn:</b> ${esc(prospect.contactPerson)}`, 'tl') : ''}
      ${para(`<b>Email:</b> ${prospect.email ? mailLink(prospect.email, 'lnk11') : 'Por confirmar'}`, 'tl')}
      ${para(`<b>Teléfono:</b> ${esc(prospect.phone || 'Por confirmar')}`, 'tl')}
      ${para(`<b>Ciudad:</b> ${esc(city)}`, 'tl')}
    `;
  }

  function buildIntroParagraphs() {
    return `
      ${para('En el dinámico entorno corporativo actual, la eficiencia operativa, la mitigación de riesgos y la seguridad jurídica no se logran a través de esfuerzos aislados, sino mediante la sincronización estratégica de sus procesos de soporte. En <b>Ambisoluciones</b>, no nos presentamos únicamente como un proveedor de servicios técnicos, sino como un aliado estratégico de alto nivel concebido bajo una premisa fundamental: un todo integral cuyas partes se complementan a la perfección.')}
      ${GAP}
      ${para('Nuestro portafolio consolida soluciones especializadas en gestión de residuos, Implementación de planes de Gestión Integral de Residuos (PGIRS – RESPEL). Aprovechamiento de residuos orgánicos, compost, abono orgánico, Capacitación y acompañamiento en los planes de gestión integral de Residuos, <b>Manejo Integrado de plagas, desinfección y limpieza de ambientes, sanitización y aseo</b>, saneamiento y tratamiento de aguas residuales. Aunque cada uno de estos servicios responde a necesidades técnicas específicas y normativas distintas, todos inciden de forma indirecta pero contundente en la continuidad de sus líneas de producción, el blindaje contra sanciones ambientales y la protección de su reconocimiento corporativo.')}
    `;
  }

  function buildLetterSignature() {
    return `
      <div class="kt">
        <p>Atentamente,</p>
        <p class="tl">${COMPANY.signer}</p>
        <p class="tl">Director comercial</p>
        <p class="tl">${COMPANY.phone}</p>
        <p class="tl">${mailLink(COMPANY.email)}</p>
      </div>
    `;
  }

  function buildClosingSignature() {
    return `
      <div class="kt">
        <p class="a8">Atentamente</p>
        ${GAP8}
        <p class="tl"><b>${COMPANY.signer}</b></p>
        <p class="tl">Director Comercial</p>
        <p class="tl">AMBISOLUCIONES S.A.S.</p>
        <p class="tl">Mail: ${mailLink(COMPANY.email)}</p>
        <p class="tl">Móvil: ${COMPANY.phone}</p>
      </div>
    `;
  }

  // Tabla de servicios y precios (estilo de la tabla "Propuesta Económica" del Word)
  function buildEconomicTable(q) {
    const items = Array.isArray(q.items) ? q.items : [];
    const totals = q.totals || { subtotal: 0, iva: 0, total: 0, includeIva: true };
    const showIva = totals.includeIva !== false;
    const summaryRows = showIva ? 3 : 2;
    const notes = q.scopeNotes || 'El presente valor corresponde al servicio de control de plagas y saneamiento ambiental de las instalaciones según las especificaciones técnicas acordadas.';

    const itemRows = items.map(it => {
      const qty = Number(it.qty) || 1;
      const unitPrice = Number(it.unitPrice) || 0;
      const subtotal = (it.subtotal !== undefined && it.subtotal !== null) ? Number(it.subtotal) : qty * unitPrice;
      return `
        <tr class="kt">
          <td>${esc(it.desc)}</td>
          <td class="c">${esc(qty)}</td>
          <td class="c">${esc(it.unit || 'Und')}</td>
          <td class="nw"><b>${money(unitPrice)}</b></td>
          <td class="nw"><b>${money(subtotal)}</b></td>
        </tr>`;
    }).join('');

    return `
      <table class="wt wide">
        <colgroup>
          <col>
          <col style="width:17mm">
          <col style="width:18mm">
          <col style="width:33mm">
          <col style="width:33mm">
        </colgroup>
        <thead>
          <tr class="kt kn">
            <th>Descripción</th>
            <th class="c">Cant.</th>
            <th class="c">Und</th>
            <th>Vr. Unitario</th>
            <th>Subtotal</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
        <tbody class="kt">
          <tr>
            <td colspan="3" rowspan="${summaryRows}" class="notes">${esc(notes)}</td>
            <td><b>Subtotal</b></td>
            <td class="nw"><b>${money(totals.subtotal)}</b></td>
          </tr>
          ${showIva ? `
          <tr>
            <td><b>IVA 19%</b></td>
            <td class="nw"><b>${money(totals.iva)}</b></td>
          </tr>` : ''}
          <tr>
            <td><b>Total</b></td>
            <td class="nw"><b>${money(totals.total)}</b></td>
          </tr>
        </tbody>
      </table>
    `;
  }

  // Tabla del cronograma de fases (mismo estilo de tabla del Word)
  function buildScheduleSection(q) {
    const schedule = Array.isArray(q.schedule) ? q.schedule : [];
    if (schedule.length === 0) return '';

    const rows = schedule.map(s => `
      <tr class="kt">
        <td><b>${esc(s.period)}</b></td>
        <td><b>${esc(s.phase)}</b></td>
        <td>${esc(s.actions)}</td>
        <td>${esc(s.goal)}</td>
      </tr>`).join('');

    return `
      ${GAP}
      ${heading(`<b>${esc(q.scheduleTitle || DEFAULT_SCHEDULE_TITLE)}</b>`, 'tl')}
      ${GAP}
      <table class="wt wide">
        <colgroup>
          <col style="width:25mm">
          <col style="width:36mm">
          <col>
          <col>
        </colgroup>
        <thead>
          <tr class="kt kn">
            <th>Semana</th>
            <th>Fases del Servicio</th>
            <th>Acciones Técnicas a Realizar</th>
            <th>Meta de Control</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  // ===================================================================
  // PLANTILLA: CONTROL DE PLAGAS (réplica de "Control de Plagas.docx")
  // ===================================================================
  function buildPlagasDocumentHtml(prospect) {
    const q = prospect.quoteData;
    const city = q.city || 'Barranquilla';
    const company = esc(prospect.company);
    const subject = (q.subject && q.subject !== DEFAULT_ASEO_SUBJECT) ? q.subject : DEFAULT_PLAGAS_SUBJECT;
    const isBarranquilla = /barranquilla/i.test(city);
    const climateText = isBarranquilla ? 'adaptado al clima cálido-húmedo de Barranquilla.' : `adaptado a las condiciones ambientales de ${esc(city)}.`;

    return `
      <div class="qdoc">
        ${para(`<b>${esc(formatLetterDate(city))}</b>`, 'a8')}
        ${GAP8}
        ${GAP}
        ${buildRecipientBlock(prospect, city)}
        ${GAP}
        ${para(`<b>Ref.:</b> ${esc(subject)}`)}
        ${GAP}
        ${para('Cordial saludo.')}
        ${GAP}
        ${buildIntroParagraphs()}
        ${GAP}
        ${buildLetterSignature()}

        ${PAGE_BREAK}

        ${heading('<b>1. Marco Legal y Normativo Sanitario</b>')}
        ${GAP}
        ${para(`El Plan de Manejo Integrado de Plagas (MIP) está estructurado conforme a la normatividad sanitaria vigente en Colombia y los requerimientos de inspección de la <b>Secretaría Distrital de Salud de ${esc(city)}</b>:`)}
        ${GAP}
        <table class="wt">
          <colgroup>
            <col style="width:36.9mm">
            <col style="width:35.1mm">
            <col>
          </colgroup>
          <thead>
            <tr class="kt kn">
              <th>Norma</th>
              <th>Ente Regulador</th>
              <th>Requerimiento Sanitario Directo</th>
            </tr>
          </thead>
          <tbody>
            <tr class="kt">
              <td><b>Ley 9 de 1979</b></td>
              <td>Congreso de la República</td>
              <td>Código Sanitario Nacional. Obligatoriedad de control de vectores y roedores en edificaciones públicas y comerciales.</td>
            </tr>
            <tr class="kt">
              <td><b>Resolución 2674 de 2013</b></td>
              <td>MINSALUD / INVIMA</td>
              <td>Requisitos sanitarios para establecimientos comerciales y plazoletas de comida (Control Integral de Plagas obligatorio con fichas técnicas).</td>
            </tr>
            <tr class="kt">
              <td><b>Decreto 1843 de 1991</b></td>
              <td>MINSALUD</td>
              <td>Regulación del uso, manejo, aplicación y licencias de plaguicidas e insecticidas.</td>
            </tr>
            <tr class="kt">
              <td><b>Concepto Sanitario Distrital</b></td>
              <td>Sec. Salud ${esc(city)}</td>
              <td>Emisión de concepto favorable previo a auditorías en zonas comunes y locales comerciales.</td>
            </tr>
          </tbody>
        </table>
        ${GAP}
        ${heading('<b>2. Estrategia y Metodología Técnica (MIP)</b>')}
        ${GAP}
        ${para(`El plan utiliza la metodología <b>MIP (Manejo Integrado de Plagas)</b>, que prioriza barreras físicas, biológicas y cebado seguro por encima de la saturación química, ${climateText}`)}
        ${GAP}
        <div class="kt flow">[Diagnóstico y Mapeo] ---&gt; [Instalación de Estaciones] ---&gt; [Intervención Química/Mecánica] ---&gt; [Auditoría con Código QR] (Inspección de grietas) (Cebaderos y Lámparas UV) (Geles, Bloques, Aspersión, Nebulización) (Sube datos a la nube)</div>
        ${GAP}
        ${GAP}
        ${heading('<b>Plagas Objetivo</b>')}
        ${GAP}
        ${bullet('Roedores: Rata de alcantarilla (<i>Rattus norvegicus</i>), Rata de techo (<i>Rattus rattus</i>), Ratón casero (<i>Mus musculus</i>).')}
        ${GAP}
        ${bullet('Insectos Rastreros: Cucaracha germánica/alemana (<i>Blattella germanica</i> en cocinas/locales), Cucaracha americana (<i>Periplaneta americana</i> en alcantarillas/UAF), hormigas, arañas y ciempiés.')}
        ${GAP}
        ${bullet('Insectos Voladores: Mosca doméstica, mosca de la fruta, mosquitos/zancudos (<i>Aedes aegypti</i>).')}
        ${GAP}
        ${bullet('Control de Aves (Palomas): Ahuyentamiento ecológico y disuasión en fachadas/cubiertas. (Este se maneja como proyecto y tiene un costo adicional).')}
        ${GAP}
        ${GAP}
        ${heading('<b>Infraestructura de Control a Disposición del Cliente</b>')}
        ${GAP}
        ${numbered(1, '<b>Estaciones Cebaderas de Seguridad (Anillo Perimetral Exterior):</b>')}
        ${GAP}
        ${bullet('Cajas de polipropileno de alto impacto con cerradura de seguridad y llave de doble diente.')}
        ${GAP}
        ${bullet('Fijadas a piso o pared en el perímetro de las instalaciones para evitar ingesta por mascotas o transeúntes.')}
        ${GAP}
        ${bullet(`Cebo monodósico resistente a la humedad alta${isBarranquilla ? ' de Barranquilla' : ''} (bloques parafínicos).`)}
        ${GAP}
        ${numbered(2, '<b>Geles Alimenticios Específico:</b>')}
        ${GAP}
        ${bullet('Aplicación de gel cucarachicida con atrayente de feromonas en tableros eléctricos, motores de equipos donde aplique, tomacorrientes y grietas sin necesidad de evacuación.')}
        ${GAP}
        ${numbered(3, 'Lámparas Atrapa-Insectos Voladores con Lámina Adhesiva (Zonas de alimentos y UAF si se requieren):')}
        ${GAP}
        ${bullet('Reemplazo de los antiguos insectocutores de rejilla eléctrica (prohibidos por normatividad por fragmentación de insectos) por equipos UV con láminas pegajosas para conteo y trazabilidad. (La compra de estas son adicionales y son asumidas por el cliente).')}
        ${GAP}
        ${heading('<b>3. Zonas de Intervención y Frecuencias Operativas.</b>')}
        ${GAP}
        ${bullet('<b>UAF (Cuarto de Residuos) y Zonas Críticas:</b> Intervención <b>Quincenal</b> (Shock + Mantenimiento). Sinergia total con el PGIRS para eliminar vectores atrayentes.')}
        ${bullet('<b>Plazoleta de Comidas / Áreas de Alimentación:</b> Intervención <b>Quincenal</b> (Gel en motores y áreas de cocción + revisión de trampas de luz).')}
        ${bullet('<b>Zonas Comunes (Pasillos, Baños, Parqueaderos, Áreas Administrativas):</b> Intervención <b>Mensual</b>.')}
        ${bullet('<b>Línea Perimetral Externa de Roedores:</b> Inspección y reposición de cebos <b>Mensual</b>.')}
        ${GAP}
        ${heading('<b>4. Entregables, Informes y Certificación Sanitaria.</b>')}
        ${GAP}
        ${para(`Para garantizar que ${company} cumpla con el 100% de las exigencias de la <b>Secretaría de Salud Distrital</b>, se entregará:`)}
        ${GAP}
        ${numbered(1, '<b>Carpeta Sanitaria Digital y Física (Hoja de Vida del Sistema):</b>')}
        ${bullet('Fichas Técnicas y Hojas de Seguridad (MSDS) de todos los productos químicos (todos con Registro Sanitario MINSALUD/INVIMA).', 2)}
        ${bullet('Plano de Ubicación de Puntos de Control (Estaciones cebaderas, Trampas UV, Puntos de monitoreo).', 2)}
        ${bullet('Diagnóstico inicial de sellamiento y vulnerabilidades estructurales.', 2)}
        ${numbered(2, '<b>Certificado de Fumigación y Desinfección:</b>')}
        ${bullet('Expedido tras cada aplicación, indicando ingrediente activo, dosificación, áreas tratadas y vigencia del servicio.', 2)}
        ${GAP}
        ${GAP}
        ${heading('<b>5. Propuesta Económica Detallada</b>')}
        ${GAP}
        ${buildEconomicTable(q)}
        ${buildScheduleSection(q)}
        ${GAP}
        ${GAP}
        ${heading('<b>6. Valores Agregados.</b>')}
        ${GAP}
        ${bullet('Si se contrata en conjunto la <b>Implementación del PGIRS + Manejo Integrado de Plagas (MIP)</b>, se otorgará un <b>descuento del 15% sobre el cobro de la asesoría mensual de implementación del mismo.</b> y se unificarán los informes mensuales en una sola presentación ejecutiva para la Gerencia.', 2)}
        ${bullet('Diagnóstico Inicial de cada sede donde se analizará los niveles de vulnerabilidad de cada zona identificando los puntos críticos de control con las recomendaciones pertinentes y acciones de mejora.', 2)}
        ${bullet('Estaciones cebaderas perimetrales en comodato como parte del servicio sin costo adicional según requerimiento técnico.', 2)}
        ${bullet('Capacitaciones periódicas al personal donde se tocarán temas de manejo y control de plagas, Manejo de residuos y limpieza y desinfección.', 2)}
        ${bullet('Acompañamiento ante auditorías que realicen los entes reguladores como Secretaría de Salud.', 2)}
        ${bullet('Oportunidad de respuesta ante una emergencia de 2 a 48 horas de recibida la solicitud y de acuerdo a la operatividad del momento, horas y días.', 2)}
        ${GAP}
        ${GAP}
        ${heading('<b>7. Condiciones Comerciales</b>')}
        ${GAP}
        ${para('Validez de la oferta: 30 días calendario.')}
        ${GAP}
        ${para('Forma de pago: De contado (se revisará un descuento adicional) / crédito 30 días fecha de factura.')}
        ${GAP}
        ${para('Tiempo de entrega y ejecución: La entrega de los certificados se hará los 8 días hábiles después del mes vencido.')}
        ${GAP8}
        ${GAP8}
        ${para('Agradecemos de antemano su gestión para la oportuna asignación del inspector sanitario de la zona. Quedamos atentos a la confirmación de la fecha de la visita.', 'a8')}
        ${para(`Nuestra promesa es clara<b>:</b> Transformar el control de plagas y la gestión ambiental de ${company} de un "gasto obligatorio" a un sistema moderno, eficiente y libre de dolores de cabeza para la administración.`, 'a8')}
        ${buildClosingSignature()}
      </div>
    `;
  }

  // ===================================================================
  // PLANTILLA: CONTROL DE ASEO (mismo formato y membrete del Word)
  // ===================================================================
  function buildAseoDocumentHtml(prospect) {
    const q = prospect.quoteData;
    const city = q.city || 'Barranquilla';
    const subject = q.subject || DEFAULT_ASEO_SUBJECT;

    return `
      <div class="qdoc">
        ${para(`<b>${esc(formatLetterDate(city))}</b>`, 'a8')}
        ${GAP8}
        ${GAP}
        ${buildRecipientBlock(prospect, city)}
        ${GAP}
        ${para(`<b>Asunto:</b> ${esc(subject)}`)}
        ${GAP}
        ${para('Estimados señores:')}
        ${GAP}
        ${buildIntroParagraphs()}
        ${GAP}
        ${buildLetterSignature()}

        ${PAGE_BREAK}

        ${heading('<b>1. Propuesta Económica</b>')}
        ${GAP}
        ${buildEconomicTable(q)}
        ${buildScheduleSection(q)}
        ${GAP}
        ${GAP}
        ${heading('<b>2. Acuerdos Comerciales</b>')}
        ${GAP}
        ${heading('<b>Forma de pago</b>')}
        ${para('Estamos acogidos bajo la ley de Pago en Plazos Justos. Ley 2024 de julio 23 de 2020 - Decreto 1733 de diciembre 22 del 2020.')}
        ${GAP}
        ${para('<b>Validez de la oferta:</b> 30 días calendario.')}
        ${GAP}
        ${para('<b>Forma de pago:</b> De contado (se revisará un descuento adicional) / crédito 30 días fecha de factura.')}
        ${GAP}
        ${para('<b>Tiempo de entrega y ejecución:</b> La entrega de los certificados se hará los 8 días hábiles después del mes vencido.')}
        ${GAP}
        ${para('<b>Frecuencia sugerida:</b> Cuatrimestral')}
        ${GAP}
        ${para('Al finalizar el servicio, Ambisoluciones hará entrega de certificado de disposición final de los residuos, exigido por los distintos entes de control. Los cuales deben tener a su vez la autorización de gestor autorizado.')}
        ${GAP}
        ${para('<b>Número de visitas:</b> 1')}
        ${GAP}
        ${heading('<b>Disponibilidad del servicio:</b>')}
        ${para('De acuerdo a la disponibilidad de nuestro departamento de operaciones.')}
        ${GAP8}
        ${GAP8}
        ${buildClosingSignature()}
      </div>
    `;
  }

  function buildDocumentHtml(prospect, template) {
    const inner = template === 'plagas' ? buildPlagasDocumentHtml(prospect) : buildAseoDocumentHtml(prospect);
    return `<div class="qwrap">${inner}</div>`;
  }

  // ===================================================================
  // PAGINACIÓN: DÓNDE CORTAR CADA PÁGINA SIN PARTIR CONTENIDO
  // ===================================================================

  // Devuelve los rangos verticales (en px, relativos al documento) que no se pueden partir.
  function collectUnbreakableRanges(root, refTop) {
    const rootTop = refTop;
    const ranges = [];

    const rel = r => ({ top: r.top - rootTop, bottom: r.bottom - rootTop });

    const lineRangesOf = el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const lines = [];
      Array.from(range.getClientRects()).forEach(r => {
        if (r.height <= 0 || r.width <= 0) return;
        const rr = rel(r);
        const same = lines.find(l => Math.abs(l.top - rr.top) < 3 || (rr.top < l.bottom - 2 && rr.bottom > l.top + 2));
        if (same) {
          same.top = Math.min(same.top, rr.top);
          same.bottom = Math.max(same.bottom, rr.bottom);
        } else {
          lines.push(rr);
        }
      });
      return lines.sort((a, b) => a.top - b.top);
    };

    // Rango del "primer renglón" de un bloque (para mantener títulos con su contenido)
    const firstLineBottom = el => {
      if (!el) return null;
      if (el.tagName === 'TABLE') {
        const rows = el.querySelectorAll('tr');
        const target = rows[1] || rows[0];
        return target ? rel(target.getBoundingClientRect()).bottom : rel(el.getBoundingClientRect()).bottom;
      }
      if (el.classList.contains('sp')) {
        const lines = lineRangesOf(el);
        return lines.length ? lines[0].bottom : rel(el.getBoundingClientRect()).bottom;
      }
      return rel(el.getBoundingClientRect()).bottom;
    };

    const nextContentSibling = el => {
      let n = el.nextElementSibling;
      while (n && (n.classList.contains('gap') || n.classList.contains('page-break'))) n = n.nextElementSibling;
      return n;
    };

    // Párrafos: cada renglón es indivisible y, como en Word (control de líneas
    // viudas y huérfanas), nunca queda un solo renglón de un párrafo al inicio
    // o al final de una página.
    root.querySelectorAll('.sp').forEach(el => {
      const lines = lineRangesOf(el);
      lines.forEach(l => ranges.push(l));
      if (lines.length >= 2) {
        ranges.push({ top: lines[0].top, bottom: lines[1].bottom });
        ranges.push({ top: lines[lines.length - 2].top, bottom: lines[lines.length - 1].bottom });
      }
    });

    // Bloques completos indivisibles (filas, firma, recuadros, títulos)
    root.querySelectorAll('.kt').forEach(el => {
      const box = rel(el.getBoundingClientRect());
      let bottom = box.bottom;

      if (el.classList.contains('kn')) {
        if (el.tagName === 'TR') {
          // Encabezado de tabla: debe acompañar a la primera fila de datos
          const table = el.closest('table');
          const firstBodyRow = table ? table.querySelector('tbody tr') : null;
          if (firstBodyRow) bottom = Math.max(bottom, rel(firstBodyRow.getBoundingClientRect()).bottom);
        } else {
          const nextBottom = firstLineBottom(nextContentSibling(el));
          if (nextBottom !== null) bottom = Math.max(bottom, nextBottom);
        }
      }
      ranges.push({ top: box.top, bottom });
    });

    return ranges;
  }

  // root: el documento (.qdoc) dentro de la copia que html2pdf va a pintar.
  // refTop: borde superior de esa copia (el origen del lienzo).
  function computePageCuts(root, refTop) {
    const rootTop = refTop;
    const totalHeight = root.getBoundingClientRect().bottom - refTop;
    const pageHeight = LAYOUT.contentH * PX_PER_MM;
    const ranges = collectUnbreakableRanges(root, refTop);
    const forced = Array.from(root.querySelectorAll('.page-break'))
      .map(el => el.getBoundingClientRect().top - rootTop)
      .sort((a, b) => a - b);

    const pages = [];
    let start = 0;
    let guard = 0;

    while (start < totalHeight - 1 && guard++ < 200) {
      const limit = start + pageHeight;
      let cut;

      const forcedCut = forced.find(y => y > start + 1 && y < limit);
      if (forcedCut !== undefined) {
        cut = forcedCut;
      } else if (limit >= totalHeight) {
        cut = totalHeight;
      } else {
        cut = limit;
        let changed = true;
        while (changed) {
          changed = false;
          for (const r of ranges) {
            if (r.top < cut - 0.5 && r.bottom > cut + 0.5 && r.top > start + 1) {
              cut = r.top;
              changed = true;
            }
          }
        }
      }

      pages.push({ start, end: cut });
      start = cut;

      // Saltar espacios en blanco al inicio de una página después de un salto forzado
      const forcedHere = forced.find(y => Math.abs(y - cut) < 1);
      if (forcedHere !== undefined) start = forcedHere;
    }

    return pages;
  }

  // ===================================================================
  // RENDERIZADO DE PÁGINAS CON MEMBRETE
  // ===================================================================
  const imageCache = {};

  function loadImage(src) {
    if (!src) return Promise.resolve(null);
    if (imageCache[src]) return imageCache[src];
    imageCache[src] = new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    return imageCache[src];
  }

  function getSourceHost() {
    let host = document.getElementById('quotePdfSourceHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'quotePdfSourceHost';
      host.setAttribute('aria-hidden', 'true');
      host.style.cssText = 'position:fixed; left:-20000px; top:0; width:' + LAYOUT.renderW + 'mm; background:#FFFFFF; pointer-events:none; z-index:-1;';
      document.body.appendChild(host);
    }
    return host;
  }

  // Pinta el documento completo en un lienzo y calcula los cortes de página
  // sobre la misma copia que se pinta (así coinciden al píxel).
  async function renderContentCanvas(source) {
    const worker = window.html2pdf().set({
      margin: 0,
      html2canvas: { scale: LAYOUT.scale, useCORS: true, logging: false, backgroundColor: '#FFFFFF', scrollX: 0, scrollY: 0 },
      jsPDF: { unit: 'mm', format: [LAYOUT.renderW, LAYOUT.contentH], orientation: 'portrait' },
      pagebreak: { mode: [] }
    }).from(source);

    const container = await worker.toContainer().get('container');
    const clone = container.querySelector('.qwrap') || container.firstElementChild;
    clone.style.width = LAYOUT.renderW + 'mm';
    const root = container.querySelector('.qdoc');
    const cuts = computePageCuts(root, container.getBoundingClientRect().top);
    const cssWidth = container.getBoundingClientRect().width;

    const canvas = await worker.toCanvas().get('canvas');
    const overlay = await worker.get('overlay');
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);

    return { canvas, cuts, cssWidth };
  }

  function drawFooterText(ctx, pxPerMm) {
    const f = LAYOUT.footer;
    const fontPx = f.sizePt * (25.4 / 72) * pxPerMm;
    const y = f.baseline * pxPerMm;
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    ctx.font = `${fontPx}px Calibri, Carlito, Arial, sans-serif`;
    ctx.fillStyle = '#767171';
    ctx.fillText(COMPANY.footerPhone, f.phoneX * pxPerMm, y);
    ctx.fillText('Email:', f.emailLabelX * pxPerMm, y);
    ctx.fillStyle = '#0563C1';
    const ex = f.emailX * pxPerMm;
    ctx.fillText(COMPANY.email, ex, y);
    const w = ctx.measureText(COMPANY.email).width;
    ctx.fillRect(ex, y + fontPx * 0.12, w, Math.max(1, fontPx * 0.06));
    ctx.restore();
    return { x: f.emailX, y: f.baseline - 3, w: w / pxPerMm, h: 4 };
  }

  async function composePages(content) {
    const contentCanvas = content.canvas;
    const cuts = content.cuts;
    const [headerImg, leafImg] = await Promise.all([
      loadImage(window.AMBI_HEADER_BASE64 || 'img/membrete-header.png'),
      loadImage(window.AMBI_FOOTER_BASE64 || 'img/membrete-footer.png')
    ]);

    const pxPerMm = PX_PER_MM * LAYOUT.scale;
    const ratio = contentCanvas.width / content.cssWidth; // px de lienzo por px CSS
    const pageW = Math.round(LAYOUT.pageW * pxPerMm);
    const pageH = Math.round(LAYOUT.pageH * pxPerMm);
    const pages = [];
    let emailLink = null;

    cuts.forEach(cut => {
      const canvas = document.createElement('canvas');
      canvas.width = pageW;
      canvas.height = pageH;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, pageW, pageH);

      // 1. Contenido de la página
      const sy = Math.round(cut.start * ratio);
      const sh = Math.min(contentCanvas.height - sy, Math.round((cut.end - cut.start) * ratio));
      if (sh > 0) {
        const dw = (content.cssWidth / PX_PER_MM) * pxPerMm;
        const dh = sh * (dw / contentCanvas.width);
        const dx = (LAYOUT.left - LAYOUT.gutter) * pxPerMm;
        ctx.drawImage(contentCanvas, 0, sy, contentCanvas.width, sh, dx, LAYOUT.top * pxPerMm, dw, dh);
      }

      // 2. Hoja decorativa del pie (en Word va detrás del texto: se mezcla en modo "multiplicar")
      if (leafImg) {
        const l = LAYOUT.leaf;
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.drawImage(leafImg, l.x * pxPerMm, l.y * pxPerMm, l.w * pxPerMm, l.h * pxPerMm);
        ctx.restore();
      }

      // 3. Encabezado oficial (logo + redes sociales)
      if (headerImg) {
        const h = LAYOUT.header;
        ctx.drawImage(headerImg, h.x * pxPerMm, h.y * pxPerMm, h.w * pxPerMm, h.h * pxPerMm);
      }

      // 4. Datos de contacto del pie de página
      emailLink = drawFooterText(ctx, pxPerMm);

      pages.push(canvas);
    });

    return { pages, emailLink };
  }

  // Obtiene una instancia de jsPDF (html2pdf la trae internamente)
  async function createPdfDocument() {
    const probe = document.createElement('div');
    probe.style.cssText = 'width:10px;height:10px;background:#FFFFFF;';
    return window.html2pdf().set({
      margin: 0,
      image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 1, logging: false },
      jsPDF: { unit: 'mm', format: 'letter', orientation: 'portrait', compress: true }
    }).from(probe).toPdf().get('pdf');
  }

  async function buildPdfFromPages(rendered) {
    const pdf = await createPdfDocument();
    rendered.pages.forEach((canvas, i) => {
      if (i > 0) pdf.addPage('letter', 'portrait');
      pdf.setPage(i + 1);
      const data = canvas.toDataURL('image/jpeg', 0.95);
      pdf.addImage(data, 'JPEG', 0, 0, LAYOUT.pageW, LAYOUT.pageH, undefined, 'FAST');
      if (rendered.emailLink) {
        const e = rendered.emailLink;
        pdf.link(e.x, e.y, e.w, e.h, { url: 'mailto:' + COMPANY.email });
      }
    });
    return pdf;
  }

  // Genera las páginas (vista previa) y el PDF de una cotización
  async function generateQuoteDocument(prospect, template) {
    if (!window.html2pdf) throw new Error('No se cargó la librería html2pdf.');
    ensureDocStyles();

    const host = getSourceHost();
    host.innerHTML = buildDocumentHtml(prospect, template);
    const source = host.firstElementChild;

    if (document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch (e) { /* continuar */ }
    }

    try {
      const content = await renderContentCanvas(source);
      return await composePages(content);
    } finally {
      host.innerHTML = '';
      document.querySelectorAll('.html2pdf__overlay').forEach(el => el.remove());
    }
  }

  // ===================================================================
  // ESTADO DEL MODAL Y CACHÉ DEL DOCUMENTO GENERADO
  // ===================================================================
  let currentTemplate = 'plagas';
  let renderToken = 0;
  let lastRender = null; // { key, rendered }

  function quoteCacheKey(prospect, template) {
    const q = prospect.quoteData || {};
    return [prospect.id, template, q.updatedAt || '', prospect.company, prospect.contactPerson, prospect.email, prospect.phone].join('|');
  }

  async function getRendered(prospect, template) {
    const key = quoteCacheKey(prospect, template);
    if (lastRender && lastRender.key === key) return lastRender.rendered;
    const rendered = await generateQuoteDocument(prospect, template);
    lastRender = { key, rendered };
    return rendered;
  }

  function findCurrentProspect() {
    if (typeof prospects === 'undefined' || typeof currentQuoteProspectId === 'undefined') return null;
    return prospects.find(item => item.id === currentQuoteProspectId) || null;
  }

  function detectTemplate(prospect) {
    const q = prospect.quoteData || {};
    if (q.pdfTemplate === 'plagas' || q.pdfTemplate === 'aseo') return q.pdfTemplate;
    const servicesText = [
      ...(Array.isArray(prospect.services) ? prospect.services : []),
      prospect.service || '',
      ...(Array.isArray(q.items) ? q.items.map(i => i.desc || '') : [])
    ].join(' ').toLowerCase();
    if (/plaga|fumig|roedor|desratiz|insect|mip\b/.test(servicesText)) return 'plagas';
    if (/aseo|limpieza/.test(servicesText)) return 'aseo';
    return 'plagas';
  }

  function rememberTemplate(prospect, template) {
    if (!prospect || !prospect.quoteData || prospect.quoteData.pdfTemplate === template) return;
    prospect.quoteData.pdfTemplate = template;
    if (typeof saveProspectsToStorage === 'function') saveProspectsToStorage();
    if (window.firebaseSync) window.firebaseSync.saveDoc('prospects', prospect.id, prospect);
  }

  function setTemplateButtons(template) {
    const btnAseo = document.getElementById('btnPreviewAseo');
    const btnPlagas = document.getElementById('btnPreviewPlagas');
    if (!btnAseo || !btnPlagas) return;
    const on = (btn, color) => { btn.style.background = color; btn.style.color = '#FFFFFF'; btn.style.fontWeight = '700'; };
    const off = btn => { btn.style.background = 'transparent'; btn.style.color = '#475569'; btn.style.fontWeight = '600'; };
    if (template === 'aseo') { on(btnAseo, '#059669'); off(btnPlagas); } else { on(btnPlagas, '#0284C7'); off(btnAseo); }
  }

  function showPreviewMessage(container, html) {
    container.innerHTML = `
      <div style="background:#FFFFFF; border-radius:6px; padding:48px 24px; text-align:center; color:#334155; font-family:Arial, sans-serif; font-size:14px; max-width:816px; margin:0 auto;">
        ${html}
      </div>`;
  }

  async function renderPreview() {
    const container = document.getElementById('prospectQuotePdfContainer');
    const p = findCurrentProspect();
    if (!container || !p || !p.quoteData) return;

    const token = ++renderToken;
    showPreviewMessage(container, '<div style="font-weight:700; margin-bottom:6px;">Generando vista previa…</div><div style="color:#64748B;">Armando el documento con el membrete oficial.</div>');

    try {
      const rendered = await getRendered(p, currentTemplate);
      if (token !== renderToken) return;
      container.innerHTML = '';
      rendered.pages.forEach((canvas, i) => {
        const img = document.createElement('img');
        img.src = canvas.toDataURL('image/jpeg', 0.9);
        img.alt = `Página ${i + 1}`;
        img.style.cssText = 'display:block; width:100%; max-width:816px; height:auto; margin:0 auto 18px auto; background:#FFFFFF; box-shadow:0 8px 30px rgba(0,0,0,0.35);';
        container.appendChild(img);
      });
    } catch (err) {
      console.error('Error al generar la vista previa de la cotización:', err);
      if (token !== renderToken) return;
      showPreviewMessage(container, '<div style="font-weight:700; color:#B91C1C;">No se pudo generar la vista previa.</div><div style="color:#64748B; margin-top:6px;">Intenta de nuevo o recarga la página.</div>');
    }
  }

  function safeFileName(text) {
    return String(text || 'Cliente')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  function setButtonBusy(btn, busyHtml) {
    if (!btn) return () => {};
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = busyHtml;
    if (window.lucide) window.lucide.createIcons();
    return () => {
      btn.disabled = false;
      btn.innerHTML = original;
      if (window.lucide) window.lucide.createIcons();
    };
  }

  function notify(message) {
    if (typeof showToast === 'function') showToast(message);
  }

  // ===================================================================
  // API PÚBLICA (usada por index.html y app.js)
  // ===================================================================

  // Devuelven el HTML del documento (se conservan por compatibilidad)
  window.renderProspectQuotePdfHtml = function (prospect) {
    if (!prospect || !prospect.quoteData) return '';
    ensureDocStyles();
    return buildAseoDocumentHtml(prospect);
  };

  window.renderProspectQuotePlagasPdfHtml = function (prospect) {
    if (!prospect || !prospect.quoteData) return '';
    ensureDocStyles();
    return buildPlagasDocumentHtml(prospect);
  };

  window.switchQuotePdfTemplate = function (templateType) {
    currentTemplate = (templateType === 'aseo') ? 'aseo' : 'plagas';
    setTemplateButtons(currentTemplate);
    rememberTemplate(findCurrentProspect(), currentTemplate);
    renderPreview();
  };

  window.openProspectQuotePdfModal = function (prospect, defaultTemplate) {
    if (!prospect) prospect = findCurrentProspect();
    if (!prospect || !prospect.quoteData) {
      notify('No hay cotización guardada para este prospecto. Por favor realiza una primero.');
      return;
    }

    currentQuoteProspectId = prospect.id;

    const modal = document.getElementById('prospectQuotePdfModal');
    const titleEl = document.getElementById('prospectQuotePdfTitle');
    const subtitleEl = document.getElementById('prospectQuotePdfSubtitle');
    if (titleEl) titleEl.textContent = `Cotización: ${prospect.company}`;
    if (subtitleEl) subtitleEl.textContent = 'Elige entre Control de Aseo o Control de Plagas para previsualizar y descargar en PDF.';

    currentTemplate = (defaultTemplate === 'aseo' || defaultTemplate === 'plagas') ? defaultTemplate : detectTemplate(prospect);
    setTemplateButtons(currentTemplate);

    if (modal) {
      modal.classList.add('show');
      if (window.lucide) window.lucide.createIcons();
    }
    renderPreview();
  };

  window.closeProspectQuotePdfModal = function () {
    renderToken++;
    const modal = document.getElementById('prospectQuotePdfModal');
    if (modal) modal.classList.remove('show');
  };

  window.reopenProspectQuoteModal = function () {
    window.closeProspectQuotePdfModal();
    if (currentQuoteProspectId && typeof openProspectQuoteModal === 'function') {
      openProspectQuoteModal(currentQuoteProspectId);
    }
  };

  window.downloadProspectQuotePdf = async function (templateType) {
    const template = (templateType === 'aseo' || templateType === 'plagas') ? templateType : currentTemplate;
    const p = findCurrentProspect();
    if (!p || !p.quoteData) {
      notify('No se encontró la cotización para descargar.');
      return;
    }

    if (template !== currentTemplate) window.switchQuotePdfTemplate(template);

    const btn = document.getElementById(template === 'plagas' ? 'btnDownloadQuotePlagasPdf' : 'btnDownloadQuoteAseoPdf');
    const restore = setButtonBusy(btn, '<i data-lucide="loader"></i> Generando PDF...');
    const prefix = (template === 'plagas') ? 'Cotizacion_Control_Plagas' : 'Cotizacion_Control_Aseo';
    const filename = `${prefix}_${safeFileName(p.company)}_AmbiSoluciones.pdf`;

    try {
      const rendered = await getRendered(p, template);
      const pdf = await buildPdfFromPages(rendered);
      pdf.save(filename);
      notify(`PDF "${filename}" descargado con éxito.`);
    } catch (err) {
      console.error('Error al generar PDF de cotización:', err);
      notify('No se pudo generar el PDF. Intenta de nuevo.');
    } finally {
      restore();
    }
  };

  // Imprime exactamente las mismas páginas del PDF (tamaño carta, sin márgenes del navegador)
  window.printProspectQuote = async function () {
    const p = findCurrentProspect();
    if (!p || !p.quoteData) {
      notify('No se encontró la cotización para imprimir.');
      return;
    }

    try {
      const rendered = await getRendered(p, currentTemplate);
      const imgs = rendered.pages
        .map(c => `<img src="${c.toDataURL('image/jpeg', 0.95)}">`)
        .join('');

      let frame = document.getElementById('quotePdfPrintFrame');
      if (frame) frame.remove();
      frame = document.createElement('iframe');
      frame.id = 'quotePdfPrintFrame';
      frame.style.cssText = 'position:fixed; right:0; bottom:0; width:0; height:0; border:0; visibility:hidden;';
      document.body.appendChild(frame);

      const doc = frame.contentWindow.document;
      doc.open();
      doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(p.company)}</title>
        <style>
          @page { size: letter portrait; margin: 0; }
          html, body { margin: 0; padding: 0; }
          img { display: block; width: 215.9mm; height: 279.4mm; page-break-after: always; break-after: page; }
          img:last-child { page-break-after: auto; break-after: auto; }
        </style></head><body>${imgs}</body></html>`);
      doc.close();

      const images = Array.from(doc.images);
      await Promise.all(images.map(img => img.complete ? null : new Promise(res => { img.onload = res; img.onerror = res; })));
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } catch (err) {
      console.error('Error al imprimir la cotización:', err);
      notify('No se pudo preparar la impresión.');
    }
  };

  // Expuesto para pruebas y diagnóstico
  window.AmbiQuotePdf = {
    LAYOUT,
    buildDocumentHtml,
    generateQuoteDocument,
    buildPdfFromPages
  };
})();
