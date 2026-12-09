/**
 * CONTROLADOR · BLOQUE "LO QUE DEBE HACER EL TÉCNICO"
 * Se usa en "Agendar cita" (prefijo apt) y en "Asignar técnico" (prefijo asg).
 *  - Lista de chequeo sugerida (plantillas de los servicios + actividades de la propuesta),
 *    agrupada, editable, con tareas propias y plantillas adicionales.
 *  - EPP y requisitos de ingreso, insumos/equipos a llevar e instrucciones.
 * El técnico no ve valores, cotizaciones ni información financiera.
 */
const TaskPlanner = (() => {
  function taskRow(text, source = '') {
    return `
      <label class="task-edit__row" data-task-row data-source="${esc(source)}">
        <input type="checkbox" checked onchange="TaskPlanner.count(this.closest('[data-planner]').dataset.planner)">
        <input type="text" class="input input--sm" value="${esc(text)}">
        <button type="button" class="icon-btn icon-btn--sm" onclick="TaskPlanner.removeRow(this)" data-tip="Quitar">${UI.icon('x')}</button>
      </label>`;
  }

  function groupHtml(key, rowsHtml = '') {
    return `
      <div class="task-group" data-group="${esc(key)}">
        <div class="task-group__title">${UI.icon(groupIcon(key))}<span>${esc(key)}</span></div>
        ${rowsHtml}
      </div>`;
  }

  // Tareas agrupadas por origen (tipo de servicio, propuesta, agregadas)
  function groupsHtml(items) {
    const groups = [];
    items.forEach(t => {
      const key = t.source || 'Otras tareas';
      let g = groups.find(x => x.key === key);
      if (!g) { g = { key, items: [] }; groups.push(g); }
      g.items.push(t);
    });
    return groups.map(g => groupHtml(g.key, g.items.map(t => taskRow(t.text, g.key)).join(''))).join('');
  }

  function groupIcon(source) {
    const type = Object.keys(Checklists.TYPES).find(k => Checklists.TYPES[k].label === source);
    if (type) return Checklists.TYPES[type].icon;
    if (/^Propuesta/.test(source)) return 'file-text';
    return 'list-plus';
  }

  /**
   * @param {string} prefix
   * @param {object} [opts] { instructions, step } número de paso opcional (asistente)
   */
  function html(prefix, { instructions = '' } = {}) {
    const types = Checklists.TYPES;
    return `
      <div class="planner" data-planner="${prefix}">
        <div class="planner__bar">
          <div class="planner__count" id="${prefix}TaskCount"></div>
          <div class="planner__tools">
            <select class="input input--sm" id="${prefix}TplPick" onchange="TaskPlanner.addTemplate('${prefix}', this.value); this.value=''">
              <option value="">＋ Agregar lista de chequeo…</option>
              ${Object.keys(types).map(k => `<option value="${k}">${esc(types[k].label)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn--sm btn--ghost" onclick="TaskPlanner.toggleAll('${prefix}', true)">Marcar todas</button>
            <button type="button" class="btn btn--sm btn--ghost" onclick="TaskPlanner.toggleAll('${prefix}', false)">Ninguna</button>
          </div>
        </div>
        <div class="task-edit planner__tasks" id="${prefix}Tasks"></div>
        <div class="task-add">
          <input type="text" class="input" id="${prefix}NewTask" placeholder="Agregar una tarea propia para esta visita…" onkeydown="if(event.key==='Enter'){event.preventDefault();TaskPlanner.addTask('${prefix}')}">
          <button type="button" class="btn btn--sm" onclick="TaskPlanner.addTask('${prefix}')">${UI.icon('plus')}<span>Agregar</span></button>
        </div>

        <div class="planner__prep">
          <div class="field">
            <span class="field__label">${UI.icon('hard-hat')}EPP y requisitos de ingreso</span>
            <div class="chips" id="${prefix}Ppe">
              ${AppConfig.ppeOptions.map(p => `<button type="button" class="chip" data-ppe="${esc(p)}" onclick="this.classList.toggle('is-active')">${esc(p)}</button>`).join('')}
            </div>
          </div>
          <div class="field">
            <label for="${prefix}Supplies">${UI.icon('package')}Insumos y equipos a llevar</label>
            <textarea id="${prefix}Supplies" rows="2" maxlength="1500" placeholder="Ej: 2 L de insecticida, gel cucarachicida, 6 estaciones de cebo, termonebulizadora…"></textarea>
          </div>
          <div class="field">
            <label for="${prefix}Instructions">${UI.icon('message-square-text')}Instrucciones para el técnico</label>
            <textarea id="${prefix}Instructions" rows="3" maxlength="2000" placeholder="Persona que recibe, horarios de acceso, zonas prioritarias, precauciones…">${esc(instructions)}</textarea>
            <span class="field__hint">El técnico no ve valores, cotizaciones ni información financiera.</span>
          </div>
        </div>
      </div>`;
  }

  /** Carga las tareas sugeridas para la empresa */
  function load(prefix, entity) {
    const box = document.getElementById(prefix + 'Tasks');
    if (!box) return;
    const items = entity ? Checklists.suggestedTasks(entity) : [];
    box.innerHTML = items.length ? groupsHtml(items) : '';
    count(prefix);
    UI.refreshIcons();
  }

  function existing(prefix) {
    return new Set([...document.querySelectorAll(`#${prefix}Tasks [data-task-row] input[type=text]`)].map(i => Utils.normalize(i.value)));
  }

  function appendTo(prefix, group, texts) {
    const box = document.getElementById(prefix + 'Tasks');
    if (!box) return 0;
    const seen = existing(prefix);
    const fresh = texts.filter(t => t && !seen.has(Utils.normalize(t)));
    if (!fresh.length) return 0;
    let g = [...box.querySelectorAll('[data-group]')].find(x => x.dataset.group === group);
    if (!g) {
      box.insertAdjacentHTML('beforeend', groupHtml(group));
      g = box.lastElementChild;
    }
    g.insertAdjacentHTML('beforeend', fresh.map(t => taskRow(t, group)).join(''));
    count(prefix);
    UI.refreshIcons();
    return fresh.length;
  }

  function addTemplate(prefix, type) {
    if (!type || !Checklists.TYPES[type]) return;
    const added = appendTo(prefix, Checklists.TYPES[type].label, Checklists.templates()[type] || []);
    UI.toast(added ? `Se agregaron ${added} tarea(s) de ${Checklists.TYPES[type].label}.` : 'Esas tareas ya están en la lista.', added ? 'success' : 'info');
  }

  function addTask(prefix) {
    const input = document.getElementById(prefix + 'NewTask');
    const text = input ? input.value.trim() : '';
    if (!text) return;
    if (!appendTo(prefix, 'Tareas adicionales', [text])) UI.toast('Esa tarea ya está en la lista.', 'info');
    input.value = '';
    input.focus();
  }

  function removeRow(btn) {
    const row = btn.closest('[data-task-row]');
    const group = row.closest('[data-group]');
    const prefix = row.closest('[data-planner]').dataset.planner;
    row.remove();
    if (group && !group.querySelector('[data-task-row]')) group.remove();
    count(prefix);
  }

  function toggleAll(prefix, on) {
    document.querySelectorAll(`#${prefix}Tasks [data-task-row] input[type=checkbox]`).forEach(c => { c.checked = on; });
    count(prefix);
  }

  function count(prefix) {
    const el = document.getElementById(prefix + 'TaskCount');
    if (!el) return;
    const all = document.querySelectorAll(`#${prefix}Tasks [data-task-row]`).length;
    const on = read(prefix).tasks.length;
    el.innerHTML = all
      ? `${UI.icon('list-checks')}<b>${on}</b>&nbsp;de ${all} tareas seleccionadas`
      : `${UI.icon('list-checks')}Sin tareas: agrega una lista de chequeo o una tarea propia`;
    UI.refreshIcons();
  }

  /** @returns {{tasks:string[], ppe:string[], supplies:string, instructions:string}} */
  function read(prefix) {
    const tasks = [...document.querySelectorAll(`#${prefix}Tasks [data-task-row]`)]
      .filter(row => row.querySelector('input[type=checkbox]').checked)
      .map(row => row.querySelector('input[type=text]').value.trim())
      .filter(Boolean);
    return {
      tasks: [...new Map(tasks.map(t => [Utils.normalize(t), t])).values()],
      ppe: [...document.querySelectorAll(`#${prefix}Ppe [data-ppe].is-active`)].map(b => b.dataset.ppe),
      supplies: Forms.value(prefix + 'Supplies'),
      instructions: Forms.value(prefix + 'Instructions')
    };
  }

  return { html, load, addTemplate, addTask, removeRow, toggleAll, count, read };
})();
