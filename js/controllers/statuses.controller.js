/**
 * CONTROLADOR · ETAPAS DEL EMBUDO
 */
const Statuses = (() => {
  function renderList() {
    const el = document.getElementById('statusesManageList');
    if (!el) return;
    const list = StatusModel.all();
    el.innerHTML = list.map((st, i) => {
      const cfg = StatusModel.config(st.id);
      const count = ProspectModel.byStatus(st.id).length;
      return `
        <div class="status-row">
          <span class="dot ${cfg.dot}"></span>
          <span class="status-row__name">${esc(st.name)}</span>
          ${UI.badge(`${count} prospecto${count === 1 ? '' : 's'}`, 'outline')}
          <button class="icon-btn icon-btn--sm" onclick="Statuses.move('${esc(st.id)}', -1)" ${i === 0 ? 'disabled style="opacity:.3"' : ''} data-tip="Subir">${UI.icon('arrow-up')}</button>
          <button class="icon-btn icon-btn--sm" onclick="Statuses.move('${esc(st.id)}', 1)" ${i === list.length - 1 ? 'disabled style="opacity:.3"' : ''} data-tip="Bajar">${UI.icon('arrow-down')}</button>
          <button class="icon-btn icon-btn--sm icon-btn--danger" onclick="Statuses.remove('${esc(st.id)}')" data-tip="Eliminar">${UI.icon('trash-2')}</button>
        </div>`;
    }).join('') || '<p class="muted">No hay etapas. Crea la primera abajo.</p>';
    UI.refreshIcons();
  }

  function open() {
    const color = document.getElementById('newStatusColor');
    if (color && !color.options.length) {
      color.innerHTML = Object.entries(AppConfig.statusColors).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');
    }
    renderList();
    UI.openModal('statusesModal');
  }

  function submit(e) {
    e.preventDefault();
    const name = Forms.value('newStatusName');
    if (!name) return;
    const st = StatusModel.create(name, Forms.value('newStatusColor') || 'gray');
    document.getElementById('newStatusName').value = '';
    UI.toast(`Etapa "${st.name}" creada.`);
  }

  function move(id, dir) {
    const list = [...StatusModel.all()];
    const i = list.findIndex(s => s.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    list.forEach((s, idx) => { if (s.order !== idx) StatusModel.update(s.id, { order: idx }); });
  }

  async function remove(id) {
    const st = StatusModel.get(id);
    if (!st) return;
    if (StatusModel.count() <= 1) {
      UI.toast('Debe existir al menos una etapa en el embudo.', 'error');
      return;
    }
    const count = ProspectModel.byStatus(id).length;
    const fallback = StatusModel.all().find(s => s.id !== id);
    const ok = await UI.confirm({
      title: `Eliminar etapa "${st.name}"`,
      message: count
        ? `Hay <strong>${count} prospecto(s)</strong> en esta etapa. Se moverán a <strong>${esc(fallback.name)}</strong>.`
        : '¿Deseas eliminar esta etapa del embudo?',
      actions: [{ value: 'ok', label: 'Eliminar etapa', variant: 'danger', icon: 'trash-2' }]
    });
    if (!ok) return;
    CrmService.deleteStatus(id);
    UI.toast(`Etapa "${st.name}" eliminada.`);
  }

  function init() {
    EventBus.on('statuses:changed', () => { if (UI.isModalOpen('statusesModal')) renderList(); });
    EventBus.on('prospects:changed', () => { if (UI.isModalOpen('statusesModal')) renderList(); });
  }

  return { init, open, submit, move, remove };
})();
