// College money: places near campus that take a school's card (like Gonzaga's Bulldog Bucks / Zagbucks).
// A place only counts if it's near that school's campus, so a Gonzaga student who's home for break
// won't see "Takes Bulldog Bucks" on places back home.
import { api, state } from "./core.js";
import { milesBetween } from "./places.js";

const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");

let collegesP = null;
export function loadColleges() {
  if (!collegesP) collegesP = api("/colleges").then((d) => d.colleges).catch(() => ((collegesP = null), []));
  return collegesP;
}

// Load the signed-in person's college and its list of places. Resolves to the prepared data or null.
let loadedFor = undefined;
let loadingP = null;
export function ensureCollege() {
  const key = state.user?.college || null;
  if (key === loadedFor) return loadingP || Promise.resolve(state.college);
  loadedFor = key;
  if (!key) {
    state.college = null;
    loadingP = null;
    return Promise.resolve(null);
  }
  loadingP = Promise.all([loadColleges(), api(`/colleges/${encodeURIComponent(key)}/places`).catch(() => ({ places: [] }))]).then(([list, data]) => {
    const c = list.find((x) => x.key === key);
    if (!c || loadedFor !== key) return state.college;
    state.college = {
      ...c,
      label: c.nickname ? `${c.cardName} (${c.nickname})` : c.cardName,
      short: c.nickname || c.cardName,
      ids: new Map(data.places.filter((p) => p.placeId).map((p) => [p.placeId, p])),
      names: data.places.filter((p) => p.nameKey),
    };
    return state.college;
  });
  return loadingP;
}

export const nearCampus = (point, extra = 0) => {
  const c = state.college;
  return Boolean(c && point && milesBetween(point, { lat: c.lat, lon: c.lon }) <= c.radiusMi + extra);
};

// Does this place take the person's college money? Returns the matching row, or null.
export function cardMatch(place) {
  const c = state.college;
  if (!c || !nearCampus(place, 2)) return null;
  const exact = c.ids.get(place.id);
  if (exact) return exact;
  // Chains on the official list only count near campus, not every location in town.
  if (!nearCampus(place, 0.5)) return null;
  // Names on the official list match any spelling of that place: "Domino's" matches "Domino's Pizza",
  // "Rincon Tapatio" matches "El Rincón Tapatío". Short names have to start the name.
  const names = [norm(place.name), norm(place.brand)].filter(Boolean);
  const hit = (n, key) => (key.length >= 6 ? n.includes(key) : n.startsWith(key));
  return c.names.find((r) => names.some((n) => hit(n, r.nameKey))) || null;
}

export function resetCollege() {
  collegesP = null;
  loadedFor = undefined;
  loadingP = null;
}
