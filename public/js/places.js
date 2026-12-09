// Finding nearby food places using OpenStreetMap data (free, no API key).
import { parseHours, hoursStatus } from "./hours.js";
import { findChain, avgPrice, bestProteinItem, placeItems, healthiestItem } from "./menus.js";

// Gas stations / 24-hour stores with real hot food, which matter late at night.
const STORE_BRANDS = "7-Eleven|Wawa|Sheetz|QuikTrip|QT|Casey's|Casey's General Store|Kwik Trip|Royal Farms|Buc-ee's";

const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

// Quietly tell our server how loading went, so problems can be diagnosed without guessing.
export function report(kind, detail = {}) {
  try {
    const body = JSON.stringify({ kind, ...detail });
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/diag", new Blob([body], { type: "application/json" })))) {
      fetch("/api/diag", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
    }
  } catch {}
}
const CACHE_MIN = 6 * 60; // opening hours are worked out live from the saved tags, so a few hours is fine

// Friendly food categories, built from OSM "cuisine" values.
export const CATEGORIES = [
  { key: "burger", label: "Burgers", emoji: "🍔", match: ["burger", "hamburger"] },
  { key: "pizza", label: "Pizza", emoji: "🍕", match: ["pizza"] },
  { key: "mexican", label: "Mexican & Latin", emoji: "🌮", match: ["mexican", "tex-mex", "taco", "tacos", "burrito", "latin_american", "peruvian", "cuban", "caribbean", "salvadoran", "colombian", "venezuelan", "brazilian", "arepa", "empanada", "puerto_rican", "dominican"] },
  { key: "chicken", label: "Chicken & wings", emoji: "🍗", match: ["chicken", "fried_chicken", "wings", "chicken_wings"] },
  { key: "sandwich", label: "Sandwiches", emoji: "🥪", match: ["sandwich", "sub", "deli", "bagel", "hoagie", "cheesesteak", "wrap"] },
  { key: "asian", label: "Asian", emoji: "🥡", match: ["chinese", "japanese", "sushi", "ramen", "noodle", "thai", "vietnamese", "pho", "korean", "asian", "poke", "dumpling", "bubble_tea", "filipino", "hawaiian", "indonesian", "malaysian", "mongolian", "taiwanese", "hot_pot", "teriyaki", "hibachi"] },
  { key: "indian", label: "Indian", emoji: "🍛", match: ["indian", "pakistani", "nepalese", "curry"] },
  { key: "mediterranean", label: "Mediterranean", emoji: "🥙", match: ["mediterranean", "greek", "kebab", "middle_eastern", "lebanese", "turkish", "falafel", "shawarma", "gyro", "persian", "afghan", "halal", "moroccan"] },
  { key: "american", label: "American", emoji: "🍽️", match: ["american", "diner", "steak_house", "bbq", "barbecue", "regional", "southern", "soul_food", "hot_dog", "fried_food", "cajun", "creole", "steak"] },
  { key: "breakfast", label: "Breakfast", emoji: "🥞", match: ["breakfast", "pancake", "waffle", "brunch"] },
  { key: "healthy", label: "Healthy options", emoji: "🥗", match: ["salad", "healthy", "vegetarian", "vegan", "juice", "smoothie", "bowl"] },
  { key: "italian", label: "Italian", emoji: "🍝", match: ["italian", "pasta"] },
  { key: "seafood", label: "Seafood", emoji: "🦐", match: ["seafood", "fish", "fish_and_chips"] },
  { key: "coffee", label: "Coffee & bakery", emoji: "☕", match: ["coffee_shop", "coffee", "cafe", "bakery", "donut", "doughnut", "tea"] },
  { key: "dessert", label: "Dessert", emoji: "🍦", match: ["ice_cream", "dessert", "frozen_yogurt", "cake", "crepe", "cookie", "cookies"] },
  { key: "convenience", label: "Gas stations & 24h stores", emoji: "🏪", match: ["convenience"] },
];

// When a place has no cuisine tag, guess from its name ("Tito's Taqueria" -> Mexican).
const NAME_HINTS = [
  [/\b(tacos?|taqueria|burritos?|cantina|mexican|tex-?mex|tortas?|quesadillas?|elotes?|pupuseria|arepas?|empanadas?|latin)\b/, "mexican"],
  [/\b(pizzas?|pizzeria)\b/, "pizza"],
  [/\b(burgers?|hamburgers?)\b/, "burger"],
  [/\b(wings?|chicken|pollo)\b/, "chicken"],
  [/\b(subs?|sandwich(es)?|deli|hoagies?|bagels?|cheesesteaks?|po'? ?boys?)\b/, "sandwich"],
  [/\b(indian|curry|tandoor[i]?|masala|biryani|tikka)\b/, "indian"],
  [/\b(sushi|ramen|pho|thai|chinese|wok|noodles?|dumplings?|teriyaki|hibachi|korean|poke|boba|bubble tea|asian|szechuan|sichuan|hunan|banh mi|vietnamese|japanese|bento|dim sum)\b/, "asian"],
  [/\b(gyros?|kebabs?|shawarma|falafel|mediterranean|greek|halal|pita)\b/, "mediterranean"],
  [/\b(pancakes?|waffles?|breakfast|brunch|biscuits?)\b/, "breakfast"],
  [/\b(salads?|juice|smoothies?|acai|açaí|vegan|greens)\b/, "healthy"],
  [/\b(pasta|trattoria|italian|ristorante|osteria)\b/, "italian"],
  [/\b(seafood|fish|crab|shrimp|oysters?|lobster|crawfish|catfish)\b/, "seafood"],
  [/\b(diner|bbq|barbecue|smokehouse|steakhouse|hot dogs?)\b/, "american"],
  [/\b(coffee|café|cafe|espresso|bakery|donuts?|doughnuts?)\b/, "coffee"],
  [/\b(ice cream|gelato|froyo|frozen yogurt|creamery|cookies?|desserts?|crepes?|cupcakes?|sweets)\b/, "dessert"],
];
const CAT_BY_CUISINE = new Map();
for (const c of CATEGORIES) for (const m of c.match) CAT_BY_CUISINE.set(m, c.key);
export const categoryInfo = (key) => CATEGORIES.find((c) => c.key === key);

// ---------- location ----------

export function getBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Your browser can't share location."));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude, label: "Your location" }),
      (err) =>
        reject(
          Object.assign(
            new Error(
              err.code === 1
                ? "Your phone or browser blocked location for this site."
                : err.code === 3
                  ? "Finding your location took too long."
                  : "Your phone couldn't figure out where you are right now."
            ),
            { denied: err.code === 1 }
          )
        ),
      { enableHighAccuracy: false, timeout: 20000, maximumAge: 10 * 60000 }
    );
  });
}

export async function geocode(query) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("Search failed. Try again.");
  const data = await res.json();
  if (!data.length) throw new Error("Couldn't find that place. Try a city or ZIP code.");
  const label = data[0].display_name.split(",").slice(0, 2).join(",");
  return { lat: Number(data[0].lat), lon: Number(data[0].lon), label };
}

// ---------- distance ----------

export function milesBetween(a, b) {
  const R = 3958.8;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Rough drive time: roads are ~1.3x the straight line, ~25 mph average in town, +2 min to park.
export const driveMinutes = (miles) => Math.max(2, Math.round((miles * 1.3) / 25 * 60 + 2));
// Rough walking time: paths are ~1.25x the straight line, at 3 mph.
export const walkMinutes = (miles) => Math.max(1, Math.round((miles * 1.25) / 3 * 60));

export const DIETS = [
  { key: "vegetarian", label: "Vegetarian" },
  { key: "vegan", label: "Vegan" },
  { key: "halal", label: "Halal" },
  { key: "glutenfree", label: "Gluten-free" },
];

// ---------- Overpass ----------

async function overpassOnce(endpoint, query, signal) {
  const t0 = Date.now();
  const host = new URL(endpoint).host;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "data=" + encodeURIComponent(query),
      signal,
    });
    if (!res.ok) throw new Error(`Map data server busy (${res.status})`);
    const data = await res.json().catch(() => {
      throw new Error("Map data server busy (error page)");
    });
    // A timed-out or overloaded query still answers "200 OK", with a "remark" and no places.
    if (data.remark && /error|timed out|out of memory|runtime/i.test(data.remark)) throw new Error("Map data server busy (timeout)");
    return data;
  } catch (e) {
    if (e.name !== "AbortError") report("overpass-fail", { host, error: String(e.message || e).slice(0, 200), ms: Date.now() - t0 });
    throw e;
  }
}

// Try the map servers one at a time. If one fails, move straight to the next. If one is just slow,
// leave it running but also ask the next one after a while, and use whichever answers first.
// Each server gets plenty of time: a slow answer is better than none.
function overpass(query, { hedgeMs = 12000, timeoutMs = 75000, servers = OVERPASS } = {}) {
  return new Promise((resolve, reject) => {
    const ctrls = [];
    let started = 0;
    let failed = 0;
    let lastErr;
    let done = false;
    let hedge;
    const finish = (fn, v) => {
      if (done) return;
      done = true;
      clearTimeout(hedge);
      clearTimeout(timer);
      ctrls.forEach((c) => c.abort());
      fn(v);
    };
    const fail = () =>
      finish(
        reject,
        new Error(lastErr?.message?.includes("busy") ? lastErr.message + ". Try again in a minute." : "Couldn't load nearby places. Check your connection and try again.")
      );
    const start = () => {
      if (done || started >= servers.length) return;
      const c = new AbortController();
      ctrls.push(c);
      overpassOnce(servers[started++], query, c.signal).then(
        (v) => finish(resolve, v),
        (e) => {
          lastErr = e;
          if (++failed >= servers.length) fail();
          else if (failed >= started) start();
        }
      );
      clearTimeout(hedge);
      hedge = setTimeout(start, hedgeMs);
    };
    const timer = setTimeout(() => {
      lastErr = new Error("Map data server busy (slow)");
      fail();
    }, timeoutMs);
    start();
  });
}

// Our own server keeps a shared copy of each area, so only the first person nearby waits on OpenStreetMap.
// It answers right away either way; if it's slow or down we just skip it.
async function sharedGet(cell, radius) {
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), 4000);
  try {
    const res = await fetch(`/api/nearby?cell=${cell}&r=${radius}`, { signal: c.signal });
    if (!res.ok) return null;
    const list = await res.json();
    return Array.isArray(list) && list.length ? list : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function sharedPut(cell, radius, list) {
  try {
    const body = JSON.stringify(list);
    if (body.length > 1800000) return;
    fetch(`/api/nearby?cell=${cell}&r=${radius}`, { method: "POST", headers: { "Content-Type": "application/json" }, body }).catch(() => {});
  } catch {}
}

async function fetchFromOverpass(loc, radiusMiles) {
  const around = `(around:${Math.round(radiusMiles * 1609.34)},${loc.lat},${loc.lon})`;
  const food = await overpass(
    `[out:json][timeout:60];nwr["amenity"~"^(fast_food|restaurant|cafe|food_court|ice_cream)$"]["name"]${around};out center tags 2500;`
  );
  // Gas stations are a bonus: asked only after the restaurants are in, from one server, and skipped if slow.
  const stores = await overpass(
    `[out:json][timeout:10];nwr["shop"="convenience"]["brand"~"^(${STORE_BRANDS})$",i]${around};out center tags 300;`,
    { timeoutMs: 8000, hedgeMs: 99999, servers: OVERPASS.slice(0, 1) }
  ).catch(() => ({ elements: [] }));
  const seen = new Set();
  return [...food.elements, ...stores.elements].map(slim).filter((r) => r && !seen.has(r.id) && seen.add(r.id));
}

function cacheGet(key) {
  try {
    const hit = JSON.parse(localStorage.getItem(key) || "null");
    if (hit && Date.now() - hit.t < CACHE_MIN * 60000) return hit.v;
  } catch {}
  return null;
}
function cacheSet(key, v) {
  try {
    localStorage.setItem(key, JSON.stringify({ t: Date.now(), v }));
  } catch {
    // storage full: clear old place caches and move on
    Object.keys(localStorage).filter((k) => /^places\d?:/.test(k)).forEach((k) => localStorage.removeItem(k));
    try {
      localStorage.setItem(key, JSON.stringify({ t: Date.now(), v }));
    } catch {}
  }
}

export async function fetchNearby(loc, radiusMiles) {
  // Snap to a ~0.7 mile grid and search a little wider, so nearby people share the same search.
  const cLat = Math.round(loc.lat * 100) / 100;
  const cLon = Math.round(loc.lon * 100) / 100;
  const cell = `${cLat.toFixed(2)},${cLon.toFixed(2)}`;
  const radii = [3, 5, 10, 15];
  const r = radii.find((x) => x >= radiusMiles) || 15;
  // A saved bigger search covers a smaller one.
  let raw = null;
  for (const x of radii) if (x >= r && !raw?.length) raw = cacheGet(`places5:${cell}:${x}`);
  if (!raw?.length) {
    const t0 = Date.now();
    raw = await sharedGet(cell, r + 0.5);
    if (raw) report("load", { source: "shared", n: raw.length, ms: Date.now() - t0 });
    else {
      // If every map server says "busy" right away, wait a moment and try again (up to 3 rounds)
      // before showing an error.
      for (let round = 1; ; round++) {
        try {
          raw = await fetchFromOverpass({ lat: cLat, lon: cLon }, r + 0.5);
          break;
        } catch (e) {
          if (round < 3 && Date.now() - t0 < 40000) {
            await new Promise((ok) => setTimeout(ok, 4000 * round));
            continue;
          }
          report("load-fail", { error: String(e.message).slice(0, 200), ms: Date.now() - t0, r, rounds: round });
          throw e;
        }
      }
      report("load", { source: "map", n: raw.length, ms: Date.now() - t0, r });
      if (raw.length) sharedPut(cell, r + 0.5, raw);
    }
    if (raw.length) cacheSet(`places5:${cell}:${r}`, raw); // never remember an empty result
  }
  return dedupe(raw).map((p) => enrich(p, loc));
}

// OpenStreetMap often has the same restaurant twice: a pin and the building outline, or two pins
// someone added. Same name within ~100 m (and not at two different street addresses) = one place.
// Keep the copy with the most info, and fill its gaps from the other.
const DUP_MILES = 0.06;
const nameKey = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
const addrOf = (t) => (t["addr:housenumber"] && t["addr:street"] ? `${t["addr:housenumber"]} ${nameKey(t["addr:street"])}` : null);
export function dedupe(list) {
  const groups = new Map();
  for (const p of list) {
    const k = nameKey(p.tags.name);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(p);
  }
  const out = [];
  for (const items of groups.values()) {
    const kept = [];
    // Richest first, so it's the one that stays.
    items.sort((a, b) => Object.keys(b.tags).length - Object.keys(a.tags).length || (a.id[0] === "n" ? -1 : 1));
    for (const p of items) {
      const same = kept.find((k) => {
        const a = addrOf(k.tags);
        const b = addrOf(p.tags);
        if (a && b) return a === b;
        return milesBetween(k, p) <= DUP_MILES;
      });
      if (same) same.tags = { ...p.tags, ...same.tags };
      else kept.push({ ...p, tags: { ...p.tags } });
    }
    out.push(...kept);
  }
  return out;
}

export async function fetchPlace(id, loc) {
  const types = { n: "node", w: "way", r: "relation" };
  const t = types[id[0]];
  const num = id.slice(1);
  if (!t || !/^\d+$/.test(num)) throw new Error("Unknown place.");
  const key = `place:${id}`;
  let raw = cacheGet(key);
  if (!raw) {
    const data = await overpass(`[out:json][timeout:25];${t}(${num});out center tags;`);
    if (!data.elements.length) throw new Error("That place wasn't found.");
    raw = slim(data.elements[0]);
    cacheSet(key, raw);
  }
  return enrich(raw, loc);
}

// Keep only what we use, so the cache stays small.
function slim(el) {
  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  const t = el.tags || {};
  if (lat == null || !t.name) return null;
  const keep = {};
  for (const k of ["name", "amenity", "shop", "cuisine", "brand", "brand:wikidata", "opening_hours", "phone", "contact:phone", "website", "contact:website", "addr:housenumber", "addr:street", "addr:city", "takeaway", "delivery", "drive_through", "outdoor_seating", "diet:vegetarian", "diet:vegan", "diet:halal", "diet:gluten_free", "payment:cash", "price_range"]) {
    if (t[k]) keep[k] = t[k];
  }
  return { id: el.type[0] + el.id, lat, lon, tags: keep };
}

export function enrich(raw, loc) {
  const t = raw.tags;
  const chainData = findChain(t.brand, t.name);
  const cuisines = (t.cuisine || "").split(/[;,]/).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const cats = new Set();
  for (const c of cuisines) if (CAT_BY_CUISINE.has(c)) cats.add(CAT_BY_CUISINE.get(c));
  if (chainData) cats.add(chainData.cuisine);
  if (!cats.size) {
    const name = t.name.toLowerCase();
    for (const [re, cat] of NAME_HINTS) if (re.test(name)) cats.add(cat);
  }
  if (!cats.size) {
    if (t.amenity === "cafe") cats.add("coffee");
    else if (t.amenity === "ice_cream") cats.add("dessert");
  }
  if (t.shop === "convenience") cats.add("convenience");
  const kind = t.amenity === "restaurant" ? "sit" : "fast";
  let price = chainData?.price ?? (kind === "sit" ? 2 : 1);
  if (t.price_range) price = Math.min(3, Math.max(1, (t.price_range.match(/\$/g) || []).length || price));
  const week = parseHours(t.opening_hours);
  const distance = loc ? milesBetween(loc, raw) : null;
  const place = {
    id: raw.id,
    name: t.name,
    brand: t.brand || null,
    lat: raw.lat,
    lon: raw.lon,
    amenity: t.amenity,
    cuisines,
    categories: [...cats],
    chain: Boolean(chainData || t.brand || t["brand:wikidata"]),
    chainData,
    kind,
    price,
    priceEstimated: !t.price_range && !chainData,
    communityItems: [],
    closedReports: 0,
    avgPrice: avgPrice(chainData?.items),
    topProtein: bestProteinItem(chainData?.items),
    hoursRaw: t.opening_hours || null,
    week,
    hours: hoursStatus(week),
    phone: t.phone || t["contact:phone"] || null,
    website: t.website || t["contact:website"] || null,
    address:
      [[t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" "), t["addr:city"]].filter(Boolean).join(", ") || null,
    // Tagged "yes", or a chain that almost always has one (unless the map says it doesn't).
    driveThrough: t.drive_through === "yes" || (t.drive_through !== "no" && Boolean(chainData?.driveThru)),
    driveThruLikely: t.drive_through !== "yes" && t.drive_through !== "no" && Boolean(chainData?.driveThru),
    delivery: t.delivery === "yes",
    vegFriendly: ["yes", "only"].includes(t["diet:vegetarian"]) || ["yes", "only"].includes(t["diet:vegan"]),
    distance,
    driveMin: distance != null ? driveMinutes(distance) : null,
    walkMin: distance != null ? walkMinutes(distance) : null,
    hoursSource: t.opening_hours ? "map" : null,
    diets: dietsFor(t, cuisines, chainData),
  };
  refreshDerived(place);
  return place;
}

// Which diets a place has options for, from map tags, its food type, its name and known chains.
function dietsFor(t, cuisines, chainData) {
  const yes = (v) => ["yes", "only", "limited"].includes(v);
  const out = new Set(chainData?.diets || []);
  const name = (t.name || "").toLowerCase();
  if (yes(t["diet:vegan"]) || cuisines.includes("vegan") || /\bvegan\b/.test(name)) out.add("vegan");
  if (out.has("vegan") || yes(t["diet:vegetarian"]) || /\b(vegetarian|veggie)\b/.test(name) ||
      cuisines.some((c) => ["vegetarian", "indian", "falafel", "pizza", "salad"].includes(c))) out.add("vegetarian");
  if (["yes", "only"].includes(t["diet:halal"]) || cuisines.includes("halal") || /\bhalal\b/.test(name)) out.add("halal");
  if (yes(t["diet:gluten_free"]) || /gluten.?free/.test(name)) out.add("glutenfree");
  return [...out];
}

// Use hours someone added on Munchies (they also fix wrong hours from the map).
export function applyCommunityHours(p, hours) {
  const week = hours && parseHours(hours);
  if (!week) return;
  p.hoursRaw = hours;
  p.week = week;
  p.hoursSource = "community";
  p.hours = hoursStatus(week);
}

// Merge community menu items, hours and "closed" reports into places, then refresh derived fields.
export function applySummary(places, summary) {
  for (const p of places) {
    const s = summary[p.id];
    if (!s) continue;
    p.communityItems = s.items || [];
    p.closedReports = s.closedReports || 0;
    applyCommunityHours(p, s.hours);
    refreshDerived(p);
  }
}

// Food styles that are easy to eat healthy at, even when we don't have the menu.
const HEALTHY_CUISINES = new Set(["salad", "healthy", "vegetarian", "vegan", "juice", "smoothie", "bowl", "poke", "sushi", "japanese", "vietnamese", "pho", "mediterranean", "greek", "lebanese", "middle_eastern", "falafel", "hawaiian", "acai"]);
const HEALTHY_NAME = /\b(salads?|sushi|poke|pho|mediterranean|greek|juice|smoothies?|acai|açaí|vegan|veggie|greens|fresh)\b/i;

// Typical price of one meal when there's no menu: by price level and type of place.
function estimateMealPrice(p) {
  if (p.categories.includes("convenience")) return 7;
  if (p.amenity === "ice_cream") return 7;
  if (p.amenity === "cafe") return p.price >= 2 ? 12 : 8;
  // No price info on the map: a typical local spot.
  if (p.priceEstimated) return p.kind === "sit" ? 16 : 10;
  if (p.price >= 3) return 40;
  if (p.price === 2) return 22;
  return p.kind === "sit" ? 15 : 10;
}

export function refreshDerived(p) {
  const items = placeItems(p);
  p.topProtein = bestProteinItem(items);
  p.avgPrice = avgPrice(items);
  p.hasMenu = items.length > 0;
  // Price per meal: from the menu when we have one, otherwise an estimate.
  p.mealPriceEstimated = p.avgPrice == null && !p.chainData?.mealPrice;
  p.mealPrice = p.chainData?.mealPrice ?? p.avgPrice ?? estimateMealPrice(p);
  // "Healthy options": a menu with at least one healthy meal, or a naturally healthy style of food.
  const healthyChain = Boolean(p.chainData?.healthy);
  p.healthyPick = healthiestItem(items, healthyChain);
  const healthyStyle = p.cuisines.some((c) => HEALTHY_CUISINES.has(c)) || HEALTHY_NAME.test(p.name);
  const healthy = Boolean(p.healthyPick) || healthyChain || healthyStyle;
  p.categories = p.categories.filter((c) => c !== "healthy");
  if (healthy) p.categories.push("healthy");
}

export const directionsUrl = (p) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`;

// The small bundle saved with a group pick, so others can see it without reloading map data.
export const pickInfo = (p) => ({
  cats: p.categories,
  kind: p.kind,
  price: p.price,
  chain: p.chain,
  lat: +p.lat.toFixed(5),
  lon: +p.lon.toFixed(5),
});
