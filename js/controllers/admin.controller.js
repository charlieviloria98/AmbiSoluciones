/**
 * CONTROLADOR · ADMINISTRACIÓN DE USUARIOS (solo administrador)
 * Crea cuentas en Firebase Authentication y su perfil con rol en "users".
 * Desactivar a un usuario le bloquea el acceso (las reglas exigen active == true).
 */
const Admin = (() => {
  let editingId = null;

  function render() {
    const root = document.getElementById('root-users');
    if (!root) return;
    const focused = document.activeElement && document.activeElement.id === 'userSearch';
    root.innerHTML = AdminView.users(UserModel.all(), Forms.value('userSearch'));
    if (focused) {
      const input = document.getElementById('userSearch');
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
    UI.refreshIcons();
  }

  const onSearch = Utils.debounce(render, 150);

  function openModal(u) {
    editingId = u ? u.id : null;
    UI.mountModal({
      id: 'userModal',
      icon: u ? 'user-cog' : 'user-round-plus',
      title: u ? `Editar usuario · ${u.name}` : 'Crear usuario',
      subtitle: u ? u.email : 'La persona ingresará con este correo y la contraseña temporal.',
      body: AdminView.userForm(u),
      foot: `<button type="button" class="btn" data-close-modal>Cancelar</button>
        <button type="submit" form="userForm" class="btn btn--primary" id="userSubmit">${UI.icon('check')}<span>${u ? 'Guardar cambios' : 'Crear usuario'}</span></button>`
    });
  }

  function openCreate() {
    if (!Session.is('admin')) return;
    openModal(null);
  }

  function openEdit(id) {
    const u = UserModel.get(id);
    if (u && Session.is('admin')) openModal(u);
  }

  function onRoleChange() {
    const field = document.getElementById('uColorField');
    if (field) field.hidden = Forms.value('uRole') !== 'tecnico';
  }

  function selectedColor() {
    const el = document.querySelector('#uColor .is-selected');
    return el ? el.dataset.color : UserModel.nextColor();
  }

  async function submit(e) {
    e.preventDefault();
    if (!Session.is('admin')) return;
    const name = Forms.value('uName');
    const phone = Forms.value('uPhone');
    const role = Forms.value('uRole');
    if (!name || !AppConfig.roles[role]) {
      UI.toast('Completa el nombre y el rol.', 'error');
      return;
    }
    const restore = UI.setButtonBusy(document.getElementById('userSubmit'), 'Guardando…');
    try {
      if (editingId) {
        const self = editingId === Session.uid();
        const patch = { name, phone };
        if (!self) {
          patch.role = role;
          patch.active = document.getElementById('uActive').checked;
        }
        if ((self ? UserModel.get(editingId).role : role) === 'tecnico') patch.color = selectedColor();
        UserModel.update(editingId, patch);
        UI.toast(`Usuario ${name} actualizado.`);
      } else {
        const email = Forms.value('uEmail').toLowerCase();
        const password = document.getElementById('uPassword').value;
        if (UserModel.find(u => String(u.email).toLowerCase() === email)) {
          throw Object.assign(new Error('duplicado'), { code: 'auth/email-already-in-use' });
        }
        const uid = await Session.createAccount(email, password);
        const now = Utils.nowISO();
        UserModel.add({
          id: uid, uid, name, email, phone, role, active: true,
          color: role === 'tecnico' ? selectedColor() : '',
          availability: role === 'tecnico' ? { ...AppConfig.defaultAvailability } : null,
          createdBy: Session.uid(), createdAt: now
        });
        UI.toast(`Usuario creado. Comparte con ${name} su correo y la contraseña temporal.`, 'success', 7000);
      }
      UI.closeModal('userModal');
    } catch (err) {
      console.error(err);
      UI.toast(Session.errorMessage(err), 'error');
    } finally {
      restore();
    }
  }

  async function toggleActive(id) {
    const u = UserModel.get(id);
    if (!u || id === Session.uid()) return;
    const deactivate = u.active;
    const ok = await UI.confirm({
      title: deactivate ? 'Desactivar acceso' : 'Reactivar acceso',
      message: deactivate
        ? `<strong>${esc(u.name)}</strong> ya no podrá iniciar sesión ni ver información. Sus registros se conservan.`
        : `<strong>${esc(u.name)}</strong> podrá volver a iniciar sesión con su rol de ${esc(Session.roleLabel(u.role))}.`,
      icon: deactivate ? 'user-x' : 'user-check',
      tone: deactivate ? 'red' : 'green',
      actions: [{ value: 'ok', label: deactivate ? 'Desactivar' : 'Reactivar', variant: deactivate ? 'danger' : 'primary' }]
    });
    if (!ok) return;
    UserModel.update(id, { active: !deactivate });
    UI.toast(deactivate ? `Acceso de ${u.name} desactivado.` : `Acceso de ${u.name} reactivado.`);
  }

  async function sendReset(id) {
    const u = UserModel.get(id);
    if (!u) return;
    try {
      await Session.resetPassword(u.email);
      UI.toast(`Se envió a ${u.email} un enlace para cambiar la contraseña.`);
    } catch (err) {
      UI.toast(Session.errorMessage(err), 'error');
    }
  }

  function init() {
    Nav.register('users', render);
  }

  return { init, render, onSearch, openCreate, openEdit, onRoleChange, submit, toggleActive, sendReset };
})();

/**
 * CONTROLADOR · CONFIGURACIÓN OPERATIVA (administrador y gerente)
 * Plantillas de listas de chequeo y firma de la gerencia para las actas.
 */
const OpsConfig = (() => {
  let pad = null;

  function render() {
    const root = document.getElementById('root-checklists');
    if (!root) return;
    // No se redibuja mientras se edita (perdería lo escrito o la firma)
    if (root.contains(document.activeElement) && root.innerHTML) return;
    root.innerHTML = AdminView.opsConfig();
    UI.refreshIcons();
    requestAnimationFrame(() => {
      const canvas = document.getElementById('padManager');
      pad = canvas ? new SignaturePad(canvas) : null;
    });
  }

  function clearPad() {
    if (pad) pad.clear();
  }

  async function saveSignature() {
    const current = Settings.get('manager_signature') || {};
    const drawn = pad && !pad.isEmpty() ? pad.toDataURL() : '';
    const dataUrl = drawn || Utils.safeDataImage(current.dataUrl);
    if (!dataUrl) {
      UI.toast('Dibuja o sube la firma antes de guardar.', 'error');
      return;
    }
    await Settings.save('manager_signature', { name: Forms.value('mgrName'), title: Forms.value('mgrTitle'), dataUrl });
    UI.toast('Firma de la gerencia guardada.');
    document.activeElement && document.activeElement.blur();
    render();
  }

  async function uploadSignature(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImage(file, 600);
      await Settings.save('manager_signature', { name: Forms.value('mgrName'), title: Forms.value('mgrTitle'), dataUrl });
      UI.toast('Firma cargada desde imagen.');
      render();
    } catch (err) {
      UI.toast(err.message || 'No se pudo cargar la imagen.', 'error');
    }
  }

  async function saveChecklists() {
    const templates = {};
    document.querySelectorAll('[data-checklist]').forEach(t => {
      templates[t.dataset.checklist] = t.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 60);
    });
    await Settings.save('checklists', { templates });
    UI.toast('Listas de chequeo guardadas.');
    document.activeElement && document.activeElement.blur();
    render();
  }

  async function restoreDefaults() {
    const ok = await UI.confirm({
      title: 'Restaurar listas predeterminadas',
      message: 'Se reemplazarán las plantillas por las listas originales del sistema. Las órdenes ya asignadas no cambian.',
      icon: 'rotate-ccw',
      tone: 'amber',
      actions: [{ value: 'ok', label: 'Restaurar', variant: 'primary' }]
    });
    if (!ok) return;
    await Settings.save('checklists', { templates: {} });
    document.activeElement && document.activeElement.blur();
    render();
  }

  function init() {
    Nav.register('checklists', render);
  }

  return { init, render, clearPad, saveSignature, uploadSignature, saveChecklists, restoreDefaults };
})();
