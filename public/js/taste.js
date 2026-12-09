// Group "taste": learns from a group's past sessions which places it goes for, and ranks those first
// while the group is picking. The server sends a score per past place (wins, thumbs-up and picks
// count for it; thumbs-down and vetoes against; recent sessions count more). Here we match those
// scores to the places on screen: the exact place, the same chain at any location, and the kinds
// of food the group tends to choose.
import { findChain } from "./menus.js";
import { categoryInfo } from "./places.js";

const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
const brandKey = (name) => findChain(name)?.key || norm(name);

const SAME_CHAIN = 0.8; // another location of a chain the group likes
const FOOD_TYPE = 0.15; // the kind of food the group likes

export function prepareTaste(data) {
  if (!data?.places?.length) return null;
  const byId = new Map();
  const byBrand = new Map();
  for (const p of data.places) {
    byId.set(p.placeId, p);
    const k = brandKey(p.name);
    const b = byBrand.get(k) || { score: 0, wins: 0, picks: 0, up: 0, down: 0, name: p.name, ids: new Set() };
    b.score += p.score;
    b.wins += p.wins;
    b.picks += p.picks;
    b.up += p.up;
    b.down += p.down;
    b.ids.add(p.placeId);
    byBrand.set(k, b);
  }
  return { byId, byBrand, cats: data.cats || {}, sessions: data.sessions || 0 };
}

const times = (n) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

// Returns { score, reason } for a place, or null when the group's history says nothing about it.
export function tasteFor(place, taste) {
  if (!taste) return null;
  const exact = taste.byId.get(place.id);
  const brand = taste.byBrand.get(brandKey(place.name));
  // Only count other locations of the same chain (the exact place is already counted).
  const other = brand ? brand.score - (exact?.score || 0) : 0;
  const catScore = Math.max(0, ...(place.categories || []).map((c) => taste.cats[c] || 0));
  // "history" is what decides the order: this exact place, or the same chain somewhere else.
  const history = (exact?.score || 0) + SAME_CHAIN * other;
  const score = history + FOOD_TYPE * catScore;
  if (!exact && !other && !catScore) return null;

  let reason = "";
  const src = exact || brand;
  if (src && (exact?.score || other) < 0) reason = src.down ? "Your group gave this a thumbs down before" : "Someone in your group vetoed this before";
  else if (src?.wins) reason = `Your group went here ${times(src.wins)}${exact ? "" : " (another location)"}`;
  else if (src?.up) reason = "Your group gave this a thumbs up";
  else if (src?.picks) reason = `Picked ${times(src.picks)} in past votes`;
  else if (catScore > 0) {
    const top = [...(place.categories || [])].sort((a, b) => (taste.cats[b] || 0) - (taste.cats[a] || 0))[0];
    reason = `Your group often goes for ${(categoryInfo(top)?.label || "this kind of food").toLowerCase()}`;
  }
  return { score, history, reason };
}
