import { SITE_NAME, TAGLINE } from './config.js';
import { store, state, live, canEdit, isOwner } from './store.js';
import { h, svg, toast } from './dom.js';
import { art } from './art.js';
import { SAMPLES } from './samples.js';
import { startTimer } from './timers.js';
import * as K from './kitchen.js';
const $ = id => document.getElementById(id), main = $('main');
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('cb-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('cb-' + k, JSON.stringify(v)); } catch { /* not remembered */ } } };
const go = p => { if (location.hash === p) render(); else location.hash = p; };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const day = s => new Date(s + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const logs = id => state.entries.filter(e => e.recipe_id === id).sort((a, b) => (b.cooked_on || b.created_at).localeCompare(a.cooked_on || a.created_at));
const lastCooked = id => logs(id).filter(e => e.cooked_on).map(e => e.cooked_on).sort().at(-1) || '';
const rating = id => { const x = logs(id).filter(e => e.rating); return x.length ? x.reduce((a, e) => a + e.rating, 0) / x.length : 0; };
const guard = fn => async e => { e?.preventDefault?.(); const b = e?.submitter || e?.currentTarget; if (b?.disabled) return; if (b && 'disabled' in b) b.disabled = true; try { await fn(e); } catch (x) { toast(x.message || 'Something went wrong. Please try again.'); } finally { if (b && 'disabled' in b) b.disabled = false; } };
const picture = (r, cls = 'pic') => {
  const blank = () => svg(art(r), cls); if (!/^(https?:|data:image\/)/.test(r.image_url || '')) return blank();
  const box = h('div', { class: cls }), img = h('img', { alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onerror: () => box.replaceWith(blank()) }); img.src = r.image_url; box.append(img); return box;
};
const heart = r => canEdit() && h('button', { class: 'heart', 'aria-pressed': String(state.favorites.has(r.id)), 'aria-label': `Favorite ${r.title}`, onclick: guard(async e => { const b = e.currentTarget, on = !state.favorites.has(r.id); await store.favorite(r.id, on); b.setAttribute('aria-pressed', on); }) }, svg('<svg viewBox="0 0 24 24"><path d="M12 21C5 15 2 11.500 2 7.800A5 5 0 0 1 12 6a5 5 0 0 1 10 1.800C22 11.500 19 15 12 21z"/></svg>', 'ico'));

function chrome() {
  $('top').replaceChildren(h('div', { class: 'wrap bar-top' }, h('a', { href: '#/', class: 'brand' }, SITE_NAME), h('nav', { 'aria-label': 'Main' },
    canEdit() && h('a', { href: '#/new', class: 'btn' }, 'Add a recipe'), live && (state.user ? h('a', { href: '#/people' }, state.me ? 'People' : 'Account') : h('a', { href: '#/signin' }, 'Sign in')))));
  $('foot').replaceChildren(h('div', { class: 'wrap' }, h('b', {}, SITE_NAME), h('span', {}, live ? TAGLINE : 'Preview with sample recipes. Changes are saved only in this browser.'), h('a', { href: 'privacy.html' }, 'Privacy')));
}

/* ---------- browse ---------- */
const F = { q: '', tags: new Set(), quick: false, fav: false, sort: 'new' };
function home() {
  document.title = SITE_NAME;
  const grid = h('div', { class: 'grid' }), count = h('p', { class: 'count', role: 'status' }), tagBox = h('div', { class: 'chips' });
  const counts = {}; state.recipes.forEach(r => r.tags.forEach(t => counts[t] = (counts[t] || 0) + 1));
  for (const t of F.tags) if (!counts[t]) F.tags.delete(t);
  const chip = (label, on, fn) => { const b = h('button', { class: 'chip', 'aria-pressed': String(on), onclick: () => { b.setAttribute('aria-pressed', fn()); draw(); } }, label); return b; };
  const toggle = t => { F.tags.has(t) ? F.tags.delete(t) : F.tags.add(t); return F.tags.has(t); };
  function draw() {
    const q = F.q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = state.recipes.filter(r => { const hay = [r.title, r.description, ...r.tags, ...r.ingredients].join(' ').toLowerCase(); return q.every(w => hay.includes(w)) && [...F.tags].every(t => r.tags.includes(t)) && (!F.quick || r.minutes && r.minutes <= 30) && (!F.fav || state.favorites.has(r.id)); });
    const by = { new: (a, b) => b.created_at.localeCompare(a.created_at), az: (a, b) => a.title.localeCompare(b.title), quick: (a, b) => (a.minutes || 1e9) - (b.minutes || 1e9), top: (a, b) => rating(b.id) - rating(a.id), stale: (a, b) => lastCooked(a.id).localeCompare(lastCooked(b.id)) };
    list.sort(by[F.sort]); count.textContent = `${list.length} ${list.length === 1 ? 'recipe' : 'recipes'}`;
    grid.replaceChildren(...list.map(r => { const s = rating(r.id), c = lastCooked(r.id); return h('article', { class: 'card' }, h('a', { href: `#/r/${r.slug}` }, picture(r), h('h2', {}, r.title), h('p', {}, [K.duration(r.minutes), K.yieldText(r).replace(/^./, c => c.toLowerCase()), s && `★ ${s.toFixed(1)}`].filter(Boolean).join(' · ')), c && h('p', { class: 'last' }, `Last made ${day(c)}`)), heart(r)); }));
    if (!list.length) grid.append(h('div', { class: 'empty' }, h('h2', {}, state.recipes.length ? 'Nothing matches that yet' : 'The first page is blank'), state.recipes.length ? h('button', { class: 'btn', onclick: () => { F.q = ''; F.tags.clear(); F.quick = F.fav = false; home(); } }, 'Clear filters') : canEdit() ? h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/new' }, 'Add a recipe'), h('button', { class: 'line', onclick: guard(async () => { for (const s of SAMPLES) await store.saveRecipe(s); render(); }) }, 'Start with 8 sample recipes')) : h('p', {}, 'Recipes will appear here once they’re added.')));
  }
  const tags = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  const chips = tags.map((t, i) => { const c = chip(t, F.tags.has(t), () => toggle(t)); if (i > 9 && !F.tags.has(t)) c.hidden = true; return c; });
  tagBox.append(chip('Under 30 min', F.quick, () => F.quick = !F.quick), canEdit() ? chip('Favorites', F.fav, () => F.fav = !F.fav) : '', ...chips);
  if (chips.some(c => c.hidden)) { const more = h('button', { class: 'chip more', onclick: () => { chips.forEach(c => c.hidden = false); more.remove(); } }, 'All tags'); tagBox.append(more); }
  main.replaceChildren(h('section', { class: 'hero' }, h('div', { class: 'wrap' }, h('h1', {}, TAGLINE), h('label', { class: 'search' }, h('span', { class: 'sr' }, 'Search recipes'), h('input', { id: 'q', type: 'search', placeholder: 'Search a dish, ingredient or tag', value: F.q, oninput: e => { F.q = e.target.value; draw(); } })), tagBox)),
    h('section', { class: 'wrap shelf' }, h('div', { class: 'row between' }, count, h('label', { class: 'sort' }, 'Sort by ', h('select', { id: 'sort', onchange: e => { F.sort = e.target.value; draw(); } }, [['new', 'Newest'], ['az', 'A to Z'], ['quick', 'Quickest'], ...(canEdit() ? [['top', 'Best rated'], ['stale', 'Not made lately']] : [])].map(([v, l]) => h('option', { value: v, selected: F.sort === v }, l))))), grid)); draw();
}

/* ---------- recipe ---------- */
const settings = r => mem.get('r-' + r.id, { scale: 1, ticks: [], step: 0 });
const units = () => mem.get('units', 'written');
const parsed = r => r.ingredients.map(K.parseIngredient);
const line = (i, s) => { const a = K.amount(i, s, units()); return [a && h('b', {}, a), a && ' ', i.name]; };
const lineText = (i, s) => `${K.amount(i, s, units())} ${i.name}`.trim();
function stepText(r, n, scale) {
  const text = K.convertStep(r.steps[n], scale, units()), ings = parsed(r), out = []; let at = 0;
  const amounts = K.stepAmounts(r.steps, n, text, ings, scale, units()).map(a => ({ index: a.at, much: a.text }));
  for (const t of [...K.findTimes(text), ...amounts].sort((a, b) => a.index - b.index)) {
    if (t.much) { out.push(text.slice(at, t.index), ' ', h('span', { class: 'much' }, `(${t.much.length < 18 ? t.much.replaceAll(' ', '\u00a0') : t.much})`)); at = t.index; continue; }
    const name = K.timerName(text, t, ings, r.title, n + 1);
    out.push(text.slice(at, t.index), h('button', { class: 'time-btn', 'aria-label': `Start timer: ${name}, ${t.text}`, title: `Start “${name}”`, onclick: () => { startTimer(name, t.seconds, r.slug); if (t.max || !document.body.classList.contains('cooking')) toast(`${name}: ${K.clock(t.seconds)}${t.max ? '. Check it then; it may need longer.' : ''}`); } }, t.text)); at = t.index + t.text.length;
  }
  out.push(text.slice(at)); return out;
}
const seg = (label, opts, val, fn) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, h('span', {}, label), opts.map(([v, l]) => h('button', { 'aria-pressed': String(v === val), onclick: () => fn(v) }, l)));
function recipe(r) {
  document.title = `${r.title} · ${SITE_NAME}`;
  const s = settings(r), save = () => mem.set('r-' + r.id, s), again = () => { const y = scrollY; save(); recipe(r); scrollTo(0, y); };
  const ings = parsed(r), src = K.safeUrl(r.source_url), tips = logs(r.id).filter(e => e.next_time && e.note);
  const custom = h('input', { id: 'scale', type: 'number', min: .1, max: 50, step: 'any', placeholder: 'Other', 'aria-label': 'Other amount, times', value: [.5, 1, 2, 3].includes(s.scale) ? '' : s.scale, onchange: e => { const v = +e.target.value; s.scale = v > 0 && v <= 50 ? v : 1; again(); } });
  const ingList = h('ul', { class: 'ings' }, ings.map((i, n) => i.heading ? h('li', { class: 'sub' }, h('h3', {}, i.heading)) : h('li', {}, h('label', {}, h('input', { type: 'checkbox', checked: s.ticks.includes(n), onchange: e => { s.ticks = e.target.checked ? [...s.ticks, n] : s.ticks.filter(x => x !== n); save(); } }), h('span', {}, line(i, s.scale))))));
  main.replaceChildren(h('article', { class: 'recipe' },
    h('section', { class: 'title-band' }, h('div', { class: 'wrap duo' }, h('div', { class: 'intro' }, h('a', { href: '#/', class: 'back' }, '← All recipes'), h('h1', {}, r.title), r.description && h('p', { class: 'lede' }, r.description),
      h('p', { class: 'facts' }, [K.duration(r.minutes), K.yieldText(r, s.scale), rating(r.id) && `★ ${rating(r.id).toFixed(1)}`, lastCooked(r.id) && `Last made ${day(lastCooked(r.id))}`].filter(Boolean).join(' · ')),
      h('div', { class: 'row' }, r.steps.length > 0 && h('a', { class: 'btn big', href: `#/cook/${r.slug}` }, s.step ? `Keep cooking, step ${Math.min(s.step + 1, r.steps.length)}` : 'Start cooking'), heart(r), canEdit() && h('a', { href: `#/edit/${r.slug}`, class: 'line' }, 'Edit'), h('button', { class: 'line', onclick: () => print() }, 'Print'))), picture(r, 'pic hero-pic'))),
    tips.length > 0 && h('section', { class: 'tips' }, h('div', { class: 'wrap' }, h('h2', {}, 'Next time'), h('ul', {}, tips.map(t => h('li', {}, t.note))))),
    h('div', { class: 'wrap cols' }, h('section', { class: 'left' }, h('h2', {}, 'Ingredients'),
      seg('Amount', [[.5, '½×'], [1, '1×'], [2, '2×'], [3, '3×']], s.scale, v => { s.scale = v; again(); }), h('div', { class: 'seg other' }, custom, h('span', {}, 'times the recipe')),
      seg('Units', [['written', 'As written'], ['metric', 'Metric'], ['us', 'US']], units(), v => { mem.set('units', v); again(); }), ingList,
      h('div', { class: 'row' }, h('button', { class: 'line', onclick: guard(async () => { await navigator.clipboard.writeText(ings.filter((i, n) => !i.heading && !s.ticks.includes(n)).map(i => lineText(i, s.scale)).join('\n')); toast('Copied what you still need.'); }) }, 'Copy what’s unticked'), h('button', { class: 'line', onclick: () => { s.ticks = []; again(); } }, 'Untick all'))),
    h('section', {}, h('h2', {}, 'Method'), h('ol', { class: 'steps' }, r.steps.map((_, n) => h('li', {}, h('p', {}, stepText(r, n, s.scale))))), src && h('p', { class: 'src' }, 'From ', h('a', { href: src, target: '_blank', rel: 'noopener noreferrer' }, new URL(src).hostname.replace(/^www\./, ''))), r.tags.length > 0 && h('div', { class: 'chips' }, r.tags.map(t => h('a', { class: 'chip', href: '#/', onclick: () => { F.q = ''; F.quick = F.fav = false; F.tags = new Set([t]); } }, t))))),
    canEdit() && history(r)));
}
function logForm(r, done) {
  let stars = 0; const sb = h('div', { class: 'stars', role: 'group', 'aria-label': 'Rating' }, [1, 2, 3, 4, 5].map(n => h('button', { type: 'button', 'aria-label': `${n} star${n > 1 ? 's' : ''}`, 'aria-pressed': 'false', onclick: () => { stars = stars === n ? 0 : n; [...sb.children].forEach((b, i) => { b.setAttribute('aria-pressed', i + 1 === stars); b.classList.toggle('on', i < stars); }); } }, '★')));
  const made = h('input', { type: 'checkbox', id: 'made', checked: true, onchange: () => { date.disabled = !made.checked; sb.hidden = !made.checked; } }), date = h('input', { type: 'date', id: 'made-on', value: today(), max: today(), 'aria-label': 'Date made' });
  const note = h('textarea', { id: 'note', rows: 3, maxLength: 4000, placeholder: 'Used half the salt. Needed 5 more minutes.' }), next = h('input', { type: 'checkbox', id: 'next' });
  return h('form', { class: 'log', onsubmit: guard(async () => { if (!made.checked && !note.value.trim()) throw new Error('Write a note, or tick “I made this”.'); if (next.checked && !note.value.trim()) throw new Error('Write the note you want to see next time.'); await store.saveEntry({ recipe_id: r.id, cooked_on: made.checked ? date.value || today() : null, rating: made.checked && stars || null, note: note.value.trim(), next_time: next.checked }); toast('Saved to the history.'); done(); }) },
    h('div', { class: 'row' }, h('label', { class: 'check' }, made, 'I made this on'), date, sb), h('label', { for: 'note', htmlFor: 'note' }, 'Notes'), note, h('label', { class: 'check' }, next, 'Remind me next time I cook it'), h('button', { class: 'btn', type: 'submit' }, 'Save'));
}
function history(r) {
  const who = id => state.members.find(m => m.user_id === id)?.name || 'A past member';
  return h('section', { class: 'history' }, h('div', { class: 'wrap cols' }, h('div', { class: 'left' }, h('h2', {}, 'Notes and history'), logForm(r, () => recipe(r))),
    h('ul', { class: 'entries' }, logs(r.id).length ? logs(r.id).map(e => h('li', {}, h('div', { class: 'row between' }, h('b', {}, e.cooked_on ? `Made ${day(e.cooked_on)}` : 'Note'), h('span', {}, e.rating ? '★'.repeat(e.rating) : '')), e.note && h('p', {}, e.note), h('div', { class: 'row between small-text' }, h('span', {}, `${who(e.author)}${e.next_time ? ' · shown next time' : ''}`), e.author === state.user.id && h('div', { class: 'row' }, e.note && h('button', { class: 'quiet', onclick: guard(async () => { await store.saveEntry({ ...e, next_time: !e.next_time }); recipe(r); }) }, e.next_time ? 'Stop reminding' : 'Remind me'), h('button', { class: 'quiet', onclick: guard(async () => { if (confirm('Delete this entry?')) { await store.deleteEntry(e.id); recipe(r); } }) }, 'Delete')))))
      : h('li', { class: 'none' }, 'Nothing here yet. Save your first cook and it will show up on the recipe card.'))));
}

/* ---------- cook mode ---------- */
let lock = null; const awake = async on => { try { if (on) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { /* unsupported */ } };
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.body.classList.contains('cooking')) awake(true); });
let cookKeys = null, swipe = null;
function cook(r) {
  document.title = `Cooking ${r.title} · ${SITE_NAME}`; document.body.classList.add('cooking'); awake(true);
  const s = settings(r), ings = parsed(r), n = r.steps.length, tips = logs(r.id).filter(e => e.next_time && e.note);
  s.step = Math.min(s.step, n); let size = mem.get('size', 1);
  const move = d => { s.step = Math.max(0, Math.min(n, s.step + d)); mem.set('r-' + r.id, s); draw(); };
  const leave = () => go(`#/r/${r.slug}`);
  cookKeys = e => { if (e.target.closest('input,textarea,select')) return; if (e.key === 'ArrowRight') move(1); else if (e.key === 'ArrowLeft') move(-1); else if (e.key === 'Escape') leave(); };
  function draw() {
    const end = s.step === n, use = end ? [] : K.stepIngredients(r.steps[s.step], ings);
    main.replaceChildren(h('div', { class: 'cook', style: `--size:${size}` },
      h('div', { class: 'cook-top' }, h('button', { class: 'line', onclick: leave }, 'Close'), h('b', {}, r.title), h('div', { class: 'row' }, h('button', { class: 'line', 'aria-label': 'Smaller text', onclick: () => { size = Math.max(.7, size - .15); mem.set('size', size); draw(); } }, 'A−'), h('button', { class: 'line', 'aria-label': 'Bigger text', onclick: () => { size = Math.min(1.6, size + .15); mem.set('size', size); draw(); } }, 'A+'))),
      h('div', { class: 'progress', 'aria-hidden': 'true' }, r.steps.map((_, i) => h('i', { class: i < s.step ? 'past' : i === s.step ? 'now' : '' }))),
      end ? h('div', { class: 'finish' }, h('h1', { tabIndex: -1 }, 'Dinner’s ready'), canEdit() ? [h('p', {}, 'How did it turn out?'), logForm(r, () => { s.step = 0; s.ticks = []; mem.set('r-' + r.id, s); leave(); })] : h('button', { class: 'btn', onclick: () => { s.step = 0; s.ticks = []; mem.set('r-' + r.id, s); leave(); } }, 'Finish'))
      : h('div', { class: 'cook-body', ontouchstart: e => swipe = [e.touches[0].clientX, e.touches[0].clientY], ontouchend: e => { if (!swipe) return; const x = e.changedTouches[0].clientX - swipe[0], y = e.changedTouches[0].clientY - swipe[1]; swipe = null; if (Math.abs(x) > 70 && Math.abs(x) > Math.abs(y) * 2) move(x < 0 ? 1 : -1); } },
        h('div', { class: 'now-step' }, h('h1', { tabIndex: -1 }, `Step ${s.step + 1} of ${n}`), s.step === 0 && tips.map(t => h('p', { class: 'tip' }, h('b', {}, 'You said: '), t.note)), h('p', { class: 'big-step' }, stepText(r, s.step, s.scale))),
        h('aside', { class: 'need' }, use.length > 0 && [h('h2', {}, 'For this step'), h('ul', {}, use.map(i => h('li', {}, line(i, s.scale))))], h('details', {}, h('summary', {}, 'All ingredients'), h('ul', {}, ings.map(i => i.heading ? h('li', { class: 'sub' }, i.heading) : h('li', {}, line(i, s.scale))))))),
      h('div', { class: 'cook-nav' }, h('button', { class: 'line', disabled: s.step === 0, onclick: () => move(-1) }, 'Back'), !end && h('button', { class: 'btn', onclick: () => move(1) }, s.step === n - 1 ? 'Finish' : 'Next step'))));
    main.querySelector('h1').focus({ preventScroll: true }); scrollTo(0, 0);
  }
  draw();
}
addEventListener('keydown', e => cookKeys?.(e));

/* ---------- add and edit ---------- */
function add() {
  document.title = `Add a recipe · ${SITE_NAME}`;
  const url = h('input', { id: 'url', type: 'url', placeholder: 'https://', required: true }), text = h('textarea', { id: 'paste', rows: 9, required: true, placeholder: 'Title\n\nIngredients\n300 g flour\n\nMethod\nMix everything together.' });
  main.replaceChildren(h('div', { class: 'wrap page' }, h('h1', {}, 'Add a recipe'), h('p', {}, 'You’ll get to check everything before it’s saved.'), h('div', { class: 'ways' },
    h('form', { onsubmit: guard(async () => { const r = await store.importLink(url.value); edit(r); }) }, h('h2', {}, 'From a link'), h('label', { htmlFor: 'url' }, 'Recipe page address'), url, h('button', { class: 'btn', type: 'submit' }, 'Get the recipe')),
    h('form', { onsubmit: e => { e.preventDefault(); edit(K.parsePasted(text.value)); } }, h('h2', {}, 'From text'), h('label', { htmlFor: 'paste' }, 'Paste the whole recipe'), text, h('button', { class: 'btn', type: 'submit' }, 'Sort it out')),
    h('div', {}, h('h2', {}, 'From scratch'), h('p', {}, 'Type it in yourself, photo and all.'), h('button', { class: 'btn', onclick: () => edit({}) }, 'Start a blank one')))));
}
function edit(r) {
  r = { title: '', description: '', tags: [], servings: null, makes: '', minutes: null, image_url: '', source_url: '', ingredients: [], steps: [], ...r };
  document.title = `${r.id ? 'Edit ' + r.title : 'New recipe'} · ${SITE_NAME}`; let image = r.image_url, file = null, preview = null;
  const inp = (id, label, props, hint) => { const e = h(props.rows ? 'textarea' : 'input', { id, ...props }); return [h('label', { htmlFor: id }, label, hint && h('small', {}, hint)), e]; };
  const pic = h('div', { class: 'photo-pick' }), showPic = () => pic.replaceChildren(picture({ ...r, image_url: '', slug: r.slug || 'new' }), ''), show = () => { showPic(); const src = preview || image; if (src) { const i = h('img', { alt: 'Recipe photo' }); i.src = src; i.onerror = showPic; pic.replaceChildren(h('div', { class: 'pic' }, i)); } }; show();
  const much = h('input', { id: 'f-serves', maxLength: 60, 'aria-label': 'How many', value: r.makes || r.servings || '' }), kind = h('select', { id: 'f-yield', 'aria-label': 'Serves or makes', onchange: () => hint() }, h('option', { value: 'serves' }, 'Serves'), h('option', { value: 'makes' }, 'Makes'));
  const hint = () => { much.placeholder = kind.value === 'makes' ? '2 dozen' : '4'; }; kind.value = r.makes ? 'makes' : 'serves'; hint();
  const yields = [h('label', { htmlFor: 'f-serves' }, 'How much it makes', h('small', {}, 'Serves 4, or makes 2 dozen')), h('div', { class: 'yield' }, kind, much)];
  const val = id => $(id).value.trim(), lines = id => val(id).split('\n').map(x => x.trim()).filter(Boolean);
  main.replaceChildren(h('form', { class: 'wrap page editor', onsubmit: guard(async () => {
    const source = val('f-src'); if (source && !K.safeUrl(source)) throw new Error('The source needs to be a full web address.');
    const made = val('f-serves'), amountMade = { servings: null, makes: '' };
    if (made && ($('f-yield').value === 'makes' || K.isMakes(made))) amountMade.makes = made.replace(/^makes\s+/i, '').slice(0, 60);
    else if (made && !(amountMade.servings = K.toNumber(made) || null)) { $('f-serves').focus(); throw new Error('“Serves” needs a number. Choose “Makes” for something like 2 dozen.'); }
    if (file) { image = await store.upload(file); file = null; }
    const saved = await store.saveRecipe({ ...r, title: val('f-title'), description: val('f-desc'), tags: [...new Set(val('f-tags').split(',').map(t => t.trim()).filter(Boolean).map(t => t[0].toUpperCase() + t.slice(1)))], ...amountMade, minutes: Math.round(+val('f-min')) || null, image_url: image || '', source_url: source, ingredients: lines('f-ing'), steps: lines('f-steps') });
    toast('Recipe saved.'); go(`#/r/${saved.slug}`); }) },
    h('h1', {}, r.id ? 'Edit recipe' : 'New recipe'), h('div', { class: 'cols' }, h('div', { class: 'left' }, pic, h('label', { class: 'line file' }, 'Choose a photo', h('input', { id: 'f-photo', type: 'file', accept: 'image/*', onchange: e => { if (!e.target.files[0]) return; file = e.target.files[0]; if (preview) URL.revokeObjectURL(preview); preview = URL.createObjectURL(file); show(); } })), h('button', { type: 'button', class: 'quiet', onclick: () => { image = ''; file = null; preview = null; $('f-photo').value = ''; show(); } }, 'Use an illustration instead'),
      yields, inp('f-min', 'Total minutes', { type: 'number', min: 1, value: r.minutes ?? '' }), inp('f-tags', 'Tags', { value: r.tags.join(', ') }, 'Separate with commas'), inp('f-src', 'Source link', { type: 'url', value: r.source_url })),
    h('div', {}, inp('f-title', 'Title', { required: true, maxLength: 200, value: r.title }), inp('f-desc', 'Short description', { rows: 2, maxLength: 2000, value: r.description }), inp('f-ing', 'Ingredients', { rows: 12, value: r.ingredients.join('\n') }, 'One per line. Start a line with # for a heading, like # For the sauce'), inp('f-steps', 'Method', { rows: 14, value: r.steps.join('\n') }, 'One step per line. Times like “20 minutes” become named timers'))),
    h('div', { class: 'row save' }, h('button', { class: 'btn big', type: 'submit' }, 'Save recipe'), h('a', { class: 'line', href: r.slug ? `#/r/${r.slug}` : '#/' }, 'Cancel'), r.id && (isOwner() || r.created_by === state.user?.id) && h('button', { type: 'button', class: 'quiet danger', onclick: guard(async () => { if (!confirm(`Delete “${r.title}” and its notes for everyone? This can’t be undone.`)) return; await store.deleteRecipe(r.id); toast('Recipe deleted.'); go('#/'); }) }, 'Delete recipe')))); scrollTo(0, 0);
}

/* ---------- people ---------- */
const page = (t, ...kids) => { document.title = `${t} · ${SITE_NAME}`; main.replaceChildren(h('div', { class: 'wrap page narrow' }, h('h1', {}, t), ...kids)); };
const field = (id, label, props) => [h('label', { htmlFor: id }, label), h('input', { id, required: true, ...props })];
async function reload(to) { await store.load(); chrome(); go(to); }
const googleButton = () => state.methods.google && h('button', { class: 'line', onclick: guard(() => store.google()) }, 'Continue with Google');
function signIn() {
  const { email } = state.methods;
  page('Sign in', googleButton(), email && h('form', { onsubmit: guard(async () => { await store.signIn($('email').value, $('pw').value); const j = mem.get('invite'); await reload(j ? `#/join/${j}` : '#/'); }) }, field('email', 'Email', { type: 'email', autocomplete: 'username' }), field('pw', 'Password', { type: 'password', autocomplete: 'current-password' }), h('button', { class: 'btn', type: 'submit' }, 'Sign in')),
    email && h('button', { class: 'quiet', onclick: guard(async () => { if (!$('email').value) throw new Error('Type your email first.'); await store.forgot($('email').value); toast('If that account exists, a reset link is on its way.'); }) }, 'Forgot password'), h('p', {}, 'New here? You need an invite link from the cookbook’s owner.'));
}
function join(token) {
  mem.set('invite', token);
  if (state.me) { mem.set('invite', null); return page('You’re already in', h('a', { class: 'btn', href: '#/' }, 'Open the cookbook')); }
  const finish = async () => { await store.redeem(token, $('name').value); mem.set('invite', null); await reload('#/'); toast('Welcome to the cookbook.'); };
  const { google, email } = state.methods, known = state.user?.user_metadata?.full_name || '';
  page('Join the cookbook', h('p', {}, 'You’ll be able to add recipes, keep notes and track what you’ve cooked.'), !state.user && googleButton(), !state.user && google && email && h('p', {}, 'Or join with an email and password:'), (state.user || email) && h('form', { onsubmit: guard(async () => {
    if (!state.user) { const session = await store.signUp($('email').value, $('pw').value); if (!session) { page('Check your email', h('p', {}, 'Open the link we sent, sign in, and you’ll come straight back to this invite.')); return; } state.user = session.user; }
    await finish(); }) }, field('name', 'Your name', { maxLength: 60, autocomplete: 'given-name', value: known.slice(0, 60) }), !state.user && [field('email', 'Email', { type: 'email', autocomplete: 'username' }), field('pw', 'Choose a password', { type: 'password', minLength: 8, autocomplete: 'new-password' })], h('button', { class: 'btn', type: 'submit' }, 'Join')), !state.user && h('p', {}, 'Already have an account? ', h('a', { href: '#/signin' }, 'Sign in')));
}
function people() {
  const out = h('div', {});
  page(state.me ? 'People' : 'Account', !state.me && h('p', {}, 'You’re signed in, but not a member yet. Open an invite link to join.'), h('ul', { class: 'people' }, state.members.map(m => h('li', { class: 'row between' }, h('span', {}, h('b', {}, m.name), m.role === 'owner' ? ' · owner' : ''), isOwner() && m.user_id !== state.user.id && h('button', { class: 'quiet danger', onclick: guard(async () => { if (confirm(`Remove ${m.name}? Their recipes stay.`)) { await store.removeMember(m.user_id); people(); } }) }, 'Remove')))),
    isOwner() && h('button', { class: 'btn', onclick: guard(async () => { const link = await store.invite(); out.replaceChildren(h('label', { htmlFor: 'invite' }, 'Send this to one person. It works once, for 14 days.'), h('input', { id: 'invite', readOnly: true, value: link, onfocus: e => e.target.select() }), h('button', { class: 'line', onclick: guard(async () => { await navigator.clipboard.writeText(link); toast('Invite copied.'); }) }, 'Copy link')); }) }, 'Invite someone'), out, h('button', { class: 'quiet', onclick: guard(async () => { await store.signOut(); await reload('#/'); }) }, 'Sign out'));
}
const newPassword = () => page('Choose a new password', h('form', { onsubmit: guard(async () => { await store.setPassword($('pw').value); toast('Password changed.'); await reload('#/'); }) }, field('pw', 'New password', { type: 'password', minLength: 8, autocomplete: 'new-password' }), h('button', { class: 'btn', type: 'submit' }, 'Save password')));

/* ---------- routes ---------- */
let last = null, recovering = false;
function render() {
  if (location.hash === '#main') { window.history.replaceState(null, '', last || '#/'); main.focus(); return; }
  const [, a = '', b = ''] = location.hash.split('/'), r = state.recipes.find(x => x.slug === b);
  document.body.classList.remove('cooking'); cookKeys = null; if (a !== 'cook') awake(false);
  if (recovering) return newPassword();
  const missing = () => page('Page not found', h('p', {}, 'That recipe may have been renamed or removed.'), h('a', { class: 'btn', href: '#/' }, 'All recipes'));
  if (a === 'r') r ? recipe(r) : missing(); else if (a === 'cook') r?.steps.length ? cook(r) : missing();
  else if (['new', 'edit', 'people'].includes(a) && !(a === 'people' ? state.user && live : canEdit())) live ? signIn() : home();
  else if (a === 'new') add(); else if (a === 'edit') r ? edit(r) : missing(); else if (a === 'people') people();
  else if (a === 'signin' && live) signIn(); else if (a === 'join' && live) join(b); else home();
  if (last !== null && last !== location.hash) { scrollTo(0, 0); if (a !== 'cook') main.focus({ preventScroll: true }); } last = location.hash;
}
store.db?.auth.onAuthStateChange(e => { if (e === 'PASSWORD_RECOVERY') { recovering = true; newPassword(); } if (e === 'USER_UPDATED') recovering = false; });
try { sessionStorage.removeItem('retried'); } catch { /* storage off */ }
// Google sends people back to the home page: report a failed sign-in, or carry on with their invite.
function returned() {
  const failed = /[?#&]error(_code|_description)?=/.test(location.search + location.hash), invite = mem.get('invite');
  if (failed) window.history.replaceState(null, '', location.pathname + (invite ? `#/join/${invite}` : '#/signin'));
  else if (state.user && !state.me && invite && !location.hash.slice(1)) window.history.replaceState(null, '', `#/join/${invite}`);
  return failed;
}
try { await store.load(); const failed = live && returned(); chrome(); render(); if (failed) toast('Sign-in didn’t finish. Please try again.'); } catch (e) { chrome(); page('The cookbook won’t open', h('p', {}, 'Check your connection and try again.'), h('button', { class: 'btn', onclick: () => location.reload() }, 'Try again')); console.error(e); }
addEventListener('hashchange', render);
