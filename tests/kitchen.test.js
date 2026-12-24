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
