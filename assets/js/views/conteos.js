/** Toma física de inventario y ajustes. */
Views['conteos'] = async (el) => {
  const body = h('div');
  const filtros = filtrosPeriodo({ bodega: false, desde: UI.addDays(UI.today(), -90), onApply: () => load() });
  const load = async () => {
    body.innerHTML = ''; body.appendChild(UI.spinner());
    const rows = await App.api('conteos.list', filtros.get());
    body.innerHTML = '';
    body.appendChild(UI.table({
      rows, onRow: r => Conteos.ver(r.id),
      columns: [
        { key: 'id', label: 'N.º' }, { key: 'fecha', label: 'Fecha' }, { key: 'bodega_nombre', label: 'Bodega' },
        { key: 'tipo_items', label: 'Ítems', render: r => r.tipo_items === 'TODOS' ? 'Todos' : UI.badge(r.tipo_items) },
        { key: 'lineas_count', label: 'Contados', num: true },
        { key: 'valor_diferencia', label: 'Diferencia valorada', num: true, fmt: v => v === '' ? '' : UI.money(v), hidden: !App.costos },
        { key: 'usuario', label: 'Contó' }, { key: 'aprobado_por', label: 'Aprobó' },
        { key: 'estado', label: 'Estado', render: r => UI.badge(r.estado) }
      ]
    }));
  };
  el.appendChild(h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', null, 'Toma física de inventario'), h('span', { style: { flex: 1 } }),
      App.can('conteos', 'crear') ? h('button', { class: 'btn gold', onclick: () => Conteos.nuevo() }, UI.icon('plus'), 'Nueva toma física') : null),
    h('div', { class: 'alert info' }, 'El conteo se guarda como borrador. Al aprobarlo, el sistema compara con el stock vigente y genera los ajustes positivos o negativos al costo promedio.'),
    filtros.el, body));
  await load();
};

const Conteos = {
  async ver(id) {
    const c = await UI.busy(() => App.api('conteos.get', { id }));
    const borrador = c.estado === 'BORRADOR';
    const body = h('div', null,
      h('p', null, h('b', null, c.bodega_nombre), ' · ', c.fecha, ' · ', UI.badge(c.estado), c.aprobado_por ? ' · aprobado por ' + c.aprobado_por : ''),
      borrador ? h('div', { class: 'alert warn' }, 'Vista previa: la diferencia se calcula contra el stock actual y se aplicará al aprobar.') : null,
      UI.table({
        rows: c.lineas, rowClass: l => Math.abs(borrador ? l.diferencia_actual : l.diferencia) > 1e-6 ? 'row-out' : '',
        columns: [
          { key: 'item_nombre', label: 'Ítem' },
          { key: borrador ? 'stock_actual' : 'stock_sistema', label: 'Sistema', num: true, fmt: (v, l) => UI.q(v) + ' ' + l.item_unidad },
          { key: 'stock_fisico', label: 'Físico', num: true, fmt: (v, l) => UI.q(v) + ' ' + l.item_unidad },
          { key: borrador ? 'diferencia_actual' : 'diferencia', label: 'Diferencia', num: true, fmt: v => (v > 0 ? '+' : '') + UI.q(v) },
          { key: 'valor_diferencia', label: 'Valor', num: true, fmt: v => v === '' ? '' : UI.money(v), hidden: !App.costos || borrador }
        ]
      }));
    const actions = [{ label: 'Cerrar', cls: 'light' }];
    if (borrador && App.can('conteos', 'anular')) actions.unshift({ label: 'Anular', cls: 'light', onClick: async () => {
      const m = await UI.confirm('¿Anular este conteo en borrador?', { input: { label: 'Motivo' }, danger: true, okText: 'Anular' });
      if (m === null) return false;
      await App.api('conteos.anular', { id: c.id, motivo: m }); UI.toast('Conteo anulado', 'ok'); App.refresh();
    } });
    if (borrador && App.can('conteos', 'aprobar')) actions.unshift({ label: 'Aprobar y ajustar inventario', cls: 'gold', onClick: async () => {
      const ok = await UI.confirm('Se generarán los ajustes de inventario. Esta acción no se puede deshacer.', { okText: 'Aprobar' });
      if (!ok) return false;
      const r = await App.api('conteos.aprobar', { id: c.id });
      UI.toast('Conteo aprobado' + (r.valor_diferencia !== undefined ? ' — diferencia ' + UI.money(r.valor_diferencia) : ''), 'ok', 6000); App.refresh();
    } });
    UI.modal({ title: 'Toma física ' + c.id, body, size: 'wide', actions });
  },

  nuevo() {
    const fFecha = h('input', { type: 'date', value: UI.today(), max: UI.today() });
    const fBod = UI.select(App.bodegaOpts(), '');
    const fTipo = UI.select([['MP', 'Materia prima'], ['PP', 'Productos en proceso'], ['TODOS', 'Todos']], 'PP');
    const fCiego = h('input', { type: 'checkbox', checked: true });
    const zona = h('div');
    const fObs = h('input', { placeholder: 'Observación' });
    let inputs = [];
    const cargar = async () => {
      const rows = await UI.busy(() => App.api('conteos.plantilla', { bodega_id: fBod.value, tipo_items: fTipo.value }));
      zona.innerHTML = '';
      inputs = [];
      const tbody = h('tbody');
      let grupo = '';
      rows.forEach(r => {
        const g = (r.tipo === 'PP' ? 'En proceso · ' : 'MP · ') + (r.categoria || 'Sin categoría');
        if (g !== grupo) { grupo = g; tbody.appendChild(h('tr', null, h('td', { colspan: 4, style: { background: '#f7f9fc', fontWeight: 700, color: 'var(--navy)' } }, g))); }
        const inp = h('input', { type: 'number', step: 'any', min: 0, style: { width: '120px' } });
        inputs.push({ item_id: r.item_id, inp });
        tbody.appendChild(h('tr', null, h('td', null, r.nombre), h('td', null, r.unidad),
          h('td', { class: 'num' }, fCiego.checked ? h('span', { class: 'muted' }, '•••') : UI.q(r.stock_sistema)), h('td', null, inp)));
      });
      zona.append(h('p', { class: 'muted small' }, 'Deje en blanco los ítems que no contó. "Conteo a ciegas" oculta el stock del sistema para no influir en el conteo.'),
        h('div', { class: 'table-wrap', style: { maxHeight: '55vh', overflow: 'auto' } }, h('table', null,
          h('thead', null, h('tr', null, ['Ítem', 'Unidad', 'Sistema', 'Cantidad física'].map(t => h('th', null, t)))), tbody)));
    };
    const body = h('div', null,
      h('div', { class: 'grid c4' },
        h('div', { class: 'field' }, h('label', null, 'Fecha'), fFecha),
        h('div', { class: 'field' }, h('label', null, 'Bodega'), fBod),
        h('div', { class: 'field' }, h('label', null, 'Ítems a contar'), fTipo),
        h('div', { class: 'field' }, h('label', null, ' '), h('label', { class: 'check' }, fCiego, 'Conteo a ciegas'))),
      h('div', { style: { margin: '12px 0' } }, h('button', { class: 'btn', type: 'button', onclick: () => cargar().catch(UI.error) }, 'Cargar ítems')),
      zona, h('div', { class: 'field', style: { marginTop: '10px' } }, h('label', null, 'Observación'), fObs));
    UI.modal({
      title: 'Nueva toma física', body, size: 'wide',
      actions: [{ label: 'Cancelar', cls: 'light' }, { label: 'Guardar borrador', cls: 'gold', onClick: async () => {
        const lineas = inputs.filter(x => x.inp.value !== '').map(x => ({ item_id: x.item_id, stock_fisico: x.inp.value }));
        if (!lineas.length) throw new Error('Cargue los ítems e ingrese al menos una cantidad.');
        const r = await App.api('conteos.create', { fecha: fFecha.value, bodega_id: fBod.value, tipo_items: fTipo.value, observacion: fObs.value, lineas });
        UI.toast('Conteo ' + r.id + ' guardado como borrador', 'ok');
        App.refresh();
      } }]
    });
  }
};
