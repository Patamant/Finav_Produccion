/** Aplicación: sesión, menú por perfil, enrutador y catálogos en memoria. */
const Views = {};

const MENU = [
  { group: 'General', items: [
    { route: 'dashboard', label: 'Dashboard', modulo: 'dashboard', icon: 'dashboard' }
  ] },
  { group: 'Producción', items: [
    { route: 'produccion', label: 'Órdenes de producción', modulo: 'produccion', icon: 'produccion' },
    { route: 'recetas', label: 'Fichas de producción', modulo: 'recetas', icon: 'receta' }
  ] },
  { group: 'Inventario', items: [
    { route: 'compras', label: 'Compras / ingresos', modulo: 'compras', icon: 'compra' },
    { route: 'despachos', label: 'Despachos', modulo: 'despachos', icon: 'despacho' },
    { route: 'transferencias', label: 'Transferencias', modulo: 'transferencias', icon: 'transfer' },
    { route: 'mermas', label: 'Mermas', modulo: 'mermas', icon: 'merma' },
    { route: 'conteos', label: 'Toma física', modulo: 'conteos', icon: 'conteo' }
  ] },
  { group: 'Catálogos', items: [
    { route: 'materia-prima', label: 'Materia prima', modulo: 'catalogos', icon: 'box' },
    { route: 'productos-proceso', label: 'Productos en proceso', modulo: 'catalogos', icon: 'pot' },
    { route: 'proveedores', label: 'Proveedores', modulo: 'catalogos', icon: 'truck' },
    { route: 'bodegas', label: 'Bodegas y sucursales', modulo: 'catalogos', icon: 'store' },
    { route: 'categorias', label: 'Categorías y unidades', modulo: 'catalogos', icon: 'tag' }
  ] },
  { group: 'Reportes', items: [
    { route: 'existencias', label: 'Existencias valoradas', modulo: 'reportes', icon: 'chart' },
    { route: 'kardex', label: 'Kardex', modulo: 'reportes', icon: 'kardex' },
    { route: 'lotes', label: 'Lotes y vencimientos', modulo: 'reportes', icon: 'lote' },
    { route: 'rep-produccion', label: 'Rendimientos y costos', modulo: 'reportes', icon: 'produccion' },
    { route: 'consumos', label: 'Consumos de materia prima', modulo: 'reportes', icon: 'chart' },
    { route: 'rep-compras', label: 'Análisis de compras', modulo: 'reportes', icon: 'compra', costos: true }
  ] },
  { group: 'Administración', items: [
    { route: 'usuarios', label: 'Usuarios', modulo: 'admin', icon: 'users' },
    { route: 'perfiles', label: 'Perfiles y permisos', modulo: 'admin', icon: 'shield' },
    { route: 'configuracion', label: 'Configuración', modulo: 'admin', icon: 'cog' },
    { route: 'auditoria', label: 'Auditoría', modulo: 'admin', icon: 'audit' }
  ] }
];

const App = {
  token: null,
  session: null,
  cat: null,

  start() {
    App.token = localStorage.getItem('finav_token');
    if (App.token) {
      UI.busy(async () => {
        try {
          App.session = await Api.call('auth.me', {}, App.token);
          await App.loadCatalog();
          App.renderShell();
        } catch (e) { App.clearSession(); App.renderLogin(); }
      });
    } else App.renderLogin();
    window.addEventListener('hashchange', () => App.session && App.route());
  },

  async api(action, data) {
    try { return await Api.call(action, data, App.token); }
    catch (e) {
      if (e.code === 'SESSION') { App.clearSession(); App.renderLogin(); UI.toast('Su sesión expiró. Ingrese nuevamente.', 'error'); }
      throw e;
    }
  },

  clearSession() { App.token = null; App.session = null; localStorage.removeItem('finav_token'); },

  async loadCatalog() { App.cat = await App.api('catalog.get', {}); },

  can(modulo, accion = 'ver') { return !!(App.session && App.session.perms[modulo] && App.session.perms[modulo][accion]); },
  get costos() { return !!(App.session && App.session.ver_costos); },

  // ---------- catálogos ----------
  item(id) { return App.cat.items.find(i => i.id === id) || { nombre: id, unidad: '' }; },
  items(tipo, soloActivos = true) {
    return App.cat.items.filter(i => (!tipo || i.tipo === tipo) && (!soloActivos || i.activo === 'SI')).sort((a, b) => a.nombre.localeCompare(b.nombre));
  },
  bodega(id) { return App.cat.bodegas.find(b => b.id === id) || { nombre: id }; },
  bodegas(soloPermitidas = true) { return App.cat.bodegas.filter(b => b.activo === 'SI' && (!soloPermitidas || b.permitida)); },
  bodegaOpts(soloPermitidas = true, todas = false) {
    const o = App.bodegas(soloPermitidas).map(b => ({ value: b.id, label: b.nombre + ' · ' + b.sucursal }));
    return todas ? [{ value: '', label: 'Todas las bodegas' }].concat(o) : o;
  },
  categoria(id) { return (App.cat.categorias.find(c => c.id === id) || {}).nombre || ''; },
  unidad(code) { return App.cat.unidades.find(u => u.codigo === code) || { codigo: code, nombre: code }; },
  unidadesCompatibles(code) {
    const u = App.unidad(code);
    return App.cat.unidades.filter(x => x.dimension === u.dimension && x.activo === 'SI').map(x => ({ value: x.codigo, label: x.codigo + ' — ' + x.nombre }));
  },
  factor(from, to) { const a = App.unidad(from), b = App.unidad(to); return Number(a.factor_base) / Number(b.factor_base); },
  itemOpts(tipo, placeholder = 'Seleccione…', excluir) {
    const grupos = {};
    App.items(tipo).filter(i => i.id !== excluir).forEach(i => {
      const g = (tipo ? '' : (i.tipo === 'MP' ? 'MP · ' : 'PP · ')) + (App.categoria(i.categoria_id) || 'Sin categoría');
      (grupos[g] = grupos[g] || []).push({ value: i.id, label: i.nombre + ' (' + i.unidad + ')' });
    });
    return [{ value: '', label: placeholder }].concat(Object.keys(grupos).sort().map(g => ({ group: g, options: grupos[g] })));
  },

  // ---------- login ----------
  renderLogin() {
    const root = document.getElementById('root');
    root.innerHTML = '';
    const usuario = h('input', { name: 'usuario', autocomplete: 'username', placeholder: 'usuario', required: true });
    const pin = h('input', { name: 'pin', type: 'password', inputmode: 'numeric', maxlength: 8, class: 'pin-input', placeholder: '••••', autocomplete: 'current-password', required: true });
    const btn = h('button', { class: 'btn gold', type: 'submit', style: { width: '100%', padding: '11px' } }, 'Ingresar');
    const sinApi = !Api.url();
    const apiBox = h('div', { class: 'alert warn' + (sinApi ? '' : ' hidden') },
      h('b', null, 'Configuración pendiente. '), 'Pegue la URL de la aplicación web de Apps Script (termina en /exec):',
      h('input', { style: { marginTop: '8px' }, placeholder: 'https://script.google.com/macros/s/…/exec', onchange: e => { localStorage.setItem('finav_api_url', e.target.value.trim()); UI.toast('URL guardada en este navegador'); } }));
    const form = h('form', { onsubmit: async e => {
      e.preventDefault();
      btn.disabled = true; btn.textContent = 'Ingresando…';
      try {
        const r = await Api.call('auth.login', { usuario: usuario.value, pin: pin.value });
        App.token = r.token; App.session = r.session;
        localStorage.setItem('finav_token', r.token);
        await App.loadCatalog();
        App.renderShell();
        if (App.session.debe_cambiar_pin) App.cambiarPin(true);
      } catch (err) { UI.error(err); pin.value = ''; pin.focus(); }
      finally { btn.disabled = false; btn.textContent = 'Ingresar'; }
    } },
      h('div', { class: 'field', style: { marginBottom: '12px' } }, h('label', null, 'Usuario'), usuario),
      h('div', { class: 'field', style: { marginBottom: '18px' } }, h('label', null, 'PIN'), pin),
      btn);
    root.appendChild(h('div', { class: 'login-wrap' },
      h('div', { class: 'login-brand' },
        h('h1', null, 'Control de Inventario en Proceso'),
        h('div', { class: 'gold-line' }),
        h('p', null, 'Materia prima, producción, lotes y costos de su cafetería en un solo lugar: de la compra del plátano verde a la funda de masa lista para la cocina.')),
      h('div', { class: 'login-form-side' },
        h('div', { class: 'login-card' },
          h('img', { src: 'assets/img/logo.png', alt: 'FINAV Financial Advisor' }),
          h('h2', null, 'Bienvenido'), h('p', { class: 'sub' }, 'Ingrese con su usuario y PIN'),
          apiBox, form,
          h('p', { class: 'muted small', style: { textAlign: 'center', marginTop: '22px' } },
            sinApi ? '' : h('a', { href: '#', onclick: e => { e.preventDefault(); apiBox.classList.toggle('hidden'); } }, 'Configurar conexión'))))));
    usuario.focus();
  },

  cambiarPin(obligatorio = false) {
    const f = UI.form([
      { name: 'pinActual', label: 'PIN actual', type: 'password', inputmode: 'numeric', maxlength: 8, required: true, cls: 'span2' },
      { name: 'pinNuevo', label: 'Nuevo PIN (4 a 8 dígitos)', type: 'password', inputmode: 'numeric', maxlength: 8, required: true },
      { name: 'pinConf', label: 'Confirmar nuevo PIN', type: 'password', inputmode: 'numeric', maxlength: 8, required: true }
    ]);
    UI.modal({
      title: obligatorio ? 'Debe cambiar su PIN' : 'Cambiar PIN',
      body: h('div', null, obligatorio ? h('div', { class: 'alert info' }, 'Por seguridad, cambie el PIN asignado antes de continuar.') : null, f),
      actions: [
        obligatorio ? null : { label: 'Cancelar', cls: 'light' },
        { label: 'Guardar PIN', onClick: async () => {
          UI.validate(f);
          const d = UI.read(f);
          if (d.pinNuevo !== d.pinConf) throw new Error('La confirmación no coincide.');
          await App.api('auth.changePin', d);
          App.session.debe_cambiar_pin = false;
          UI.toast('PIN actualizado', 'ok');
        } }
      ].filter(Boolean),
      onClose: () => { if (obligatorio && App.session && App.session.debe_cambiar_pin) setTimeout(() => App.cambiarPin(true), 50); }
    });
  },

  async logout() {
    try { await App.api('auth.logout', {}); } catch (e) { /* noop */ }
    App.clearSession();
    location.hash = '';
    App.renderLogin();
  },

  // ---------- estructura ----------
  renderShell() {
    const root = document.getElementById('root');
    root.innerHTML = '';
    const s = App.session;
    const nav = h('nav');
    MENU.forEach(g => {
      const items = g.items.filter(i => App.can(i.modulo, 'ver') && (!i.costos || App.costos));
      if (!items.length) return;
      nav.appendChild(h('div', { class: 'nav-group' }, h('div', { class: 'nav-group-title' }, g.group),
        items.map(i => h('a', { class: 'nav-link', href: '#/' + i.route, dataset: { route: i.route } }, UI.icon(i.icon), i.label))));
    });
    const sidebar = h('aside', { class: 'sidebar' },
      h('div', { class: 'brand' }, h('div', { class: 'logo-box' }, h('img', { src: 'assets/img/logo-icon.png', alt: 'FINAV' })),
        h('div', { class: 'name' }, 'FINAV', h('small', null, 'INVENTARIO EN PROCESO'))),
      nav,
      h('div', { class: 'foot' }, (App.cat.config.NOMBRE_EMPRESA || '') + ' · v1.0'));
    const dd = h('div', { class: 'dropdown hidden' },
      h('button', { onclick: () => App.cambiarPin(false) }, 'Cambiar PIN'),
      h('button', { onclick: async () => { await UI.busy(App.loadCatalog); App.route(); UI.toast('Datos actualizados'); } }, 'Recargar datos'),
      h('button', { onclick: App.logout }, 'Cerrar sesión'));
    const chip = h('div', { class: 'user-chip', onclick: e => { e.stopPropagation(); dd.classList.toggle('hidden'); } },
      h('div', { class: 'avatar' }, (s.nombre || s.usuario).charAt(0).toUpperCase()),
      h('div', { class: 'who' }, h('b', null, s.nombre), h('span', null, s.perfil)), dd);
    document.onclick = () => dd.classList.add('hidden');
    const title = h('h1', { id: 'page-title' }, '');
    const topbar = h('header', { class: 'topbar' },
      h('button', { class: 'btn light icon menu-btn', onclick: () => sidebar.classList.toggle('open') }, UI.icon('menu')),
      title, h('div', { class: 'spacer' }), chip);
    const content = h('section', { class: 'content', id: 'content' });
    root.appendChild(h('div', { class: 'app' }, sidebar, h('main', { class: 'main' }, topbar, content)));
    nav.addEventListener('click', () => sidebar.classList.remove('open'));
    App.route();
  },

  firstRoute() {
    for (const g of MENU) for (const i of g.items) if (App.can(i.modulo, 'ver')) return i.route;
    return null;
  },

  async route() {
    const content = document.getElementById('content');
    if (!content) return;
    let route = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
    const entry = MENU.flatMap(g => g.items).find(i => i.route === route);
    if (!entry || !App.can(entry.modulo, 'ver') || (entry.costos && !App.costos)) {
      const first = App.firstRoute();
      if (!first) { content.innerHTML = ''; content.appendChild(UI.card('Sin acceso', h('p', null, 'Su perfil no tiene módulos habilitados. Contacte al administrador.'))); return; }
      if (route !== first) { location.hash = '#/' + first; return; }
    }
    document.querySelectorAll('.nav-link').forEach(a => a.classList.toggle('active', a.dataset.route === route));
    document.getElementById('page-title').textContent = entry ? entry.label : '';
    document.title = (entry ? entry.label + ' · ' : '') + 'FINAV Inventario';
    content.innerHTML = '';
    content.appendChild(UI.spinner());
    const view = Views[route];
    try {
      const el = h('div');
      if (view) await view(el, entry); else el.appendChild(UI.card('En construcción'));
      content.innerHTML = '';
      content.appendChild(el);
    } catch (e) {
      content.innerHTML = '';
      content.appendChild(h('div', { class: 'alert bad' }, e.message));
    }
  },

  refresh() { App.route(); }
};

/** Filtros de fecha/bodega reutilizables. Devuelve {el, get()} */
function filtrosPeriodo({ desde = UI.monthStart(), hasta = UI.today(), bodega = true, extra = [], onApply }) {
  const fDesde = h('input', { type: 'date', value: desde });
  const fHasta = h('input', { type: 'date', value: hasta });
  const fBod = bodega ? UI.select(App.bodegaOpts(true, true), '') : null;
  const extras = extra.map(e => ({ def: e, el: e.el || UI.select(e.options, e.value || '') }));
  const el = h('div', { class: 'toolbar' },
    h('div', { class: 'field' }, h('label', null, 'Desde'), fDesde),
    h('div', { class: 'field' }, h('label', null, 'Hasta'), fHasta),
    fBod ? h('div', { class: 'field', style: { minWidth: '220px' } }, h('label', null, 'Bodega'), fBod) : null,
    extras.map(x => h('div', { class: 'field', style: { minWidth: x.def.width || '200px' } }, h('label', null, x.def.label), x.el)),
    h('button', { class: 'btn light', type: 'button', onclick: () => onApply && onApply() }, UI.icon('refresh'), 'Consultar'));
  return {
    el,
    get() {
      const o = { desde: fDesde.value, hasta: fHasta.value };
      if (fBod) o.bodega_id = fBod.value;
      extras.forEach(x => { o[x.def.name] = x.el.value; });
      return o;
    }
  };
}
