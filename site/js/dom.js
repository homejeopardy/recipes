// Builds elements with text nodes only, so recipe text can never become markup.
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k in e && !k.includes('-') && !['list', 'role', 'form'].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter(k => k != null && k !== false && k !== ''));
  return e;
}
export function svg(markup, cls) { const d = document.createElement('div'); d.className = cls; d.innerHTML = markup; return d; } // only for our own drawings
let hide; export function toast(msg, action) { const t = document.getElementById('toast'); clearTimeout(hide); t.replaceChildren(h('span', {}, msg), action || ''); t.className = 'on'; hide = setTimeout(() => t.className = '', 5000); }
