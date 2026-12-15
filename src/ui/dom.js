// Utilidades mínimas de DOM.

export function h(tag, props = {}, ...children) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className += ` ${v}`;
    else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) {
        if (sk.startsWith('--')) el.style.setProperty(sk, sv); // variables CSS
        else el.style[sk] = sv;
      }
    }
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function modal(build, { dismissable = true } = {}) {
  const root = document.getElementById('modal-root');
  const close = () => { root.innerHTML = ''; };
  const box = h('div.modal');
  const backdrop = h('div.backdrop', { onclick: (e) => { if (dismissable && e.target === backdrop) close(); } }, box);
  root.innerHTML = '';
  root.appendChild(backdrop);
  append(box, [build(close)]);
  return close;
}

export const pct = (v) => `${Math.round(v * 100)}%`;
export const sign = (v) => (v > 0 ? '+' : '') + Math.round(v * 100) + '%';
