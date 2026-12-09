/**
 * VISTA · ADMINISTRACIÓN
 * Usuarios y roles (solo administrador) y configuración operativa
 * (listas de chequeo y firma de la gerencia: administrador y gerente).
 */
const AdminView = {
  roleBadge(role) {
    const r = AppConfig.roles[role];
    return r ? UI.badge(r.label, r.badge, r.icon) : UI.badge('Sin rol', 'gray');
  },

  users(list, q) {
    const me = Session.uid();
    const counts = Object.keys(AppConfig.roles).map(r => ({ r, n: list.filter(u => u.role === r && u.active).length }));
    const filtered = list.filter(u => Utils.matches(q, u.name, u.email, u.phone, Session.roleLabel(u.role)));
    return `
      <div class="page-head">
        <div>
          <div class="page-head__eyebrow">${UI.icon('shield-check')}Administración</div>
          <h1 class="page-head__title">Usuarios y roles</h1>
          <p class="page-head__desc">Controla quién ingresa al sistema y qué rol tiene. Un usuario desactivado no puede iniciar sesión.</p>
        </div>
        <div class="page-head__actions">
          <button class="btn btn--primary" onclick="Admin.openCreate()">${UI.icon('user-round-plus')}<span>Crear usuario</span></button>
        </div>
      </div>

      <div class="role-cards">
        ${counts.map(({ r, n }) => {
          const cfg = AppConfig.roles[r];
          return `<div class="role-card role-card--${cfg.badge}">
            <span class="role-card__icon">${UI.icon(cfg.icon)}</span>
            <div><b>${esc(cfg.label)}</b><small>${n} activo(s)</small></div>
          </div>`;
        }).join('')}
      </div>

      <div class="toolbar">
        <div class="tabs"><span class="tab is-active">${UI.icon('users-round')}Todos<span class="tab__count">${list.length}</span></span></div>
        <div class="toolbar__group">
          <div class="search">${UI.icon('search')}<input type="search" id="userSearch" placeholder="Buscar nombre, correo o rol…" value="${esc(q)}" oninput="Admin.onSearch()"></div>
        </div>
      </div>

      ${filtered.length ? `
        <div class="records records--users">
          <div class="records__head"><span>Usuario</span><span>Rol</span><span>Estado</span><span>Acciones</span></div>
          ${filtered.map(u => `
            <div class="record ${u.active ? '' : 'is-muted'}">
              <div class="record__main">
                <span class="avatar" style="${u.role === 'tecnico' ? `background:${esc(UserModel.colorOf(u.id))}; color:#fff` : ''}">${esc(Utils.initials(u.name))}</span>
                <div class="record__titles">
                  <div class="record__name">${esc(u.name)}${u.id === me ? ' <span class="badge badge--outline">Tú</span>' : ''}</div>
                  <div class="record__sub"><span class="truncate">${esc(u.email)}</span>${u.phone ? `<span class="sep">·</span><span>${esc(u.phone)}</span>` : ''}</div>
                </div>
              </div>
              <div class="record__col">${this.roleBadge(u.role)}${u.role === 'tecnico' ? `<div class="record__note">${UI.icon('clock')}<span>${esc(Availability.describe(u.availability))}</span></div>` : ''}</div>
              <div class="record__col">${u.active ? UI.badge('Activo', 'green', 'check') : UI.badge('Desactivado', 'gray', 'ban')}</div>
              <div class="record__actions">
                <button class="btn btn--sm" onclick="Admin.openEdit('${esc(u.id)}')">${UI.icon('pencil')}<span>Editar</span></button>
                <button class="icon-btn icon-btn--sm" onclick="Admin.sendReset('${esc(u.id)}')" data-tip="Enviar correo para cambiar contraseña">${UI.icon('key-round')}</button>
                ${u.id !== me ? `<button class="icon-btn icon-btn--sm ${u.active ? 'icon-btn--danger' : 'icon-btn--brand'}" onclick="Admin.toggleActive('${esc(u.id)}')" data-tip="${u.active ? 'Desactivar acceso' : 'Reactivar acceso'}">${UI.icon(u.active ? 'user-x' : 'user-check')}</button>` : ''}
              </div>
            </div>`).join('')}
        </div>` : UI.emptyState({ icon: q ? 'search-x' : 'users-round', title: q ? 'Sin resultados' : 'Aún no hay usuarios', text: q ? 'Prueba con otro término.' : 'Crea los usuarios de gerencia, contabilidad y técnicos.' })}

      <div class="card" style="margin-top:20px">
        <div class="card__head"><div><h3 class="card__title">${UI.icon('info')}Qué puede hacer cada rol</h3></div></div>
        <div class="card__body role-help">
          <p><b>Administrador:</b> ve absolutamente todo y gestiona los usuarios y sus roles.</p>
          <p><b>Gerencia:</b> prospectos, clientes, agenda, calendario; asigna las visitas a los técnicos, define sus tareas y supervisa las órdenes. Gestiona el color y la disponibilidad de los técnicos.</p>
          <p><b>Contador:</b> consulta clientes y trabajos realizados; facturación, pagos a técnicos, libros, estados financieros, impuestos, nómina y tesorería.</p>
          <p><b>Técnico:</b> sus trabajos del día, su calendario y sus asignaciones con lista de chequeo, fotos y firma del cliente. No ve precios ni costos.</p>
        </div>
      </div>`;
  },

  userForm(u) {
    const isNew = !u;
    const role = u ? u.role : 'tecnico';
    const color = u ? UserModel.colorOf(u.id) : UserModel.nextColor();
    const self = u && u.id === Session.uid();
    return `
      <form id="userForm" onsubmit="Admin.submit(event)" autocomplete="off">
        <div class="form-grid">
          <div class="field span-2"><label for="uName">Nombre completo <span class="req">*</span></label><input type="text" id="uName" required value="${esc(u ? u.name : '')}"></div>
          <div class="field"><label for="uEmail">Correo (usuario de acceso) <span class="req">*</span></label>
            <input type="email" id="uEmail" required value="${esc(u ? u.email : '')}" ${isNew ? '' : 'readonly'}>
            ${isNew ? '' : '<span class="field__hint">El correo de acceso no se puede cambiar.</span>'}</div>
          <div class="field"><label for="uPhone">Teléfono</label><input type="tel" id="uPhone" value="${esc(u ? u.phone || '' : '')}"></div>
          <div class="field"><label for="uRole">Rol <span class="req">*</span></label>
            <select id="uRole" onchange="Admin.onRoleChange()" ${self ? 'disabled' : ''}>
              ${Object.entries(AppConfig.roles).map(([id, r]) => `<option value="${id}" ${id === role ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}
            </select>
            ${self ? '<span class="field__hint">No puedes cambiar tu propio rol.</span>' : ''}</div>
          ${isNew ? `
            <div class="field"><label for="uPassword">Contraseña temporal <span class="req">*</span></label>
              <div class="auth__pass">
                <input type="text" id="uPassword" required minlength="8" value="${esc(this.randomPassword())}">
                <button type="button" class="icon-btn icon-btn--sm" onclick="document.getElementById('uPassword').value = AdminView.randomPassword()" data-tip="Generar otra">${UI.icon('refresh-cw')}</button>
              </div>
              <span class="field__hint">Compártela con el usuario; podrá cambiarla con "¿Olvidaste tu contraseña?".</span></div>` : `
            <div class="field"><span class="field__label">Estado</span>
              <label class="check"><input type="checkbox" id="uActive" ${u.active ? 'checked' : ''} ${self ? 'disabled' : ''}><span>Puede iniciar sesión</span></label></div>`}
          <div class="field span-2" id="uColorField" ${role === 'tecnico' ? '' : 'hidden'}>
            <span class="field__label">Color en el calendario</span>
            <div class="color-picker" id="uColor">
              ${AppConfig.technicianColors.map(c => `<button type="button" class="color-swatch ${c === color ? 'is-selected' : ''}" style="background:${c}" data-color="${c}" onclick="CalendarCtrl.pickColor(this)" aria-label="Color ${c}"></button>`).join('')}
            </div>
            <span class="field__hint">La disponibilidad (días y horario) se ajusta desde el Calendario.</span>
          </div>
        </div>
      </form>`;
  },

  randomPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const bytes = new Uint32Array(10);
    crypto.getRandomValues(bytes);
    return 'Ambi-' + Array.from(bytes, b => chars[b % chars.length]).join('');
  },

  // ---------------- Configuración operativa ----------------
  opsConfig() {
    const tpl = Checklists.templates();
    const sig = Settings.get('manager_signature') || {};
    const sigImg = Utils.safeDataImage(sig.dataUrl);
    return `
      <div class="page-head">
        <div>
          <div class="page-head__eyebrow">${UI.icon('settings')}Administración</div>
          <h1 class="page-head__title">Configuración operativa</h1>
          <p class="page-head__desc">Listas de chequeo por tipo de servicio y firma de la gerencia que se incluye en las actas.</p>
        </div>
      </div>
      <div class="dash-grid">
        <div class="card">
          <div class="card__head"><div><h3 class="card__title">${UI.icon('pen-line')}Firma de la gerencia</h3><p class="card__desc">Se agrega automáticamente a cada acta firmada por el cliente y el técnico.</p></div></div>
          <div class="card__body">
            <div class="form-grid">
              <div class="field"><label for="mgrName">Nombre</label><input type="text" id="mgrName" value="${esc(sig.name || '')}" placeholder="Nombre del gerente"></div>
              <div class="field"><label for="mgrTitle">Cargo</label><input type="text" id="mgrTitle" value="${esc(sig.title || 'Gerente · Ambisoluciones S.A.S.')}"></div>
            </div>
            <div class="sign-pad" style="margin-top:12px">
              <div class="sign-pad__head"><span>${sigImg ? 'Firma actual (dibuja abajo para reemplazarla)' : 'Dibuja la firma'}</span>
                <button type="button" class="btn btn--sm btn--ghost" onclick="OpsConfig.clearPad()">${UI.icon('eraser')}<span>Borrar</span></button></div>
              ${sigImg ? `<div class="sig-current"><img src="${sigImg}" alt="Firma actual"></div>` : ''}
              <canvas id="padManager" class="sign-pad__canvas"></canvas>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:12px">
              <label class="btn btn--sm">${UI.icon('upload')}<span>Subir imagen</span><input type="file" accept="image/png,image/jpeg" hidden onchange="OpsConfig.uploadSignature(this)"></label>
              <button type="button" class="btn btn--primary btn--sm" onclick="OpsConfig.saveSignature()">${UI.icon('save')}<span>Guardar firma</span></button>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card__head"><div><h3 class="card__title">${UI.icon('info')}Cómo se usan</h3></div></div>
          <div class="card__body role-help">
            <p>Al asignar una visita, el sistema propone las tareas según los servicios del cliente (por ejemplo, "Manejo y Control Integral de Plagas" usa la lista de <b>Control de plagas</b>) y agrega las acciones del cronograma de la cotización aceptada.</p>
            <p>La gerencia puede quitar o agregar tareas en cada asignación. Aquí se editan las plantillas base: una tarea por línea.</p>
          </div>
        </div>
      </div>
      <div class="checklist-editor">
        ${Object.entries(Checklists.TYPES).map(([key, t]) => `
          <div class="card">
            <div class="card__head"><div><h3 class="card__title">${UI.icon(t.icon)}${esc(t.label)}</h3><p class="card__desc">${tpl[key].length} tareas</p></div></div>
            <div class="card__body"><textarea class="input" rows="9" data-checklist="${key}">${esc(tpl[key].join('\n'))}</textarea></div>
          </div>`).join('')}
      </div>
      <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:14px">
        <button class="btn" onclick="OpsConfig.restoreDefaults()">${UI.icon('rotate-ccw')}<span>Restaurar predeterminadas</span></button>
        <button class="btn btn--primary" onclick="OpsConfig.saveChecklists()">${UI.icon('save')}<span>Guardar listas de chequeo</span></button>
      </div>`;
  }
};
