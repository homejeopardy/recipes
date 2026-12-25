import test from 'node:test'; import assert from 'node:assert/strict';
import * as k from '../site/js/kitchen.js';
import { extractRecipe, privateIp, minutes } from '../supabase/functions/import-recipe/extract.js';
const eq = assert.equal, ing = (l, s, u) => { const i = k.parseIngredient(l); return `${k.amount(i, s, u)}|${i.name}`; };
const name = (t, ings = [], title = 'Bao Dough') => k.timerName(t, k.findTimes(t)[0], ings.map(k.parseIngredient), title);
test('amounts scale and convert', () => {
  eq(ing('300 g flour (or cake flour)', 2), '600 g|flour (or cake flour)');
  eq(ing('1 1/2 cups milk', 2), '3 cups|milk'); eq(ing('1½ tsp salt', .5), '¾ tsp|salt');
  eq(ing('1 tbsp oil', 4), '¼ cup|oil'); eq(ing('2-3 garlic cloves', 2), '4–6|garlic cloves');
  eq(ing('1 cup stock', 1, 'metric'), '235 ml|stock'); eq(ing('1 tsp salt', 1, 'metric'), '1 tsp|salt');
  eq(ing('500 g beef', 1, 'us'), '1⅛ lb|beef'); eq(ing('1 (14 oz) can tomatoes', 2), '2|(14 oz) can tomatoes');
  eq(ing('Salt, to taste', 2), '|Salt, to taste'); eq(ing('4 large eggs'), '4|large eggs'); eq(ing('1.5 kg potatoes'), '1.5 kg|potatoes');
});
test('steps scale quantities but not times or temperatures', () => {
  eq(k.convertStep('Mix 300 g flour, bake at 200°C for 20 minutes.', 2), 'Mix 600 g flour, bake at 200°C for 20 minutes.');
  eq(k.convertStep('Heat to 400°F.', 1, 'metric'), 'Heat to 205°C.');
  eq(k.convertStep('Heat to 425°F (220°C).', 1, 'metric'), 'Heat to 220°C.');
  eq(k.convertStep('Heat to 200°C / 400°F.', 1, 'us'), 'Heat to 400°F.');
});
test('times', () => {
  const t = k.findTimes('rise for 40 minutes to 1.5 hours'); eq(t.length, 1); eq(t[0].seconds, 2400); eq(t[0].max, 5400);
  eq(k.findTimes('cook 1.5 hours')[0].seconds, 5400); eq(k.findTimes('cook 1 hour 15 minutes')[0].seconds, 4500);
  eq(k.findTimes('8–10 min')[0].max, 600); eq(k.findTimes('1½ hours')[0].seconds, 5400); eq(k.findTimes('a 20-minute rest')[0].seconds, 1200); eq(k.findTimes('add 3 garlic cloves').length, 0);
});
test('timers name themselves', () => {
  eq(name('Simmer the tomato sauce for 20 minutes.'), 'Simmer tomato sauce');
  eq(name('Bake for 25 minutes until golden.'), 'Bake bao dough');
  eq(name('Cover the bowl with a damp tea towel and leave to rise until doubled (40 minutes to 1.5 hours).'), 'Rise bao dough');
  eq(name('Add the onions and cook for 8 minutes.'), 'Cook onions');
  eq(name('Bring to a boil. Reduce the heat and simmer for 15 minutes.', [], 'Dal'), 'Simmer dal');
  eq(name('Sear the chicken, then roast it for 35 minutes.'), 'Roast chicken');
  eq(name('Heat the oven to 200°C. Toast the walnuts for 6 minutes.'), 'Toast walnuts');
});
test('step ingredients', () => {
  const list = ['2 tbsp olive oil', '1 tsp sesame oil', '2 onions, diced', '400 g canned tomatoes', '1 tsp salt'].map(k.parseIngredient);
  const f = s => k.stepIngredients(s, list).map(i => i.name).join('|');
  eq(f('Warm the olive oil and soften the onion.'), 'olive oil|onions, diced'); eq(f('Add the tomatoes and salt.'), 'canned tomatoes|salt');
});
test('look-alike ingredients stay apart', () => {
  const f = (s, l) => k.stepIngredients(s, l.map(k.parseIngredient)).map(i => i.name).join('|');
  eq(f('Warm the coconut oil.', ['2 tbsp coconut oil', '400 ml coconut milk']), 'coconut oil');
  eq(f('Mix in the salt.', ['1 tsp salt', '1 tsp flaky salt']), 'salt');
  eq(name('Add everything else and simmer for 8 minutes.', [], 'Tomato soup'), 'Simmer tomato soup');
});
test('ingredients are found where a step names them', () => {
  const f = (s, l) => k.findIngredients(s, l.map(k.parseIngredient)).map(x => `${x.text}=${x.items.map(i => i.name).join('+')}`).join('|');
  const oils = ['2 tbsp olive oil', '1 tsp sesame oil', '300 g flour', '2 large eggs, beaten'];
  eq(f('Mix the flour and olive oil, then add the eggs.', oils), 'flour=flour|olive oil=olive oil|eggs=large eggs, beaten');
  eq(f('Stir the olive oil into the sesame oil.', oils), 'olive oil=olive oil|sesame oil=sesame oil');
  eq(f('Add the oil.', oils), 'oil=olive oil+sesame oil');
  eq(f('Pour in the flour mixture.', oils), ''); eq(f('Simmer the tomato sauce.', ['400 g tomatoes']), '');
  eq(f('Whisk the egg. Rest the egg.', oils), 'egg=large eggs, beaten|egg=large eggs, beaten');
  eq(f('Fry the bacon.', oils), ''); eq(f('Add the coconut milk.', ['400 ml coconut milk']), 'coconut milk=coconut milk');
  const step = 'Mix the flour.', hit = k.findIngredients(step, [k.parseIngredient('300 g flour')])[0]; eq(step.slice(hit.index, hit.index + hit.text.length), 'flour');
});
test('steps show amounts beside ingredients', () => {
  const f = (steps, l, n = 0, sc = 1, sys) => { const t = k.convertStep(steps[n], sc, sys); return k.stepAmounts(steps, n, t, l.map(k.parseIngredient), sc, sys).map(a => a.text).join('|'); };
  eq(f(['Mix the flour and eggs. Rest the flour.'], ['300 g flour', '2 large eggs, beaten']), '300 g|2');
  eq(f(['Mix the flour and eggs.'], ['300 g flour', '2 large eggs'], 0, 2), '600 g|4'); eq(f(['Mix the flour.'], ['1 cup flour'], 0, 1, 'metric'), '235 ml');
  eq(f(['Mix 300 g flour with 2 tbsp of the olive oil.'], ['300 g flour', '4 tbsp olive oil']), '');
  eq(f(['Add half the salt.', 'Add the remaining salt.'], ['2 tsp salt'], 1), '2 tsp in all'); eq(f(['Heat the oil.', 'Drizzle with oil.'], ['4 tbsp olive oil']), '4 tbsp in all');
  eq(f(['Add the garlic.'], ['4 garlic cloves, sliced']), '4 cloves'); eq(f(['Fry the chickpeas.'], ['1 (15 oz) can chickpeas']), '1 can, 15 oz'); eq(f(['Add the garlic.'], ['1 garlic bulb'], 0, 2), '2 bulbs'); eq(f(['Add the salt.'], ['2 pinches salt'], 0, .5), '1 pinch');
  eq(f(['Rub the chicken.'], ['8 chicken thighs, skin on']), '8 thighs'); eq(f(['Rest the chicken.'], ['8 chicken thighs']), '8 thighs'); eq(f(['Add a splash of water.'], ['700 ml water']), ''); eq(f(['Season with salt.'], ['Salt, to taste']), '');
  eq(f(['Rest for 20 minutes. Add the butter.'], ['50 g butter']), '50 g');
});
test('serves and makes', () => {
  const y = (makes, scale) => k.yieldText({ makes, servings: null }, scale);
  eq(y('2 dozen'), 'Makes 2 dozen'); eq(y('2 dozen', 2), 'Makes 4 dozen'); eq(y('1 dozen', .5), 'Makes ½ dozen'); eq(y('a dozen rolls', 3), 'Makes 3 dozen rolls');
  eq(y('1½ dozen', 2), 'Makes 3 dozen'); eq(y('2-3 dozen', 2), 'Makes 4–6 dozen'); eq(y('about 24 cookies', .5), 'Makes about 12 cookies'); eq(y('one 9 inch pie', 2), 'Makes one 9 inch pie × 2'); eq(y('16 XL or 20 medium cookies', 2), 'Makes 16 XL or 20 medium cookies × 2');
  eq(k.yieldText({ makes: '', servings: 4 }, 2), 'Serves 8'); eq(k.yieldText({ servings: null }), '');
  const p = l => { const r = k.parsePasted(`X\n${l}\nIngredients\n1 egg`); return `${r.servings}|${r.makes}`; };
  eq(p('Makes 2 dozen cookies'), 'null|2 dozen cookies'); eq(p('Yield: 24 rolls'), 'null|24 rolls'); eq(p('Serves 4'), '4|'); eq(p('Yield: 6 servings'), '6|'); eq(p('Makes 4'), '4|');
  const x = q => { const r = extractRecipe(`<script type="application/ld+json">${JSON.stringify({ '@type': 'Recipe', name: 'X', recipeYield: q })}</script>`, 'https://x.com'); return `${r.servings}|${r.makes}`; };
  eq(x('2 dozen'), 'null|2 dozen'); eq(x(['24', '24 cookies']), 'null|24 cookies'); eq(x(['4', '4 servings']), '4|'); eq(x('Serves 6'), '6|'); eq(x(8), '8|'); eq(x('4-6 people'), '4|');
});
test('pasted text', () => {
  const r = k.parsePasted('Toast\nServes 2\nTotal time: 5 minutes\nIngredients\n- 2 slices bread\nFor the top:\n1 tbsp butter\nMethod\n1. Toast it.\n2. Butter it.');
  eq(r.title, 'Toast'); eq(r.servings, 2); eq(r.minutes, 5); assert.deepEqual(r.ingredients, ['2 slices bread', '# For the top', '1 tbsp butter']); assert.deepEqual(r.steps, ['Toast it.', 'Butter it.']);
  assert.deepEqual(k.parsePasted('X\nSteps\n2 eggs go in now.').steps, ['2 eggs go in now.']);
});
test('page import and address guard', () => {
  const page = o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
  const r = extractRecipe(page({ '@graph': [{ '@type': 'WebPage' }, { '@type': ['Recipe'], name: 'Mac &amp; cheese', recipeYield: ['4', '4 servings'], prepTime: 'PT10M', cookTime: 'PT1H', image: [{ url: '/a.jpg' }], recipeIngredient: ['&frac12; cup milk'], recipeInstructions: [{ '@type': 'HowToSection', itemListElement: [{ text: '<b>Mix</b>' }, { text: 'Bake' }] }] }] }), 'https://x.com/r');
  eq(r.title, 'Mac & cheese'); eq(r.minutes, 70); eq(r.servings, 4); eq(r.image_url, 'https://x.com/a.jpg'); assert.deepEqual(r.ingredients, ['½ cup milk']); assert.deepEqual(r.steps, ['Mix', 'Bake']);
  eq(extractRecipe('<p>none</p>', 'https://x.com'), null); eq(minutes('P1DT2H'), 1560);
  for (const ip of ['127.0.0.1', '10.0.0.1', '169.254.169.254', '192.168.1.1', '::1', 'fd00::1', '::ffff:127.0.0.1', '2130706433']) assert(privateIp(ip), ip);
  assert(!privateIp('93.184.216.34')); assert(!privateIp('2606:4700::1'));
});
