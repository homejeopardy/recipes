const r = (title, description, tags, servings, minutes, ingredients, steps) => ({ title, description, tags, servings: +servings || null, makes: +servings ? '' : servings, minutes, image_url: '', source_url: '', ingredients: ingredients.split('\n'), steps: steps.split('\n') });
export const SAMPLES = [
r('Roasted tomato soup', 'Deep, sweet and barely any work: the oven does most of it.', ['Soup', 'Lunch', 'Vegetarian'], 4, 55,
`1 kg ripe tomatoes, halved
1 onion, cut into wedges
5 garlic cloves, unpeeled
3 tbsp olive oil
1 tsp salt
500 ml vegetable stock
75 ml heavy cream
2 slices sourdough bread, cubed`,
`Heat the oven to 200°C (400°F). Put the tomatoes, onion and garlic on a large tray, then toss with the salt and 2 tbsp of the olive oil.
Roast the tomatoes for 35 minutes, until slumped and dark at the edges.
Squeeze the garlic from its skins into a pot. Add everything else from the tray and the stock, then simmer for 8 minutes.
Meanwhile, fry the bread in the remaining oil for 4 minutes, turning, until crisp.
Blend the soup until smooth, stir in the cream and top with the fried bread.`),
r('Crispy chickpea lemon pasta', 'A cupboard dinner with a lot of crunch.', ['Pasta', 'Dinner', 'Vegetarian', 'Easy'], 4, 25,
`400 g spaghetti
4 tbsp olive oil
1 (15 oz) can chickpeas, drained and dried
4 garlic cloves, thinly sliced
1/2 tsp chili flakes
1 lemon, zest and juice
60 g parmesan, finely grated
1 handful parsley, chopped`,
`Bring a large pot of salted water to a boil.
Heat the olive oil in a wide pan over medium-high heat. Add the chickpeas and fry for 10 minutes, shaking now and then, until crisp.
Meanwhile, boil the spaghetti for 9 minutes, or until just firm. Save a mug of the cooking water before draining.
Lower the heat under the chickpeas. Add the garlic and chili flakes and cook for 1 minute.
Toss in the spaghetti, lemon and parmesan with a good splash of cooking water until glossy. Finish with the parsley.`),
r('Overnight rosemary focaccia', 'Five minutes tonight, warm bread tomorrow.', ['Bread', 'Baking', 'Vegan'], 8, 900,
`500 g bread flour
2 tsp salt
1 tsp instant yeast
425 ml lukewarm water
5 tbsp olive oil
2 sprigs rosemary
1 tsp flaky salt, to finish`,
`Mix the flour, salt and yeast in a big bowl. Stir in the water until no dry flour is left. Coat with 1 tbsp of the olive oil.
Cover and chill the dough for 12 hours, or up to 2 days.
Pour 2 tbsp of the olive oil into a 9 x 13 inch tin. Tip in the dough, turn it over once, and let it rise for 2 to 3 hours until puffy.
Heat the oven to 220°C (425°F). Drizzle over the remaining oil, press your fingers right to the bottom all over, then scatter with rosemary and flaky salt.
Bake for 25 minutes until deep gold. Cool the focaccia on a rack for 10 minutes before cutting.`),
r('Brown butter chocolate cookies', 'Crisp edge, soft middle, big puddles of chocolate.', ['Cookies', 'Dessert', 'Baking'], '16 cookies', 75,
`170 g unsalted butter
200 g brown sugar
75 g white sugar
1 large egg
1 egg yolk
2 tsp vanilla
220 g all-purpose flour
1/2 tsp baking soda
3/4 tsp salt
200 g dark chocolate, chopped`,
`Melt the butter in a pale pan and cook for 6 minutes, stirring, until it smells nutty and the flecks turn brown. Pour into a bowl and cool the butter for 15 minutes.
Whisk both sugars into the butter, then beat in the egg, egg yolk and vanilla until thick.
Fold in the flour, baking soda and salt, then the chocolate. Chill the dough for 30 minutes.
Heat the oven to 180°C (350°F). Scoop 16 balls onto two lined trays, well apart.
Bake the cookies for 11 minutes, until the edges are set and the middles look underdone. Cool the cookies on the tray for 10 minutes.`),
r('Lemon chicken and potatoes', 'One tray, crisp skin, and juices to drag the potatoes through.', ['Dinner', 'Chicken', 'Easy'], 4, 65,
`800 g small potatoes, halved
8 chicken thighs, bone in, skin on
2 lemons, cut into wedges
4 tbsp olive oil
2 tsp dried oregano
2 tsp salt
1 garlic bulb, cloves separated`,
`Heat the oven to 220°C (425°F). Toss the potatoes with half the olive oil and half the salt on a large tray.
Roast the potatoes for 15 minutes.
Rub the chicken with the remaining oil, the remaining salt and the oregano. Tuck it among the potatoes, skin up, with the lemon and garlic.
Roast the chicken for 40 minutes, until the skin is crisp and the thickest part reaches at least 74°C (165°F).
Rest the chicken for 5 minutes, then squeeze over the roasted lemon.`),
r('Coconut red lentil dal', 'Soft, golden and better the next day.', ['Dal', 'Dinner', 'Vegan', 'Easy'], 4, 40,
`2 tbsp coconut oil
1 onion, finely chopped
4 garlic cloves, grated
1 thumb of ginger, grated
2 tsp ground cumin
1 tsp ground turmeric
300 g red lentils, rinsed
400 ml coconut milk
700 ml water
1 1/2 tsp salt
100 g spinach
1 lime, juiced`,
`Warm the coconut oil in a pot. Cook the onion for 8 minutes, until soft and gold.
Add the garlic, ginger, cumin and turmeric and stir for 1 minute.
Add the lentils, coconut milk, water and salt. Bring to a boil, then simmer the lentils for 20 minutes, stirring now and then.
Stir in the spinach until it wilts, then the lime. Loosen with a splash of water if you like.`),
r('Rough apple galette', 'All the good parts of apple pie, no tin required.', ['Dessert', 'Baking', 'Fall'], 6, 105,
`# For the pastry
180 g all-purpose flour
1 pinch salt
120 g cold butter, cubed
4 tbsp ice water
# For the filling
3 apples, thinly sliced
50 g brown sugar
1 tsp cinnamon
1 tbsp cornstarch
1 egg, beaten`,
`Rub the butter into the flour and salt until it looks like coarse crumbs. Add the ice water and press into a disc.
Wrap and chill the pastry for 30 minutes. Heat the oven to 200°C (400°F).
Toss the apples with the brown sugar, cinnamon and cornstarch.
Roll the pastry into a rough 30 cm circle on baking paper. Pile on the apples, leaving a border, then fold the edge over and brush it with egg.
Bake the galette for 45 minutes, until deep brown and bubbling. Cool the galette for 15 minutes.`),
r('Ginger honey lemonade', 'Sharp, cold and a little fiery.', ['Drinks', 'Non-alcoholic', 'Easy'], 6, 30,
`1 L water
80 g ginger, sliced
120 g honey
180 ml lemon juice, from about 4 lemons
1 handful mint
Ice, to serve`,
`Bring half the water to a boil with the ginger, then simmer the ginger for 10 minutes.
Take off the heat, stir in the honey and steep the ginger for 15 minutes.
Strain into a jug with the lemon juice and the remaining water. Serve over ice with the mint.`),
];
