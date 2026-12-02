Views['dashboard'] = async (el) => {
  const fBod = UI.select(App.bodegaOpts(true, true), '');
  const body = h('div');
  const load = async () => {
    body.innerHTML = ''; body.appendChild(UI.spinner());
    const d = await App.api('dashboard.get', { bodega_id: fBod.value });
    body.innerHTML = '';
    const kpis = h('div', { class: 'kpis' });
    if (App.costos) {
      kpis.append(
        UI.kpi('Inventario valorado', UI.money(d.valor_total), 'MP ' + UI.money(d.valor_mp) + ' · En proceso ' + UI.money(d.valor_pp)),
        UI.kpi('Compras del mes', UI.money(d.valor_compras_mes), 'Facturas registradas', 'gold'),
        UI.kpi('Costo producido del mes', UI.money(d.valor_producido_mes), d.producciones_mes + ' órdenes'));
    } else {
      kpis.append(UI.kpi('Órdenes de producción del mes', String(d.producciones_mes)));
    }
    kpis.append(
      UI.kpi('Producción fuera de rango', String(d.producciones_fuera_rango), 'Órdenes del mes con consumo fuera de la ficha', d.producciones_fuera_rango ? 'bad' : ''),
      UI.kpi('Ítems bajo mínimo', String(d.bajo_minimo.length), 'Revisar reposición', d.bajo_minimo.length ? 'bad' : ''),
      UI.kpi('Lotes vencidos / por vencer', String(d.lotes_alerta.length), 'Próximos ' + d.dias_alerta + ' días', d.lotes_alerta.length ? 'gold' : ''));
    if (App.costos) kpis.append(UI.kpi('Mermas del mes', UI.money(d.valor_mermas_mes), 'Valor al costo', 'bad'));
    body.appendChild(kpis);

    const g = h('div', { class: 'grid c2' });
    g.appendChild(UI.card('Lotes vencidos o por vencer', UI.table({
      search: false, empty: 'Sin alertas de vencimiento',
      columns: [
        { key: 'item_nombre', label: 'Producto' }, { key: 'lote', label: 'Lote' }, { key: 'bodega_nombre', label: 'Bodega' },
        { key: 'cantidad', label: 'Saldo', num: true, fmt: (v, r) => UI.q(v) + ' ' + r.unidad },
        { key: 'vencimiento', label: 'Vence' },
        { key: 'estado', label: 'Estado', render: r => UI.badge(r.estado) }
      ], rows: d.lotes_alerta
    })));
    g.appendChild(UI.card('Ítems bajo stock mínimo', UI.table({
      search: false, empty: 'Todo el inventario está sobre el mínimo',
      columns: [
        { key: 'item_nombre', label: 'Ítem' }, { key: 'tipo', label: 'Tipo', render: r => UI.badge(r.tipo) },
        { key: 'cantidad', label: 'Stock', num: true, fmt: (v, r) => UI.q(v) + ' ' + r.unidad },
        { key: 'stock_minimo', label: 'Mínimo', num: true, fmt: (v, r) => UI.q(v) + ' ' + r.unidad }
      ], rows: d.bajo_minimo
    })));
    body.appendChild(g);
    body.appendChild(UI.card('Últimas órdenes de producción', UI.table({
      search: false, empty: 'Aún no hay órdenes de producción',
      onRow: App.can('produccion') ? r => Produccion.ver(r.id) : null,
      columns: [
        { key: 'id', label: 'Orden' }, { key: 'fecha', label: 'Fecha' }, { key: 'item_nombre', label: 'Producto' }, { key: 'lote', label: 'Lote' },
        { key: 'cantidad_producida', label: 'Producido', num: true, fmt: (v, r) => UI.q(v) + ' ' + r.unidad },
        { key: 'rendimiento_pct', label: 'Rend.', num: true, fmt: v => UI.n(v, 1) + '%' },
        { key: 'costo_unit', label: 'Costo unit.', num: true, fmt: v => UI.money(v, 4), hidden: !App.costos },
        { key: 'estado_rango', label: 'Ficha', render: r => r.estado === 'ANULADA' ? UI.badge('ANULADA') : UI.badge(r.estado_rango) }
      ], rows: d.ultimas_ordenes
    })));
  };
  fBod.addEventListener('change', load);
  el.appendChild(h('div', { class: 'toolbar' }, h('div', { class: 'field', style: { minWidth: '260px' } }, h('label', null, 'Bodega / sucursal'), fBod)));
  el.appendChild(body);
  await load();
};
