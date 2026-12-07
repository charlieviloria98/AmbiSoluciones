/**
 * CONTROLADOR · CATÁLOGO DE SERVICIOS
 */
const Catalog = (() => {
  const FIELDS = {
    serviceName: 'title', servicePrice: 'price', serviceCategory: 'category', serviceTheme: 'theme',
    serviceIcon: 'icon', serviceIncludes: 'includes', serviceDurability: 'durability',
    serviceMaterials: 'materials', serviceStaff: 'staff', serviceSchedule: 'schedule'
  };

  function render() {
    CatalogView.render();
  }

  function openCreate() {
    CatalogView.fillSelects();
    document.getElementById('serviceForm').reset();
    document.getElementById('serviceEditId').value = '';
    UI.setText('serviceModalTitle', 'Nuevo servicio');
    UI.setText('serviceModalSubtitle', 'Nombre, precio de referencia y especificaciones técnicas.');
    UI.setText('serviceSubmitText', 'Guardar servicio');
    UI.openModal('serviceModal');
  }

  function openEdit(id) {
    const s = ServiceModel.get(id);
    if (!s) return;
    CatalogView.fillSelects();
    document.getElementById('serviceEditId').value = s.id;
    Object.entries(FIELDS).forEach(([inputId, key]) => {
      const el = document.getElementById(inputId);
      if (el) el.value = key === 'price' ? (Utils.parseMoney(s.price) ? Utils.formatMoney(s.price) : s.price || '') : (s[key] || (key === 'theme' ? 'emerald' : key === 'icon' ? 'file-spreadsheet' : ''));
    });
    UI.setText('serviceModalTitle', 'Editar servicio');
    UI.setText('serviceModalSubtitle', s.title);
    UI.setText('serviceSubmitText', 'Guardar cambios');
    UI.openModal('serviceModal');
  }

  function submit(e) {
    e.preventDefault();
    const data = {};
    Object.entries(FIELDS).forEach(([inputId, key]) => { data[key] = Forms.value(inputId); });
    const editId = Forms.value('serviceEditId');
    if (editId) {
      ServiceModel.update(editId, data);
      UI.toast(`Servicio "${data.title}" actualizado.`);
    } else {
      ServiceModel.add({ id: Utils.uid('S'), ...data });
      UI.toast(`Servicio "${data.title}" agregado al catálogo.`);
    }
    UI.closeModal('serviceModal');
  }

  async function remove(id) {
    const s = ServiceModel.get(id);
    if (!s) return;
    const ok = await UI.confirm({
      title: 'Eliminar servicio',
      message: `¿Eliminar <strong>${esc(s.title)}</strong> del catálogo? Las cotizaciones existentes no se modifican.`,
      actions: [{ value: 'ok', label: 'Eliminar servicio', variant: 'danger', icon: 'trash-2' }]
    });
    if (!ok) return;
    ServiceModel.remove(id);
    UI.toast(`Servicio "${s.title}" eliminado.`);
  }

  function init() {
    Nav.register('catalog', render);
  }

  return { init, render, openCreate, openEdit, submit, remove };
})();
