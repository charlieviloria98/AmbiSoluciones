/**
 * AMBISOLUCIONES CRM · EDICIÓN MANUAL DEL PDF DE LA COTIZACIÓN
 * Tras generar la cotización, gerencia puede retocar el documento (corregir textos, añadir
 * párrafos, viñetas o saltos de página). Se guarda el HTML editado por plantilla:
 *   quoteData.pdfEdits = { plagas|aseo: { html, baseUpdatedAt, editedAt, editedBy } }
 * Mientras exista, el PDF se arma con esa versión. Si después se cambia la cotización
 * (precios, ítems…), la edición queda "desactualizada" y se avisa para restaurar el original.
 * El HTML se limpia con una lista blanca antes de guardarlo y antes de mostrarlo.
 * No toca la interfaz.
 */
const QuotePdfEdits = (() => {
  const MAX_HTML = 200000;

  // Etiquetas permitidas (las demás se quitan conservando su texto)
  const ALLOWED_TAGS = new Set(['P', 'DIV', 'SPAN', 'B', 'STRONG', 'I', 'EM', 'U', 'BR',
    'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD', 'COLGROUP', 'COL']);
  // Etiquetas que se eliminan con todo su contenido
  const DROP_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'TEMPLATE',
    'SVG', 'MATH', 'FORM', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'IMG', 'VIDEO', 'AUDIO', 'CANVAS', 'NOSCRIPT', 'TITLE', 'HEAD']);
  // Clases del formato del documento (pdf-engine.js)
  const ALLOWED_CLASSES = new Set(['qdoc', 'sp', 'kt', 'kn', 'tl', 'a8', 'gap', 'page-break', 'li', 'l2', 'num', 'mk', 'dot',
    'lnk', 'lnk11', 'flow', 'wt', 'wide', 'c', 'nw', 'notes']);
  // Clases que ya indican cómo paginar un bloque
  const LAYOUT_CLASSES = ['sp', 'kt', 'gap', 'page-break', 'li', 'qdoc'];

  function canEdit() {
    return Session.is('admin', 'gerente');
  }

  function get(entity, template) {
    const edits = entity && entity.quoteData && entity.quoteData.pdfEdits;
    const e = edits && edits[template];
    return e && typeof e.html === 'string' && e.html ? e : null;
  }

  // La cotización cambió después de editar el PDF
  function isStale(entity, template) {
    const e = get(entity, template);
    if (!e) return false;
    return (e.baseUpdatedAt || '') !== ((entity.quoteData && entity.quoteData.updatedAt) || '');
  }

  function cleanNode(node) {
    [...node.childNodes].forEach(child => {
      if (child.nodeType === Node.TEXT_NODE) return;
      if (child.nodeType !== Node.ELEMENT_NODE) { child.remove(); return; } // comentarios, etc.
      const tag = child.tagName.toUpperCase();
      if (DROP_TAGS.has(tag)) { child.remove(); return; }
      cleanNode(child);
      if (!ALLOWED_TAGS.has(tag)) {
        child.replaceWith(...child.childNodes);
        return;
      }
      [...child.attributes].forEach(attr => {
        const name = attr.name.toLowerCase();
        if (name === 'class') {
          const cls = attr.value.split(/\s+/).filter(c => ALLOWED_CLASSES.has(c));
          if (cls.length) child.setAttribute('class', cls.join(' '));
          else child.removeAttribute('class');
        } else if (name === 'style' && /^(TH|TD|COL)$/.test(tag) && /^\s*width:\s*[\d.]+mm;?\s*$/i.test(attr.value)) {
          // anchos de columnas de las tablas del documento
        } else if ((name === 'colspan' || name === 'rowspan') && /^\d{1,2}$/.test(attr.value)) {
          // celdas combinadas
        } else {
          child.removeAttribute(attr.name);
        }
      });
    });
  }

  /**
   * Limpia el HTML editado y devuelve el contenido de .qdoc listo para paginar.
   * @param {string} html  HTML con un .qdoc raíz (o su contenido)
   * @returns {string} '<div class="qdoc">…</div>'
   */
  function sanitize(html) {
    const parsed = new DOMParser().parseFromString(`<body>${String(html || '')}</body>`, 'text/html');
    const body = parsed.body;
    let root = body.querySelector('.qdoc');
    if (!root) {
      root = parsed.createElement('div');
      root.append(...body.childNodes);
    }
    cleanNode(root);
    root.setAttribute('class', 'qdoc');
    [...root.attributes].forEach(a => { if (a.name !== 'class') root.removeAttribute(a.name); });

    // Texto suelto y bloques nuevos sin formato: se vuelven párrafos que se pueden partir por renglones
    [...root.childNodes].forEach(n => {
      if (n.nodeType === Node.TEXT_NODE) {
        if (!n.textContent.trim()) { n.remove(); return; }
        const p = parsed.createElement('p');
        p.className = 'sp';
        n.replaceWith(p);
        p.appendChild(n);
        return;
      }
      if (/^(B|STRONG|I|EM|U|SPAN)$/.test(n.tagName)) {
        const p = parsed.createElement('p');
        p.className = 'sp';
        n.replaceWith(p);
        p.appendChild(n);
        return;
      }
      if (n.tagName === 'BR') { n.replaceWith(Object.assign(parsed.createElement('div'), { className: 'gap' })); return; }
      if (/^(P|DIV)$/.test(n.tagName) && !LAYOUT_CLASSES.some(c => n.classList.contains(c))) n.classList.add('sp');
      // Un bloque vacío equivale a un renglón en blanco
      if (/^(P|DIV)$/.test(n.tagName) && n.classList.contains('sp') && !n.textContent.trim() && !n.querySelector('table')) {
        n.className = 'gap';
        n.innerHTML = '';
      }
    });
    return root.outerHTML;
  }

  /** Guarda la versión editada del PDF para la plantilla indicada. */
  function save(type, id, template, html) {
    if (!canEdit()) throw new Error('Solo administración y gerencia pueden editar el PDF.');
    const model = CrmService.modelFor(type);
    const e = model && model.get(id);
    if (!e || !e.quoteData) throw new Error('La cotización ya no existe.');
    const clean = sanitize(html);
    if (clean.length > MAX_HTML) throw new Error('El documento editado es demasiado largo.');
    const user = Session.current() || {};
    const pdfEdits = {
      ...(e.quoteData.pdfEdits || {}),
      [template]: { html: clean, baseUpdatedAt: e.quoteData.updatedAt || '', editedAt: Utils.nowISO(), editedBy: user.name || '' }
    };
    model.update(id, { quoteData: { ...e.quoteData, pdfEdits } });
    return clean;
  }

  /** Descarta la edición: el PDF vuelve a generarse con los datos de la cotización. */
  function reset(type, id, template) {
    const model = CrmService.modelFor(type);
    const e = model && model.get(id);
    if (!e || !e.quoteData || !e.quoteData.pdfEdits) return;
    const pdfEdits = { ...e.quoteData.pdfEdits };
    delete pdfEdits[template];
    model.update(id, { quoteData: { ...e.quoteData, pdfEdits } });
  }

  return { canEdit, get, isStale, sanitize, save, reset };
})();
