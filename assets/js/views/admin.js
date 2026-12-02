/** Administración: usuarios, perfiles y permisos, configuración, auditoría. */
Views['usuarios'] = async (el) => {
  const [rows, perf] = await Promise.all([App.api('usuarios.list', {}), App.api('perfiles.list', {})]);
  const puede = App.can('admin', 'editar');
  const perfilOpts = perf.perfiles.filter(p => p.activo === 'SI').map(p => ({ value: p.id, label: p.nombre }));
  const bodegasTxt = b => !b || b === '*' ? 'Todas' : String(b).split(',').map(id => App.bodega(id.trim()).nombre).join(', ');

  const form = (u) => {
    const nuevo = !u;
    const todas = h('input', { type: 'checkbox', checked: !u || !u.bodegas || u.bodegas === '*' });
    const sel = String((u && u.bodegas) || '').split(',').map(x => x.trim());
    const checks = App.cat.bodegas.filter(b => b.activo === 'SI').map(b => {
      const c = h('input', { type: 'checkbox', value: b.id, checked: sel.includes(b.id) });
      return { c, el: h('label', { class: 'check' }, c, b.nombre + ' · ' + b.sucursal) };
    });
    const lista = h('div', { class: 'grid c2', style: { marginTop: '6px' } }, checks.map(x => x.el));
    const toggle = () => lista.classList.toggle('hidden', todas.checked);
    todas.addEventListener('change', toggle); toggle();
    const f = UI.form([
      { name: 'usuario', label: 'Usuario', value: u && u.usuario, required: true, readonly: !nuevo, help: 'Minúsculas, sin espacios (ej. maria.lopez)' },
      { name: 'nombre', label: 'Nombre completo', value: u && u.nombre, required: true },
      { name: 'perfil_id', label: 'Perfil', type: 'select', options: perfilOpts, value: u && u.perfil_id, required: true },
      nuevo ? { name: 'pin', label: 'PIN inicial (4 a 8 dígitos)', type: 'password', inputmode: 'numeric', maxlength: 8, required: true, help: 'El usuario deberá cambiarlo en su primer ingreso.' }
        : { name: 'activo', label: 'Usuario activo', type: 'checkbox', value: u.activo },
      h('div', { class: 'field span2' }, h('label', null, 'Bodegas permitidas'), h('label', { class: 'check' }, todas, 'Todas las bodegas'), lista)
    ]);
    UI.modal({
      title: nuevo ? 'Nuevo usuario' : 'Editar usuario', body: f,
      actions: [{ label: 'Cancelar', cls: 'light' }, { label: 'Guardar', onClick: async () => {
        UI.validate(f);
        const d = UI.read(f);
        d.nuevo = nuevo;
        d.bodegas = todas.checked ? '*' : checks.filter(x => x.c.checked).map(x => x.c.value).join(',');
        if (!todas.checked && !d.bodegas) throw new Error('Seleccione al menos una bodega.');
        await App.api('usuarios.save', d);
        UI.toast('Usuario guardado', 'ok'); App.refresh();
      } }]
    });
  };
  const resetPin = (u) => {
    const f = UI.form([{ name: 'pin', label: 'Nuevo PIN temporal', type: 'password', inputmode: 'numeric', maxlength: 8, required: true, help: 'También desbloquea al usuario. Deberá cambiarlo al ingresar.', cls: 'span2' }]);
    UI.modal({ title: 'Restablecer PIN de ' + u.usuario, body: f, actions: [{ label: 'Cancelar', cls: 'light' }, { label: 'Restablecer', onClick: async () => {
      UI.validate(f); await App.api('usuarios.resetPin', { usuario: u.usuario, pin: UI.read(f).pin }); UI.toast('PIN restablecido', 'ok'); App.refresh();
    } }] });
  };
  el.appendChild(h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', null, 'Usuarios'), h('span', { style: { flex: 1 } }), puede ? h('button', { class: 'btn gold', onclick: () => form(null) }, UI.icon('plus'), 'Nuevo usuario') : null),
    UI.table({
      rows,
      columns: [
        { key: 'usuario', label: 'Usuario' }, { key: 'nombre', label: 'Nombre' }, { key: 'perfil_nombre', label: 'Perfil' },
        { key: 'bodegas', label: 'Bodegas', text: r => bodegasTxt(r.bodegas), render: r => bodegasTxt(r.bodegas) },
        { key: 'ultimo_acceso', label: 'Último acceso' },
        { key: 'activo', label: 'Estado', render: r => r.bloqueado === 'SI' ? UI.badge('BLOQUEADO', 'bad') : UI.badge(r.activo === 'SI' ? 'ACTIVO' : 'INACTIVO', r.activo === 'SI' ? 'ok' : 'mute') },
        { label: '', cls: 'actions', render: r => puede ? h('span', null,
          h('button', { class: 'btn light sm', onclick: () => form(r) }, UI.icon('edit'), 'Editar'), ' ',
          h('button', { class: 'btn light sm', onclick: () => resetPin(r) }, 'PIN')) : '' }
      ]
    })));
};

Views['perfiles'] = async (el) => {
  const data = await App.api('perfiles.list', {});
  const puede = App.can('admin', 'editar');
  const ACC = { ver: 'Ver', crear: 'Crear', editar: 'Editar', anular: 'Anular', aprobar: 'Aprobar' };
  const editar = (p) => {
    const nuevo = !p;
    p = p || { permisos: {}, ver_costos: 'NO', activo: 'SI' };
    const checks = {};
    const tbody = h('tbody', null, data.modulos.map(m => {
      checks[m.key] = {};
      return h('tr', null, h('td', null, m.nombre), data.acciones.map(a => {
        const c = h('input', { type: 'checkbox', checked: !!(p.permisos[m.key] && p.permisos[m.key][a]) });
        checks[m.key][a] = c;
        return h('td', null, c);
      }));
    }));
    const f = UI.form([
      nuevo ? { name: 'codigo', label: 'Código', required: true, help: 'Ej. BARISTA' } : { name: 'codigo', label: 'Código', value: p.id, readonly: true },
      { name: 'nombre', label: 'Nombre del perfil', value: p.nombre, required: true },
      { name: 'ver_costos', label: 'Puede ver costos y valores', type: 'checkbox', value: p.ver_costos },
      { name: 'activo', label: 'Perfil activo', type: 'checkbox', value: p.activo }
    ]);
    const body = h('div', null, f, h('h4', { style: { margin: '16px 0 8px', color: 'var(--navy)' } }, 'Módulos habilitados'),
      h('div', { class: 'table-wrap' }, h('table', { class: 'perm-table' },
        h('thead', null, h('tr', null, h('th', null, 'Módulo'), data.acciones.map(a => h('th', null, ACC[a] || a)))), tbody)),
      h('p', { class: 'muted small' }, 'Cualquier permiso marcado habilita también "Ver". "Aprobar" aplica a tomas físicas.'));
    UI.modal({
      title: nuevo ? 'Nuevo perfil' : 'Perfil ' + p.nombre, body, size: 'wide',
      actions: [{ label: 'Cancelar', cls: 'light' }, { label: 'Guardar perfil', onClick: async () => {
        UI.validate(f);
        const d = UI.read(f);
        const permisos = {};
        Object.keys(checks).forEach(m => { permisos[m] = {}; Object.keys(checks[m]).forEach(a => { permisos[m][a] = checks[m][a].checked; }); });
        await App.api('perfiles.save', { id: nuevo ? null : p.id, codigo: d.codigo, nombre: d.nombre, ver_costos: d.ver_costos, activo: d.activo, permisos });
        UI.toast('Perfil guardado. Los cambios aplican en la siguiente acción de cada usuario.', 'ok', 6000); App.refresh();
      } }]
    });
  };
  const resumen = p => data.modulos.filter(m => p.permisos[m.key] && p.permisos[m.key].ver).map(m => m.nombre.split(' (')[0]).join(', ');
  el.appendChild(h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', null, 'Perfiles y permisos'), h('span', { style: { flex: 1 } }), puede ? h('button', { class: 'btn gold', onclick: () => editar(null) }, UI.icon('plus'), 'Nuevo perfil') : null),
    h('div', { class: 'alert info' }, 'Cada perfil define qué módulos se activan y qué acciones puede realizar. El menú de cada usuario se arma según su perfil.'),
    UI.table({
      rows: data.perfiles, search: false, onRow: puede ? editar : null,
      columns: [
        { key: 'id', label: 'Código' }, { key: 'nombre', label: 'Perfil' },
        { key: 'ver_costos', label: 'Ve costos', render: p => UI.badge(p.ver_costos) },
        { label: 'Módulos', render: p => h('span', { class: 'small' }, resumen(p) || '—') },
        { key: 'usuarios', label: 'Usuarios', num: true },
        { key: 'activo', label: 'Estado', render: p => UI.badge(p.activo === 'SI' ? 'ACTIVO' : 'INACTIVO', p.activo === 'SI' ? 'ok' : 'mute') }
      ]
    })));
};

Views['configuracion'] = async (el) => {
  const rows = await App.api('config.get', {});
  const val = k => (rows.find(r => r.clave === k) || {}).valor;
  const puede = App.can('admin', 'editar');
  const f = UI.form([
    { name: 'NOMBRE_EMPRESA', label: 'Nombre de la empresa', value: val('NOMBRE_EMPRESA'), cls: 'span2', disabled: !puede },
    { name: 'MONEDA', label: 'Moneda', value: val('MONEDA'), disabled: !puede },
    { name: 'IVA_PORCENTAJE', label: 'Tarifa general de IVA (%)', type: 'number', value: val('IVA_PORCENTAJE'), disabled: !puede },
    { name: 'COSTO_CON_IVA_DEFAULT', label: 'Opción por defecto en compras', type: 'select', options: [['NO', 'Costo SIN IVA (crédito tributario)'], ['SI', 'Costo CON IVA']], value: val('COSTO_CON_IVA_DEFAULT'), disabled: !puede, help: 'El usuario puede cambiarla en cada compra.' },
    { name: 'DIAS_ALERTA_VENCIMIENTO', label: 'Días de alerta de vencimiento', type: 'number', value: val('DIAS_ALERTA_VENCIMIENTO'), disabled: !puede }
  ]);
  el.appendChild(h('div', { class: 'card', style: { maxWidth: '760px' } }, h('h3', null, 'Parámetros generales'), f,
    puede ? h('div', { style: { marginTop: '16px' } }, h('button', { class: 'btn', onclick: async () => {
      try { await UI.busy(() => App.api('config.save', { valores: UI.read(f) })); await App.loadCatalog(); UI.toast('Configuración guardada', 'ok'); }
      catch (e) { UI.error(e); }
    } }, 'Guardar')) : null));
  el.appendChild(h('div', { class: 'card', style: { maxWidth: '760px' } }, h('h3', null, 'Conexión'),
    h('p', { class: 'small muted' }, 'API: ', h('code', null, Api.url() || 'no configurada'))));
};

Views['auditoria'] = async (el) => {
  const body = h('div');
  const filtros = filtrosPeriodo({ bodega: false, desde: UI.addDays(UI.today(), -7), onApply: () => load() });
  const load = async () => {
    body.innerHTML = ''; body.appendChild(UI.spinner());
    const rows = await App.api('auditoria.list', filtros.get());
    body.innerHTML = '';
    body.appendChild(UI.table({ filename: 'auditoria', rows, columns: [
      { key: 'fecha', label: 'Fecha y hora' }, { key: 'usuario', label: 'Usuario' }, { key: 'accion', label: 'Acción' }, { key: 'detalle', label: 'Detalle', cls: 'small' }
    ] }));
  };
  el.appendChild(h('div', { class: 'card' }, h('div', { class: 'alert info' }, 'Registro de las acciones realizadas en el sistema (últimos 1.000 eventos del período).'), filtros.el, body));
  await load();
};
