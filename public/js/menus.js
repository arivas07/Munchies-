// Menu + macro data for popular chains and late-night stores.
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
    cuisine: "asian",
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
  {
    key: "raisingcanes",
    name: "Raising Cane's",
    aliases: ["raisingcanes", "raisingcaneschickenfingers", "canes"],
    price: 2,
    cuisine: "chicken",
    nutritionUrl: "https://www.raisingcanes.com/nutrition",
    items: [
      { cat: "Combos", name: "3 Finger Combo (fries, slaw, toast, Cane's sauce)", cal: 1220, p: 49, c: 99, f: 69, price: 10.49 },
      { cat: "Combos", name: "The Box Combo (4 fingers, fries, slaw, toast, sauce)", cal: 1350, p: 62, c: 105, f: 75, price: 12.49 },
      { cat: "Chicken", name: "4 Chicken Fingers (no sides)", cal: 520, p: 52, c: 24, f: 24, price: 7.96 },
      { cat: "Sides", name: "Crinkle-Cut Fries", cal: 390, p: 5, c: 49, f: 19, price: 2.79 },
      { cat: "Sides", name: "Texas Toast", cal: 150, p: 4, c: 19, f: 7, price: 0.99 },
    ],
  },
  {
    key: "whataburger",
    name: "Whataburger",
    aliases: ["whataburger"],
    price: 1,
    cuisine: "burger",
    nutritionUrl: "https://whataburger.com/menu/nutrition",
    items: [
      { cat: "Burgers", name: "Whataburger", cal: 590, p: 29, c: 62, f: 25, price: 6.49 },
      { cat: "Burgers", name: "Double Meat Whataburger", cal: 840, p: 48, c: 62, f: 42, price: 8.49 },
      { cat: "Chicken", name: "Whatachick'n Sandwich", cal: 580, p: 31, c: 56, f: 25, price: 7.29 },
      { cat: "Chicken", name: "3 Whatachick'n Strips", cal: 410, p: 32, c: 24, f: 20, price: 7.49 },
      { cat: "Breakfast", name: "Honey Butter Chicken Biscuit", cal: 600, p: 21, c: 56, f: 32, price: 5.29 },
      { cat: "Sides", name: "Medium Fries", cal: 400, p: 5, c: 52, f: 19, price: 2.99 },
    ],
  },
  {
    key: "wafflehouse",
    name: "Waffle House",
    aliases: ["wafflehouse"],
    price: 1,
    cuisine: "breakfast",
    nutritionUrl: "https://www.wafflehouse.com/menu/",
    items: [
      { cat: "Plates", name: "All-Star Special (waffle, 2 eggs, bacon, hashbrowns)", cal: 920, p: 31, c: 81, f: 52, price: 10.5 },
      { cat: "Waffles", name: "Classic Waffle", cal: 410, p: 8, c: 55, f: 18, price: 4.25 },
      { cat: "Eggs & sides", name: "2 Scrambled Eggs", cal: 180, p: 12, c: 1, f: 14, price: 2.75 },
      { cat: "Eggs & sides", name: "Bacon (3 strips)", cal: 140, p: 9, c: 0, f: 11, price: 3.25 },
      { cat: "Eggs & sides", name: "Hashbrowns (regular)", cal: 190, p: 2, c: 25, f: 9, price: 3.15 },
    ],
  },
  {
    key: "popeyes",
    name: "Popeyes",
    aliases: ["popeyes", "popeyeslouisianakitchen", "popeyeschicken"],
    price: 1,
    cuisine: "chicken",
    nutritionUrl: "https://www.popeyes.com/nutrition",
    items: [
      { cat: "Sandwiches", name: "Classic Chicken Sandwich", cal: 700, p: 28, c: 50, f: 42, price: 5.99 },
      { cat: "Chicken", name: "3 pc Classic Tenders", cal: 445, p: 38, c: 26, f: 22, price: 7.49 },
      { cat: "Chicken", name: "2 pc Signature Chicken (breast & wing)", cal: 590, p: 49, c: 23, f: 34, price: 6.99 },
      { cat: "Sides", name: "Red Beans & Rice (regular)", cal: 250, p: 8, c: 31, f: 11, price: 3.49 },
      { cat: "Sides", name: "Cajun Fries (regular)", cal: 260, p: 4, c: 31, f: 14, price: 3.49 },
      { cat: "Sides", name: "Mac & Cheese (regular)", cal: 290, p: 12, c: 21, f: 18, price: 3.49 },
    ],
  },
  {
    key: "wingstop",
    name: "Wingstop",
    aliases: ["wingstop"],
    price: 2,
    cuisine: "chicken",
    nutritionUrl: "https://www.wingstop.com/nutrition",
    items: [
      { cat: "Wings", name: "6 Classic Wings (plain)", cal: 540, p: 48, c: 0, f: 38, price: 9.99 },
      { cat: "Wings", name: "6 Classic Wings (Lemon Pepper)", cal: 720, p: 48, c: 0, f: 58, price: 9.99 },
      { cat: "Wings", name: "6 Boneless Wings (plain)", cal: 480, p: 30, c: 30, f: 26, price: 8.99 },
      { cat: "Sides", name: "Seasoned Fries (regular)", cal: 360, p: 5, c: 48, f: 16, price: 3.99 },
      { cat: "Sides", name: "Ranch Dip", cal: 310, p: 1, c: 2, f: 33, price: 1.29 },
    ],
  },
  {
    key: "cava",
    name: "Cava",
    aliases: ["cava", "cavamediterranean"],
    price: 2,
    cuisine: "mediterranean",
    nutritionUrl: "https://cava.com/nutrition",
    items: [
      { cat: "Bowls", name: "Chicken + Rice Bowl (saffron rice, hummus, tomato-cucumber, feta, tahini)", cal: 735, p: 37, c: 67, f: 35.5, price: 13.25 },
      { cat: "Bowls", name: "Greens + Chicken Bowl (hummus, tomato-cucumber, feta, Greek vinaigrette)", cal: 490, p: 33, c: 16, f: 32.5, price: 13.25 },
    ],
  },
  {
    key: "sweetgreen",
    name: "Sweetgreen",
    aliases: ["sweetgreen"],
    price: 2,
    cuisine: "healthy",
    nutritionUrl: "https://www.sweetgreen.com/menu",
    items: [
      { cat: "Bowls", name: "Harvest Bowl", cal: 705, p: 32, c: 60, f: 37, price: 15.45 },
      { cat: "Bowls", name: "Chicken Pesto Parm", cal: 530, p: 38, c: 45, f: 22, price: 15.25 },
      { cat: "Salads", name: "Kale Caesar (with chicken)", cal: 430, p: 38, c: 20, f: 23, price: 14.25 },
    ],
  },
  {
    key: "jerseymikes",
    name: "Jersey Mike's",
    aliases: ["jerseymikes", "jerseymikessubs"],
    price: 2,
    cuisine: "sandwich",
    nutritionUrl: "https://www.jerseymikes.com/nutrition",
    items: [
      { cat: "Regular subs", name: "#7 Turkey & Provolone (Mike's Way)", cal: 630, p: 37, c: 50, f: 31, price: 11.45 },
      { cat: "Regular subs", name: "#13 Original Italian (Mike's Way)", cal: 940, p: 42, c: 52, f: 62, price: 11.95 },
      { cat: "Regular subs", name: "#17 Mike's Famous Philly", cal: 780, p: 48, c: 58, f: 38, price: 12.95 },
      { cat: "Regular subs", name: "#43 Chipotle Cheese Steak", cal: 940, p: 46, c: 57, f: 57, price: 12.95 },
      { cat: "Regular subs", name: "Chicken Philly", cal: 700, p: 50, c: 58, f: 28, price: 12.45 },
    ],
  },
  {
    key: "starbucks",
    name: "Starbucks",
    aliases: ["starbucks", "starbuckscoffee"],
    price: 2,
    cuisine: "coffee",
    nutritionUrl: "https://www.starbucks.com/menu",
    items: [
      { cat: "Breakfast", name: "Egg White & Roasted Red Pepper Egg Bites", cal: 170, p: 12, c: 11, f: 8, price: 5.25 },
      { cat: "Breakfast", name: "Bacon & Gruyère Egg Bites", cal: 300, p: 19, c: 9, f: 20, price: 5.45 },
      { cat: "Breakfast", name: "Turkey Bacon, Cheddar & Egg White Sandwich", cal: 230, p: 17, c: 28, f: 5, price: 5.25 },
      { cat: "Breakfast", name: "Double-Smoked Bacon, Cheddar & Egg Sandwich", cal: 500, p: 21, c: 41, f: 28, price: 6.25 },
      { cat: "Protein boxes", name: "Eggs & Cheddar Protein Box", cal: 470, p: 23, c: 40, f: 25, price: 7.45 },
      { cat: "Drinks", name: "Grande Caffè Latte (2% milk)", cal: 190, p: 13, c: 19, f: 7, price: 5.25 },
    ],
  },
  {
    key: "burgerking",
    name: "Burger King",
    aliases: ["burgerking"],
    price: 1,
    cuisine: "burger",
    nutritionUrl: "https://www.bk.com/nutrition-explorer",
    items: [
      { cat: "Burgers", name: "Whopper", cal: 670, p: 31, c: 51, f: 40, price: 6.49 },
      { cat: "Burgers", name: "Double Whopper", cal: 920, p: 52, c: 52, f: 58, price: 8.49 },
      { cat: "Burgers", name: "Whopper Jr.", cal: 330, p: 15, c: 27, f: 18, price: 3.49 },
      { cat: "Chicken", name: "Royal Crispy Chicken", cal: 600, p: 28, c: 49, f: 32, price: 6.49 },
      { cat: "Chicken", name: "8 pc Chicken Nuggets", cal: 380, p: 17, c: 23, f: 24, price: 2.79 },
      { cat: "Breakfast", name: "Sausage, Egg & Cheese Croissan'wich", cal: 500, p: 18, c: 27, f: 35, price: 4.49 },
      { cat: "Sides", name: "Medium Fries", cal: 380, p: 5, c: 53, f: 17, price: 3.59 },
    ],
  },
  {
    key: "sonic",
    name: "Sonic",
    aliases: ["sonic", "sonicdrivein"],
    price: 1,
    cuisine: "burger",
    nutritionUrl: "https://www.sonicdrivein.com/nutrition",
    items: [
      { cat: "Burgers", name: "SONIC Cheeseburger", cal: 700, p: 31, c: 51, f: 42, price: 5.49 },
      { cat: "Burgers", name: "Jr. Burger", cal: 340, p: 15, c: 31, f: 17, price: 2.49 },
      { cat: "Chicken", name: "Classic Crispy Chicken Sandwich", cal: 590, p: 24, c: 59, f: 29, price: 5.99 },
      { cat: "Chicken", name: "3 pc Super Crunch Chicken Strips", cal: 360, p: 24, c: 22, f: 20, price: 5.79 },
      { cat: "Hot dogs", name: "Footlong Quarter Pound Coney", cal: 820, p: 30, c: 56, f: 52, price: 5.49 },
      { cat: "Sides", name: "Medium Tots", cal: 370, p: 4, c: 40, f: 22, price: 3.29 },
    ],
  },
  {
    key: "kfc",
    name: "KFC",
    aliases: ["kfc", "kentuckyfriedchicken"],
    price: 1,
    cuisine: "chicken",
    nutritionUrl: "https://www.kfc.com/nutrition",
    items: [
      { cat: "Chicken", name: "Original Recipe Breast", cal: 390, p: 39, c: 11, f: 21, price: 4.49 },
      { cat: "Chicken", name: "Original Recipe Thigh", cal: 280, p: 19, c: 8, f: 19, price: 3.49 },
      { cat: "Chicken", name: "3 Extra Crispy Tenders", cal: 420, p: 36, c: 21, f: 21, price: 6.99 },
      { cat: "Sandwiches", name: "KFC Chicken Sandwich", cal: 650, p: 34, c: 49, f: 35, price: 5.99 },
      { cat: "Bowls", name: "Famous Bowl", cal: 740, p: 26, c: 81, f: 35, price: 6.49 },
      { cat: "Sides", name: "Mashed Potatoes & Gravy", cal: 130, p: 3, c: 19, f: 4.5, price: 2.79 },
    ],
  },
  {
    key: "arbys",
    name: "Arby's",
    aliases: ["arbys"],
    price: 1,
    cuisine: "sandwich",
    nutritionUrl: "https://www.arbys.com/nutrition",
    items: [
      { cat: "Roast beef", name: "Classic Roast Beef", cal: 360, p: 23, c: 37, f: 14, price: 5.49 },
      { cat: "Roast beef", name: "Double Roast Beef", cal: 510, p: 38, c: 39, f: 23, price: 7.29 },
      { cat: "Roast beef", name: "Classic Beef 'n Cheddar", cal: 450, p: 23, c: 46, f: 20, price: 5.99 },
      { cat: "Sandwiches", name: "Smokehouse Brisket", cal: 610, p: 32, c: 46, f: 33, price: 8.29 },
      { cat: "Sandwiches", name: "Roast Turkey, Ranch & Bacon", cal: 800, p: 45, c: 76, f: 36, price: 8.49 },
      { cat: "Sides", name: "Medium Curly Fries", cal: 550, p: 7, c: 66, f: 29, price: 3.79 },
    ],
  },
  {
    key: "pizzahut",
    name: "Pizza Hut",
    aliases: ["pizzahut"],
    price: 2,
    cuisine: "pizza",
    nutritionUrl: "https://www.pizzahut.com/nutrition",
    items: [
      { cat: "Pizza", name: "Large Pepperoni, Hand-Tossed (1 slice)", cal: 300, p: 13, c: 33, f: 13, price: 2.5 },
      { cat: "Pizza", name: "Large Cheese, Thin 'N Crispy (1 slice)", cal: 240, p: 11, c: 24, f: 11, price: 2.25 },
      { cat: "Pizza", name: "Personal Pan Pepperoni (whole)", cal: 640, p: 26, c: 62, f: 31, price: 6.99 },
      { cat: "Wings", name: "8 Bone-In Wings (no sauce)", cal: 640, p: 56, c: 0, f: 46, price: 12.99 },
      { cat: "Sides", name: "Breadstick (1)", cal: 140, p: 4, c: 19, f: 5, price: 1.25 },
    ],
  },
  {
    key: "papajohns",
    name: "Papa Johns",
    aliases: ["papajohns", "papajohnspizza"],
    price: 1,
    cuisine: "pizza",
    nutritionUrl: "https://www.papajohns.com/order/nutrition",
    items: [
      { cat: "Pizza", name: "Large Pepperoni, Original Crust (1 slice)", cal: 330, p: 13, c: 37, f: 14, price: 2.5 },
      { cat: "Pizza", name: "Large Cheese, Original Crust (1 slice)", cal: 290, p: 11, c: 36, f: 11, price: 2.25 },
      { cat: "Pizza", name: "Large The Works, Original Crust (1 slice)", cal: 340, p: 14, c: 38, f: 15, price: 2.75 },
      { cat: "Sides", name: "Garlic Dipping Sauce", cal: 150, p: 0, c: 0, f: 17, price: 0.99 },
    ],
  },
  {
    key: "littlecaesars",
    name: "Little Caesars",
    aliases: ["littlecaesars", "littlecaesarspizza"],
    price: 1,
    cuisine: "pizza",
    nutritionUrl: "https://littlecaesars.com/en-us/nutrition/",
    items: [
      { cat: "Pizza", name: "Classic Pepperoni (1 slice)", cal: 280, p: 12, c: 31, f: 11, price: 1.0 },
      { cat: "Pizza", name: "Classic Cheese (1 slice)", cal: 250, p: 11, c: 31, f: 9, price: 0.95 },
      { cat: "Pizza", name: "ExtraMostBestest Pepperoni (1 slice)", cal: 300, p: 13, c: 31, f: 13, price: 1.25 },
      { cat: "Wings", name: "8 Oven Roasted Caesar Wings", cal: 560, p: 48, c: 0, f: 40, price: 8.99 },
      { cat: "Sides", name: "Crazy Bread (1 stick)", cal: 100, p: 3, c: 15, f: 3, price: 0.5 },
    ],
  },
  {
    key: "jimmyjohns",
    name: "Jimmy John's",
    aliases: ["jimmyjohns"],
    price: 2,
    cuisine: "sandwich",
    nutritionUrl: "https://www.jimmyjohns.com/menu/nutrition",
    items: [
      { cat: "Subs", name: "#4 Turkey Tom (8\")", cal: 510, p: 24, c: 49, f: 23, price: 7.99 },
      { cat: "Subs", name: "#5 Vito (8\")", cal: 640, p: 29, c: 52, f: 35, price: 8.49 },
      { cat: "Subs", name: "#9 Italian Night Club (8\")", cal: 890, p: 41, c: 54, f: 56, price: 10.49 },
      { cat: "Subs", name: "#12 Beach Club (8\")", cal: 700, p: 35, c: 50, f: 39, price: 9.99 },
      { cat: "Unwich (lettuce wrap)", name: "#4 Turkey Tom Unwich", cal: 250, p: 20, c: 5, f: 17, price: 7.99 },
      { cat: "Sides", name: "Jimmy Chips", cal: 270, p: 3, c: 25, f: 17, price: 1.99 },
    ],
  },
  {
    key: "panera",
    name: "Panera Bread",
    aliases: ["panera", "panerabread"],
    price: 2,
    cuisine: "sandwich",
    nutritionUrl: "https://www.panerabread.com/en-us/menu/nutrition.html",
    items: [
      { cat: "Sandwiches", name: "Bacon Turkey Bravo (whole)", cal: 820, p: 50, c: 72, f: 35, price: 12.49 },
      { cat: "Salads", name: "Fuji Apple Salad with Chicken (whole)", cal: 570, p: 33, c: 32, f: 34, price: 12.29 },
      { cat: "Soups & mac", name: "Broccoli Cheddar Soup (bowl)", cal: 360, p: 14, c: 30, f: 21, price: 7.49 },
      { cat: "Soups & mac", name: "Mac & Cheese (small)", cal: 470, p: 18, c: 38, f: 27, price: 6.79 },
      { cat: "Bakery", name: "Plain Bagel", cal: 280, p: 10, c: 56, f: 1.5, price: 1.99 },
    ],
  },
  {
    key: "dunkin",
    name: "Dunkin'",
    aliases: ["dunkin", "dunkindonuts"],
    price: 1,
    cuisine: "coffee",
    nutritionUrl: "https://www.dunkindonuts.com/en/menu/nutrition",
    items: [
      { cat: "Breakfast", name: "Bacon, Egg & Cheese on English Muffin", cal: 340, p: 16, c: 30, f: 17, price: 4.99 },
      { cat: "Breakfast", name: "Sausage, Egg & Cheese on Croissant", cal: 700, p: 23, c: 38, f: 51, price: 5.49 },
      { cat: "Breakfast", name: "Bacon, Egg & Cheese Wake-Up Wrap", cal: 210, p: 9, c: 14, f: 13, price: 2.49 },
      { cat: "Snacks", name: "Snackin' Bacon (8 pc)", cal: 190, p: 8, c: 13, f: 12, price: 3.49 },
      { cat: "Donuts", name: "Glazed Donut", cal: 240, p: 3, c: 33, f: 11, price: 1.69 },
    ],
  },
  {
    key: "buffalowildwings",
    name: "Buffalo Wild Wings",
    aliases: ["buffalowildwings", "bww", "bdubs"],
    price: 2,
    cuisine: "chicken",
    nutritionUrl: "https://www.buffalowildwings.com/nutrition/",
    items: [
      { cat: "Wings", name: "10 Traditional Wings (no sauce)", cal: 740, p: 80, c: 0, f: 46, price: 17.99 },
      { cat: "Wings", name: "10 Boneless Wings (no sauce)", cal: 690, p: 48, c: 44, f: 36, price: 15.99 },
      { cat: "Tenders", name: "5 Hand-Breaded Tenders", cal: 600, p: 46, c: 37, f: 29, price: 14.49 },
      { cat: "Sides", name: "Regular Fries", cal: 420, p: 5, c: 50, f: 22, price: 4.79 },
    ],
  },
  {
    key: "dairyqueen",
    name: "Dairy Queen",
    aliases: ["dairyqueen", "dq", "dairyqueengrillchill", "dqgrillchill"],
    price: 1,
    cuisine: "burger",
    nutritionUrl: "https://www.dairyqueen.com/en-us/nutrition/",
    items: [
      { cat: "Burgers", name: "1/4 lb GrillBurger with Cheese", cal: 600, p: 30, c: 40, f: 35, price: 6.29 },
      { cat: "Baskets", name: "4 pc Chicken Strip Basket", cal: 1010, p: 41, c: 107, f: 47, price: 9.99 },
      { cat: "Treats", name: "Small Oreo Blizzard", cal: 660, p: 13, c: 101, f: 24, price: 5.29 },
      { cat: "Treats", name: "Small Vanilla Cone", cal: 230, p: 6, c: 35, f: 7, price: 2.59 },
    ],
  },
  {
    key: "innout",
    name: "In-N-Out Burger",
    aliases: ["innout", "innoutburger"],
    price: 1,
    cuisine: "burger",
    nutritionUrl: "https://www.in-n-out.com/menu/nutrition-info",
    items: [
      { cat: "Burgers", name: "Double-Double", cal: 610, p: 37, c: 41, f: 34, price: 5.75 },
      { cat: "Burgers", name: "Double-Double, Protein Style", cal: 520, p: 33, c: 11, f: 39, price: 5.75 },
      { cat: "Burgers", name: "Cheeseburger", cal: 430, p: 20, c: 39, f: 21, price: 3.95 },
      { cat: "Burgers", name: "Hamburger", cal: 360, p: 16, c: 37, f: 16, price: 3.45 },
      { cat: "Sides", name: "French Fries", cal: 370, p: 6, c: 49, f: 15, price: 2.35 },
    ],
  },
  {
    key: "shakeshack",
    name: "Shake Shack",
    aliases: ["shakeshack"],
    price: 2,
    cuisine: "burger",
    nutritionUrl: "https://shakeshack.com/nutrition",
    items: [
      { cat: "Burgers", name: "ShackBurger", cal: 500, p: 29, c: 26, f: 30, price: 7.49 },
      { cat: "Burgers", name: "Double ShackBurger", cal: 760, p: 51, c: 27, f: 49, price: 10.99 },
      { cat: "Chicken", name: "Chicken Shack", cal: 590, p: 33, c: 39, f: 33, price: 8.99 },
      { cat: "Chicken", name: "6 pc Chick'n Bites", cal: 300, p: 19, c: 15, f: 18, price: 5.99 },
      { cat: "Sides", name: "Fries", cal: 470, p: 6, c: 63, f: 22, price: 4.29 },
    ],
  },
  {
    key: "zaxbys",
    name: "Zaxby's",
    aliases: ["zaxbys", "zaxbyschickenfingersbuffalowings"],
    price: 1,
    cuisine: "chicken",
    nutritionUrl: "https://www.zaxbys.com/nutrition",
    items: [
      { cat: "Chicken", name: "4 Chicken Fingers (no sauce)", cal: 440, p: 36, c: 20, f: 24, price: 7.99 },
      { cat: "Sandwiches", name: "Signature Sandwich", cal: 650, p: 33, c: 59, f: 31, price: 6.99 },
      { cat: "Salads", name: "Grilled House Zalad (no dressing)", cal: 520, p: 39, c: 23, f: 31, price: 9.99 },
      { cat: "Sides", name: "Crinkle Fries (regular)", cal: 410, p: 5, c: 50, f: 21, price: 3.29 },
    ],
  },
  {
    key: "deltaco",
    name: "Del Taco",
    aliases: ["deltaco"],
    price: 1,
    cuisine: "mexican",
    nutritionUrl: "https://deltaco.com/nutrition",
    items: [
      { cat: "Tacos", name: "Classic Taco", cal: 120, p: 6, c: 9, f: 7, price: 1.49 },
      { cat: "Tacos", name: "Grilled Chicken Taco al Carbon", cal: 210, p: 13, c: 21, f: 8, price: 2.49 },
      { cat: "Burritos", name: "Del Combo Burrito", cal: 520, p: 24, c: 58, f: 21, price: 5.49 },
      { cat: "Burritos", name: "8 Layer Veggie Burrito", cal: 540, p: 18, c: 76, f: 18, price: 5.29 },
      { cat: "Quesadillas", name: "Chicken Quesadilla", cal: 500, p: 28, c: 39, f: 26, price: 5.49 },
    ],
  },
  {
    key: "qdoba",
    name: "Qdoba",
    aliases: ["qdoba", "qdobamexicaneats", "qdobamexicangrill"],
    price: 2,
    cuisine: "mexican",
    nutritionUrl: "https://www.qdoba.com/nutrition",
    items: [
      { cat: "Bowls", name: "Chicken Bowl (rice, black beans, pico, cheese)", cal: 650, p: 44, c: 63, f: 23, price: 11.25 },
      { cat: "Bowls", name: "Double Chicken Bowl, no rice (fajita veggies, black beans, pico, lettuce)", cal: 520, p: 62, c: 27, f: 17, price: 14.5 },
      { cat: "Burritos", name: "Chicken Burrito (rice, black beans, pico, cheese)", cal: 960, p: 54, c: 107, f: 33, price: 11.25 },
      { cat: "Sides", name: "Chips & Queso", cal: 780, p: 14, c: 82, f: 44, price: 5.75 },
    ],
  },
  {
    key: "ihop",
    name: "IHOP",
    aliases: ["ihop"],
    price: 2,
    cuisine: "breakfast",
    nutritionUrl: "https://www.ihop.com/en/nutrition",
    items: [
      { cat: "Pancakes", name: "Original Buttermilk Pancakes (5)", cal: 750, p: 21, c: 117, f: 23, price: 10.99 },
      { cat: "Combos", name: "2x2x2 (2 eggs, 2 bacon, 2 pancakes)", cal: 640, p: 28, c: 54, f: 34, price: 9.99 },
      { cat: "Omelettes", name: "Big Steak Omelette", cal: 980, p: 66, c: 22, f: 70, price: 15.49 },
      { cat: "Omelettes", name: "Egg White Veggie Omelette", cal: 320, p: 25, c: 20, f: 16, price: 11.49 },
    ],
  },
  {
    key: "dennys",
    name: "Denny's",
    aliases: ["dennys"],
    price: 2,
    cuisine: "american",
    nutritionUrl: "https://www.dennys.com/nutrition",
    items: [
      { cat: "Breakfast", name: "Original Grand Slam", cal: 770, p: 33, c: 66, f: 41, price: 11.99 },
      { cat: "Breakfast", name: "Fit Slam", cal: 390, p: 32, c: 47, f: 9, price: 11.49 },
      { cat: "Sandwiches", name: "Moons Over My Hammy", cal: 830, p: 46, c: 60, f: 45, price: 13.49 },
      { cat: "Burgers", name: "Bacon Slamburger", cal: 1050, p: 54, c: 50, f: 70, price: 14.49 },
    ],
  },
  {
    key: "culvers",
    name: "Culver's",
    aliases: ["culvers"],
    price: 1,
    cuisine: "burger",
    nutritionUrl: "https://www.culvers.com/nutrition",
    items: [
      { cat: "Burgers", name: "ButterBurger The Original", cal: 390, p: 20, c: 38, f: 17, price: 4.79 },
      { cat: "Burgers", name: "ButterBurger Cheese (double)", cal: 700, p: 41, c: 39, f: 42, price: 6.99 },
      { cat: "Chicken", name: "Grilled Chicken Sandwich", cal: 390, p: 41, c: 36, f: 8, price: 7.99 },
      { cat: "Chicken", name: "4 Original Chicken Tenders", cal: 520, p: 40, c: 30, f: 26, price: 8.99 },
      { cat: "Sides", name: "Crinkle Cut Fries (regular)", cal: 360, p: 4, c: 45, f: 18, price: 3.39 },
    ],
  },
  {
    key: "firehousesubs",
    name: "Firehouse Subs",
    aliases: ["firehousesubs"],
    price: 2,
    cuisine: "sandwich",
    nutritionUrl: "https://www.firehousesubs.com/nutrition/",
    items: [
      { cat: "Subs", name: "Hook & Ladder (medium)", cal: 760, p: 45, c: 74, f: 33, price: 10.49 },
      { cat: "Subs", name: "Turkey Bacon Ranch (medium)", cal: 920, p: 52, c: 72, f: 48, price: 11.49 },
      { cat: "Subs", name: "Firehouse Steak & Cheese (medium)", cal: 780, p: 48, c: 73, f: 33, price: 11.29 },
    ],
  },
  {
    key: "insomniacookies",
    name: "Insomnia Cookies",
    aliases: ["insomniacookies"],
    price: 1,
    cuisine: "dessert",
    nutritionUrl: "https://insomniacookies.com/nutrition",
    items: [
      { cat: "Cookies", name: "Classic Chocolate Chunk", cal: 270, p: 3, c: 37, f: 13, price: 2.75 },
      { cat: "Cookies", name: "Double Chocolate Chunk", cal: 280, p: 3, c: 37, f: 14, price: 2.75 },
      { cat: "Cookies", name: "Snickerdoodle", cal: 260, p: 3, c: 37, f: 11, price: 2.75 },
      { cat: "Drinks", name: "Cold Milk (2%, 8 oz)", cal: 122, p: 8, c: 12, f: 5, price: 2.25 },
    ],
  },
  {
    key: "seveneleven",
    name: "7-Eleven",
    aliases: ["7eleven", "seveneleven"],
    price: 1,
    cuisine: "convenience",
    nutritionUrl: "https://www.7-eleven.com/",
    items: [
      { cat: "Hot food", name: "Big Bite ¼ lb Hot Dog with bun", cal: 530, p: 17, c: 30, f: 37, price: 2.99 },
      { cat: "Hot food", name: "Large Pepperoni Pizza (1 slice)", cal: 330, p: 14, c: 34, f: 15, price: 2.5 },
      { cat: "Hot food", name: "Monterey Jack Chicken Taquito", cal: 280, p: 9, c: 27, f: 15, price: 1.99 },
      { cat: "Hot food", name: "8 Boneless Wings", cal: 480, p: 28, c: 30, f: 26, price: 6.99 },
      { cat: "Grab & go", name: "Protein shake (26g, 14 oz)", cal: 170, p: 26, c: 8, f: 4.5, price: 4.49 },
    ],
  },
  {
    key: "wawa",
    name: "Wawa",
    aliases: ["wawa"],
    price: 1,
    cuisine: "convenience",
    nutritionUrl: "https://www.wawa.com/nutrition",
    items: [
      { cat: "Hoagies", name: "Classic Turkey Shorti", cal: 470, p: 28, c: 55, f: 15, price: 6.29 },
      { cat: "Hoagies", name: "Classic Italian Shorti", cal: 600, p: 30, c: 56, f: 28, price: 6.99 },
      { cat: "Hot food", name: "Chicken Quesadilla", cal: 650, p: 35, c: 48, f: 35, price: 6.49 },
      { cat: "Breakfast", name: "Sizzli Bacon, Egg & Cheese Croissant", cal: 480, p: 18, c: 26, f: 34, price: 3.99 },
    ],
  },
  {
    key: "sheetz",
    name: "Sheetz",
    aliases: ["sheetz"],
    price: 1,
    cuisine: "convenience",
    nutritionUrl: "https://www.sheetz.com/nutrition",
    items: [
      { cat: "Subs", name: "Chicken Bacon Ranch Sub (6\")", cal: 640, p: 37, c: 49, f: 32, price: 6.99 },
      { cat: "Breakfast", name: "Sausage, Egg & Cheese Shmuffin", cal: 430, p: 18, c: 28, f: 27, price: 3.29 },
      { cat: "Snacks", name: "Mozzarella Sticks (6)", cal: 520, p: 22, c: 42, f: 29, price: 4.99 },
      { cat: "Sides", name: "Boardwalk Fries (regular)", cal: 420, p: 5, c: 55, f: 20, price: 3.49 },
    ],
  },
  {
    key: "caseys",
    name: "Casey's",
    aliases: ["caseys", "caseysgeneralstore"],
    price: 1,
    cuisine: "convenience",
    nutritionUrl: "https://www.caseys.com/nutrition",
    items: [
      { cat: "Pizza", name: "Large Pepperoni Pizza (1 slice)", cal: 330, p: 14, c: 32, f: 16, price: 2.75 },
      { cat: "Pizza", name: "Breakfast Pizza (1 slice)", cal: 300, p: 12, c: 26, f: 16, price: 2.75 },
    ],
  },
];

// Chains where nearly every location has a drive-thru (used when the map doesn't say).
const DRIVE_THRU = ["mcdonalds", "tacobell", "wendys", "jackinthebox", "raisingcanes", "whataburger", "popeyes", "chickfila", "burgerking", "sonic", "kfc", "arbys", "dunkin", "dairyqueen", "innout", "zaxbys", "deltaco", "culvers"];
for (const c of CHAINS) c.driveThru = DRIVE_THRU.includes(c.key);

// Chains where it's easy to build a healthy meal (bowls, salads, grilled protein), even if
// some of their menu isn't: these always count as "Healthy options".
const HEALTHY_CHAINS = ["chipotle", "qdoba", "cava", "sweetgreen", "pandaexpress", "subway", "chickfila", "tacobell", "panera", "starbucks", "jerseymikes"];
// Typical price of one person's meal where the menu is priced per slice or per piece.
const MEAL_PRICE = { dominos: 10, pizzahut: 10, papajohns: 9, littlecaesars: 6, caseys: 8, insomniacookies: 7, dunkin: 6 };
// Chains with dependable options for each diet (not every item; always check allergens with the store).
const DIET_CHAINS = {
  vegetarian: ["tacobell", "chipotle", "qdoba", "cava", "sweetgreen", "subway", "pandaexpress", "panera", "starbucks", "dominos", "pizzahut", "papajohns", "littlecaesars", "caseys", "fiveguys", "jerseymikes", "jimmyjohns", "dunkin", "ihop", "dennys", "wafflehouse", "insomniacookies", "deltaco", "wawa", "sheetz", "burgerking"],
  vegan: ["chipotle", "qdoba", "cava", "sweetgreen", "tacobell"],
  glutenfree: ["chipotle", "qdoba", "cava", "sweetgreen", "chickfila", "fiveguys", "innout"],
};
for (const c of CHAINS) {
  c.diets = Object.keys(DIET_CHAINS).filter((d) => DIET_CHAINS[d].includes(c.key));
  c.healthy = HEALTHY_CHAINS.includes(c.key);
  if (MEAL_PRICE[c.key]) c.mealPrice = MEAL_PRICE[c.key];
}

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

// All known items for a place: the chain's menu plus anything the community added.
export function placeItems(place) {
  return [...(place.chainData?.items || []), ...(place.communityItems || [])];
}

export function bestProteinItem(items) {
  if (!items?.length) return null;
  return [...items].sort((a, b) => b.p - a.p)[0];
}

export function avgPrice(items) {
  const priced = (items || []).filter((i) => i.price);
  if (!priced.length) return null;
  const mains = priced.filter((i) => !/side|fries|dessert|drink|dip|sauce/i.test(i.cat || ""));
  const list = mains.length ? mains : priced;
  return list.reduce((s, i) => s + i.price, 0) / list.length;
}

// Macro goals: { protein (min g per meal), cal (max per meal), price (max $ per meal) }. Empty = no limit.
export function hasGoals(goals) {
  return Boolean(goals && (goals.protein || goals.cal || goals.price));
}

export function fitsGoals(item, goals) {
  if (!hasGoals(goals)) return false;
  if (goals.protein && item.p < goals.protein) return false;
  if (goals.cal && item.cal > goals.cal) return false;
  if (goals.price && (item.price == null || item.price > goals.price)) return false;
  return true;
}

export const proteinPerDollar = (i) => (i.price ? i.p / i.price : 0);

// A menu item counts as a healthy option when it's a real meal that's mostly lean protein:
// at most 700 calories, 20g+ protein, 25%+ of calories from protein and at most 40% from fat.
export function isHealthyItem(i) {
  if (!i || !i.cal) return false;
  return i.cal <= 700 && i.p >= 20 && (i.p * 4) / i.cal >= 0.25 && (i.f * 9) / i.cal <= 0.4;
}

// The healthiest pick on a menu: highest share of calories from protein, then fewest calories.
// With loose = true (chains known for healthy options), any meal up to 700 cal with 15g+ protein qualifies.
export function healthiestItem(items, loose = false) {
  const ok = (items || []).filter((i) => isHealthyItem(i) || (loose && i.cal && i.cal <= 700 && i.p >= 15));
  if (!ok.length) return null;
  return ok.sort((a, b) => b.p / b.cal - a.p / a.cal || a.cal - b.cal)[0];
}
