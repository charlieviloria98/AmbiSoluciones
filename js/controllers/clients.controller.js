/**
 * CONTROLADOR · CLIENTES ACTIVOS
 */
const Clients = (() => {
  let filter = 'all';

  function query() {
    return Forms.value('searchClientInput');
  }

  function render() {
    ClientsView.renderTabs(filter);
    ClientsView.renderSummary();
    const q = query();
    const list = ClientModel.all().filter(c =>
      (filter === 'all' || c.operationalStatus === filter) &&
      Utils.matches(q, c.company, c.nit, c.contactPerson, c.phone, c.address, Utils.servicesOf(c))
    );
    ClientsView.renderList(list, !!q);
  }

  function setFilter(id) {
    filter = id;
    render();
  }

  function showStatus(id) {
    filter = id;
    Nav.go('clients');
  }

  const onSearch = Utils.debounce(render, 120);

  async function finish(id) {
    const c = ClientModel.get(id);
    if (!c) return;
    const ok = await UI.confirm({
      title: 'Finalizar servicio',
      message: `¿El servicio de <strong>${esc(c.company)}</strong> terminó a conformidad? Pasará a <strong>Clientes finalizados</strong> y sus citas pendientes se retirarán de la agenda.`,
      icon: 'check-check',
      tone: 'purple',
      actions: [{ value: 'ok', label: 'Finalizar servicio', variant: 'primary', icon: 'check-check' }]
    });
    if (!ok) return;
    if (Drawer.current()) Drawer.close();
    CrmService.finishClient(id);
    UI.toast(`Servicio de ${c.company} finalizado.`);
  }

  async function remove(id) {
    const c = ClientModel.get(id);
    if (c) await Trash.askDelete('client', id, c.company);
  }

  function exportCsv() {
    const rows = ClientModel.all();
    Utils.exportCsv(`Clientes_Ambisoluciones_${Utils.todayISO()}.csv`, [
      { label: 'ID', value: 'id' },
      { label: 'Empresa', value: 'company' },
      { label: 'NIT', value: 'nit' },
      { label: 'Contacto', value: 'contactPerson' },
      { label: 'Teléfono', value: 'phone' },
      { label: 'Correo', value: 'email' },
      { label: 'Estado operativo', value: c => ClientModel.statusConfig(c.operationalStatus).name },
      { label: 'Servicios', value: c => Utils.servicesOf(c).join(' | ') },
      { label: 'Valor contratado', value: c => Utils.parseMoney(c.contractedValue) },
      { label: 'Dirección', value: 'address' },
      { label: 'Programación', value: 'lastServiceDate' },
      { label: 'Notas', value: 'notes' }
    ], rows);
    UI.toast(`Se exportaron ${rows.length} clientes.`);
  }

  function init() {
    Nav.register('clients', render);
  }

  return { init, render, setFilter, showStatus, onSearch, finish, remove, exportCsv };
})();
