/** Proveedores, bodegas/sucursales, categorías y unidades. */
function editarSimple({ title, fields, action, data, cols = 2 }) {
  const f = UI.form(fields, cols);
  UI.modal({
    title, body: f,
    actions: [{ label: 'Cancelar', cls: 'light' }, { label: 'Guardar', onClick: async () => {
      UI.validate(f);
      await App.api(action, Object.assign(UI.read(f), data || {}));
      await App.loadCatalog();
      UI.toast('Guardado', 'ok');
      App.refresh();
    } }]
  });
}
const btnEditar = fn => App.can('catalogos', 'editar') ? h('button', { class: 'btn light sm', onclick: fn }, UI.icon('edit'), 'Editar') : '';
const estadoBadge = r => UI.badge(r.activo === 'SI' ? 'ACTIVO' : 'INACTIVO', r.activo === 'SI' ? 'ok' : 'mute');
const headConBoton = (titulo, label, fn) => h('div', { class: 'card-head' }, h('h3', null, titulo), h('span', { style: { flex: 1 } }),
  App.can('catalogos', 'editar') ? h('button', { class: 'btn gold', onclick: fn }, UI.icon('plus'), label) : null);

Views['proveedores'] = async (el) => {
  const form = p => editarSimple({
    title: p ? 'Editar proveedor' : 'Nuevo proveedor', action: 'proveedores.save', data: { id: p && p.id },
    fields: [
      { name: 'razon_social', label: 'Razón social / nombre', value: p && p.razon_social, required: true, cls: 'span2' },
      { name: 'ruc', label: 'RUC / cédula', value: p && p.ruc, maxlength: 13, inputmode: 'numeric', help: '10 o 13 dígitos (opcional para compras en mercado)' },
      { name: 'contacto', label: 'Contacto', value: p && p.contacto },
      { name: 'telefono', label: 'Teléfono', value: p && p.telefono },
      { name: 'email', label: 'Correo', type: 'email', value: p && p.email },
      { name: 'activo', label: 'Activo', type: 'checkbox', value: p ? p.activo : 'SI' }
    ]
  });
  el.appendChild(h('div', { class: 'card' }, headConBoton('Proveedores', 'Nuevo proveedor', () => form(null)),
    UI.table({
      filename: 'proveedores', rows: App.cat.proveedores,
      columns: [
        { key: 'id', label: 'Código' }, { key: 'razon_social', label: 'Razón social' }, { key: 'ruc', label: 'RUC' },
        { key: 'contacto', label: 'Contacto' }, { key: 'telefono', label: 'Teléfono' }, { key: 'email', label: 'Correo' },
        { key: 'activo', label: 'Estado', render: estadoBadge }, { label: '', cls: 'actions', render: r => btnEditar(() => form(r)) }
      ]
    })));
};

Views['bodegas'] = async (el) => {
  const TIPOS = [['BODEGA', 'Bodega'], ['PRODUCCION', 'Cocina de producción'], ['PUNTO_VENTA', 'Punto de venta']];
  const form = b => editarSimple({
    title: b ? 'Editar bodega' : 'Nueva bodega', action: 'bodegas.save', data: { id: b && b.id },
    fields: [
      { name: 'nombre', label: 'Nombre de la bodega', value: b && b.nombre, required: true },
      { name: 'sucursal', label: 'Sucursal / local', value: b && b.sucursal, required: true },
      { name: 'tipo', label: 'Tipo', type: 'select', options: TIPOS, value: b ? b.tipo : 'BODEGA' },
      { name: 'direccion', label: 'Dirección', value: b && b.direccion },
      { name: 'activo', label: 'Activa', type: 'checkbox', value: b ? b.activo : 'SI' }
    ]
  });
  const tipoTxt = t => (TIPOS.find(x => x[0] === t) || [t, t])[1];
  el.appendChild(h('div', { class: 'card' }, headConBoton('Bodegas y sucursales', 'Nueva bodega', () => form(null)),
    h('div', { class: 'alert info' }, 'Cada sucursal puede tener una o varias bodegas. El stock, el costo promedio y los lotes se controlan por bodega. A cada usuario se le asignan las bodegas con las que puede trabajar.'),
    UI.table({
      rows: App.cat.bodegas, search: false,
      columns: [
        { key: 'id', label: 'Código' }, { key: 'nombre', label: 'Bodega' }, { key: 'sucursal', label: 'Sucursal' },
        { key: 'tipo', label: 'Tipo', render: r => tipoTxt(r.tipo) }, { key: 'direccion', label: 'Dirección' },
        { key: 'activo', label: 'Estado', render: estadoBadge }, { label: '', cls: 'actions', render: r => btnEditar(() => form(r)) }
      ]
    })));
};

Views['categorias'] = async (el) => {
  const formCat = c => editarSimple({
    title: c ? 'Editar categoría' : 'Nueva categoría', action: 'categorias.save', data: { id: c && c.id },
    fields: [
      { name: 'nombre', label: 'Nombre', value: c && c.nombre, required: true },
      { name: 'tipo', label: 'Aplica a', type: 'select', options: [['MP', 'Materia prima'], ['PP', 'Productos en proceso']], value: c ? c.tipo : 'MP' },
      { name: 'activo', label: 'Activa', type: 'checkbox', value: c ? c.activo : 'SI' }
    ]
  });
  const formUni = u => editarSimple({
    title: u ? 'Editar unidad' : 'Nueva unidad', action: 'unidades.save', data: { editar: !!u },
    fields: [
      { name: 'codigo', label: 'Código', value: u && u.codigo, required: true, readonly: !!u, help: 'Ej. SACO, BALDE' },
      { name: 'nombre', label: 'Nombre', value: u && u.nombre, required: true },
      { name: 'dimension', label: 'Dimensión', type: 'select', options: [['MASA', 'Masa (base: gramo)'], ['VOLUMEN', 'Volumen (base: mililitro)'], ['UNIDAD', 'Unidades (base: unidad)']], value: u ? u.dimension : 'MASA' },
      { name: 'factor_base', label: 'Equivale a (en unidad base)', type: 'number', value: u ? u.factor_base : '', required: true, help: 'Ej. 1 libra = 453.592 g; 1 galón = 3785.41 ml' },
      { name: 'activo', label: 'Activa', type: 'checkbox', value: u ? u.activo : 'SI' }
    ]
  });
  const g = h('div', { class: 'grid c2' });
  g.appendChild(h('div', { class: 'card' }, headConBoton('Categorías', 'Nueva', () => formCat(null)),
    UI.table({
      rows: App.cat.categorias, search: false,
      columns: [{ key: 'nombre', label: 'Categoría' }, { key: 'tipo', label: 'Tipo', render: r => UI.badge(r.tipo) }, { key: 'activo', label: 'Estado', render: estadoBadge }, { label: '', cls: 'actions', render: r => btnEditar(() => formCat(r)) }]
    })));
  g.appendChild(h('div', { class: 'card' }, headConBoton('Unidades de medida', 'Nueva', () => formUni(null)),
    UI.table({
      rows: App.cat.unidades, search: false,
      columns: [{ key: 'codigo', label: 'Código' }, { key: 'nombre', label: 'Nombre' }, { key: 'dimension', label: 'Dimensión' },
        { key: 'factor_base', label: 'Factor', num: true, fmt: (v, r) => UI.q(v) + (r.dimension === 'MASA' ? ' g' : r.dimension === 'VOLUMEN' ? ' ml' : ' und') },
        { label: '', cls: 'actions', render: r => btnEditar(() => formUni(r)) }]
    })));
  el.appendChild(g);
};
