/** Utilidades de interfaz (sin dependencias). */
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  attrs = attrs || {};
  for (const k in attrs) {
    const v = attrs[k];
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.substring(2).toLowerCase(), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'required' || k === 'readOnly') el[k] = !!v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = c => {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) c.forEach(add);
    else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  };
  children.forEach(add);
  return el;
}

const ICONS = {
  dashboard: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
  produccion: 'M12 2 2 7l10 5 10-5-10-5zm-10 10 10 5 10-5M2 17l10 5 10-5',
  receta: 'M6 2h9l5 5v15H6V2zm8 1v5h5M9 13h8M9 17h8M9 9h3',
  compra: 'M7 4h14l-2 9H8L6 2H2m5 17a2 2 0 1 0 0 .01M18 19a2 2 0 1 0 0 .01',
  despacho: 'M3 7h11v10H3zM14 10h4l3 3v4h-7M7 20a2 2 0 1 0 0-.01M17 20a2 2 0 1 0 0-.01',
  transfer: 'M7 7h13l-4-4m4 4-4 4M17 17H4l4 4m-4-4 4-4',
  merma: 'M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3',
  conteo: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  box: 'M21 8 12 3 3 8v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8',
  pot: 'M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-6zM2 10h20M8 6c0-1 1-2 1-3m3 3c0-1 1-2 1-3m3 3c0-1 1-2 1-3',
  truck: 'M3 6h12v10H3zM15 10h4l2 3v3h-6',
  store: 'M3 9l2-5h14l2 5M4 9v11h16V9M9 20v-6h6v6',
  tag: 'M20 12 12 20 3 11V3h8l9 9zM7.5 7.5h.01',
  chart: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
  kardex: 'M4 4h16v16H4zM4 9h16M9 9v11',
  lote: 'M12 8v4l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  users: 'M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm13 10v-2a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8',
  shield: 'M12 2 4 5v6c0 5 3.5 9.7 8 11 4.5-1.3 8-6 8-11V5l-8-3z',
  cog: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.3l2.1-1.6-2-3.5-2.5 1a7.3 7.3 0 0 0-2.2-1.3L14.3 2h-4l-.4 2.6a7.3 7.3 0 0 0-2.2 1.3l-2.5-1-2 3.5 2.1 1.6a7.4 7.4 0 0 0 0 2.6L3.2 14.2l2 3.5 2.5-1a7.3 7.3 0 0 0 2.2 1.3l.4 2.6h4l.4-2.6a7.3 7.3 0 0 0 2.2-1.3l2.5 1 2-3.5-2.1-1.6c.1-.4.1-.9.1-1.3z',
  audit: 'M12 8v4l3 3M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
  plus: 'M12 5v14M5 12h14',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
  eye: 'M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12zm11 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3',
  ban: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8',
  download: 'M12 3v12m0 0-4-4m4 4 4-4M4 21h16',
  menu: 'M3 6h18M3 12h18M3 18h18',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  check: 'M5 12l5 5L20 7',
  print: 'M6 9V2h12v7M6 18H4v-6h16v6h-2M6 14h12v8H6z'
};

const UI = {
  icon(name) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONS[name] || ICONS.box);
    s.appendChild(p); return s;
  },

  // ---------- formatos ----------
  n(v, d = 2) {
    const x = Number(v);
    if (v === '' || v === null || v === undefined || isNaN(x)) return '';
    return x.toLocaleString('es-EC', { minimumFractionDigits: d, maximumFractionDigits: d });
  },
  q(v) { // cantidad: hasta 3 decimales
    const x = Number(v);
    if (v === '' || v === null || v === undefined || isNaN(x)) return '';
    return x.toLocaleString('es-EC', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
  },
  money(v, d = 2) { return v === undefined || v === null || v === '' ? '' : '$ ' + UI.n(v, d); },
  today() { const d = new Date(); const p = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; },
  addDays(s, n) { const [y, m, d] = s.split('-').map(Number); const x = new Date(y, m - 1, d + n); const p = v => String(v).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`; },
  monthStart() { return UI.today().substring(0, 8) + '01'; },

  badge(text, kind) {
    const map = {
      OK: 'ok', REGISTRADA: 'ok', REGISTRADO: 'ok', APROBADO: 'ok', VIGENTE: 'ok', ACTIVO: 'ok', SI: 'ok',
      FUERA_RANGO: 'bad', VENCIDO: 'bad', ALTO: 'bad', BAJO: 'warn', ANULADA: 'mute', ANULADO: 'mute', AGOTADO: 'mute', NO: 'mute',
      BORRADOR: 'warn', POR_VENCER: 'warn', SIN_FECHA: 'info', MP: 'info', PP: 'gold'
    };
    const labels = { FUERA_RANGO: 'Fuera de rango', POR_VENCER: 'Por vencer', SIN_FECHA: 'Sin fecha', MP: 'Materia prima', PP: 'En proceso' };
    return h('span', { class: 'badge ' + (kind || map[text] || 'info') }, labels[text] || String(text).replace(/_/g, ' '));
  },

  // ---------- notificaciones ----------
  toast(msg, type = 'info', ms = 3800) {
    const t = h('div', { class: 'toast ' + type }, msg);
    document.getElementById('toasts').appendChild(t);
    setTimeout(() => t.remove(), ms);
  },
  error(e) { UI.toast(e && e.message ? e.message : String(e), 'error', 6000); },

  async busy(fn) {
    const ov = h('div', { class: 'busy-overlay' }, h('div', { class: 'spinner' }));
    document.body.appendChild(ov);
    try { return await fn(); } finally { ov.remove(); }
  },
  spinner() { return h('div', { class: 'spinner' }); },

  // ---------- modal ----------
  modal({ title, body, actions = [], size = '', onClose }) {
    const close = () => { back.remove(); document.removeEventListener('keydown', esc); onClose && onClose(); };
    const esc = e => { if (e.key === 'Escape') close(); };
    const foot = h('div', { class: 'modal-foot' });
    const m = h('div', { class: 'modal ' + size },
      h('div', { class: 'modal-head' }, h('h3', null, title), h('button', { class: 'x', onclick: close, title: 'Cerrar' }, '×')),
      h('div', { class: 'modal-body' }, body),
      actions.length ? foot : null);
    const back = h('div', { class: 'modal-back' }, m);
    back.addEventListener('mousedown', e => { if (e.target === back) back.dataset.down = '1'; });
    back.addEventListener('mouseup', e => { if (e.target === back && back.dataset.down) close(); back.dataset.down = ''; });
    const api = { el: m, close, body: m.querySelector('.modal-body') };
    actions.forEach(a => {
      const b = h('button', { class: 'btn ' + (a.cls || ''), type: 'button' }, a.label);
      b.addEventListener('click', async () => {
        if (!a.onClick) return close();
        b.disabled = true;
        try { const r = await a.onClick(api); if (r !== false) close(); }
        catch (e) { UI.error(e); }
        finally { b.disabled = false; }
      });
      foot.appendChild(b);
    });
    document.body.appendChild(back);
    document.addEventListener('keydown', esc);
    setTimeout(() => { if (m.contains(document.activeElement)) return; const f = m.querySelector('input:not([type=hidden]):not([readonly]),select,textarea'); if (f) f.focus(); }, 30);
    return api;
  },

  confirm(message, { title = 'Confirmar', okText = 'Aceptar', danger = false, input = null } = {}) {
    return new Promise(resolve => {
      let done = false;
      const inp = input ? h('textarea', { placeholder: input.placeholder || '' }) : null;
      const body = h('div', null, h('p', { style: { marginTop: 0 } }, message),
        inp ? h('div', { class: 'field' }, h('label', null, input.label || ''), inp) : null);
      UI.modal({
        title, body, onClose: () => { if (!done) resolve(null); },
        actions: [
          { label: 'Cancelar', cls: 'light' },
          { label: okText, cls: danger ? 'danger' : '', onClick: () => {
            if (inp && input.required && !inp.value.trim()) { UI.toast('Ingrese ' + (input.label || 'el texto').toLowerCase(), 'error'); return false; }
            done = true; resolve(inp ? inp.value.trim() : true);
          } }
        ]
      });
    });
  },

  // ---------- formularios ----------
  opts(list) {
    return (list || []).map(o => Array.isArray(o) ? { value: o[0], label: o[1] } : (typeof o === 'object' ? o : { value: o, label: o }));
  },
  select(options, value, attrs = {}) {
    const s = h('select', attrs);
    UI.opts(options).forEach(o => {
      if (o.group) {
        const g = h('optgroup', { label: o.group });
        UI.opts(o.options).forEach(x => g.appendChild(h('option', { value: x.value, selected: String(x.value) === String(value) }, x.label)));
        s.appendChild(g);
      } else s.appendChild(h('option', { value: o.value, selected: String(o.value) === String(value) }, o.label));
    });
    if (value !== undefined && value !== null) s.value = value;
    return s;
  },
  field(def) {
    let input;
    const common = { name: def.name, required: def.required, placeholder: def.placeholder, readOnly: def.readonly, disabled: def.disabled };
    if (def.type === 'select') input = UI.select(def.options, def.value, common);
    else if (def.type === 'textarea') input = h('textarea', common, def.value || '');
    else if (def.type === 'checkbox') {
      input = h('input', { type: 'checkbox', name: def.name, checked: def.value === true || def.value === 'SI' });
      return h('div', { class: 'field ' + (def.cls || '') }, h('label', { class: 'check' }, input, def.label));
    } else {
      input = h('input', Object.assign({ type: def.type || 'text', value: def.value ?? '', step: def.step || (def.type === 'number' ? 'any' : undefined), min: def.min, max: def.max, inputmode: def.inputmode, maxlength: def.maxlength, autocomplete: def.autocomplete }, common));
    }
    if (def.onChange) input.addEventListener('change', def.onChange);
    if (def.onInput) input.addEventListener('input', def.onInput);
    return h('div', { class: 'field ' + (def.cls || '') },
      def.label ? h('label', null, def.label, def.required ? h('span', { class: 'req' }, ' *') : null) : null,
      input, def.help ? h('div', { class: 'help' }, def.help) : null);
  },
  form(defs, cols = 2) {
    return h('form', { class: 'grid c' + cols, onsubmit: e => e.preventDefault() }, defs.filter(Boolean).map(d => d instanceof Node ? d : UI.field(d)));
  },
  read(form) {
    const o = {};
    form.querySelectorAll('[name]').forEach(el => {
      if (el.type === 'checkbox') o[el.name] = el.checked ? 'SI' : 'NO';
      else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
      else o[el.name] = typeof el.value === 'string' ? el.value.trim() : el.value;
    });
    return o;
  },
  validate(form) {
    const bad = [...form.querySelectorAll('[required]')].find(el => !String(el.value || '').trim());
    if (bad) { bad.focus(); const lbl = bad.closest('.field')?.querySelector('label')?.textContent?.replace('*', '').trim(); throw new Error('Complete el campo: ' + (lbl || bad.name)); }
  },
  seg(name, options, value, onChange) {
    const wrap = h('div', { class: 'seg' });
    UI.opts(options).forEach(o => {
      const inp = h('input', { type: 'radio', name, value: o.value, checked: String(o.value) === String(value) });
      const lab = h('label', { class: String(o.value) === String(value) ? 'on' : '' }, inp, o.label);
      inp.addEventListener('change', () => { wrap.querySelectorAll('label').forEach(l => l.classList.remove('on')); lab.classList.add('on'); onChange && onChange(o.value); });
      wrap.appendChild(lab);
    });
    return wrap;
  },
  tabs(list, onSelect, initial) {
    const wrap = h('div', { class: 'tabs' });
    list.forEach(t => {
      const b = h('button', { class: 'tab' + (t.key === initial ? ' on' : ''), type: 'button' }, t.label);
      b.addEventListener('click', () => { wrap.querySelectorAll('.tab').forEach(x => x.classList.remove('on')); b.classList.add('on'); onSelect(t.key); });
      wrap.appendChild(b);
    });
    return wrap;
  },

  // ---------- tablas ----------
  table({ columns, rows, search = true, empty = 'Sin registros', onRow, footer, pageSize = 300, rowClass, filename }) {
    const cols = columns.filter(c => !c.hidden);
    const wrap = h('div');
    let filtro = '';
    const tbody = h('tbody');
    const info = h('span', { class: 'muted small' });
    const text = (r) => cols.map(c => { const v = c.text ? c.text(r) : r[c.key]; return v === undefined || v === null ? '' : String(v); }).join(' ').toLowerCase();
    const cell = (c, r) => {
      let content;
      if (c.render) content = c.render(r);
      else if (c.fmt) content = c.fmt(r[c.key], r);
      else content = r[c.key] ?? '';
      return h('td', { class: (c.num ? 'num ' : '') + (c.cls || '') }, content);
    };
    const draw = () => {
      tbody.innerHTML = '';
      const f = filtro ? rows.filter(r => text(r).includes(filtro)) : rows;
      if (!f.length) tbody.appendChild(h('tr', null, h('td', { colspan: cols.length, class: 'empty' }, empty)));
      f.slice(0, pageSize).forEach(r => {
        const tr = h('tr', { class: (onRow ? 'clickable ' : '') + (rowClass ? rowClass(r) || '' : '') }, cols.map(c => cell(c, r)));
        if (onRow) tr.addEventListener('click', e => { if (!e.target.closest('button,a,input,select')) onRow(r); });
        tbody.appendChild(tr);
      });
      info.textContent = f.length > pageSize ? `Mostrando ${pageSize} de ${f.length} registros` : `${f.length} registro(s)`;
    };
    const tools = h('div', { class: 'toolbar', style: { marginBottom: '10px' } },
      search ? h('input', { type: 'search', placeholder: 'Buscar…', style: { maxWidth: '280px' }, oninput: e => { filtro = e.target.value.toLowerCase().trim(); draw(); } }) : null,
      h('span', { class: 'grow' }), info,
      filename ? h('button', { class: 'btn light sm', type: 'button', onclick: () => UI.csv(filename, cols, rows) }, UI.icon('download'), 'CSV') : null);
    const table = h('table', null,
      h('thead', null, h('tr', null, cols.map(c => h('th', { class: c.num ? 'num' : '' }, c.label)))),
      tbody,
      footer ? h('tfoot', null, h('tr', null, footer.map(f => h('td', { class: f && f.num ? 'num' : '', colspan: f && f.span }, f && f.v !== undefined ? f.v : f)))) : null);
    wrap.append(tools, h('div', { class: 'table-wrap' }, table));
    draw();
    return wrap;
  },

  csv(filename, cols, rows) {
    const esc = v => { v = v === undefined || v === null ? '' : String(v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const exportCols = cols.filter(c => c.key || c.text);
    const lines = [exportCols.map(c => esc(c.label)).join(';')];
    rows.forEach(r => lines.push(exportCols.map(c => {
      const v = c.text ? c.text(r) : r[c.key];
      return esc(typeof v === 'number' ? String(v).replace('.', ',') : v);
    }).join(';')));
    const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = h('a', { href: URL.createObjectURL(blob), download: filename + '_' + UI.today() + '.csv' });
    document.body.appendChild(a); a.click(); a.remove();
  },

  card(title, ...children) { return h('div', { class: 'card' }, title ? h('h3', null, title) : null, ...children); },
  kpi(label, value, sub, cls = '') { return h('div', { class: 'kpi ' + cls }, h('div', { class: 'lbl' }, label), h('div', { class: 'val' }, value), sub ? h('div', { class: 'sub' }, sub) : null); }
};
