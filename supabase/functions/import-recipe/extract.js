// Reads schema.org Recipe data out of a page. Pure, so it runs in Deno and in the tests.
const ENT = { amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", nbsp:' ', frac12:'½', frac14:'¼', frac34:'¾', deg:'°', ndash:'–', mdash:'—', rsquo:'’', lsquo:'‘', eacute:'é' };
const point = n => n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
const decode = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (a, e) => e[0] === '#' ? point(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? a);
export const clean = s => decode(decode(String(s ?? '')).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const list = x => x == null ? [] : Array.isArray(x) ? x : [x];
const is = (x, t) => list(x?.['@type']).some(y => String(y).toLowerCase() === t);
export function minutes(iso) {
  const m = String(iso ?? '').match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:[\d.]+S)?)?$/i);
  return m ? (+(m[1] || 0) * 1440 + +(m[2] || 0) * 60 + +(m[3] || 0)) || null : null;
}
function find(x, depth = 0) {
  if (!x || typeof x !== 'object' || depth > 8) return null;
  if (is(x, 'recipe')) return x;
  for (const v of Array.isArray(x) ? x : [x['@graph'], x.mainEntity, x.mainEntityOfPage, x.itemListElement, x.item]) { const r = find(v, depth + 1); if (r) return r; }
  return null;
}
function steps(x) {
  return list(x).flatMap(s => {
    if (typeof s === 'string') return decode(s).split(/\n+|<\/(?:p|li)>|<br\s*\/?>/i).map(clean);
    if (s?.itemListElement) return steps(s.itemListElement);
    return [clean(s?.text || s?.name)];
  }).filter(Boolean);
}
export function extractRecipe(html, url) {
  let r = null;
  for (const m of html.matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    const raw = m[1].trim().replace(/^<!--|-->$/g, '');
    try { r = find(JSON.parse(raw)); } catch { try { r = find(JSON.parse(raw.replace(/[\u0000-\u001f]+/g, ' '))); } catch { /* next block */ } }
    if (r) break;
  }
  if (!r) return null;
  const img = list(r.image)[0], yields = list(r.recipeYield).map(y => clean(String(y)).replace(/^(?:makes|yields?)\s*:?\s*/i, ''));
  // "2 dozen" or "24 cookies" is what it makes, not how many people it serves.
  const makes = yields.find(y => y.length <= 60 && /^(?:about |around )?\d[\d\s./½¼¾⅓⅔–-]*(?:to \d+\s*)?(?!serv|people|person|portion|guest|adult)[a-z]/i.test(y)) || '', y = !makes && yields.join(' ').match(/\d+/);
  let image = ''; try { const u = new URL(typeof img === 'string' ? img : img?.url ?? '', url); if (/^https?:$/.test(u.protocol) && (typeof img === 'string' || img?.url)) image = u.href; } catch { /* no image */ }
  const tags = [...list(r.recipeCategory), ...list(r.recipeCuisine)].flatMap(t => String(t).split(',')).map(clean).filter(t => t && t.length < 25);
  return {
    title: clean(r.name).slice(0, 200), description: clean(r.description).slice(0, 600), image_url: image, source_url: url,
    servings: y ? +y[0] : null, makes, minutes: minutes(r.totalTime) ?? ((minutes(r.prepTime) || 0) + (minutes(r.cookTime) || 0) || null),
    tags: [...new Set(tags)].slice(0, 6), ingredients: list(r.recipeIngredient ?? r.ingredients).map(clean).filter(Boolean), steps: steps(r.recipeInstructions),
  };
}
export function privateIp(ip) {
  ip = ip.toLowerCase().replace(/^\[|\]$/g, '');
  if (ip.includes(':')) return !/^[23]/.test(ip) || /^(2001:0?:|2001:db8|2002:)/.test(ip); // only global unicast
  const p = ip.split('.').map(Number), [a, b] = p;
  if (p.length !== 4 || p.some(n => !(n >= 0 && n <= 255))) return true;
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19));
}
