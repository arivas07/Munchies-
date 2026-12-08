// Menu + macro data for popular chains.
// Numbers are APPROXIMATE, based on each chain's published US nutrition info. Prices are typical US
// prices and vary by location. Each chain links to its official nutrition page so people can double-check.
// Fields: cal = calories, p = protein (g), c = carbs (g), f = fat (g), price = USD.

export const MENU_DATA_NOTE =
  "Macros are approximate, based on the chain's published nutrition info. Prices vary by location.";

export const CHAINS = [
  {
    key: "mcdonalds",
    name: "McDonald's",
    aliases: ["mcdonalds"],
    price: 1,
    cuisine: "burger",
    nutritionUrl: "https://www.mcdonalds.com/us/en-us/about-our-food/nutrition-calculator.html",
    items: [
      { cat: "Burgers", name: "Big Mac", cal: 590, p: 25, c: 46, f: 34, price: 5.99 },
      { cat: "Burgers", name: "Quarter Pounder with Cheese", cal: 520, p: 30, c: 42, f: 26, price: 6.49 },
      { cat: "Burgers", name: "Double Quarter Pounder with Cheese", cal: 740, p: 48, c: 43, f: 42, price: 8.29 },
      { cat: "Burgers", name: "McDouble", cal: 400, p: 22, c: 33, f: 20, price: 3.29 },
      { cat: "Chicken", name: "McChicken", cal: 400, p: 14, c: 39, f: 21, price: 2.79 },
      { cat: "Chicken", name: "10 pc Chicken McNuggets", cal: 410, p: 23, c: 26, f: 24, price: 5.79 },
      { cat: "Breakfast", name: "Egg McMuffin", cal: 310, p: 17, c: 30, f: 13, price: 4.49 },
      { cat: "Breakfast", name: "Fruit & Maple Oatmeal", cal: 320, p: 6, c: 64, f: 4.5, price: 3.29 },
      { cat: "Sides", name: "Medium Fries", cal: 320, p: 5, c: 43, f: 15, price: 3.89 },
    ],
  },
  {
    key: "chickfila",
    name: "Chick-fil-A",
    aliases: ["chickfila"],
    price: 1,
    cuisine: "chicken",
    nutritionUrl: "https://www.chick-fil-a.com/nutrition-allergens",
    items: [
      { cat: "Sandwiches", name: "Chicken Sandwich", cal: 420, p: 29, c: 41, f: 18, price: 5.29 },
      { cat: "Sandwiches", name: "Spicy Chicken Sandwich", cal: 450, p: 28, c: 44, f: 19, price: 5.59 },
      { cat: "Sandwiches", name: "Grilled Chicken Sandwich", cal: 390, p: 28, c: 44, f: 12, price: 6.99 },
      { cat: "Entrées", name: "8 ct Nuggets", cal: 250, p: 27, c: 11, f: 11, price: 5.25 },
      { cat: "Entrées", name: "12 ct Grilled Nuggets", cal: 200, p: 38, c: 2, f: 4.5, price: 7.85 },
      { cat: "Entrées", name: "3 ct Chick-n-Strips", cal: 310, p: 28, c: 16, f: 14, price: 5.59 },
      { cat: "Sides", name: "Medium Waffle Fries", cal: 420, p: 5, c: 45, f: 24, price: 2.75 },
    ],
  },
  {
    key: "tacobell",
    name: "Taco Bell",
    aliases: ["tacobell"],
    price: 1,
    cuisine: "mexican",
    nutritionUrl: "https://www.tacobell.com/nutrition/info",
    items: [
      { cat: "Tacos", name: "Crunchy Taco", cal: 170, p: 8, c: 13, f: 9, price: 1.89 },
      { cat: "Tacos", name: "Soft Taco", cal: 180, p: 9, c: 18, f: 8, price: 1.89 },
      { cat: "Tacos", name: "Cheesy Gordita Crunch", cal: 500, p: 20, c: 41, f: 28, price: 4.49 },
      { cat: "Burritos", name: "Bean Burrito", cal: 350, p: 13, c: 55, f: 9, price: 1.99 },
      { cat: "Burritos", name: "Burrito Supreme (Beef)", cal: 390, p: 16, c: 51, f: 14, price: 4.29 },
      { cat: "Specialties", name: "Crunchwrap Supreme", cal: 530, p: 16, c: 71, f: 21, price: 5.49 },
      { cat: "Specialties", name: "Chicken Quesadilla", cal: 510, p: 27, c: 37, f: 27, price: 5.29 },
      { cat: "Specialties", name: "Chicken Power Menu Bowl", cal: 460, p: 26, c: 45, f: 20, price: 6.99 },
      { cat: "Specialties", name: "Mexican Pizza", cal: 540, p: 20, c: 46, f: 30, price: 5.49 },
      { cat: "Specialties", name: "Nachos BellGrande", cal: 740, p: 16, c: 82, f: 38, price: 5.99 },
    ],
  },
  {
    key: "chipotle",
    name: "Chipotle",
    aliases: ["chipotle", "chipotlemexicangrill"],
    price: 2,
    cuisine: "mexican",
    nutritionUrl: "https://www.chipotle.com/nutrition-calculator",
    items: [
      { cat: "Bowls", name: "Chicken Bowl (white rice, black beans, fajita veggies, salsa, cheese, lettuce)", cal: 680, p: 51, c: 72, f: 21, price: 10.75 },
      { cat: "Bowls", name: "Steak Bowl (same build)", cal: 650, p: 40, c: 74, f: 19.5, price: 12.5 },
      { cat: "Bowls", name: "Double Chicken Bowl, no rice (beans, fajitas, salsa, lettuce)", cal: 540, p: 73, c: 32, f: 15.5, price: 14.5 },
      { cat: "Burritos", name: "Chicken Burrito (rice, beans, fajitas, salsa, cheese, lettuce)", cal: 1000, p: 59, c: 122, f: 29.5, price: 10.75 },
      { cat: "Salads", name: "Chicken Salad (beans, fajitas, salsa, vinaigrette)", cal: 580, p: 41, c: 48, f: 24.5, price: 10.75 },
      { cat: "Sides", name: "Chips & Guacamole", cal: 770, p: 9, c: 81, f: 47, price: 5.95 },
    ],
  },
  {
    key: "wendys",
    name: "Wendy's",
    aliases: ["wendys"],
    price: 1,
    cuisine: "burger",
    nutritionUrl: "https://www.wendys.com/nutrition-info",
    items: [
      { cat: "Burgers", name: "Dave's Single", cal: 590, p: 29, c: 39, f: 37, price: 6.99 },
      { cat: "Burgers", name: "Dave's Double", cal: 850, p: 49, c: 40, f: 55, price: 8.99 },
      { cat: "Burgers", name: "Baconator", cal: 950, p: 57, c: 37, f: 62, price: 9.49 },
      { cat: "Burgers", name: "Jr. Bacon Cheeseburger", cal: 380, p: 18, c: 26, f: 23, price: 2.99 },
      { cat: "Chicken", name: "Spicy Chicken Sandwich", cal: 490, p: 28, c: 50, f: 19, price: 6.79 },
      { cat: "Chicken", name: "10 pc Nuggets", cal: 450, p: 22, c: 25, f: 30, price: 4.99 },
      { cat: "Sides", name: "Small Chili", cal: 250, p: 17, c: 23, f: 9, price: 2.79 },
      { cat: "Sides", name: "Plain Baked Potato", cal: 270, p: 7, c: 61, f: 0, price: 2.29 },
      { cat: "Sides", name: "Medium Fries", cal: 350, p: 5, c: 47, f: 16, price: 3.39 },
      { cat: "Desserts", name: "Medium Chocolate Frosty", cal: 470, p: 12, c: 77, f: 12, price: 2.99 },
    ],
  },
  {
    key: "subway",
    name: "Subway",
    aliases: ["subway"],
    price: 1,
    cuisine: "sandwich",
    nutritionUrl: "https://www.subway.com/en-US/MenuNutrition/Nutrition",
    items: [
      { cat: "6-inch subs", name: "Oven Roasted Turkey (6\")", cal: 250, p: 18, c: 41, f: 3, price: 6.79 },
      { cat: "6-inch subs", name: "Rotisserie-Style Chicken (6\")", cal: 300, p: 26, c: 40, f: 6, price: 7.29 },
      { cat: "6-inch subs", name: "Steak & Cheese (6\")", cal: 360, p: 25, c: 41, f: 11, price: 7.79 },
      { cat: "6-inch subs", name: "Italian B.M.T. (6\")", cal: 410, p: 20, c: 43, f: 18, price: 6.99 },
      { cat: "6-inch subs", name: "Meatball Marinara (6\")", cal: 480, p: 21, c: 56, f: 18, price: 6.49 },
      { cat: "6-inch subs", name: "Tuna (6\")", cal: 470, p: 20, c: 40, f: 26, price: 6.99 },
      { cat: "Footlongs", name: "Rotisserie-Style Chicken (Footlong)", cal: 600, p: 52, c: 80, f: 12, price: 11.99 },
    ],
  },
  {
    key: "pandaexpress",
    name: "Panda Express",
    aliases: ["pandaexpress"],
    price: 1,
    cuisine: "chinese",
    nutritionUrl: "https://www.pandaexpress.com/nutrition",
    items: [
      { cat: "Bowls", name: "Bowl: Grilled Teriyaki Chicken + Super Greens", cal: 390, p: 42, c: 18, f: 16, price: 9.4 },
      { cat: "Bowls", name: "Bowl: Orange Chicken + Chow Mein", cal: 1000, p: 38, c: 131, f: 43, price: 9.4 },
      { cat: "Bowls", name: "Bowl: Broccoli Beef + White Rice", cal: 530, p: 16, c: 100, f: 7, price: 9.4 },
      { cat: "Bowls", name: "Bowl: Beijing Beef + Fried Rice", cal: 990, p: 24, c: 131, f: 42, price: 9.4 },
      { cat: "Plates", name: "Plate: Teriyaki Chicken + String Bean Chicken + Super Greens", cal: 600, p: 54, c: 31, f: 28, price: 11.2 },
      { cat: "Plates", name: "Plate: Orange Chicken + Kung Pao Chicken + Fried Rice", cal: 1300, p: 52, c: 150, f: 58, price: 11.2 },
    ],
  },
  {
    key: "fiveguys",
    name: "Five Guys",
    aliases: ["fiveguys", "fiveguysburgersandfries"],
    price: 2,
    cuisine: "burger",
    nutritionUrl: "https://www.fiveguys.com/nutrition",
    items: [
      { cat: "Burgers", name: "Little Hamburger", cal: 540, p: 27, c: 39, f: 30, price: 8.49 },
      { cat: "Burgers", name: "Hamburger (2 patties)", cal: 840, p: 43, c: 39, f: 55, price: 11.49 },
      { cat: "Burgers", name: "Cheeseburger (2 patties)", cal: 980, p: 50, c: 40, f: 65, price: 12.49 },
      { cat: "Fries", name: "Little Fries", cal: 526, p: 8, c: 72, f: 23, price: 5.29 },
      { cat: "Fries", name: "Regular Fries", cal: 953, p: 15, c: 131, f: 41, price: 6.49 },
    ],
  },
  {
    key: "dominos",
    name: "Domino's",
    aliases: ["dominos", "dominospizza"],
    price: 1,
    cuisine: "pizza",
    nutritionUrl: "https://www.dominos.com/en/pages/content/nutritional/cal-o-meter",
    items: [
      { cat: "Pizza (medium hand tossed)", name: "Cheese — 2 slices", cal: 400, p: 16, c: 50, f: 14, price: 3.75 },
      { cat: "Pizza (medium hand tossed)", name: "Pepperoni — 2 slices", cal: 460, p: 19, c: 50, f: 20, price: 4.0 },
      { cat: "Pizza (medium hand tossed)", name: "Whole Medium Pepperoni (8 slices)", cal: 1840, p: 76, c: 200, f: 80, price: 15.99 },
    ],
  },
  {
    key: "jackinthebox",
    name: "Jack in the Box",
    aliases: ["jackinthebox"],
    price: 1,
    cuisine: "burger",
    nutritionUrl: "https://www.jackinthebox.com/food/nutrition",
    items: [
      { cat: "Tacos", name: "2 Tacos", cal: 330, p: 12, c: 32, f: 18, price: 2.29 },
      { cat: "Burgers", name: "Jumbo Jack", cal: 550, p: 26, c: 41, f: 32, price: 5.49 },
      { cat: "Burgers", name: "Sourdough Jack", cal: 690, p: 32, c: 36, f: 46, price: 7.49 },
      { cat: "Chicken", name: "Spicy Chicken Sandwich", cal: 570, p: 25, c: 59, f: 26, price: 5.99 },
      { cat: "Sides", name: "Medium Seasoned Curly Fries", cal: 410, p: 5, c: 46, f: 23, price: 3.49 },
    ],
  },
];

const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
const BY_ALIAS = new Map();
for (const c of CHAINS) for (const a of c.aliases) BY_ALIAS.set(a, c);

export function findChain(...names) {
  for (const n of names) {
    const hit = BY_ALIAS.get(norm(n));
    if (hit) return hit;
  }
  return null;
}

export function bestProteinItem(chain) {
  if (!chain) return null;
  return [...chain.items].sort((a, b) => b.p - a.p)[0];
}

export function avgPrice(chain) {
  if (!chain) return null;
  const mains = chain.items.filter((i) => !/side|fries|dessert/i.test(i.cat));
  const list = mains.length ? mains : chain.items;
  return list.reduce((s, i) => s + i.price, 0) / list.length;
}
