/** Materia prima y productos en proceso. */
const Items = {
  async render(el, tipo) {
    const esMP = tipo === 'MP';
    const puedeEditar = App.can('catalogos', 'editar');
    const rows = await App.api('items.list', { tipo });
    const cols = [
      { key: 'id', label: 'Código' },
      { key: 'nombre', label: esMP ? 'Materia prima' : 'Producto en proceso' },
      { key: 'categoria_id', label: 'Categoría', text: r => App.categoria(r.categoria_id), render: r => App.categoria(r.categoria_id) },
      { key: 'unidad', label: 'Unidad', render: r => esMP ? r.unidad + (r.unidad_compra && r.unidad_compra !== r.unidad ? ' (compra ' + r.unidad_compra + ')' : '') : r.unidad + (r.contenido_neto ? ' de ' + UI.q(r.contenido_neto) + ' ' + r.unidad_contenido : '') },
      esMP ? { key: 'tarifa_iva', label: 'IVA', num: true, fmt: v => UI.q(v) + '%' } : { key: 'vida_util_dias', label: 'Vida útil', num: true, fmt: v => v ? v + ' días' : '' },
      esMP ? null : { key: 'conservacion', label: 'Conservación' },
      { key: 'cantidad_total', label: 'Stock', num: true, fmt: (v, r) => UI.q(v) + ' ' + r.unidad },
      { key: 'stock_minimo', label: 'Mínimo', num: true, fmt: v => UI.q(v) },
      { key: 'costo_prom', label: 'Costo prom.', num: true, fmt: (v, r) => UI.money(v, 4) + ' /' + r.unidad, hidden: !App.costos },
      { key: 'valor_total', label: 'Valor', num: true, fmt: v => UI.money(v), hidden: !App.costos },
      esMP ? null : { key: 'receta_id', label: 'Ficha', render: r => r.receta_id ? UI.badge('OK') : UI.badge('Sin ficha', 'warn') },
      { key: 'activo', label: 'Estado', render: r => UI.badge(r.activo === 'SI' ? 'ACTIVO' : 'INACTIVO', r.activo === 'SI' ? 'ok' : 'mute') },
      { label: '', cls: 'actions', render: r => puedeEditar ? h('button', { class: 'btn light sm', onclick: () => Items.editar(tipo, r) }, UI.icon('edit'), 'Editar') : '' }
    ].filter(Boolean);
    el.appendChild(h('div', { class: 'card' },
      h('div', { class: 'card-head' }, h('h3', null, esMP ? 'Materia prima' : 'Productos en proceso (semielaborados)'), h('span', { class: 'grow', style: { flex: 1 } }),
        puedeEditar ? h('button', { class: 'btn gold', onclick: () => Items.editar(tipo, null) }, UI.icon('plus'), esMP ? 'Nueva materia prima' : 'Nuevo producto en proceso') : null),
      esMP ? null : h('div', { class: 'alert info' }, 'Los productos en proceso se inventarían en su presentación (por ejemplo, fundas de 2 kg de masa de verde) y se controlan por lote con fecha de vencimiento.'),
      UI.table({ columns: cols, rows, filename: esMP ? 'materia_prima' : 'productos_en_proceso', onRow: r => Items.detalle(r) })));
  },

  detalle(r) {
    const body = h('div', null,
      h('p', null, h('b', null, r.nombre), ' · ', UI.badge(r.tipo)),
      UI.table({
        search: false, empty: 'Sin existencias',
        columns: [{ key: 'bodega_id', label: 'Bodega', render: x => App.bodega(x.bodega_id).nombre }, { key: 'cantidad', label: 'Cantidad', num: true, fmt: v => UI.q(v) + ' ' + r.unidad }],
        rows: r.stock_bodegas || []
      }));
    UI.modal({ title: 'Existencias por bodega', body, actions: [{ label: 'Cerrar', cls: 'light' }] });
  },

  editar(tipo, r) {
    const esMP = tipo === 'MP';
    r = r || { tipo, activo: 'SI', tarifa_iva: esMP ? App.cat.config.IVA_PORCENTAJE : 0, unidad: esMP ? 'KG' : 'FUNDA' };
    const cats = [{ value: '', label: 'Sin categoría' }].concat(App.cat.categorias.filter(c => c.tipo === tipo && c.activo === 'SI').map(c => ({ value: c.id, label: c.nombre })));
    const uns = App.cat.unidades.filter(u => u.activo === 'SI').map(u => ({ value: u.codigo, label: u.codigo + ' — ' + u.nombre }));
    const ivaOpts = [[0, '0%'], [5, '5%'], [15, '15%']];
    if (![0, 5, 15].includes(Number(r.tarifa_iva))) ivaOpts.push([r.tarifa_iva, r.tarifa_iva + '%']);
    const f = UI.form([
      { name: 'nombre', label: 'Nombre', value: r.nombre, required: true, cls: 'span2' },
      { name: 'categoria_id', label: 'Categoría', type: 'select', options: cats, value: r.categoria_id },
      { name: 'unidad', label: esMP ? 'Unidad de inventario' : 'Unidad / presentación de inventario', type: 'select', options: uns, value: r.unidad, required: true,
        help: esMP ? 'Unidad en la que se controla el stock (ej. KG).' : 'Ej. FUNDA para masas en fundas de 2 kg, L para pulpas.' },
      esMP ? { name: 'unidad_compra', label: 'Unidad de compra habitual', type: 'select', options: uns, value: r.unidad_compra || r.unidad, help: 'Ej. la mora se compra en LB y se controla en KG.' }
        : { name: 'contenido_neto', label: 'Contenido neto por unidad', type: 'number', value: r.contenido_neto, help: 'Ej. 2 (kg por funda)' },
      esMP ? { name: 'tarifa_iva', label: 'Tarifa IVA', type: 'select', options: ivaOpts, value: r.tarifa_iva } : { name: 'unidad_contenido', label: 'Unidad del contenido', type: 'select', options: [{ value: '', label: '—' }].concat(uns), value: r.unidad_contenido },
      { name: 'stock_minimo', label: 'Stock mínimo', type: 'number', value: r.stock_minimo, min: 0 },
      esMP ? null : { name: 'vida_util_dias', label: 'Vida útil (días)', type: 'number', value: r.vida_util_dias, min: 0 },
      esMP ? null : { name: 'conservacion', label: 'Conservación', type: 'select', options: ['AMBIENTE', 'REFRIGERADO', 'CONGELADO'], value: r.conservacion || 'REFRIGERADO' },
      { name: 'notas', label: 'Notas', type: 'textarea', value: r.notas, cls: 'span2' },
      { name: 'activo', label: 'Activo', type: 'checkbox', value: r.activo }
    ]);
    UI.modal({
      title: (r.id ? 'Editar ' : 'Nuevo ') + (esMP ? 'ítem de materia prima' : 'producto en proceso'),
      body: f, size: 'wide',
      actions: [{ label: 'Cancelar', cls: 'light' }, { label: 'Guardar', onClick: async () => {
        UI.validate(f);
        const d = Object.assign(UI.read(f), { id: r.id, tipo });
        await App.api('items.save', d);
        await App.loadCatalog();
        UI.toast('Ítem guardado', 'ok');
        App.refresh();
      } }]
    });
  }
};
Views['materia-prima'] = el => Items.render(el, 'MP');
Views['productos-proceso'] = el => Items.render(el, 'PP');
