/**
 * CONTROLADOR · VISTA PREVIA, DESCARGA E IMPRESIÓN DE DOCUMENTOS PDF
 * Maneja la cotización (plantillas plagas/aseo) y la orden de trabajo.
 * La vista previa muestra exactamente las páginas que se descargan.
 * "Editar PDF": la cotización se abre como documento editable (textos, párrafos, viñetas,
 * saltos de página) y al guardar el PDF se arma con esa versión (services/quote-pdf-edits.js).
 */
const QuotePdf = (() => {
  let doc = null;        // { kind: 'quote'|'workorder', type, id, template }
  let token = 0;
  let cache = null;      // { key, rendered }
  let editing = null;    // { original } mientras se edita el PDF

  function entity() {
    return doc ? CrmService.findEntity(doc.type, doc.id) : null;
  }

  function cacheKey(e) {
    const edited = doc.kind === 'quote' ? QuotePdfEdits.get(e, doc.template) : null;
    return [doc.kind, doc.type, e.id, doc.template, QuoteNumber.code(e), e.updatedAt || '', (e.quoteData && e.quoteData.updatedAt) || '', edited ? edited.editedAt : ''].join('|');
  }

  // Las páginas se generan de a una (html2pdf usa un único contenedor): si se cierra y se
  // vuelve a abrir el documento mientras se genera, la nueva generación espera a la anterior.
  let queue = Promise.resolve();
  function getRendered() {
    const run = queue.then(renderNow);
    queue = run.catch(() => {});
    return run;
  }

  async function renderNow() {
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
    const rendered = doc.kind === 'quote'
      ? await PdfEngine.renderDocument(quoteHtml(e), { code: QuoteNumber.code(e) })
      : await Documents.renderWorkOrder(e);
    cache = { key, rendered };
    return rendered;
  }

  // HTML de la cotización: la versión editada a mano si existe; si no, la generada
  function quoteHtml(e) {
    const edited = QuotePdfEdits.get(e, doc.template);
    return edited ? QuotePdfEdits.sanitize(edited.html) : PdfEngine.buildQuoteHtml(e, doc.template);
  }

  // Aviso sobre la vista previa cuando el PDF tiene ediciones manuales
  function editNoticeHtml(e) {
    if (doc.kind !== 'quote') return '';
    const edited = QuotePdfEdits.get(e, doc.template);
    if (!edited) return '';
    const stale = QuotePdfEdits.isStale(e, doc.template);
    const who = edited.editedBy ? ` por ${esc(edited.editedBy)}` : '';
    const restore = QuotePdfEdits.canEdit()
      ? `<button type="button" class="btn btn--sm" onclick="QuotePdf.restoreOriginal()">${UI.icon('rotate-ccw')}<span>Restaurar original</span></button>` : '';
    return `<div class="pdf-edit-notice ${stale ? 'is-stale' : ''}">
      ${UI.icon(stale ? 'alert-triangle' : 'pencil-line')}
      <div>${stale
        ? '<strong>La cotización cambió después de editar este PDF.</strong> Se muestra la versión editada; revisa que los valores coincidan o restaura el original con los datos actuales.'
        : `<strong>PDF editado manualmente</strong>${who} · ${esc(Utils.formatTimestamp(edited.editedAt))}`}</div>
      ${restore}
    </div>`;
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
      box.innerHTML = doc.kind === 'quote' && entity() ? editNoticeHtml(entity()) : '';
      rendered.pages.forEach((canvas, i) => {
        const img = document.createElement('img');
        img.src = canvas.toDataURL('image/jpeg', 0.9);
        img.alt = `Página ${i + 1}`;
        box.appendChild(img);
      });
      UI.setText('documentModalSubtitle', `${rendered.pages.length} página(s) · tamaño carta con membrete oficial`);
      UI.refreshIcons();
    } catch (err) {
      console.error('Error al generar el documento:', err);
      if (my !== token) return;
      box.innerHTML = `<div class="doc-loading"><strong style="color:var(--red-700)">No se pudo generar la vista previa.</strong>Intenta de nuevo o recarga la página.</div>`;
    }
  }

  function syncTemplateToggle() {
    const toggle = document.getElementById('documentTemplateToggle');
    toggle.hidden = doc.kind !== 'quote';
    const line = doc.kind === 'quote' && entity() ? QuoteNumber.lineOf(entity()) : '';
    toggle.querySelectorAll('[data-line]').forEach(b => {
      const on = b.dataset.line === line;
      b.classList.toggle('is-active', on);
      b.classList.toggle('is-green', on && line === 'plagas');
      b.classList.toggle('is-blue', on && line !== 'plagas');
    });
    // Solo quien edita la cotización puede cambiar su línea
    toggle.querySelectorAll('[data-line]').forEach(b => { b.disabled = !Session.is('admin', 'gerente') || doc.type === 'finished-client'; });
    const canEditQuote = doc.kind === 'quote' && doc.type !== 'finished-client' && Session.is('admin', 'gerente');
    document.getElementById('documentEditBtn').hidden = !canEditQuote;
    document.getElementById('documentPdfEditBtn').hidden = !canEditQuote;
  }

  async function openQuote(type, id) {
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
    // Cotizaciones anteriores al consecutivo: reciben su número al abrirlas
    if (!QuoteNumber.code(e)) {
      setLoading('Asignando el consecutivo');
      try {
        await QuoteNumber.ensure(type, id);
      } catch (err) {
        console.error('No se pudo asignar el consecutivo:', err);
        UI.toast('No se pudo asignar el consecutivo (revisa la conexión). El PDF se genera sin número.', 'error');
      }
      if (!doc || doc.kind !== 'quote' || doc.id !== id) return;
    }
    refreshTitle();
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

  // Título con el consecutivo: "Cotización COT - 0010 - AMIU · Empresa"
  function refreshTitle() {
    const e = entity();
    if (!e || doc.kind !== 'quote') return;
    const code = QuoteNumber.code(e);
    UI.setText('documentModalTitle', `Cotización ${code ? code + ' ' : ''}· ${e.company}`);
  }

  // Cambia la línea de la cotización (y con ella el sufijo del consecutivo y la plantilla)
  function setLine(line) {
    if (!doc || doc.kind !== 'quote' || editing || !QuoteNumber.isLine(line)) return;
    if (!Session.is('admin', 'gerente') || doc.type === 'finished-client') return;
    const e = entity();
    if (!e || !e.quoteData || QuoteNumber.lineOf(e) === line) return;
    const template = QuoteNumber.LINES[line].template;
    CrmService.modelFor(doc.type).update(e.id, { quoteData: { ...e.quoteData, line, pdfTemplate: template } });
    doc.template = template;
    syncTemplateToggle();
    refreshTitle();
    renderPreview();
  }

  // Nombre del PDF: "COT - 0010 - AMIU - Empresa.pdf"
  function fileName(e) {
    const company = String(e.company || 'Cliente').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (doc.kind === 'workorder') return `Orden_de_trabajo_${Utils.safeFileName(e.company)}_AmbiSoluciones.pdf`;
    const code = QuoteNumber.code(e);
    return code ? `${code} - ${company}.pdf` : `Cotizacion_${Utils.safeFileName(e.company)}_AmbiSoluciones.pdf`;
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

  // =================================================================
  // EDITAR PDF
  // =================================================================
  function editorRoot() {
    return document.querySelector('#documentPreview .pdf-edit__page .qdoc');
  }

  function setEditingUi(on) {
    document.getElementById('documentModal').classList.toggle('is-pdf-editing', on);
    document.getElementById('documentTemplateToggle').hidden = on || doc.kind !== 'quote';
  }

  function editPdf() {
    const e = entity();
    if (!doc || doc.kind !== 'quote' || !e || !QuotePdfEdits.canEdit()) return;
    token++; // descarta una vista previa en curso
    PdfEngine.ensureDocStyles();
    const box = document.getElementById('documentPreview');
    box.innerHTML = `
      <div class="pdf-edit">
        <div class="pdf-edit__bar" onmousedown="if(event.target.closest('button')) event.preventDefault()">
          <button type="button" class="pdf-tool" onclick="QuotePdf.format('bold')" data-tip="Negrita (Ctrl+B)"><b>N</b></button>
          <button type="button" class="pdf-tool" onclick="QuotePdf.format('italic')" data-tip="Cursiva (Ctrl+I)"><i>K</i></button>
          <button type="button" class="pdf-tool" onclick="QuotePdf.format('underline')" data-tip="Subrayado (Ctrl+U)"><u>S</u></button>
          <span class="pdf-edit__sep"></span>
          <button type="button" class="pdf-tool pdf-tool--text" onclick="QuotePdf.insertBlock('paragraph')">${UI.icon('pilcrow')}<span>Párrafo</span></button>
          <button type="button" class="pdf-tool pdf-tool--text" onclick="QuotePdf.insertBlock('heading')">${UI.icon('heading')}<span>Título</span></button>
          <button type="button" class="pdf-tool pdf-tool--text" onclick="QuotePdf.insertBlock('bullet')">${UI.icon('list')}<span>Viñeta</span></button>
          <button type="button" class="pdf-tool pdf-tool--text" onclick="QuotePdf.insertBlock('bullet2')">${UI.icon('list-tree')}<span>Subviñeta</span></button>
          <button type="button" class="pdf-tool pdf-tool--text" onclick="QuotePdf.insertBlock('gap')">${UI.icon('space')}<span>Renglón</span></button>
          <button type="button" class="pdf-tool pdf-tool--text" onclick="QuotePdf.insertBlock('pagebreak')">${UI.icon('scissors-line-dashed')}<span>Salto de página</span></button>
          <span class="pdf-edit__sep"></span>
          <button type="button" class="pdf-tool" onclick="QuotePdf.format('undo')" data-tip="Deshacer (Ctrl+Z)">${UI.icon('undo-2')}</button>
          <button type="button" class="pdf-tool" onclick="QuotePdf.format('redo')" data-tip="Rehacer (Ctrl+Y)">${UI.icon('redo-2')}</button>
        </div>
        <p class="pdf-edit__hint">${UI.icon('info')}Haz clic sobre el texto para corregirlo o escribir. Los bloques nuevos se insertan debajo de donde está el cursor. La paginación y el membrete se aplican al guardar.</p>
        <div class="pdf-edit__page"><div class="qwrap">${quoteHtml(e)}</div></div>
      </div>`;
    const root = editorRoot();
    root.setAttribute('contenteditable', 'true');
    root.setAttribute('spellcheck', 'true');
    root.addEventListener('paste', onPaste);
    root.addEventListener('keyup', ev => { if (ev.key === 'Enter') fixMarkers(); });
    try { document.execCommand('styleWithCSS', false, false); } catch (err) { /* navegadores sin soporte */ }
    editing = { original: root.innerHTML };
    setEditingUi(true);
    UI.setText('documentModalSubtitle', 'Editando el PDF · los cambios solo afectan este documento, no los datos de la cotización');
    UI.refreshIcons();
    root.focus();
  }

  // Pegar siempre como texto (sin estilos ni contenido externo)
  function onPaste(ev) {
    ev.preventDefault();
    const text = (ev.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertText', false, text);
  }

  // Las viñetas nuevas (al pulsar Enter) recuperan su marcador
  function fixMarkers() {
    const root = editorRoot();
    if (!root) return;
    root.querySelectorAll(':scope > .li').forEach(li => {
      const first = li.firstElementChild;
      if (first && first.classList.contains('mk')) return;
      const mk = document.createElement('span');
      if (li.classList.contains('l2')) { mk.className = 'mk'; mk.textContent = 'o'; } else { mk.className = 'mk dot'; }
      mk.setAttribute('contenteditable', 'false');
      li.insertBefore(mk, li.firstChild);
    });
  }

  function format(command) {
    if (!editing) return;
    document.execCommand(command, false, null);
    if (command === 'undo' || command === 'redo') fixMarkers();
  }

  // Bloque del primer nivel del documento donde está el cursor
  function currentBlock(root) {
    const sel = window.getSelection();
    let node = sel && sel.rangeCount ? sel.getRangeAt(0).startContainer : null;
    if (!node || !root.contains(node) || node === root) return null;
    while (node.parentNode && node.parentNode !== root) node = node.parentNode;
    return node.parentNode === root ? node : null;
  }

  function insertBlock(kind) {
    const root = editorRoot();
    if (!editing || !root) return;
    const el = document.createElement(kind === 'gap' || kind === 'pagebreak' || kind.startsWith('bullet') ? 'div' : 'p');
    const placeholder = 'Escribe aquí…';
    if (kind === 'paragraph') { el.className = 'sp'; el.textContent = placeholder; }
    if (kind === 'heading') { el.className = 'kt kn'; el.innerHTML = `<b>${placeholder}</b>`; }
    if (kind === 'bullet' || kind === 'bullet2') {
      el.className = kind === 'bullet2' ? 'sp li l2' : 'sp li';
      el.innerHTML = kind === 'bullet2' ? '<span class="mk" contenteditable="false">o</span>' : '<span class="mk dot" contenteditable="false"></span>';
      el.appendChild(document.createTextNode(placeholder));
    }
    if (kind === 'gap') el.className = 'gap';
    if (kind === 'pagebreak') { el.className = 'page-break'; el.setAttribute('contenteditable', 'false'); }

    const block = currentBlock(root);
    if (block) block.after(el); else root.appendChild(el);

    // Deja seleccionado el texto de ejemplo para escribir encima
    const textNode = [...el.childNodes].concat(el.querySelector('b') ? [...el.querySelector('b').childNodes] : [])
      .find(n => n.nodeType === Node.TEXT_NODE && n.textContent === placeholder);
    const sel = window.getSelection();
    const range = document.createRange();
    if (textNode) range.selectNodeContents(textNode);
    else { range.setStartAfter(el); range.collapse(true); }
    sel.removeAllRanges();
    sel.addRange(range);
    root.focus();
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function isDirty() {
    const root = editorRoot();
    return !!(editing && root && root.innerHTML !== editing.original);
  }

  function leaveEditing() {
    editing = null;
    setEditingUi(false);
    cache = null;
    renderPreview();
  }

  async function cancelEdit() {
    if (!editing) return;
    if (isDirty()) {
      const ok = await UI.confirm({
        title: 'Descartar cambios',
        message: 'Los cambios hechos al PDF no se guardarán.',
        icon: 'undo-2',
        actions: [{ value: 'ok', label: 'Descartar', variant: 'danger', icon: 'x' }]
      });
      if (!ok) return;
    }
    leaveEditing();
  }

  function saveEdit() {
    const root = editorRoot();
    if (!editing || !root) return;
    fixMarkers();
    try {
      if (isDirty()) {
        const clone = root.cloneNode(true);
        clone.removeAttribute('contenteditable');
        clone.removeAttribute('spellcheck');
        QuotePdfEdits.save(doc.type, doc.id, doc.template, clone.outerHTML);
        UI.toast('PDF actualizado con tus cambios.');
      }
      leaveEditing();
    } catch (err) {
      console.error('No se pudo guardar el PDF editado:', err);
      UI.toast((err && err.message) || 'No se pudieron guardar los cambios.', 'error');
    }
  }

  async function restoreOriginal() {
    if (!doc || doc.kind !== 'quote' || !QuotePdfEdits.canEdit()) return;
    const ok = await UI.confirm({
      title: 'Restaurar el PDF original',
      message: 'Se descartan las ediciones manuales y el PDF se genera de nuevo con los datos actuales de la cotización.',
      icon: 'rotate-ccw',
      tone: 'amber',
      actions: [{ value: 'ok', label: 'Restaurar original', variant: 'primary', icon: 'rotate-ccw' }]
    });
    if (!ok) return;
    QuotePdfEdits.reset(doc.type, doc.id, doc.template);
    cache = null;
    if (editing) leaveEditing(); else renderPreview();
    UI.toast('Se restauró el PDF original de la cotización.');
  }

  function close() {
    if (editing && isDirty()) { cancelEdit().then(() => { if (!editing) close(); }); return; }
    editing = null;
    if (doc) setEditingUi(false);
    token++;
    UI.closeModal('documentModal');
  }

  return {
    openQuote, openWorkOrder, openCustom, setLine, download, print, editQuote, close,
    editPdf, format, insertBlock, cancelEdit, saveEdit, restoreOriginal
  };
})();
