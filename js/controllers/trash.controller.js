/**
 * CONTROLADOR · PAPELERA
 * También centraliza la pregunta "¿papelera o eliminar definitivamente?".
 */
const Trash = (() => {
  let filter = 'all';

  function render() {
    TrashView.renderTabs(filter);
    const q = Forms.value('searchTrashInput');
    const list = TrashModel.all().filter(t =>
      (filter === 'all' || t.originalType === filter) &&
      Utils.matches(q, t.company, t.contactPerson, t.phone, t.service, t.originalTypeLabel)
    );
    TrashView.renderList(list, !!q);
  }

  function setFilter(id) {
    filter = id;
    render();
  }

  const onSearch = Utils.debounce(render, 120);

  async function askDelete(type, id, company) {
    const label = TrashModel.TYPE_LABELS[type] || 'registro';
    const choice = await UI.confirm({
      title: `Eliminar ${label.toLowerCase()}`,
      message: `¿Qué deseas hacer con <strong>${esc(company)}</strong>?<br><br>
        <span class="muted">• <strong>Enviar a la papelera:</strong> podrás restaurarlo cuando quieras.<br>
        • <strong>Eliminar definitivamente:</strong> se borra del sistema y no se puede deshacer.</span>`,
      icon: 'trash-2',
      actions: [
        { value: 'permanent', label: 'Eliminar definitivamente', variant: 'danger-ghost' },
        { value: 'trash', label: 'Enviar a la papelera', variant: 'primary', icon: 'archive' }
      ]
    });
    if (!choice) return;
    const drawer = Drawer.current();
    if (drawer && drawer.id === id) Drawer.close();
    if (choice === 'trash') {
      CrmService.sendToTrash(type, id);
      UI.toast(`"${company}" se movió a la papelera.`);
    } else {
      CrmService.deletePermanently(type, id);
      UI.toast(`"${company}" se eliminó definitivamente.`);
    }
  }

  function restore(trashId) {
    const res = CrmService.restoreFromTrash(trashId);
    if (!res) return;
    UI.toast(`"${res.item.company}" se restauró en ${res.item.originalTypeLabel || 'su módulo'}.`);
  }

  async function destroy(trashId) {
    const item = TrashModel.get(trashId);
    if (!item) return;
    const ok = await UI.confirm({
      title: 'Eliminar definitivamente',
      message: `<strong>${esc(item.company)}</strong> se borrará de forma permanente. Esta acción no se puede deshacer.`,
      actions: [{ value: 'ok', label: 'Eliminar definitivamente', variant: 'danger', icon: 'trash-2' }]
    });
    if (!ok) return;
    ClientDocs.purge(item.entityData);
    TrashModel.remove(trashId);
    UI.toast(`"${item.company}" se eliminó definitivamente.`);
  }

  async function empty() {
    const n = TrashModel.count();
    if (n === 0) {
      UI.toast('La papelera ya está vacía.', 'info');
      return;
    }
    const ok = await UI.confirm({
      title: 'Vaciar papelera',
      message: `Se eliminarán <strong>${n} registro(s)</strong> de forma permanente. Esta acción no se puede deshacer.`,
      actions: [{ value: 'ok', label: 'Vaciar papelera', variant: 'danger', icon: 'trash' }]
    });
    if (!ok) return;
    TrashModel.all().forEach(item => ClientDocs.purge(item.entityData));
    TrashModel.clear();
    UI.toast('Papelera vaciada.');
  }

  function init() {
    Nav.register('trash', render);
  }

  return { init, render, setFilter, onSearch, askDelete, restore, destroy, empty };
})();
