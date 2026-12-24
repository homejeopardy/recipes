// Pure recipe logic: quantities, units, step ingredients, timers. No DOM, so it can be tested.
const GLYPH = { '½':.5,'⅓':1/3,'⅔':2/3,'¼':.25,'¾':.75,'⅛':.125,'⅜':.375,'⅝':.625,'⅞':.875,'⅕':.2,'⅖':.4,'⅗':.6,'⅘':.8,'⅙':1/6,'⅚':5/6 };
const G = Object.keys(GLYPH).join('');
const NUM = `(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?\\s*[${G}]|\\d+(?:\\.\\d+)?|[${G}])`;
const RANGE = `(${NUM})(?:\\s*(?:-|–|—|to)\\s*(${NUM}))?`;

export function toNumber(s) {
  s = s.trim();
  const g = s.match(new RegExp(`^(\\d+(?:\\.\\d+)?)?\\s*([${G}])$`));
  if (g) return (g[1] ? +g[1] : 0) + GLYPH[g[2]];
  const f = s.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (f) return +(f[1] || 0) + (+f[3] ? f[2] / f[3] : 0);
  return +s;
}

// kind, size in ml or g, singular label, plural label
const U = [
  ['vol', 4.92892, 'tsp', 'tsp', 'teaspoons?|tsps?\\.?'],
  ['vol', 14.7868, 'tbsp', 'tbsp', 'tablespoons?|tbsps?\\.?|tbs\\.?'],
  ['vol', 236.588, 'cup', 'cups', 'cups?'],
  ['vol', 29.5735, 'fl oz', 'fl oz', 'fluid ounces?|fl\\.? oz\\.?'],
  ['vol', 473.176, 'pint', 'pints', 'pints?'],
  ['vol', 946.353, 'quart', 'quarts', 'quarts?|qts?\\.?'],
  ['vol', 1, 'ml', 'ml', 'millilit(?:er|re)s?|ml|mL'],
  ['vol', 1000, 'l', 'l', 'lit(?:er|re)s?|l|L'],
  ['wt', 1000, 'kg', 'kg', 'kilograms?|kilos?|kgs?'],
  ['wt', 453.592, 'lb', 'lb', 'pounds?|lbs?\\.?'],
  ['wt', 28.3495, 'oz', 'oz', 'ounces?|oz\\.?'],
  ['wt', 1, 'g', 'g', 'grams?|g'],
].map(([kind, size, one, many, re]) => ({ kind, size, one, many, re: new RegExp(`^(?:${re})$`, 'i') }));
const UNIT = 'teaspoons?|tsps?|tablespoons?|tbsps?|tbs|cups?|fluid ounces?|fl\\.? oz|pints?|quarts?|qts?|millilit(?:er|re)s?|ml|lit(?:er|re)s?|l|kilograms?|kilos?|kgs?|pounds?|lbs?|ounces?|oz|grams?|g';
const findUnit = s => U.find(u => u.re.test(s));
const unit = n => U.find(u => u.one === n);

export function formatNumber(n, metric) {
  if (metric) return String(n >= 100 ? Math.round(n / 5) * 5 : n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
  if (n > 20) return String(Math.round(n));
  const whole = Math.floor(n + 1e-9), rest = n - whole;
  const [glyph] = [['', 0], ['⅛', .125], ['¼', .25], ['⅓', 1/3], ['½', .5], ['⅔', 2/3], ['¾', .75], ['', 1]]
    .reduce((a, b) => Math.abs(b[1] - rest) < Math.abs(a[1] - rest) ? b : a);
  if (rest > .9375) return String(whole + 1);
  if (!whole && !glyph) return String(Math.max(.05, Math.round(n * 100) / 100));
  return (whole || '') + glyph;
}

function measure(lo, hi, u, scale, system) {
  lo *= scale; hi = hi == null ? null : hi * scale;
  let out = u;
  if (u) {
    const isMetric = ['ml', 'l', 'g', 'kg'].includes(u.one);
    const base = (hi ?? lo) * u.size;
    if (system === 'metric' && !(u.kind === 'vol' && base < 30 && !isMetric))
      out = u.kind === 'vol' ? unit(base >= 1000 ? 'l' : 'ml') : unit(base >= 1000 ? 'kg' : 'g');
    else if (system === 'us' && isMetric)
      out = u.kind === 'vol' ? unit(base < 14 ? 'tsp' : base < 58 ? 'tbsp' : 'cup') : unit(base >= 453 ? 'lb' : 'oz');
    else if (scale !== 1 && u.kind === 'vol' && !isMetric && ['tsp', 'tbsp', 'cup'].includes(u.one))
      out = unit(base < 14 ? 'tsp' : base < 58 ? 'tbsp' : 'cup');
    const k = u.size / out.size; lo *= k; if (hi != null) hi *= k;
  }
  const m = out && ['ml', 'l', 'g', 'kg'].includes(out.one);
  const f = n => out && ['l', 'kg'].includes(out.one) ? String(Math.round(n * 100) / 100) : formatNumber(n, m);
  const num = hi != null && f(hi) !== f(lo) ? `${f(lo)}–${f(hi)}` : f(hi ?? lo);
  return num + (out ? ' ' + ((hi ?? lo) > 1.01 ? out.many : out.one) : '');
}

export function parseIngredient(line) {
  line = line.trim();
  if (/^#/.test(line)) return { heading: line.replace(/^#+\s*/, '') };
  const m = line.match(new RegExp(`^${RANGE}\\s*(?:(${UNIT})\\b\\.?)?\\s*(?:of\\s+)?(.*)$`, 'i'));
  if (!m || !m[4]) return { name: line };
  return { lo: toNumber(m[1]), hi: m[2] ? toNumber(m[2]) : null, unit: m[3] ? findUnit(m[3]) : null, name: m[4] };
}
export const amount = (i, scale = 1, system = 'written') => i.lo == null ? '' : measure(i.lo, i.hi, i.unit, scale, system);

const TEMP = /(\d{2,3})(?:\s*(?:-|–|to)\s*(\d{2,3}))?\s*(?:°\s*|degrees\s+)([CF])\b/gi;
export function convertStep(text, scale = 1, system = 'written') {
  // A recipe that already gives both temperatures should not show the same one twice.
  if (system !== 'written') {
    const want = system === 'metric' ? 'C' : 'F';
    text = text.replace(/(\d{2,3})\s*°\s*([CF])\s*[(/]\s*(\d{2,3})\s*°\s*([CF])\s*\)?/gi, (all, a, u, b, v) =>
      u.toUpperCase() === v.toUpperCase() ? all : u.toUpperCase() === want ? `${a}°${want}` : `${b}°${want}`);
    text = text.replace(TEMP, (all, a, b, u) => {
      u = u.toUpperCase(); if (u === want) return all;
      const c = t => Math.round((want === 'C' ? (t - 32) * 5 / 9 : t * 9 / 5 + 32) / 5) * 5;
      return `${c(+a)}${b ? '–' + c(+b) : ''}°${want}`;
    });
  }
  if (scale === 1 && system === 'written') return text;
  return text.replace(new RegExp(`(?<![\\d/.°])${RANGE}\\s*(${UNIT})\\b(?!\\s*(?:pan|tin|dish|skillet|pot))`, 'gi'),
    (all, a, b, u) => measure(toNumber(a), b ? toNumber(b) : null, findUnit(u), scale, system));
}

const stem = w => w.toLowerCase().replace(/ies$/, 'y').replace(/(ch|sh|x|ss|o)es$/, '$1').replace(/([^s])s$/, '$1');
const words = s => (s.toLowerCase().match(/[a-zà-ÿ]+/g) || []).map(stem);
const NOISE = new Set('large small medium fresh freshly dried ground finely roughly thinly chopped sliced diced minced grated peeled unsalted salted extra virgin plain whole can tin jar clove bunch handful pinch piece stick sprig knob of and or a the to taste for more plus serving optional about cold warm hot lukewarm ripe skin on bone in boneles skinles x g oz ml all purpose kosher sea'.split(' ').map(stem));
export function ingredientKeys(name) {
  const core = name.replace(/\([^)]*\)/g, ' ').split(/,| - | or | for | plus | to serve/)[0];
  const w = words(core).filter(x => x.length > 2 && !NOISE.has(x));
  return { head: w.at(-1) || '', rest: w.slice(0, -1) };
}
export function stepIngredients(step, ingredients) {
  const text = new Set(words(step));
  const hits = ingredients.filter(i => !i.heading).map(i => {
    const k = ingredientKeys(i.name);
    const mods = k.rest.filter(w => text.has(w)).length;
    const head = k.head && text.has(k.head);
    return { i, head: k.head, rest: k.rest, hit: k.rest.filter(w => text.has(w)), strong: !!head, score: head ? 2 + mods : mods && !['oil','pepper','stock','powder','sugar','sauce','juice'].includes(k.head) ? 1 : 0 };
  }).filter(x => x.score);
  // "sesame oil" in the text should not also pull in olive oil.
  // Nor should "coconut oil" pull in coconut milk, or plain "salt" pull in flaky salt.
  return hits.filter(h => !hits.some(o => o !== h && (
    (o.head === h.head && (o.score > h.score || (!o.rest.length && h.rest.length && !h.hit.length))) ||
    (!h.strong && o.strong && h.hit.every(w => o.hit.includes(w)))))).map(h => h.i);
}

const TU = 'hours?|hrs?|h|minutes?|mins?|seconds?|secs?|days?';
const TIME = new RegExp(`(?<![\\d./])${RANGE}(?:\\s*|-)(${TU})\\b(?:\\s*(?:-|–|to)\\s*(${NUM})\\s*(${TU})\\b)?(?:\\s*(?:and\\s+)?(\\d+)\\s*(minutes?|mins?|seconds?|secs?)\\b)?`, 'gi');
const secs = u => /^h/i.test(u) ? 3600 : /^m/i.test(u) ? 60 : /^s/i.test(u) ? 1 : 86400;
export function findTimes(text) {
  return [...text.matchAll(TIME)].map(m => {
    const u = secs(m[3]), extra = m[6] ? m[6] * secs(m[7]) : 0;
    const lo = toNumber(m[1]) * u + extra;
    const hi = m[4] ? toNumber(m[4]) * secs(m[5]) : m[2] ? toNumber(m[2]) * u : null;
    return { index: m.index, text: m[0], seconds: Math.round(lo), max: hi && hi > lo ? Math.round(hi) : null };
  }).filter(t => t.seconds >= 5 && t.seconds <= 172800);
}

const VERBS = 'simmer|boil|bake|roast|fry|sauté|saute|sear|brown|toast|grill|broil|steam|poach|blanch|braise|stew|cook|rest|rise|proof|prove|chill|refrigerate|freeze|cool|marinate|soak|steep|infuse|knead|whisk|whip|beat|stir|mix|blend|reduce|caramelise|caramelize|melt|soften|warm|heat|reheat|microwave|char|sweat|stand|sit|drain|brine|set|dry|smoke|cure|ferment|parbake|parboil|crisp|bubble|thicken'.split('|');
const VERB = new RegExp(`\\b(${VERBS.join('|')})\\b(?!-)`, 'gi');
const PREP = /\b(?:add|pour|place|put|return|spread|arrange|tip|drop|cover|transfer|lay|combine|toss|flip|turn|shape|slide)\s+/gi;
const STOP = /\b(for|until|till|in|into|on|onto|with|over|at|to|and|then|or|while|from|under|by|about|another|around|uncovered|covered|gently|briefly|undisturbed|again|off|out|back|down|through|as|if|so|but|is|are|low|medium|high|overnight|together|well|slowly|occasionally|often|constantly|completely|slightly|quickly|every|once|minutes?|hours?|just)\b|[,.;:()\d½¼¾⅓⅔]/i;
const BLANK = /^(it|them|this|that|these|those|everything|everything else|all|both|mixture|each|side|sides|water|bowl|pan|pot|oven|lid|skillet|tray|dish|tin|plate|baking (?:sheet|tray)|sheet|rack|board|towel|damp towel|tea towel|damp tea towel|heat|foil|time|room|bit|further|more|aside|large bowl|large pot|large pan|kettle)?$/i;
const object = tail => {
  const cut = tail.search(STOP);
  const o = (cut < 0 ? tail : tail.slice(0, cut)).trim().replace(/^(?:(?:the|a|an|your|all|both|remaining|rest|of|some)\s+)+/i, '').trim().split(/\s+/).slice(0, 4).join(' ');
  return BLANK.test(o) ? '' : o;
};
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
export function timerName(text, time, ingredients = [], title = '', stepNo = 1) {
  // The sentence that holds the duration; "1.5" is not a sentence end.
  let start = 0; for (const m of text.slice(0, time.index).matchAll(/[.!?](?=\s)/g)) start = m.index + 1;
  const after = text.slice(time.index).search(/[.!?](?=\s|$)/);
  const sentence = text.slice(start, after < 0 ? undefined : time.index + after);
  const at = time.index - start;
  const verbs = [...sentence.matchAll(VERB)].filter(m => !/\b(?:the|a|an|to a|medium|high|low|room)\s+$/i.test(sentence.slice(0, m.index)));
  const before = verbs.filter(m => m.index < at);
  const v = before.at(-1) || verbs.find(m => m.index > at);
  let what = v ? object(sentence.slice(v.index + v[0].length)) : '';
  if (!what) {
    const earlier = [...before.slice(0, -1), ...[...sentence.slice(0, at).matchAll(PREP)]]
      .filter(m => !v || m.index < v.index).sort((a, b) => b.index - a.index);
    for (const e of earlier) if ((what = object(sentence.slice(e.index + e[0].length)))) break;
  }
  if (!what) {
    const hit = stepIngredients(sentence, ingredients)[0];
    if (hit) what = ingredientKeys(hit.name).head && hit.name.replace(/\([^)]*\)/g, '').split(',')[0].trim().split(/\s+/).slice(-2).join(' ').toLowerCase();
  }
  if (!v) return what ? cap(what) : `${title || 'Timer'}, step ${stepNo}`;
  return cap(`${v[0].toLowerCase()} ${what || title.toLowerCase()}`.trim());
}

export const clock = s => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
export const duration = m => !m ? '' : m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}` : `${Math.round(m / 144) / 10} days`;
export const slugify = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'recipe';
export const safeUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };

export function parsePasted(text) {
  const lines = text.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean);
  const r = { title: '', description: '', ingredients: [], steps: [], tags: [], servings: null, minutes: null };
  let mode = 'top';
  for (const l of lines) {
    const bare = l.replace(/^#+\s*/, '').replace(/[:*]/g, '').trim();
    if (/^ingredients( list)?$/i.test(bare)) { mode = 'ing'; continue; }
    if (/^(method|steps|directions|instructions|preparation|how to make( it)?)$/i.test(bare)) { mode = 'steps'; continue; }
    if (/^(notes?|nutrition|tips)$/i.test(bare)) { mode = 'skip'; continue; }
    const s = l.match(/^(?:serves|servings|makes|yield)\D{0,4}(\d+)/i); if (s) { r.servings = +s[1]; continue; }
    const t = mode === 'top' && l.match(/^(?:total |cook |prep )?time\s*:?\s*(.+)/i);
    if (t) { const f = findTimes(t[1])[0]; if (f && (!r.minutes || /^total/i.test(l))) r.minutes = Math.round(f.seconds / 60); continue; }
    if (mode === 'top') { if (!r.title) r.title = bare; else r.description += (r.description ? ' ' : '') + l; }
    if (mode === 'ing') r.ingredients.push(/:$/.test(l) ? '# ' + bare : l.replace(/^[-•*▢☐]\s*/, ''));
    if (mode === 'steps') { const c = l.replace(/^(?:step\s*)?\d+\s*[.):]\s*/i, '').replace(/^[-•*]\s+/, ''); if (c && !/^step\s*\d+$/i.test(c)) r.steps.push(c); }
  }
  return r;
}
