/**
 * CONTROLADOR · CLIENTES FINALIZADOS
 */
const Finished = (() => {
  function render() {
    const q = Forms.value('searchFinishedClientInput');
    const list = FinishedClientModel.all().filter(fc =>
      Utils.matches(q, fc.company, fc.nit, fc.contactPerson, fc.phone, Utils.servicesOf(fc))
    );
    FinishedView.renderList(list, !!q);
  }

  const onSearch = Utils.debounce(render, 120);

  async function reactivate(id) {
    const fc = FinishedClientModel.get(id);
    if (!fc) return;
    const ok = await UI.confirm({
      title: 'Reactivar como prospecto',
      message: `<strong>${esc(fc.company)}</strong> volvió a contactar. Se creará un prospecto con sus datos e histórico para iniciar un nuevo ciclo comercial.`,
      icon: 'rotate-ccw',
      tone: 'purple',
      actions: [{ value: 'ok', label: 'Reactivar', variant: 'primary', icon: 'rotate-ccw' }]
    });
    if (!ok) return;
    if (Drawer.current()) Drawer.close();
    const p = CrmService.reactivateAsProspect(id);
    if (!p) return;
    UI.toast(`${p.company} está de nuevo en prospectos.`);
    Nav.go('prospects');
  }

  async function remove(id) {
    const fc = FinishedClientModel.get(id);
    if (fc) await Trash.askDelete('finished-client', id, fc.company);
  }

  function exportCsv() {
    const rows = FinishedClientModel.all();
    Utils.exportCsv(`Clientes_finalizados_Ambisoluciones_${Utils.todayISO()}.csv`, [
      { label: 'ID', value: 'id' },
      { label: 'Empresa', value: 'company' },
      { label: 'NIT', value: 'nit' },
      { label: 'Contacto', value: 'contactPerson' },
      { label: 'Teléfono', value: 'phone' },
      { label: 'Servicios', value: fc => Utils.servicesOf(fc).join(' | ') },
      { label: 'Valor contratado', value: fc => Utils.parseMoney(fc.contractedValue) },
      { label: 'Finalización', value: 'completionDate' },
      { label: 'Notas', value: 'notes' }
    ], rows);
    UI.toast(`Se exportaron ${rows.length} registros.`);
  }

  function init() {
    Nav.register('finished-clients', render);
  }

  return { init, render, onSearch, reactivate, remove, exportCsv };
})();
