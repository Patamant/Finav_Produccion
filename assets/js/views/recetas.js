/** Fichas de producción (rendimientos estándar y rangos). */
Views['recetas'] = async (el) => {
  const rows = await App.api('recetas.list', {});
  const puede = App.can('recetas', 'editar');
  const sinFicha = App.items('PP').filter(i => !rows.some(r => r.item_id === i.id));
  el.appendChild(h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', null, 'Fichas técnicas de producción'), h('span', { style: { flex: 1 } }),
      puede ? h('button', { class: 'btn gold', onclick: () => Recetas.editar(null) }, UI.icon('plus'), 'Nueva ficha') : null),
    h('div', { class: 'alert info' }, 'Cada ficha define cuánta materia prima se necesita para obtener un lote del producto en proceso, con un rango permitido. Ej.: 1 litro de pulpa de mora requiere entre 2 y 3 libras de mora. Las órdenes que salgan del rango se marcan para revisión.'),
    sinFicha.length ? h('div', { class: 'alert warn' }, 'Productos en proceso sin ficha: ' + sinFicha.map(i => i.nombre).join(', ')) : null,
    UI.table({
      filename: 'fichas_produccion', rows, onRow: r => Recetas.ver(r),
      columns: [
        { key: 'id', label: 'Ficha' }, { key: 'item_nombre', label: 'Producto en proceso' },
        { key: 'rendimiento_lote', label: 'Rendimiento por lote', num: true, fmt: (v, r) => UI.q(v) + ' ' + r.item_unidad },
        { label: 'Insumos', text: r => r.lineas.map(l => l.item_nombre).join(', '), render: r => h('span', { class: 'small' }, r.lineas.map(l => `${l.item_nombre} ${UI.q(l.cantidad_min)}–${UI.q(l.cantidad_max)} ${l.unidad}`).join(' · ')) },
        { key: 'costo_unidad', label: 'Costo estándar / unidad', num: true, fmt: (v, r) => UI.money(v, 4) + ' /' + r.item_unidad, hidden: !App.costos },
        { key: 'activo', label: 'Estado', render: r => UI.badge(r.activo === 'SI' ? 'ACTIVO' : 'INACTIVO', r.activo === 'SI' ? 'ok' : 'mute') },
        { label: '', cls: 'actions', render: r => puede ? h('button', { class: 'btn light sm', onclick: () => Recetas.editar(r) }, UI.icon('edit'), 'Editar') : '' }
      ]
    })));
};

const Recetas = {
  ver(r) {
    const body = h('div', null,
      h('p', null, h('b', null, r.item_nombre), ' — rendimiento por lote: ', h('b', null, UI.q(r.rendimiento_lote) + ' ' + r.item_unidad)),
      r.notas ? h('p', { class: 'muted' }, r.notas) : null,
      UI.table({
        search: false, rows: r.lineas,
        columns: [
          { key: 'item_nombre', label: 'Insumo' },
          { key: 'cantidad_std', label: 'Estándar', num: true, fmt: (v, l) => UI.q(v) + ' ' + l.unidad },
          { key: 'cantidad_min', label: 'Mínimo', num: true, fmt: (v, l) => UI.q(v) + ' ' + l.unidad },
          { key: 'cantidad_max', label: 'Máximo', num: true, fmt: (v, l) => UI.q(v) + ' ' + l.unidad },
          { key: 'costo_unit', label: 'Costo prom.', num: true, fmt: (v, l) => UI.money(v, 4) + ' /' + l.item_unidad, hidden: !App.costos },
          { key: 'costo_estimado', label: 'Costo estándar', num: true, fmt: v => UI.money(v, 4), hidden: !App.costos }
        ],
        footer: App.costos ? ['Costo del lote', '', '', '', '', { v: UI.money(r.costo_lote, 4), num: true }] : null
      }),
      App.costos ? h('div', { class: 'totals' }, h('div', null, h('span', null, 'Costo estándar por ' + r.item_unidad), h('b', null, UI.money(r.costo_unidad, 4)))) : null);
    UI.modal({ title: 'Ficha ' + r.id, body, size: 'wide', actions: [{ label: 'Cerrar', cls: 'light' }] });
  },

  editar(r) {
    const tbody = h('tbody');
    const fItem = UI.select(App.itemOpts('PP', 'Seleccione el producto en proceso…'), r ? r.item_id : '', { required: true, disabled: !!r });
    const unidadPP = h('span', { class: 'muted' }, r ? r.item_unidad : '');
    const fRend = h('input', { type: 'number', step: 'any', min: 0, value: r ? r.rendimiento_lote : 1 });
    const fNotas = h('textarea', null, r ? r.notas || '' : '');
    const fActivo = h('input', { type: 'checkbox', checked: !r || r.activo === 'SI' });
    fItem.addEventListener('change', () => { unidadPP.textContent = App.item(fItem.value).unidad || ''; });

    const addLinea = (l = {}) => {
      const sIns = UI.select(App.itemOpts(null, 'Insumo…', fItem.value), l.item_id || '');
      const sUni = UI.select([], l.unidad || '');
      const setUnidades = () => {
        const it = App.item(sIns.value);
        const prev = sUni.value;
        sUni.innerHTML = '';
        if (it.unidad) App.unidadesCompatibles(it.unidad).forEach(o => sUni.appendChild(h('option', { value: o.value }, o.value)));
        sUni.value = prev && [...sUni.options].some(o => o.value === prev) ? prev : (l.unidad || it.unidad || '');
      };
      sIns.addEventListener('change', () => { l.unidad = ''; setUnidades(); });
      setUnidades();
      const num = v => h('input', { type: 'number', step: 'any', min: 0, value: v ?? '', style: { width: '95px' } });
      const fStd = num(l.cantidad_std), fMin = num(l.cantidad_min), fMax = num(l.cantidad_max);
      fStd.addEventListener('change', () => { if (!fMin.value) fMin.value = fStd.value; if (!fMax.value) fMax.value = fStd.value; });
      const tr = h('tr', null, h('td', null, sIns), h('td', null, fStd), h('td', null, fMin), h('td', null, fMax), h('td', null, sUni),
        h('td', { class: 'actions' }, h('button', { class: 'btn light sm icon', type: 'button', title: 'Quitar', onclick: () => tr.remove() }, UI.icon('trash'))));
      tr._get = () => ({ item_id: sIns.value, cantidad_std: fStd.value, cantidad_min: fMin.value, cantidad_max: fMax.value, unidad: sUni.value });
      tbody.appendChild(tr);
    };
    (r ? r.lineas : [{}]).forEach(addLinea);

    const body = h('div', null,
      h('div', { class: 'grid c3' },
        h('div', { class: 'field span2' }, h('label', null, 'Producto en proceso *'), fItem),
        h('div', { class: 'field' }, h('label', null, 'Rendimiento por lote *'), h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, fRend, unidadPP))),
      h('p', { class: 'muted small' }, 'Indique las cantidades de insumos necesarias para producir el rendimiento indicado. Ej.: rendimiento 20 L de café → café molido estándar 142,5 g, mínimo 135 g, máximo 150 g.'),
      h('div', { class: 'table-wrap' }, h('table', null,
        h('thead', null, h('tr', null, ['Insumo', 'Estándar', 'Mínimo', 'Máximo', 'Unidad', ''].map(t => h('th', null, t)))), tbody)),
      h('div', { style: { margin: '10px 0 14px' } }, h('button', { class: 'btn light sm', type: 'button', onclick: () => addLinea({}) }, UI.icon('plus'), 'Agregar insumo')),
      h('div', { class: 'grid c2' }, h('div', { class: 'field' }, h('label', null, 'Notas / procedimiento'), fNotas),
        h('div', { class: 'field' }, h('label', { class: 'check' }, fActivo, 'Ficha activa'))));

    UI.modal({
      title: r ? 'Editar ficha ' + r.id : 'Nueva ficha de producción', body, size: 'wide',
      actions: [{ label: 'Cancelar', cls: 'light' }, { label: 'Guardar ficha', onClick: async () => {
        if (!fItem.value) throw new Error('Seleccione el producto en proceso.');
        const lineas = [...tbody.children].map(tr => tr._get()).filter(l => l.item_id);
        await App.api('recetas.save', { item_id: fItem.value, rendimiento_lote: fRend.value, notas: fNotas.value, activo: fActivo.checked ? 'SI' : 'NO', lineas });
        await App.loadCatalog();
        UI.toast('Ficha guardada', 'ok');
        App.refresh();
      } }]
    });
  }
};
