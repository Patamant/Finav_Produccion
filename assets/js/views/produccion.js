/** Órdenes de producción. */
Views['produccion'] = async (el) => {
  const body = h('div');
  const filtros = filtrosPeriodo({
    onApply: () => load(),
    extra: [{ name: 'item_id', label: 'Producto', options: App.itemOpts('PP', 'Todos los productos'), width: '260px' }]
  });
  const load = async () => {
    body.innerHTML = ''; body.appendChild(UI.spinner());
    const rows = await App.api('produccion.list', filtros.get());
    body.innerHTML = '';
    body.appendChild(UI.table({
      filename: 'ordenes_produccion', rows, onRow: r => Produccion.ver(r.id),
      columns: [
        { key: 'id', label: 'Orden' }, { key: 'fecha', label: 'Fecha' }, { key: 'item_nombre', label: 'Producto' }, { key: 'lote', label: 'Lote' },
        { key: 'bodega_nombre', label: 'Bodega' },
        { key: 'cantidad_plan', label: 'Planificado', num: true, fmt: (v, r) => UI.q(v) + ' ' + r.item_unidad },
        { key: 'cantidad_producida', label: 'Producido', num: true, fmt: (v, r) => UI.q(v) + ' ' + r.item_unidad },
        { key: 'rendimiento_pct', label: 'Rend.', num: true, fmt: v => UI.n(v, 1) + '%' },
        { key: 'costo_total', label: 'Costo total', num: true, fmt: v => UI.money(v), hidden: !App.costos },
        { key: 'costo_unit', label: 'Costo unit.', num: true, fmt: v => UI.money(v, 4), hidden: !App.costos },
        { key: 'vencimiento', label: 'Vence' },
        { key: 'estado_rango', label: 'Ficha', render: r => UI.badge(r.estado_rango) },
        { key: 'estado', label: 'Estado', render: r => UI.badge(r.estado) }
      ]
    }));
  };
  el.appendChild(h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', null, 'Órdenes de producción'), h('span', { style: { flex: 1 } }),
      App.can('produccion', 'crear') ? h('button', { class: 'btn gold', onclick: () => Produccion.nueva() }, UI.icon('plus'), 'Nueva orden de producción') : null),
    filtros.el, body));
  await load();
};

const Produccion = {
  async ver(id) {
    const o = await UI.busy(() => App.api('produccion.get', { id }));
    const body = h('div', null,
      h('div', { class: 'grid c4', style: { marginBottom: '14px' } },
        [['Producto', o.item_nombre], ['Lote', o.lote], ['Fecha', o.fecha], ['Vencimiento', o.vencimiento || '—'],
          ['Bodega', o.bodega_nombre], ['Planificado', UI.q(o.cantidad_plan) + ' ' + o.item_unidad], ['Producido', UI.q(o.cantidad_producida) + ' ' + o.item_unidad], ['Rendimiento', UI.n(o.rendimiento_pct, 1) + '%'],
          ['Ficha', UI.badge(o.estado_rango)], ['Estado', UI.badge(o.estado)], ['Registrado por', o.usuario], ['Observación', o.observacion || '—']]
          .map(([k, v]) => h('div', null, h('div', { class: 'muted small' }, k), h('div', null, v)))),
      UI.table({
        search: false, rows: o.lineas, rowClass: l => l.estado_rango !== 'OK' ? 'row-out' : '',
        columns: [
          { key: 'item_nombre', label: 'Insumo' },
          { key: 'cantidad_std', label: 'Estándar', num: true, fmt: (v, l) => UI.q(v) + ' ' + l.unidad },
          { key: 'cantidad_min', label: 'Rango', num: true, render: l => UI.q(l.cantidad_min) + ' – ' + UI.q(l.cantidad_max) + ' ' + l.unidad },
          { key: 'cantidad_real', label: 'Real', num: true, fmt: (v, l) => UI.q(v) + ' ' + l.unidad },
          { key: 'variacion_pct', label: 'Variación', num: true, fmt: v => (v > 0 ? '+' : '') + UI.n(v, 1) + '%' },
          { key: 'costo_total', label: 'Costo', num: true, fmt: v => UI.money(v, 4), hidden: !App.costos },
          { key: 'estado_rango', label: 'Estado', render: l => UI.badge(l.estado_rango) }
        ]
      }),
      App.costos ? h('div', { class: 'totals' },
        h('div', null, h('span', null, 'Costo total'), h('b', null, UI.money(o.costo_total, 4))),
        h('div', null, h('span', null, 'Costo por ' + o.item_unidad), h('b', null, UI.money(o.costo_unit, 4)))) : null);
    const actions = [{ label: 'Imprimir', cls: 'light', onClick: () => { window.print(); return false; } }, { label: 'Cerrar', cls: 'light' }];
    if (o.estado === 'REGISTRADA' && App.can('produccion', 'anular')) {
      actions.unshift({ label: 'Anular orden', cls: 'danger', onClick: async () => {
        const motivo = await UI.confirm('Se devolverán los insumos y se retirará el lote producido. Solo es posible si el lote no ha tenido salidas.', { title: 'Anular ' + o.id, okText: 'Anular', danger: true, input: { label: 'Motivo', required: true } });
        if (!motivo) return false;
        await App.api('produccion.anular', { id: o.id, motivo });
        UI.toast('Orden anulada', 'ok'); App.refresh();
      } });
    }
    UI.modal({ title: 'Orden de producción ' + o.id, body, size: 'wide', actions });
  },

  nueva() {
    const conFicha = App.cat.recetas.filter(r => r.activo === 'SI').map(r => r.item_id);
    const opts = App.itemOpts('PP', 'Seleccione el producto…').map(g => g.group ? { group: g.group, options: g.options.filter(o => conFicha.includes(o.value)) } : g).filter(g => !g.group || g.options.length);
    const fFecha = h('input', { type: 'date', value: UI.today(), max: UI.today() });
    const fBod = UI.select(App.bodegaOpts(), (App.bodegas().find(b => b.tipo === 'PRODUCCION') || {}).id);
    const fItem = UI.select(opts, '');
    const fPlan = h('input', { type: 'number', step: 'any', min: 0, placeholder: 'Ej. 10' });
    const uPlan = h('span', { class: 'muted' });
    const zona = h('div', null, h('div', { class: 'alert info' }, 'Seleccione el producto, la bodega de producción y la cantidad a producir; luego pulse "Calcular insumos".'));
    let prev = null;
    const calcular = async () => {
      if (!fItem.value || !(Number(fPlan.value) > 0)) throw new Error('Seleccione el producto e ingrese la cantidad a producir.');
      prev = await UI.busy(() => App.api('produccion.preview', { bodega_id: fBod.value, item_id: fItem.value, cantidad_plan: fPlan.value, fecha: fFecha.value }));
      dibujar();
    };
    fItem.addEventListener('change', () => { uPlan.textContent = App.item(fItem.value).unidad || ''; });

    const dibujar = () => {
      zona.innerHTML = '';
      const u = prev.item_unidad;
      const fProd = h('input', { type: 'number', step: 'any', min: 0, value: prev.cantidad_plan });
      const fLote = h('input', { value: prev.lote_sugerido });
      const fVenc = h('input', { type: 'date', value: prev.vencimiento_sugerido });
      const fObs = h('input', { placeholder: 'Observación (opcional)' });
      const resumen = h('div', { class: 'totals' });
      const tbody = h('tbody');
      const filas = prev.lineas.map(l => {
        const fReal = h('input', { type: 'number', step: 'any', min: 0, value: l.cantidad_std, style: { width: '110px' } });
        const estado = h('td');
        const rangoTd = h('td', { class: 'num small' });
        const tr = h('tr', null,
          h('td', null, l.item_nombre, !l.suficiente ? h('div', { class: 'small', style: { color: 'var(--bad)' } }, 'Stock insuficiente') : null),
          h('td', { class: 'num' }, UI.q(l.disponible) + ' ' + l.unidad),
          rangoTd,
          h('td', null, h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, fReal, h('span', { class: 'muted' }, l.unidad))),
          App.costos ? h('td', { class: 'num' }, UI.money(l.costo_unit, 4) + ' /' + l.unidad) : null,
          estado);
        tbody.appendChild(tr);
        return { l, fReal, estado, tr, rangoTd };
      });
      const recalc = () => {
        const prod = Number(fProd.value) || 0;
        const f = prod / prev.rendimiento_lote;
        let costo = 0, fuera = 0;
        filas.forEach(x => {
          const base = prev.cantidad_plan / prev.rendimiento_lote; // factor del preview
          const min = x.l.cantidad_min / base * f, max = x.l.cantidad_max / base * f;
          const real = Number(x.fReal.value) || 0;
          x.rangoTd.textContent = UI.q(min) + ' – ' + UI.q(max) + ' ' + x.l.unidad;
          const ok = real + 1e-6 >= min && real - 1e-6 <= max;
          if (!ok) fuera++;
          x.tr.classList.toggle('row-out', !ok);
          x.estado.innerHTML = ''; x.estado.appendChild(UI.badge(ok ? 'OK' : (real < min ? 'BAJO' : 'ALTO')));
          costo += real * (x.l.costo_unit || 0);
        });
        resumen.innerHTML = '';
        resumen.append(
          h('div', null, h('span', null, 'Rendimiento'), h('b', null, prev.cantidad_plan ? UI.n(prod / prev.cantidad_plan * 100, 1) + '%' : '')),
          h('div', null, h('span', null, 'Insumos fuera de rango'), h('b', { style: { color: fuera ? 'var(--bad)' : 'var(--ok)' } }, String(fuera))),
          App.costos ? h('div', null, h('span', null, 'Costo estimado'), h('b', null, UI.money(costo, 2))) : null,
          App.costos && prod ? h('div', null, h('span', null, 'Costo por ' + u), h('b', null, UI.money(costo / prod, 4))) : null);
      };
      filas.forEach(x => x.fReal.addEventListener('input', recalc));
      fProd.addEventListener('input', recalc);
      zona.append(
        h('div', { class: 'table-wrap' }, h('table', null,
          h('thead', null, h('tr', null, ['Insumo', 'Disponible', 'Rango permitido', 'Cantidad real utilizada', App.costos ? 'Costo prom.' : null, 'Ficha'].filter(Boolean).map((t, i) => h('th', { class: i === 1 || i === 2 ? 'num' : '' }, t)))),
          tbody)),
        h('div', { class: 'grid c4', style: { marginTop: '14px' } },
          h('div', { class: 'field' }, h('label', null, 'Cantidad realmente producida (' + u + ') *'), fProd),
          h('div', { class: 'field' }, h('label', null, 'Lote'), fLote),
          h('div', { class: 'field' }, h('label', null, 'Fecha de vencimiento'), fVenc),
          h('div', { class: 'field' }, h('label', null, 'Observación'), fObs)),
        resumen);
      recalc();
      zona._get = () => ({
        fecha: fFecha.value, bodega_id: fBod.value, item_id: prev.item_id, cantidad_plan: prev.cantidad_plan,
        cantidad_producida: fProd.value, lote: fLote.value, vencimiento: fVenc.value, observacion: fObs.value,
        lineas: filas.map(x => ({ item_id: x.l.item_id, cantidad_real: x.fReal.value || 0, unidad: x.l.unidad }))
      });
    };
    [fItem, fBod, fFecha].forEach(x => x.addEventListener('change', () => { if (prev) { prev = null; zona.innerHTML = ''; zona.appendChild(h('div', { class: 'alert warn' }, 'Cambió el producto, la bodega o la fecha: pulse "Calcular insumos" nuevamente.')); } }));

    const body = h('div', null,
      h('div', { class: 'grid c4' },
        h('div', { class: 'field' }, h('label', null, 'Fecha *'), fFecha),
        h('div', { class: 'field' }, h('label', null, 'Bodega de producción *'), fBod),
        h('div', { class: 'field' }, h('label', null, 'Producto en proceso *'), fItem),
        h('div', { class: 'field' }, h('label', null, 'Cantidad a producir *'), h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, fPlan, uPlan))),
      h('div', { style: { margin: '12px 0 16px' } }, h('button', { class: 'btn', type: 'button', onclick: () => calcular().catch(UI.error) }, UI.icon('refresh'), 'Calcular insumos')),
      zona);
    UI.modal({
      title: 'Nueva orden de producción', body, size: 'xwide',
      actions: [{ label: 'Cancelar', cls: 'light' }, { label: 'Registrar producción', cls: 'gold', onClick: async () => {
        if (!prev || !zona._get) throw new Error('Primero calcule los insumos.');
        const d = zona._get();
        const out = prev.lineas.length && [...zona.querySelectorAll('tr.row-out')].length;
        if (out) {
          const ok = await UI.confirm('Hay insumos fuera del rango de la ficha. La orden quedará marcada como "Fuera de rango" para revisión. ¿Desea registrarla?', { okText: 'Registrar de todas formas' });
          if (!ok) return false;
        }
        const r = await App.api('produccion.create', d);
        UI.toast(`Orden ${r.id} registrada — lote ${r.lote}`, 'ok', 6000);
        App.refresh();
      } }]
    });
  }
};
