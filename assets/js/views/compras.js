/** Compras / ingresos de materia prima. */
Views['compras'] = async (el) => {
  const body = h('div');
  const filtros = filtrosPeriodo({ onApply: () => load() });
  const load = async () => {
    body.innerHTML = ''; body.appendChild(UI.spinner());
    const rows = await App.api('compras.list', filtros.get());
    body.innerHTML = '';
    const total = rows.filter(r => r.estado === 'REGISTRADA').reduce((a, r) => a + Number(r.total), 0);
    body.appendChild(UI.table({
      filename: 'compras', rows, onRow: r => Compras.ver(r.id),
      rowClass: r => r.estado === 'ANULADA' ? 'muted' : '',
      columns: [
        { key: 'id', label: 'N.º' }, { key: 'fecha', label: 'Fecha' }, { key: 'bodega_nombre', label: 'Bodega' },
        { key: 'proveedor_nombre', label: 'Proveedor' }, { key: 'factura', label: 'Factura' },
        { key: 'costo_con_iva', label: 'Costo', render: r => UI.badge(r.costo_con_iva === 'SI' ? 'Con IVA' : 'Sin IVA', r.costo_con_iva === 'SI' ? 'gold' : 'info') },
        { key: 'subtotal', label: 'Subtotal', num: true, fmt: v => UI.money(v) },
        { key: 'iva', label: 'IVA', num: true, fmt: v => UI.money(v) },
        { key: 'total', label: 'Total', num: true, fmt: v => UI.money(v) },
        { key: 'estado', label: 'Estado', render: r => UI.badge(r.estado) }
      ],
      footer: ['', '', '', '', '', '', '', 'Total vigente', { v: UI.money(total), num: true }, '']
    }));
  };
  el.appendChild(h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', null, 'Compras e ingresos de materia prima'), h('span', { style: { flex: 1 } }),
      App.can('compras', 'crear') ? h('button', { class: 'btn gold', onclick: () => Compras.nueva() }, UI.icon('plus'), 'Registrar compra') : null),
    filtros.el, body));
  await load();
};

const Compras = {
  async ver(id) {
    const c = await UI.busy(() => App.api('compras.get', { id }));
    const body = h('div', null,
      h('div', { class: 'grid c4', style: { marginBottom: '14px' } },
        [['Fecha', c.fecha], ['Bodega', c.bodega_nombre], ['Proveedor', c.proveedor_nombre], ['Factura', c.factura || '—'],
          ['Costo del inventario', c.costo_con_iva === 'SI' ? 'Incluye IVA' : 'Sin IVA (crédito tributario)'], ['Registrado por', c.usuario], ['Estado', UI.badge(c.estado)], ['Observación', c.observacion || '—']]
          .map(([k, v]) => h('div', null, h('div', { class: 'muted small' }, k), h('div', null, v)))),
      UI.table({
        search: false, rows: c.lineas,
        columns: [
          { key: 'item_nombre', label: 'Ítem' },
          { key: 'cantidad', label: 'Cantidad', num: true, fmt: (v, l) => UI.q(v) + ' ' + l.unidad },
          { key: 'precio_unit', label: 'Precio unit.', num: true, fmt: v => UI.money(v, 4) },
          { key: 'subtotal', label: 'Subtotal', num: true, fmt: v => UI.money(v) },
          { key: 'tarifa_iva', label: '% IVA', num: true, fmt: v => UI.q(v) + '%' },
          { key: 'iva', label: 'IVA', num: true, fmt: v => UI.money(v) },
          { key: 'costo_unit_stock', label: 'Costo inventario', num: true, fmt: (v, l) => UI.money(v, 4) + ' /' + l.item_unidad }
        ]
      }),
      h('div', { class: 'totals' },
        h('div', null, h('span', null, 'Subtotal'), h('b', null, UI.money(c.subtotal))),
        h('div', null, h('span', null, 'IVA'), h('b', null, UI.money(c.iva))),
        h('div', null, h('span', null, 'Total'), h('b', null, UI.money(c.total)))));
    const actions = [{ label: 'Cerrar', cls: 'light' }];
    if (c.estado === 'REGISTRADA' && App.can('compras', 'anular')) {
      actions.unshift({ label: 'Anular compra', cls: 'danger', onClick: async () => {
        const motivo = await UI.confirm('La anulación retira del inventario las cantidades ingresadas. Solo es posible si aún hay stock suficiente.', { title: 'Anular ' + c.id, okText: 'Anular', danger: true, input: { label: 'Motivo', required: true } });
        if (!motivo) return false;
        await App.api('compras.anular', { id: c.id, motivo });
        UI.toast('Compra anulada', 'ok'); App.refresh();
      } });
    }
    UI.modal({ title: 'Compra ' + c.id, body, size: 'wide', actions });
  },

  nueva() {
    const cfg = App.cat.config;
    let conIva = cfg.COSTO_CON_IVA_DEFAULT === 'SI' ? 'SI' : 'NO';
    const provOpts = [{ value: '', label: 'Sin proveedor / compra en mercado' }].concat(App.cat.proveedores.filter(p => p.activo === 'SI').map(p => ({ value: p.id, label: p.razon_social })));
    const head = UI.form([
      { name: 'fecha', label: 'Fecha', type: 'date', value: UI.today(), max: UI.today(), required: true },
      { name: 'bodega_id', label: 'Bodega que recibe', type: 'select', options: App.bodegaOpts(), required: true },
      { name: 'proveedor_id', label: 'Proveedor', type: 'select', options: provOpts },
      { name: 'factura', label: 'N.º factura / nota de venta', placeholder: '001-001-000000123' }
    ], 4);
    const tbody = h('tbody');
    const tot = { sub: h('b'), iva: h('b'), total: h('b'), costo: h('b') };
    const recalc = () => {
      let sub = 0, iva = 0;
      [...tbody.children].forEach(tr => { const x = tr._calc(); sub += x.sub; iva += x.iva; });
      tot.sub.textContent = UI.money(sub); tot.iva.textContent = UI.money(iva); tot.total.textContent = UI.money(sub + iva);
      tot.costo.textContent = UI.money(conIva === 'SI' ? sub + iva : sub);
    };
    const addLinea = () => {
      const sItem = UI.select(App.itemOpts('MP', 'Materia prima…'), '');
      const sUni = h('select', { style: { width: '90px' } });
      const fCant = h('input', { type: 'number', step: 'any', min: 0, style: { width: '95px' } });
      const fPrecio = h('input', { type: 'number', step: 'any', min: 0, style: { width: '105px' }, placeholder: 'sin IVA' });
      const sIva = h('select', { style: { width: '78px' } }, [0, 5, 15].map(v => h('option', { value: v }, v + '%')));
      const cSub = h('td', { class: 'num' }), cCosto = h('td', { class: 'num small muted' });
      sItem.addEventListener('change', () => {
        const it = App.item(sItem.value);
        sUni.innerHTML = '';
        if (it.unidad) App.unidadesCompatibles(it.unidad).forEach(o => sUni.appendChild(h('option', { value: o.value }, o.value)));
        sUni.value = it.unidad_compra || it.unidad || '';
        if (![...sIva.options].some(o => Number(o.value) === Number(it.tarifa_iva))) sIva.appendChild(h('option', { value: it.tarifa_iva }, it.tarifa_iva + '%'));
        sIva.value = it.tarifa_iva ?? 0;
        recalc();
      });
      [fCant, fPrecio].forEach(i => i.addEventListener('input', recalc));
      [sIva, sUni].forEach(i => i.addEventListener('change', recalc));
      const tr = h('tr', null, h('td', { style: { minWidth: '220px' } }, sItem), h('td', null, fCant), h('td', null, sUni), h('td', null, fPrecio), h('td', null, sIva), cSub, cCosto,
        h('td', { class: 'actions' }, h('button', { class: 'btn light sm icon', type: 'button', onclick: () => { tr.remove(); recalc(); } }, UI.icon('trash'))));
      tr._calc = () => {
        const q = Number(fCant.value) || 0, p = Number(fPrecio.value) || 0, t = Number(sIva.value) || 0;
        const sub = q * p, iva = sub * t / 100;
        cSub.textContent = sub ? UI.money(sub) : '';
        const it = App.item(sItem.value);
        if (q && it.unidad && sUni.value) {
          const qStock = q * App.factor(sUni.value, it.unidad);
          const costo = (conIva === 'SI' ? sub + iva : sub) / qStock;
          cCosto.textContent = UI.money(costo, 4) + ' /' + it.unidad;
        } else cCosto.textContent = '';
        return { sub, iva };
      };
      tr._get = () => ({ item_id: sItem.value, cantidad: fCant.value, unidad: sUni.value, precio_unit: fPrecio.value, tarifa_iva: sIva.value });
      tbody.appendChild(tr);
    };
    for (let i = 0; i < 3; i++) addLinea();
    const seg = UI.seg('costo_con_iva', [['NO', 'Costo SIN IVA (uso crédito tributario)'], ['SI', 'Costo CON IVA (IVA es mayor costo)']], conIva, v => { conIva = v; recalc(); });
    const obs = h('input', { placeholder: 'Observación (opcional)' });
    const body = h('div', null, head,
      h('div', { class: 'field', style: { margin: '14px 0' } }, h('label', null, 'Tratamiento del IVA en el costo del inventario'), seg),
      h('div', { class: 'table-wrap' }, h('table', null,
        h('thead', null, h('tr', null, ['Materia prima', 'Cantidad', 'Unidad', 'Precio unit.', 'IVA', 'Subtotal', 'Costo inventario', ''].map(t => h('th', { class: ['Subtotal', 'Costo inventario'].includes(t) ? 'num' : '' }, t)))), tbody)),
      h('div', { style: { margin: '10px 0' } }, h('button', { class: 'btn light sm', type: 'button', onclick: addLinea }, UI.icon('plus'), 'Agregar línea')),
      h('div', { class: 'grid c2' }, h('div', { class: 'field' }, h('label', null, 'Observación'), obs),
        h('div', { class: 'totals' },
          h('div', null, h('span', null, 'Subtotal'), tot.sub), h('div', null, h('span', null, 'IVA'), tot.iva),
          h('div', null, h('span', null, 'Total factura'), tot.total), h('div', null, h('span', null, 'Valor al inventario'), tot.costo))));
    recalc();
    UI.modal({
      title: 'Registrar compra de materia prima', body, size: 'xwide',
      actions: [{ label: 'Cancelar', cls: 'light' }, { label: 'Registrar compra', cls: 'gold', onClick: async () => {
        UI.validate(head);
        const d = UI.read(head);
        d.costo_con_iva = conIva; d.observacion = obs.value;
        d.lineas = [...tbody.children].map(tr => tr._get()).filter(l => l.item_id);
        if (!d.lineas.length) throw new Error('Agregue al menos una materia prima.');
        const bad = d.lineas.find(l => !(Number(l.cantidad) > 0) || l.precio_unit === '');
        if (bad) throw new Error('Complete cantidad y precio de ' + App.item(bad.item_id).nombre + '.');
        const r = await App.api('compras.create', d);
        UI.toast('Compra ' + r.id + ' registrada', 'ok');
        App.refresh();
      } }]
    });
  }
};
