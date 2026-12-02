/** Reportes: existencias, kardex, lotes, rendimientos, consumos, compras. */
const TIPO_FILTRO = { name: 'tipo', label: 'Tipo', options: [['', 'Todos'], ['MP', 'Materia prima'], ['PP', 'Productos en proceso']], width: '180px' };
const TIPOS_MOV = {
  COMPRA: 'Compra', CONSUMO_PRODUCCION: 'Consumo en producción', PRODUCCION: 'Ingreso de producción', DESPACHO: 'Despacho',
  TRANSFERENCIA_SALIDA: 'Transferencia (salida)', TRANSFERENCIA_ENTRADA: 'Transferencia (entrada)', MERMA: 'Merma',
  AJUSTE_POSITIVO: 'Ajuste +', AJUSTE_NEGATIVO: 'Ajuste −'
};
const tipoMov = t => t.startsWith('ANULACION_') ? 'Anulación ' + (TIPOS_MOV[t.substring(10)] || t.substring(10)).toLowerCase() : (TIPOS_MOV[t] || t);

Views['existencias'] = async (el) => {
  const fBod = UI.select(App.bodegaOpts(true, true), '');
  const fTipo = UI.select(TIPO_FILTRO.options, '');
  const fCero = h('input', { type: 'checkbox', checked: true });
  const body = h('div');
  const load = async () => {
    body.innerHTML = ''; body.appendChild(UI.spinner());
    const rows = await App.api('stock.list', { bodega_id: fBod.value, tipo: fTipo.value, solo_con_stock: fCero.checked });
    body.innerHTML = '';
    const total = rows.reduce((a, r) => a + (Number(r.valor) || 0), 0);
    if (App.costos) {
      const porBod = {};
      rows.forEach(r => { porBod[r.bodega_nombre] = (porBod[r.bodega_nombre] || 0) + Number(r.valor); });
      body.appendChild(h('div', { class: 'kpis' }, UI.kpi('Valor total', UI.money(total), rows.length + ' ítems'),
        Object.keys(porBod).map(b => UI.kpi(b, UI.money(porBod[b]), null, 'gold'))));
    }
    body.appendChild(UI.table({
      filename: 'existencias', rows, rowClass: r => r.bajo_minimo ? 'row-out' : '',
      columns: [
        { key: 'bodega_nombre', label: 'Bodega' }, { key: 'item_id', label: 'Código' }, { key: 'item_nombre', label: 'Ítem' },
        { key: 'tipo', label: 'Tipo', render: r => UI.badge(r.tipo) }, { key: 'categoria', label: 'Categoría' },
        { key: 'cantidad', label: 'Cantidad', num: true, fmt: v => UI.q(v) }, { key: 'unidad', label: 'Unidad' },
        { key: 'stock_minimo', label: 'Mínimo', num: true, fmt: v => v ? UI.q(v) : '' },
        { key: 'costo_prom', label: 'Costo prom.', num: true, fmt: v => UI.money(v, 4), hidden: !App.costos },
        { key: 'valor', label: 'Valor', num: true, fmt: v => UI.money(v), hidden: !App.costos }
      ]
    }));
  };
  [fBod, fTipo, fCero].forEach(x => x.addEventListener('change', load));
  el.appendChild(h('div', { class: 'card' }, h('div', { class: 'toolbar' },
    h('div', { class: 'field', style: { minWidth: '240px' } }, h('label', null, 'Bodega'), fBod),
    h('div', { class: 'field', style: { minWidth: '180px' } }, h('label', null, 'Tipo'), fTipo),
    h('label', { class: 'check' }, fCero, 'Ocultar ítems sin stock')), body));
  await load();
};

Views['kardex'] = async (el) => {
  const body = h('div', null, h('div', { class: 'alert info' }, 'Seleccione un ítem y pulse Consultar.'));
  const filtros = filtrosPeriodo({
    desde: UI.addDays(UI.today(), -30),
    extra: [{ name: 'item_id', label: 'Ítem', options: App.itemOpts(null, 'Todos los ítems'), width: '300px' }],
    onApply: () => load()
  });
  const load = async () => {
    body.innerHTML = ''; body.appendChild(UI.spinner());
    const r = await App.api('kardex.list', filtros.get());
    body.innerHTML = '';
    if (r.truncado) body.appendChild(h('div', { class: 'alert warn' }, 'Se muestran los últimos 3.000 movimientos. Acote el período o el ítem.'));
    body.appendChild(UI.table({
      filename: 'kardex', rows: r.movimientos.slice().reverse(),
      columns: [
        { key: 'fecha', label: 'Fecha' }, { key: 'bodega_nombre', label: 'Bodega' }, { key: 'item_nombre', label: 'Ítem' },
        { key: 'tipo', label: 'Movimiento', text: m => tipoMov(m.tipo), render: m => tipoMov(m.tipo) },
        { key: 'documento', label: 'Documento' }, { key: 'lote', label: 'Lote' },
        { key: 'entrada', label: 'Entrada', num: true, fmt: v => v ? UI.q(v) : '' },
        { key: 'salida', label: 'Salida', num: true, fmt: v => v ? UI.q(v) : '' },
        { key: 'saldo_cantidad', label: 'Saldo', num: true, fmt: (v, m) => UI.q(v) + ' ' + m.unidad },
        { key: 'costo_unit', label: 'Costo unit.', num: true, fmt: v => UI.money(v, 4), hidden: !App.costos },
        { key: 'valor', label: 'Valor mov.', num: true, fmt: v => UI.money(v), hidden: !App.costos },
        { key: 'saldo_valor', label: 'Saldo valor', num: true, fmt: v => UI.money(v), hidden: !App.costos },
        { key: 'costo_prom', label: 'Costo prom.', num: true, fmt: v => UI.money(v, 4), hidden: !App.costos },
        { key: 'usuario', label: 'Usuario' }, { key: 'detalle', label: 'Detalle', cls: 'small' }
      ]
    }));
  };
  el.appendChild(h('div', { class: 'card' }, filtros.el, body));
};

Views['lotes'] = async (el) => {
  const fBod = UI.select(App.bodegaOpts(true, true), '');
  const fItem = UI.select(App.itemOpts('PP', 'Todos los productos'), '');
  const fAg = h('input', { type: 'checkbox' });
  const body = h('div');
  const load = async () => {
    body.innerHTML = ''; body.appendChild(UI.spinner());
    const rows = await App.api('lotes.list', { bodega_id: fBod.value, item_id: fItem.value, incluir_agotados: fAg.checked });
    body.innerHTML = '';
    body.appendChild(UI.table({
      filename: 'lotes', rows, rowClass: r => r.estado === 'VENCIDO' ? 'row-out' : '',
      columns: [
        { key: 'item_nombre', label: 'Producto' }, { key: 'lote', label: 'Lote' }, { key: 'bodega_nombre', label: 'Bodega' },
        { key: 'fecha_produccion', label: 'Producción' }, { key: 'vencimiento', label: 'Vencimiento' },
        { key: 'dias_restantes', label: 'Días', num: true, fmt: v => v === null ? '' : String(v) },
        { key: 'cantidad_inicial', label: 'Inicial', num: true, fmt: (v, r) => UI.q(v) + ' ' + r.unidad },
        { key: 'cantidad', label: 'Saldo', num: true, fmt: (v, r) => UI.q(v) + ' ' + r.unidad },
        { key: 'costo_unit', label: 'Costo lote', num: true, fmt: v => UI.money(v, 4), hidden: !App.costos },
        { key: 'origen', label: 'Origen' },
        { key: 'estado', label: 'Estado', render: r => UI.badge(r.estado) }
      ]
    }));
  };
  [fBod, fItem, fAg].forEach(x => x.addEventListener('change', load));
  el.appendChild(h('div', { class: 'card' }, h('div', { class: 'toolbar' },
    h('div', { class: 'field', style: { minWidth: '240px' } }, h('label', null, 'Bodega'), fBod),
    h('div', { class: 'field', style: { minWidth: '280px' } }, h('label', null, 'Producto'), fItem),
    h('label', { class: 'check' }, fAg, 'Incluir lotes agotados')), body));
  await load();
};

Views['rep-produccion'] = async (el) => {
  const body = h('div');
  const filtros = filtrosPeriodo({ onApply: () => load() });
  const load = async () => {
    body.innerHTML = ''; body.appendChild(UI.spinner());
    const r = await App.api('reportes.produccion', filtros.get());
    body.innerHTML = '';
    body.appendChild(h('h3', { style: { color: 'var(--navy)', fontSize: '15px' } }, 'Resumen por producto'));
    body.appendChild(UI.table({
      filename: 'rendimiento_productos', rows: r.productos, search: false, empty: 'Sin órdenes en el período',
      columns: [
        { key: 'item_nombre', label: 'Producto' }, { key: 'ordenes', label: 'Órdenes', num: true },
        { key: 'plan', label: 'Planificado', num: true, fmt: (v, x) => UI.q(v) + ' ' + x.unidad },
        { key: 'producido', label: 'Producido', num: true, fmt: (v, x) => UI.q(v) + ' ' + x.unidad },
        { key: 'rendimiento_pct', label: 'Rendimiento', num: true, fmt: v => UI.n(v, 1) + '%' },
        { key: 'costo_total', label: 'Costo total', num: true, fmt: v => UI.money(v), hidden: !App.costos },
        { key: 'costo_unit_prom', label: 'Costo unit. prom.', num: true, fmt: (v, x) => UI.money(v, 4) + ' /' + x.unidad, hidden: !App.costos },
        { key: 'fuera_rango', label: 'Fuera de rango', num: true, render: x => x.fuera_rango ? UI.badge(String(x.fuera_rango), 'bad') : UI.badge('0', 'ok') }
      ]
    }));
    body.appendChild(h('h3', { style: { color: 'var(--navy)', fontSize: '15px', marginTop: '22px' } }, 'Consumo real vs. estándar por insumo'));
    body.appendChild(UI.table({
      filename: 'variacion_insumos', rows: r.insumos, rowClass: x => Math.abs(x.variacion_pct) > 10 ? 'row-out' : '',
      columns: [
        { key: 'producto', label: 'Producto' }, { key: 'insumo', label: 'Insumo' },
        { key: 'cantidad_std', label: 'Estándar', num: true, fmt: (v, x) => UI.q(v) + ' ' + x.unidad },
        { key: 'cantidad_real', label: 'Real', num: true, fmt: (v, x) => UI.q(v) + ' ' + x.unidad },
        { key: 'variacion_pct', label: 'Variación', num: true, fmt: v => (v > 0 ? '+' : '') + UI.n(v, 1) + '%' },
        { key: 'costo_total', label: 'Costo', num: true, fmt: v => UI.money(v), hidden: !App.costos },
        { key: 'lineas_fuera_rango', label: 'Veces fuera de rango', num: true }
      ]
    }));
  };
  el.appendChild(h('div', { class: 'card' }, filtros.el, body));
  await load();
};

Views['consumos'] = async (el) => {
  const body = h('div');
  const filtros = filtrosPeriodo({ extra: [Object.assign({}, TIPO_FILTRO, { value: 'MP' })], onApply: () => load() });
  const load = async () => {
    body.innerHTML = ''; body.appendChild(UI.spinner());
    const rows = await App.api('reportes.consumos', filtros.get());
    body.innerHTML = '';
    const total = rows.reduce((a, r) => a + (Number(r.valor_total) || 0), 0);
    body.appendChild(UI.table({
      filename: 'consumos', rows,
      columns: [
        { key: 'item_nombre', label: 'Ítem' }, { key: 'unidad', label: 'Unidad' },
        { key: 'CONSUMO_PRODUCCION', label: 'En producción', num: true, fmt: v => v ? UI.q(v) : '' },
        { key: 'DESPACHO', label: 'Despachos', num: true, fmt: v => v ? UI.q(v) : '' },
        { key: 'MERMA', label: 'Mermas', num: true, fmt: v => v ? UI.q(v) : '' },
        { key: 'AJUSTE_NEGATIVO', label: 'Ajustes −', num: true, fmt: v => v ? UI.q(v) : '' },
        { key: 'cantidad_total', label: 'Total', num: true, fmt: v => UI.q(v) },
        { key: 'valor_MERMA', label: 'Valor mermas', num: true, fmt: v => v ? UI.money(v) : '', hidden: !App.costos },
        { key: 'valor_total', label: 'Valor total', num: true, fmt: v => UI.money(v), hidden: !App.costos }
      ],
      footer: App.costos ? ['Total', '', '', '', '', '', '', '', { v: UI.money(total), num: true }] : null
    }));
  };
  el.appendChild(h('div', { class: 'card' }, h('div', { class: 'alert info' }, 'Salidas netas del período (descontando anulaciones): consumo en producción, despachos, mermas y ajustes negativos.'), filtros.el, body));
  await load();
};

Views['rep-compras'] = async (el) => {
  const body = h('div');
  const filtros = filtrosPeriodo({ onApply: () => load() });
  const load = async () => {
    body.innerHTML = ''; body.appendChild(UI.spinner());
    const r = await App.api('reportes.compras', filtros.get());
    body.innerHTML = '';
    const g = h('div', { class: 'grid c3' });
    const prov = h('div', null, h('h3', { style: { color: 'var(--navy)', fontSize: '15px' } }, 'Por proveedor'), UI.table({
      search: false, rows: r.proveedores, filename: 'compras_proveedor',
      columns: [{ key: 'proveedor', label: 'Proveedor' }, { key: 'subtotal', label: 'Subtotal', num: true, fmt: v => UI.money(v) }, { key: 'iva', label: 'IVA', num: true, fmt: v => UI.money(v) }, { key: 'total', label: 'Total', num: true, fmt: v => UI.money(v) }]
    }));
    const items = h('div', { class: 'span2' }, h('h3', { style: { color: 'var(--navy)', fontSize: '15px' } }, 'Por materia prima (costo por unidad de inventario)'), UI.table({
      rows: r.items, filename: 'compras_items',
      columns: [
        { key: 'item_nombre', label: 'Materia prima' }, { key: 'compras', label: 'Compras', num: true },
        { key: 'cantidad', label: 'Cantidad', num: true, fmt: (v, x) => UI.q(v) + ' ' + x.unidad },
        { key: 'costo_inventario', label: 'Valor al inventario', num: true, fmt: v => UI.money(v) },
        { key: 'costo_unit_prom', label: 'Costo prom.', num: true, fmt: (v, x) => UI.money(v, 4) + ' /' + x.unidad },
        { key: 'precio_min', label: 'Mín.', num: true, fmt: v => UI.money(v, 4) }, { key: 'precio_max', label: 'Máx.', num: true, fmt: v => UI.money(v, 4) }
      ]
    }));
    g.append(items, prov);
    body.appendChild(g);
  };
  el.appendChild(h('div', { class: 'card' }, filtros.el, body));
  await load();
};
