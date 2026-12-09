/**
 * CONTROLADOR · VISTA PREVIA, DESCARGA E IMPRESIÓN DE DOCUMENTOS PDF
 * Maneja la cotización (plantillas plagas/aseo) y la orden de trabajo.
 * La vista previa muestra exactamente las páginas que se descargan.
 */
const QuotePdf = (() => {
  let doc = null;        // { kind: 'quote'|'workorder', type, id, template }
  let token = 0;
  let cache = null;      // { key, rendered }

  function entity() {
    return doc ? CrmService.findEntity(doc.type, doc.id) : null;
  }

  function cacheKey(e) {
    return [doc.kind, doc.type, e.id, doc.template, e.updatedAt || '', (e.quoteData && e.quoteData.updatedAt) || ''].join('|');
  }

  async function getRendered() {
    // Documentos externos (p. ej. acta de servicio): traen su propia función de render
    if (doc.kind === 'custom') {
      if (cache && cache.key === doc.key) return cache.rendered;
      const rendered = await doc.render();
      cache = { key: doc.key, rendered };
      return rendered;
    }
    const e = entity();
    if (!e) throw new Error('Registro no encontrado');
    const key = cacheKey(e);
    if (cache && cache.key === key) return cache.rendered;
    const rendered = doc.kind === 'quote' ? await PdfEngine.renderQuote(e, doc.template) : await Documents.renderWorkOrder(e);
    cache = { key, rendered };
    return rendered;
  }

  function setLoading(message) {
    document.getElementById('documentPreview').innerHTML = `
      <div class="doc-loading"><div class="spinner"></div><strong>${esc(message)}</strong>Armando el documento con el membrete oficial…</div>`;
  }

  async function renderPreview() {
    const box = document.getElementById('documentPreview');
    const my = ++token;
    setLoading('Generando vista previa');
    try {
      const rendered = await getRendered();
      if (my !== token) return;
      box.innerHTML = '';
      rendered.pages.forEach((canvas, i) => {
        const img = document.createElement('img');
        img.src = canvas.toDataURL('image/jpeg', 0.9);
        img.alt = `Página ${i + 1}`;
        box.appendChild(img);
      });
      UI.setText('documentModalSubtitle', `${rendered.pages.length} página(s) · tamaño carta con membrete oficial`);
    } catch (err) {
      console.error('Error al generar el documento:', err);
      if (my !== token) return;
      box.innerHTML = `<div class="doc-loading"><strong style="color:var(--red-700)">No se pudo generar la vista previa.</strong>Intenta de nuevo o recarga la página.</div>`;
    }
  }

  function syncTemplateToggle() {
    const toggle = document.getElementById('documentTemplateToggle');
    toggle.hidden = doc.kind !== 'quote';
    toggle.querySelectorAll('[data-template]').forEach(b => {
      const on = b.dataset.template === doc.template;
      b.classList.toggle('is-active', on);
      b.classList.toggle('is-green', on && doc.template === 'plagas');
      b.classList.toggle('is-blue', on && doc.template === 'aseo');
    });
    document.getElementById('documentEditBtn').hidden = doc.kind !== 'quote' || doc.type === 'finished-client' || !Session.is('admin', 'gerente');
  }

  function openQuote(type, id) {
    const e = CrmService.findEntity(type, id);
    if (!e) return;
    if (!e.quoteData) {
      if (!Session.is('admin', 'gerente')) {
        UI.toast('Este registro aún no tiene cotización.', 'info');
        return;
      }
      UI.toast('Este registro aún no tiene cotización. Créala primero.', 'info');
      QuoteEditor.open(type, id);
      return;
    }
    doc = { kind: 'quote', type, id, template: Documents.detectQuoteTemplate(e) };
    UI.setText('documentModalTitle', `Cotización · ${e.company}`);
    UI.setText('documentModalSubtitle', 'Vista previa en tamaño carta con el membrete oficial.');
    syncTemplateToggle();
    UI.openModal('documentModal');
    renderPreview();
  }

  function openWorkOrder(id, type = 'client') {
    const e = CrmService.findEntity(type, id);
    if (!e) return;
    doc = { kind: 'workorder', type, id, template: null };
    UI.setText('documentModalTitle', `Orden de trabajo · ${e.company}`);
    UI.setText('documentModalSubtitle', 'Especificación técnica del servicio (sin precios).');
    syncTemplateToggle();
    UI.openModal('documentModal');
    renderPreview();
  }

  /**
   * Muestra cualquier documento con membrete en la misma vista previa.
   * @param {{title:string, subtitle?:string, key:string, render:()=>Promise, fileName:string}} opts
   */
  function openCustom(opts) {
    doc = { kind: 'custom', type: null, id: null, template: null, ...opts };
    UI.setText('documentModalTitle', opts.title);
    UI.setText('documentModalSubtitle', opts.subtitle || 'Vista previa en tamaño carta con el membrete oficial.');
    syncTemplateToggle();
    UI.openModal('documentModal');
    renderPreview();
  }

  function setTemplate(template) {
    if (!doc || doc.kind !== 'quote' || doc.template === template) return;
    doc.template = template === 'aseo' ? 'aseo' : 'plagas';
    syncTemplateToggle();
    // Se recuerda la plantilla elegida en la cotización
    const e = entity();
    if (e && e.quoteData && e.quoteData.pdfTemplate !== doc.template) {
      const quoteData = { ...e.quoteData, pdfTemplate: doc.template };
      CrmService.modelFor(doc.type).update(e.id, { quoteData });
    }
    renderPreview();
  }

  function fileName(e) {
    const prefix = doc.kind === 'workorder' ? 'Orden_de_trabajo'
      : doc.template === 'aseo' ? 'Cotizacion_Control_Aseo' : 'Cotizacion_Control_Plagas';
    return `${prefix}_${Utils.safeFileName(e.company)}_AmbiSoluciones.pdf`;
  }

  async function download() {
    const e = doc && doc.kind === 'custom' ? { company: '' } : entity();
    if (!e) return;
    const restore = UI.setButtonBusy(document.getElementById('documentDownloadBtn'), 'Generando PDF…');
    try {
      const rendered = await getRendered();
      const pdf = await PdfEngine.buildPdfFromPages(rendered);
      const name = doc.kind === 'custom' ? doc.fileName : fileName(e);
      pdf.save(name);
      UI.toast(`PDF "${name}" descargado.`);
    } catch (err) {
      console.error('Error al generar el PDF:', err);
      UI.toast('No se pudo generar el PDF. Intenta de nuevo.', 'error');
    } finally {
      restore();
    }
  }

  async function print() {
    const e = doc && doc.kind === 'custom' ? { company: doc.title } : entity();
    if (!e) return;
    try {
      const rendered = await getRendered();
      await PdfEngine.printPages(rendered, e.company);
    } catch (err) {
      console.error('Error al imprimir:', err);
      UI.toast('No se pudo preparar la impresión.', 'error');
    }
  }

  function editQuote() {
    if (!doc) return;
    const { type, id } = doc;
    close();
    QuoteEditor.open(type, id);
  }

  function close() {
    token++;
    UI.closeModal('documentModal');
  }

  return { openQuote, openWorkOrder, openCustom, setTemplate, download, print, editQuote, close };
})();
