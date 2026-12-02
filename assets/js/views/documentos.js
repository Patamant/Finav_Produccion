/** Despachos, transferencias y mermas. */
const DOC_CFG = {
  DESPACHO: { modulo: 'despachos', titulo: 'Despachos a cocina / punto de venta', nuevo: 'Nuevo despacho', nombre: 'Despacho',
    ayuda: 'Registre las salidas de bodega hacia la cocina, barra o punto de venta. Los productos en proceso salen por FEFO (primero el lote que vence antes).' },
  TRANSFERENCIA: { modulo: 'transferencias', titulo: 'Transferencias entre bodegas y sucursales', nuevo: 'Nueva transferencia', nombre: 'Transferencia',
    ayuda: 'Traslade materia prima o productos en proceso entre bodegas. Se conserva el costo, el lote y la fecha de vencimiento.' },
  MERMA: { modulo: 'mermas', titulo: 'Mermas y bajas de inventario', nuevo: 'Registrar merma', nombre: 'Merma',
    ayuda: 'Registre pérdidas por vencimiento, daño, contaminación o errores de producción. Se valoran al costo promedio.' }
};
const MOTIVOS = [['VENCIDO', 'Vencido'], ['DAÑADO', 'Dañado'], ['ERROR_PRODUCCION', 'Error de producción'], ['CONTAMINADO', 'Contaminado'], ['DERRAME', 'Derrame'], ['OTRO', 'Otro']];
const DESTINOS = ['Cocina', 'Barra de bebidas', 'Punto de venta', 'Panadería', 'Eventos'];

const Documentos = {
  async render(el, tipo) {
    const cfg = DOC_CFG[tipo];
    const body = h('div');
    const filtros = filtrosPeriodo({ onApply: () => load() });
    const load = async () => {
      body.innerHTML = ''; body.appendChild(UI.spinner());
      const rows = await App.api('docs.list', Object.assign({ tipo }, filtros.get()));
      body.innerHTML = '';
      body.appendChild(UI.table({
        filename: tipo.toLowerCase(), rows, onRow: r => Documentos.ver(r.id, tipo),
        columns: [
          { key: 'id', label: 'N.º' }, { key: 'fecha', label: 'Fecha' },
          { key: 'bodega_nombre', label: tipo === 'TRANSFERENCIA' ? 'Origen' : 'Bodega' },
          tipo === 'MERMA' ? null : { key: 'destino', label: 'Destino' },
          { key: 'lineas_count', label: 'Líneas', num: true },
          { key: 'valor', label: 'Valor', num: true, fmt: v => UI.money(v), hidden: !App.costos },
          { key: 'usuario', label: 'Usuario' },
          { key: 'estado', label: 'Estado', render: r => UI.badge(r.estado) }
        ].filter(Boolean)
      }));
    };
    el.appendChild(h('div', { class: 'card' },
      h('div', { class: 'card-head' }, h('h3', null, cfg.titulo), h('span', { style: { flex: 1 } }),
        App.can(cfg.modulo, 'crear') ? h('button', { class: 'btn gold', onclick: () => Documentos.nuevo(tipo) }, UI.icon('plus'), cfg.nuevo) : null),
      h('div', { class: 'alert info' }, cfg.ayuda), filtros.el, body));
    await load();
  },

  async ver(id, tipo) {
    const cfg = DOC_CFG[tipo];
    const d = await UI.busy(() => App.api('docs.get', { id, tipo }));
    const body = h('div', null,
      h('div', { class: 'grid c4', style: { marginBottom: '14px' } },
        [['Fecha', d.fecha], [tipo === 'TRANSFERENCIA' ? 'Origen' : 'Bodega', d.bodega_nombre], ['Destino', d.destino || '—'], ['Estado', UI.badge(d.estado)],
          ['Registrado por', d.usuario], ['Observación', d.observacion || '—']]
          .map(([k, v]) => h('div', null, h('div', { class: 'muted small' }, k), h('div', null, v)))),
      UI.table({
        search: false, rows: d.lineas,
        columns: [
          { key: 'item_nombre', label: 'Ítem' },
          { key: 'cantidad', label: 'Cantidad', num: true, fmt: (v, l) => UI.q(v) + ' ' + l.unidad },
          { key: 'lote', label: 'Lote' },
          tipo === 'MERMA' ? { key: 'motivo', label: 'Motivo' } : null,
          { key: 'costo_unit', label: 'Costo unit.', num: true, fmt: (v, l) => UI.money(v, 4) + ' /' + l.item_unidad, hidden: !App.costos },
          { key: 'valor', label: 'Valor', num: true, fmt: v => UI.money(v, 2), hidden: !App.costos }
        ].filter(Boolean)
      }));
    const actions = [{ label: 'Cerrar', cls: 'light' }];
    if (d.estado === 'REGISTRADO' && App.can(cfg.modulo, 'anular')) {
      actions.unshift({ label: 'Anular', cls: 'danger', onClick: async () => {
        const motivo = await UI.confirm('Se revertirán los movimientos de inventario de este documento.', { title: 'Anular ' + d.id, okText: 'Anular', danger: true, input: { label: 'Motivo', required: true } });
        if (!motivo) return false;
        await App.api('docs.anular', { id: d.id, tipo, motivo });
        UI.toast('Documento anulado', 'ok'); App.refresh();
      } });
    }
    UI.modal({ title: cfg.nombre + ' ' + d.id, body, size: 'wide', actions });
  },

  async nuevo(tipo) {
    const cfg = DOC_CFG[tipo];
    const fFecha = h('input', { type: 'date', value: UI.today(), max: UI.today() });
    const fBod = UI.select(App.bodegaOpts(), App.bodegas()[0] && App.bodegas()[0].id);
    const fDest = tipo === 'TRANSFERENCIA' ? UI.select(App.bodegaOpts(false), '') : (tipo === 'DESPACHO' ? h('input', { list: 'destinos', placeholder: 'Ej. Cocina' }) : null);
    const dl = h('datalist', { id: 'destinos' }, DESTINOS.map(x => h('option', { value: x })));
    const fObs = h('input', { placeholder: 'Observación (opcional)' });
    const tbody = h('tbody');
    let stock = {};
    let lotes = [];
    const cargarStock = async () => {
      const [st, lt] = await Promise.all([
        App.api('stock.list', { bodega_id: fBod.value, solo_con_stock: true }),
        App.can('reportes') ? App.api('lotes.list', { bodega_id: fBod.value }) : Promise.resolve([])
      ]);
      stock = {}; st.forEach(s => { stock[s.item_id] = s; });
      lotes = lt;
      [...tbody.children].forEach(tr => tr._refresh && tr._refresh());
    };
    const opcionesConStock = () => {
      const grupos = {};
      Object.values(stock).sort((a, b) => a.item_nombre.localeCompare(b.item_nombre)).forEach(s => {
        const g = s.tipo === 'PP' ? 'Productos en proceso' : 'Materia prima';
        (grupos[g] = grupos[g] || []).push({ value: s.item_id, label: `${s.item_nombre} — disp. ${UI.q(s.cantidad)} ${s.unidad}` });
      });
      return [{ value: '', label: 'Seleccione…' }].concat(Object.keys(grupos).sort().reverse().map(g => ({ group: g, options: grupos[g] })));
    };
    const addLinea = () => {
      const sItem = UI.select(opcionesConStock(), '');
      const fCant = h('input', { type: 'number', step: 'any', min: 0, style: { width: '100px' } });
      const sUni = h('select', { style: { width: '90px' } });
      const sLote = h('select', { style: { width: '160px' } });
      const sMot = tipo === 'MERMA' ? UI.select(MOTIVOS, 'VENCIDO', { style: { width: '160px' } }) : null;
      const info = h('td', { class: 'small muted' });
      const onItem = () => {
        const it = App.item(sItem.value);
        sUni.innerHTML = '';
        if (it.unidad) App.unidadesCompatibles(it.unidad).forEach(o => sUni.appendChild(h('option', { value: o.value }, o.value)));
        sUni.value = it.unidad || '';
        sLote.innerHTML = '';
        sLote.appendChild(h('option', { value: '' }, it.tipo === 'PP' ? 'Automático (FEFO)' : '—'));
        lotes.filter(l => l.item_id === sItem.value).forEach(l => sLote.appendChild(h('option', { value: l.lote }, `${l.lote} · ${UI.q(l.cantidad)} · vence ${l.vencimiento || '—'}`)));
        sLote.disabled = it.tipo !== 'PP';
        const s = stock[sItem.value];
        info.textContent = s ? 'Disponible: ' + UI.q(s.cantidad) + ' ' + s.unidad : '';
      };
      sItem.addEventListener('change', onItem);
      const tr = h('tr', null, h('td', { style: { minWidth: '260px' } }, sItem), h('td', null, fCant), h('td', null, sUni), h('td', null, sLote), sMot ? h('td', null, sMot) : null, info,
        h('td', { class: 'actions' }, h('button', { class: 'btn light sm icon', type: 'button', onclick: () => tr.remove() }, UI.icon('trash'))));
      tr._refresh = () => { const v = sItem.value; sItem.innerHTML = ''; UI.select(opcionesConStock(), v).childNodes.forEach(n => sItem.appendChild(n.cloneNode(true))); sItem.value = v; onItem(); };
      tr._get = () => ({ item_id: sItem.value, cantidad: fCant.value, unidad: sUni.value, lote: sLote.value, motivo: sMot ? sMot.value : '' });
      tbody.appendChild(tr);
    };
    fBod.addEventListener('change', () => cargarStock().catch(UI.error));
    await UI.busy(cargarStock);
    for (let i = 0; i < 3; i++) addLinea();
    const body = h('div', null, dl,
      h('div', { class: 'grid c4' },
        h('div', { class: 'field' }, h('label', null, 'Fecha *'), fFecha),
        h('div', { class: 'field' }, h('label', null, (tipo === 'TRANSFERENCIA' ? 'Bodega de origen' : 'Bodega') + ' *'), fBod),
        fDest ? h('div', { class: 'field' }, h('label', null, (tipo === 'TRANSFERENCIA' ? 'Bodega de destino' : 'Destino') + ' *'), fDest) : null,
        h('div', { class: 'field' }, h('label', null, 'Observación'), fObs)),
      h('div', { class: 'table-wrap', style: { marginTop: '14px' } }, h('table', null,
        h('thead', null, h('tr', null, ['Ítem', 'Cantidad', 'Unidad', 'Lote', tipo === 'MERMA' ? 'Motivo' : null, '', ''].filter(x => x !== null).map(t => h('th', null, t)))), tbody)),
      h('div', { style: { marginTop: '10px' } }, h('button', { class: 'btn light sm', type: 'button', onclick: addLinea }, UI.icon('plus'), 'Agregar línea')));
    UI.modal({
      title: cfg.nuevo, body, size: 'xwide',
      actions: [{ label: 'Cancelar', cls: 'light' }, { label: 'Registrar', cls: 'gold', onClick: async () => {
        const d = { tipo, fecha: fFecha.value, bodega_id: fBod.value, observacion: fObs.value };
        if (tipo === 'TRANSFERENCIA') d.bodega_destino_id = fDest.value;
        if (tipo === 'DESPACHO') d.destino = fDest.value.trim();
        d.lineas = [...tbody.children].map(tr => tr._get()).filter(l => l.item_id);
        if (!d.lineas.length) throw new Error('Agregue al menos un ítem.');
        if (d.lineas.some(l => !(Number(l.cantidad) > 0))) throw new Error('Ingrese cantidades mayores a cero.');
        const r = await App.api('docs.create', d);
        UI.toast(cfg.nombre + ' ' + r.id + ' registrado', 'ok');
        App.refresh();
      } }]
    });
  }
};
Views['despachos'] = el => Documentos.render(el, 'DESPACHO');
Views['transferencias'] = el => Documentos.render(el, 'TRANSFERENCIA');
Views['mermas'] = el => Documentos.render(el, 'MERMA');
