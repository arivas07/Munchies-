import { fetchNearby, fetchPlace, getBrowserLocation, geocode, CATEGORIES, categoryInfo, directionsUrl, pickInfo } from "./places.js";
import { hoursStatus, weekLines } from "./hours.js";
import { MENU_DATA_NOTE } from "./menus.js";

// ---------- helpers ----------

const $ = (sel, el = document) => el.querySelector(sel);
const view = () => $("#view");
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const money = (n) => (n == null ? "" : `$${n.toFixed(2)}`);
const dollars = (n) => "$".repeat(n);
const load = (k) => {
  try {
    return JSON.parse(localStorage.getItem("munchies:" + k));
  } catch {
    return null;
  }
};
const save = (k, v) => localStorage.setItem("munchies:" + k, JSON.stringify(v));

function toast(msg, kind = "") {
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.textContent = msg;
  $("#toasts").appendChild(el);
  setTimeout(() => el.classList.add("show"), 10);
  setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => el.remove(), 300);
  }, 3200);
}

async function api(path, { method = "GET", body } = {}) {
  const res = await fetch("/api" + path, {
    method,
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  });
  let data = {};
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

const go = (hash) => {
  if (location.hash === hash) render();
  else location.hash = hash;
};

// ---------- state ----------

const DEFAULT_FILTERS = {
  q: "",
  distance: 5,
  prices: [],
  kind: "any",
  chain: "any",
  openNow: false,
  late: false,
  macros: false,
  protein: false,
  cats: [],
  sort: "distance",
};

const state = {
  user: undefined,
  loc: load("loc"),
  places: [],
  fetchedKey: null,
  loading: false,
  error: null,
  filters: { ...DEFAULT_FILTERS, ...(load("filters") || {}), q: "" },
  picking: load("picking"), // { sessionId, groupName }
  myPicks: new Set(),
  timer: null,
  renderId: 0,
};

const FETCH_RADII = [3, 5, 10, 15];
const fetchRadiusFor = (d) => FETCH_RADII.find((r) => r >= d) || 15;

// ---------- header / auth ----------

async function loadUser() {
  try {
    const { user } = await api("/me");
    state.user = user;
  } catch {
    state.user = null;
  }
  renderHeader();
}

function renderHeader() {
  const route = (location.hash.split("?")[0].split("/")[1] || "");
  const nav = $("#nav");
  const acct = state.user
    ? `<span class="who">👋 ${esc(state.user.displayName)}</span><button class="link" data-action="logout">Log out</button>`
    : `<a class="btn small" href="#/login">Log in</a>`;
  nav.innerHTML = `
    <a href="#/" class="${route === "" || route === "place" ? "active" : ""}">Find food</a>
    <a href="#/groups" class="${["groups", "group", "session"].includes(route) ? "active" : ""}">Groups</a>
    ${acct}`;
}

document.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-action='logout']");
  if (!btn) return;
  await api("/auth/logout", { method: "POST" }).catch(() => {});
  state.user = null;
  state.picking = null;
  save("picking", null);
  renderHeader();
  go("#/");
});

// ---------- router ----------

function render() {
  clearInterval(state.timer);
  state.timer = null;
  state.renderId++;
  renderHeader();
  const parts = location.hash.replace(/^#\/?/, "").split("?")[0].split("/");
  const [page, arg] = parts;
  window.scrollTo(0, 0);
  if (!page) return renderDiscover();
  if (page === "place") return renderPlace(decodeURIComponent(arg || ""));
  if (page === "login") return renderLogin();
  if (page === "groups") return renderGroups();
  if (page === "group") return renderGroup(Number(arg));
  if (page === "session") return renderSession(Number(arg));
  if (page === "join") return renderJoin(arg);
  view().innerHTML = `<div class="empty"><h2>Page not found</h2><a class="btn" href="#/">Find food</a></div>`;
}

// ---------- discover ----------

function locationBar() {
  if (!state.loc) {
    return `
      <section class="locate">
        <h1>Hungry? Let's find food nearby.</h1>
        <p class="muted">Late-night spots, cheap eats and high-protein picks near you.</p>
        <div class="locate-actions">
          <button class="btn" data-action="use-location">📍 Use my location</button>
          <span class="muted">or</span>
          <form class="inline-form" data-form="geocode">
            <input name="q" placeholder="City or ZIP code" aria-label="City or ZIP code" required>
            <button class="btn ghost">Go</button>
          </form>
        </div>
      </section>`;
  }
  return `
    <div class="locbar">
      <span>📍 Near <strong>${esc(state.loc.label)}</strong></span>
      <button class="link" data-action="use-location">Update location</button>
      <form class="inline-form small" data-form="geocode">
        <input name="q" placeholder="City or ZIP" aria-label="Search another city or ZIP">
        <button class="btn small ghost">Go</button>
      </form>
    </div>`;
}

function pickingBanner() {
  if (!state.picking) return "";
  return `
    <div class="picking-banner">
      <div>🗳️ Picking for <strong>${esc(state.picking.groupName)}</strong> — tap <strong>+ Pick</strong> on every place you'd go to.
        <span class="muted">(${state.myPicks.size} picked)</span></div>
      <div class="row">
        <a class="btn small" href="#/session/${state.picking.sessionId}">Done → see results</a>
        <button class="link" data-action="stop-picking">Stop picking</button>
      </div>
    </div>`;
}

function filtersHtml() {
  const f = state.filters;
  const chip = (attr, val, label, on) =>
    `<button class="chip ${on ? "on" : ""}" data-${attr}="${esc(val)}" aria-pressed="${on}">${label}</button>`;
  return `
    <section class="filters ${state.filtersOpen ? "expanded" : ""}" aria-label="Filters">
      <div class="filter-row">
        <button class="chip toggle-filters" data-action="toggle-filters" aria-expanded="${!!state.filtersOpen}">⚙️ Filters${activeCount() ? ` (${activeCount()})` : ""}</button>
        <input type="search" class="search" data-filter="q" placeholder="Search places or food…" value="${esc(f.q)}" aria-label="Search">
        <label class="sort">Sort
          <select data-filter="sort">
            <option value="distance" ${f.sort === "distance" ? "selected" : ""}>Closest</option>
            <option value="price" ${f.sort === "price" ? "selected" : ""}>Cheapest</option>
            <option value="protein" ${f.sort === "protein" ? "selected" : ""}>Most protein per $</option>
            <option value="name" ${f.sort === "name" ? "selected" : ""}>A–Z</option>
          </select>
        </label>
      </div>
      <div class="filter-row extra">
        <label class="range">Within <strong data-out="distance">${f.distance} mi</strong>
          <input type="range" min="1" max="15" step="1" value="${f.distance}" data-filter="distance" aria-label="Maximum distance in miles">
        </label>
        <div class="group" role="group" aria-label="Price">
          ${[1, 2, 3].map((p) => chip("price", p, dollars(p), f.prices.includes(p))).join("")}
        </div>
        <div class="group" role="group" aria-label="Type">
          ${chip("kind", "fast", "⚡ Fast", f.kind === "fast")}
          ${chip("kind", "sit", "🪑 Sit-down", f.kind === "sit")}
        </div>
        <div class="group" role="group" aria-label="Chain or local">
          ${chip("chain", "chain", "Chains", f.chain === "chain")}
          ${chip("chain", "local", "🏠 Local", f.chain === "local")}
        </div>
      </div>
      <div class="filter-row extra">
        ${chip("toggle", "openNow", "🟢 Open now", f.openNow)}
        ${chip("toggle", "late", "🌙 Open late", f.late)}
        ${chip("toggle", "macros", "📊 Has macros", f.macros)}
        ${chip("toggle", "protein", "💪 30g+ protein", f.protein)}
        <button class="link" data-action="reset-filters">Reset</button>
      </div>
      <div class="filter-row cats extra" role="group" aria-label="Food type">
        ${CATEGORIES.map((c) => chip("cat", c.key, `${c.emoji} ${c.label}`, f.cats.includes(c.key))).join("")}
      </div>
    </section>`;
}

function activeCount() {
  const f = state.filters;
  return (
    (f.distance !== DEFAULT_FILTERS.distance) + f.prices.length + (f.kind !== "any") + (f.chain !== "any") +
    f.openNow + f.late + f.macros + f.protein + f.cats.length
  );
}

function applyFilters(list, f) {
  const now = new Date();
  for (const p of list) p.hours = hoursStatus(p.week, now);
  let out = list.filter((p) => p.distance <= f.distance);
  if (f.q) {
    const q = f.q.toLowerCase();
    out = out.filter((p) =>
      [p.name, ...p.cuisines, ...p.categories.map((c) => categoryInfo(c)?.label || "")].join(" ").toLowerCase().includes(q)
    );
  }
  if (f.prices.length) out = out.filter((p) => f.prices.includes(p.price));
  if (f.kind !== "any") out = out.filter((p) => p.kind === f.kind);
  if (f.chain === "chain") out = out.filter((p) => p.chain);
  if (f.chain === "local") out = out.filter((p) => !p.chain);
  if (f.openNow) out = out.filter((p) => p.hours.open === true);
  if (f.late) out = out.filter((p) => p.hours.late);
  if (f.macros) out = out.filter((p) => p.chainData);
  if (f.protein) out = out.filter((p) => p.topProtein && p.topProtein.p >= 30);
  if (f.cats.length) out = out.filter((p) => p.categories.some((c) => f.cats.includes(c)));

  const ppd = (p) => (p.chainData ? Math.max(...p.chainData.items.map((i) => i.p / i.price)) : -1);
  const sorters = {
    distance: (a, b) => a.distance - b.distance,
    price: (a, b) => a.price - b.price || (a.avgPrice ?? 99) - (b.avgPrice ?? 99) || a.distance - b.distance,
    protein: (a, b) => ppd(b) - ppd(a) || a.distance - b.distance,
    name: (a, b) => a.name.localeCompare(b.name),
  };
  return out.sort(sorters[f.sort] || sorters.distance);
}

function placeCard(p) {
  const cats = p.categories.map((c) => categoryInfo(c)).filter(Boolean);
  const catText = cats.length ? cats.map((c) => `${c.emoji} ${c.label}`).join(" · ") : "🍴 Food";
  const statusClass = p.hours.open === true ? (p.hours.closingSoon ? "soon" : "open") : p.hours.open === false ? "closed" : "unknown";
  const macro = p.topProtein
    ? `<div class="macro-hint">💪 ${esc(p.topProtein.name)} — <strong>${p.topProtein.p}g protein</strong> · ${p.topProtein.cal} cal · ${money(p.topProtein.price)}</div>`
    : `<div class="macro-hint none">Menu & macros not added yet</div>`;
  const picked = state.myPicks.has(p.id);
  return `
    <article class="card">
      <a class="card-main" href="#/place/${esc(p.id)}">
        <div class="card-top">
          <h3>${esc(p.name)}</h3>
          <span class="price" title="${p.priceEstimated ? "Estimated price level" : "Price level"}">${dollars(p.price)}${p.priceEstimated ? "<sup>~</sup>" : ""}</span>
        </div>
        <div class="meta">${catText}</div>
        <div class="meta">${p.distance.toFixed(1)} mi · ~${p.driveMin} min drive · ${p.kind === "sit" ? "Sit-down" : "Fast food"} · ${p.chain ? "Chain" : "Local"}</div>
        <div class="status ${statusClass}">${esc(p.hours.label)}</div>
        ${macro}
      </a>
      <div class="card-actions">
        <a class="btn small ghost" href="${directionsUrl(p)}" target="_blank" rel="noopener">Directions</a>
        ${state.picking ? `<button class="btn small ${picked ? "picked" : ""}" data-pick="${esc(p.id)}">${picked ? "✓ Picked" : "+ Pick"}</button>` : ""}
      </div>
    </article>`;
}

function renderResults() {
  const el = $("#results");
  if (!el) return;
  const meta = $("#results-meta");
  if (state.loading) {
    meta.textContent = "";
    el.innerHTML = Array.from({ length: 6 }, () => `<div class="card skeleton"></div>`).join("");
    return;
  }
  if (state.error) {
    meta.textContent = "";
    el.innerHTML = `<div class="empty"><p>${esc(state.error)}</p><button class="btn" data-action="retry">Try again</button></div>`;
    return;
  }
  const list = applyFilters(state.places, state.filters);
  const hidden = state.filters.openNow || state.filters.late ? " · places with unknown hours are hidden" : "";
  meta.textContent = `${list.length} place${list.length === 1 ? "" : "s"} within ${state.filters.distance} mi${hidden}`;
  el.innerHTML = list.length
    ? list.slice(0, 150).map(placeCard).join("")
    : `<div class="empty"><p>Nothing matches those filters. Try a bigger distance or fewer filters.</p><button class="btn ghost" data-action="reset-filters">Reset filters</button></div>`;
  const banner = $("#picking-slot");
  if (banner) banner.innerHTML = pickingBanner();
}

async function loadPlaces() {
  if (!state.loc) return;
  const radius = fetchRadiusFor(state.filters.distance);
  const key = `${state.loc.lat},${state.loc.lon},${radius}`;
  if (state.fetchedKey && state.fetchedKey === key) return renderResults();
  // Already have a bigger radius for the same spot? Reuse it.
  if (state.fetchedKey) {
    const [la, lo, r] = state.fetchedKey.split(",").map(Number);
    if (la === state.loc.lat && lo === state.loc.lon && r >= radius) return renderResults();
  }
  state.loading = true;
  state.error = null;
  renderResults();
  try {
    state.places = await fetchNearby(state.loc, radius);
    state.fetchedKey = key;
  } catch (e) {
    state.error = e.message;
  }
  state.loading = false;
  renderResults();
}

async function syncPicks() {
  if (!state.picking || !state.user) {
    state.myPicks = new Set();
    return;
  }
  try {
    const data = await api(`/sessions/${state.picking.sessionId}`);
    if (data.session.status !== "open") {
      state.picking = null;
      save("picking", null);
      state.myPicks = new Set();
      return;
    }
    state.myPicks = new Set(data.myPicks.map((p) => p.placeId));
  } catch {
    state.picking = null;
    save("picking", null);
  }
}

async function renderDiscover() {
  view().innerHTML = `
    ${locationBar()}
    <div id="picking-slot">${pickingBanner()}</div>
    ${state.loc ? filtersHtml() + `<p class="muted small" id="results-meta"></p><div id="results" class="grid"></div>` : ""}`;
  bindDiscover();
  if (state.picking) syncPicks().then(renderResults);
  loadPlaces();
}

let qTimer;
function bindDiscover() {
  const root = view();
  root.oninput = (e) => {
    const t = e.target;
    if (t.dataset.filter === "q") {
      clearTimeout(qTimer);
      qTimer = setTimeout(() => {
        state.filters.q = t.value.trim();
        renderResults();
      }, 150);
    }
    if (t.dataset.filter === "distance") {
      state.filters.distance = Number(t.value);
      $("[data-out='distance']").textContent = `${t.value} mi`;
      save("filters", state.filters);
      renderResults();
    }
  };
  root.onchange = (e) => {
    const t = e.target;
    if (t.dataset.filter === "distance") loadPlaces();
    if (t.dataset.filter === "sort") {
      state.filters.sort = t.value;
      save("filters", state.filters);
      renderResults();
    }
  };
  root.onsubmit = async (e) => {
    const form = e.target;
    if (form.dataset.form !== "geocode") return;
    e.preventDefault();
    const q = form.q.value.trim();
    if (!q) return;
    try {
      setLocation(await geocode(q));
    } catch (err) {
      toast(err.message, "error");
    }
  };
  root.onclick = async (e) => {
    const t = e.target.closest("button, [data-action]");
    if (!t) return;
    const f = state.filters;
    const toggleIn = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
    if (t.dataset.price) f.prices = toggleIn(f.prices, Number(t.dataset.price));
    else if (t.dataset.kind) f.kind = f.kind === t.dataset.kind ? "any" : t.dataset.kind;
    else if (t.dataset.chain) f.chain = f.chain === t.dataset.chain ? "any" : t.dataset.chain;
    else if (t.dataset.toggle) f[t.dataset.toggle] = !f[t.dataset.toggle];
    else if (t.dataset.cat) f.cats = toggleIn(f.cats, t.dataset.cat);
    else if (t.dataset.pick) return togglePick(t.dataset.pick, t);
    else if (t.dataset.action === "use-location") return useMyLocation(t);
    else if (t.dataset.action === "toggle-filters") state.filtersOpen = !state.filtersOpen;
    else if (t.dataset.action === "reset-filters") {
      state.filters = { ...DEFAULT_FILTERS };
      save("filters", state.filters);
      return renderDiscover();
    } else if (t.dataset.action === "retry") {
      state.fetchedKey = null;
      return loadPlaces();
    } else if (t.dataset.action === "stop-picking") {
      state.picking = null;
      save("picking", null);
      return renderDiscover();
    } else return;
    save("filters", f);
    // Update chip states without re-rendering the inputs
    const filters = $(".filters");
    if (filters) filters.outerHTML = filtersHtml();
    renderResults();
  };
}

async function useMyLocation(btn) {
  btn.disabled = true;
  const old = btn.textContent;
  btn.textContent = "Finding you…";
  try {
    setLocation(await getBrowserLocation());
  } catch (e) {
    toast(e.message + " Type a city or ZIP instead.", "error");
    btn.disabled = false;
    btn.textContent = old;
  }
}

function setLocation(loc) {
  state.loc = { lat: +loc.lat.toFixed(4), lon: +loc.lon.toFixed(4), label: loc.label };
  save("loc", state.loc);
  state.fetchedKey = null;
  renderDiscover();
}

async function togglePick(placeId, btn) {
  const place = state.places.find((p) => p.id === placeId) || state.currentPlace;
  if (!place || !state.picking) return;
  btn.disabled = true;
  const sid = state.picking.sessionId;
  try {
    if (state.myPicks.has(placeId)) {
      await api(`/sessions/${sid}/picks/${encodeURIComponent(placeId)}`, { method: "DELETE" });
      state.myPicks.delete(placeId);
    } else {
      await api(`/sessions/${sid}/picks`, { method: "POST", body: { placeId, name: place.name, info: pickInfo(place) } });
      state.myPicks.add(placeId);
    }
  } catch (e) {
    toast(e.message, "error");
    if (e.status === 409 || e.status === 404) {
      state.picking = null;
      save("picking", null);
    }
  }
  btn.disabled = false;
  const picked = state.myPicks.has(placeId);
  btn.classList.toggle("picked", picked);
  btn.textContent = picked ? "✓ Picked" : "+ Pick";
  const banner = $("#picking-slot");
  if (banner) banner.innerHTML = pickingBanner();
}

// ---------- place page ----------

async function renderPlace(id) {
  const myRender = state.renderId;
  view().innerHTML = `<a class="back" href="#/">← Back to results</a><div class="card skeleton tall"></div>`;
  let place = state.places.find((p) => p.id === id);
  if (!place) {
    try {
      place = await fetchPlace(id, state.loc);
    } catch (e) {
      if (myRender !== state.renderId) return;
      view().innerHTML = `<a class="back" href="#/">← Back</a><div class="empty"><p>${esc(e.message)}</p></div>`;
      return;
    }
  }
  if (myRender !== state.renderId) return;
  if (state.picking && !state.myPicks.size) await syncPicks();
  state.currentPlace = place;
  place.hours = hoursStatus(place.week);
  const cats = place.categories.map((c) => categoryInfo(c)).filter(Boolean);
  const lines = weekLines(place.week);
  const picked = state.myPicks.has(place.id);
  const statusClass = place.hours.open === true ? (place.hours.closingSoon ? "soon" : "open") : place.hours.open === false ? "closed" : "unknown";

  view().innerHTML = `
    <a class="back" href="#/">← Back to results</a>
    <div id="picking-slot">${pickingBanner()}</div>
    <section class="place-head">
      <div>
        <h1>${esc(place.name)}</h1>
        <div class="meta">${cats.map((c) => `${c.emoji} ${c.label}`).join(" · ") || "🍴 Food"} · ${dollars(place.price)}${place.priceEstimated ? " (est.)" : ""}</div>
        <div class="meta">${place.kind === "sit" ? "🪑 Sit-down" : "⚡ Fast food"} · ${place.chain ? "Chain" : "🏠 Local"}${place.driveThrough ? " · 🚗 Drive-through" : ""}${place.delivery ? " · 🛵 Delivery" : ""}${place.vegFriendly ? " · 🌱 Veg-friendly" : ""}</div>
        ${place.distance != null ? `<div class="meta">${place.distance.toFixed(1)} mi away · ~${place.driveMin} min drive</div>` : ""}
        ${place.address ? `<div class="meta">${esc(place.address)}</div>` : ""}
        <div class="status ${statusClass}">${esc(place.hours.label)}</div>
      </div>
      <div class="place-actions">
        <a class="btn" href="${directionsUrl(place)}" target="_blank" rel="noopener">🧭 Directions</a>
        ${place.phone ? `<a class="btn ghost" href="tel:${esc(place.phone.replace(/[^+\d]/g, ""))}">📞 Call</a>` : ""}
        ${place.website && /^https?:\/\//.test(place.website) ? `<a class="btn ghost" href="${esc(place.website)}" target="_blank" rel="noopener">🌐 Website</a>` : ""}
        ${state.picking ? `<button class="btn ${picked ? "picked" : ""}" data-pick="${esc(place.id)}">${picked ? "✓ Picked" : "+ Pick"}</button>` : ""}
      </div>
    </section>
    ${lines.length ? `<details class="hours"><summary>Hours</summary><table>${lines.map((l) => `<tr><td>${l.day}</td><td>${esc(l.text)}</td></tr>`).join("")}</table></details>` : ""}
    <section class="menu" id="menu"></section>`;

  renderMenu(place);
  view().onclick = (e) => {
    const t = e.target.closest("[data-pick]");
    if (t) togglePick(t.dataset.pick, t);
  };
}

function renderMenu(place, opts = { show: "all", sort: "protein" }) {
  const el = $("#menu");
  const chain = place.chainData;
  if (!chain) {
    const q = encodeURIComponent(`${place.name} menu`);
    el.innerHTML = `
      <h2>Menu & macros</h2>
      <div class="empty left">
        <p>We don't have this menu yet. Right now Munchies has menus and macros for big chains only.</p>
        <a class="btn ghost" href="https://www.google.com/search?q=${q}" target="_blank" rel="noopener">Search for the menu</a>
      </div>`;
    return;
  }
  const filters = {
    all: () => true,
    protein: (i) => i.p >= 30,
    light: (i) => i.cal < 600,
    cheap: (i) => i.price < 7,
  };
  const sorters = {
    protein: (a, b) => b.p - a.p,
    ppd: (a, b) => b.p / b.price - a.p / a.price,
    cal: (a, b) => a.cal - b.cal,
    price: (a, b) => a.price - b.price,
  };
  const items = chain.items.filter(filters[opts.show]).sort(sorters[opts.sort]);
  const maxP = Math.max(...chain.items.map((i) => i.p));
  const chip = (v, label) => `<button class="chip ${opts.show === v ? "on" : ""}" data-show="${v}">${label}</button>`;
  el.innerHTML = `
    <div class="menu-head">
      <h2>Menu & macros</h2>
      <label class="sort">Sort
        <select data-menusort>
          <option value="protein" ${opts.sort === "protein" ? "selected" : ""}>Most protein</option>
          <option value="ppd" ${opts.sort === "ppd" ? "selected" : ""}>Protein per $</option>
          <option value="cal" ${opts.sort === "cal" ? "selected" : ""}>Fewest calories</option>
          <option value="price" ${opts.sort === "price" ? "selected" : ""}>Cheapest</option>
        </select>
      </label>
    </div>
    <div class="filter-row">${chip("all", "All")}${chip("protein", "💪 30g+ protein")}${chip("light", "Under 600 cal")}${chip("cheap", "Under $7")}</div>
    <div class="items">
      ${
        items.length
          ? items
              .map(
                (i) => `
        <div class="item">
          <div class="item-top">
            <div><div class="item-name">${esc(i.name)}</div><div class="muted small">${esc(i.cat)}</div></div>
            <div class="item-price">${money(i.price)}</div>
          </div>
          <div class="macros">
            <span class="m cal"><strong>${i.cal}</strong> cal</span>
            <span class="m p"><strong>${i.p}g</strong> protein</span>
            <span class="m c"><strong>${i.c}g</strong> carbs</span>
            <span class="m f"><strong>${i.f}g</strong> fat</span>
          </div>
          <div class="bar"><span style="width:${Math.round((i.p / maxP) * 100)}%"></span></div>
          <div class="muted small">${(i.p / i.price).toFixed(1)}g protein per $ · ${Math.round((i.p * 4 * 100) / i.cal)}% of calories from protein</div>
        </div>`
              )
              .join("")
          : `<p class="muted">No items match.</p>`
      }
    </div>
    <p class="muted small">${MENU_DATA_NOTE} <a href="${esc(chain.nutritionUrl)}" target="_blank" rel="noopener">Official ${esc(chain.name)} nutrition info ↗</a></p>`;
  el.onclick = (e) => {
    const t = e.target.closest("[data-show]");
    if (t) renderMenu(place, { ...opts, show: t.dataset.show });
  };
  el.onchange = (e) => {
    if (e.target.matches("[data-menusort]")) renderMenu(place, { ...opts, sort: e.target.value });
  };
}

// ---------- login ----------

function renderLogin(mode = "login") {
  const next = new URLSearchParams(location.hash.split("?")[1] || "").get("next") || "#/groups";
  if (state.user) return go(next);
  view().innerHTML = `
    <section class="auth">
      <div class="tabs">
        <button class="${mode === "login" ? "on" : ""}" data-mode="login">Log in</button>
        <button class="${mode === "signup" ? "on" : ""}" data-mode="signup">Create account</button>
      </div>
      <form data-form="auth">
        ${mode === "signup" ? `<label>Your name <input name="displayName" maxlength="30" placeholder="What your friends call you" autocomplete="nickname"></label>` : ""}
        <label>Username <input name="username" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_.]+" autocomplete="username" autocapitalize="off"></label>
        <label>Password <input name="password" type="password" required minlength="${mode === "signup" ? 8 : 1}" autocomplete="${mode === "signup" ? "new-password" : "current-password"}"></label>
        ${mode === "signup" ? `<p class="muted small">At least 8 characters. You'll stay logged in on this device.</p>` : ""}
        <button class="btn wide">${mode === "signup" ? "Create account" : "Log in"}</button>
        <p class="error" role="alert"></p>
      </form>
    </section>`;
  view().onclick = (e) => {
    const t = e.target.closest("[data-mode]");
    if (t) renderLogin(t.dataset.mode);
  };
  view().onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const data = Object.fromEntries(new FormData(form));
    const btn = form.querySelector("button");
    btn.disabled = true;
    try {
      const { user } = await api(`/auth/${mode}`, { method: "POST", body: data });
      state.user = user;
      toast(mode === "signup" ? `Welcome, ${user.displayName}!` : `Welcome back, ${user.displayName}!`);
      go(next);
    } catch (err) {
      $(".error", form).textContent = err.message;
      btn.disabled = false;
    }
  };
}

function needLogin(next) {
  view().innerHTML = `
    <div class="empty">
      <h2>Groups need an account</h2>
      <p class="muted">Make an account so your crew can vote on where to eat. You'll stay logged in on this device.</p>
      <a class="btn" href="#/login?next=${encodeURIComponent(next)}">Log in or sign up</a>
    </div>`;
}

// ---------- groups ----------

async function renderGroups() {
  if (state.user === null) return needLogin("#/groups");
  const myRender = state.renderId;
  view().innerHTML = `<h1>Your groups</h1><div class="card skeleton"></div>`;
  let groups;
  try {
    ({ groups } = await api("/groups"));
  } catch (e) {
    if (e.status === 401) return needLogin("#/groups");
    view().innerHTML = `<div class="empty"><p>${esc(e.message)}</p></div>`;
    return;
  }
  if (myRender !== state.renderId) return;
  view().innerHTML = `
    <h1>Your groups</h1>
    <p class="muted">Start a session, everyone picks where they'd go, and Munchies ranks the answers.</p>
    <div class="grid">
      ${
        groups.length
          ? groups
              .map(
                (g) => `
        <a class="card group-card" href="#/group/${g.id}">
          <div class="card-top"><h3>${esc(g.name)}</h3>${g.openSessionId ? `<span class="live">● Live</span>` : ""}</div>
          <div class="meta">${g.memberCount} member${g.memberCount === 1 ? "" : "s"} · code <code>${esc(g.inviteCode)}</code></div>
        </a>`
              )
              .join("")
          : `<div class="empty left"><p>No groups yet. Make one for your friends, or join one with a code.</p></div>`
      }
    </div>
    <div class="two-col">
      <form class="panel" data-form="create">
        <h2>New group</h2>
        <input name="name" placeholder="e.g. Gym Bros, Study Squad" maxlength="40" required aria-label="Group name">
        <button class="btn">Create group</button>
      </form>
      <form class="panel" data-form="join">
        <h2>Join a group</h2>
        <input name="code" placeholder="Invite code" maxlength="6" required autocapitalize="characters" aria-label="Invite code">
        <button class="btn ghost">Join</button>
      </form>
    </div>`;
  view().onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    try {
      if (form.dataset.form === "create") {
        const { group } = await api("/groups", { method: "POST", body: { name: form.name.value } });
        go(`#/group/${group.id}`);
      } else {
        const { group } = await api("/groups/join", { method: "POST", body: { code: form.code.value } });
        toast(`You joined ${group.name}!`);
        go(`#/group/${group.id}`);
      }
    } catch (err) {
      toast(err.message, "error");
    }
  };
}

async function renderJoin(code) {
  if (state.user === null) return needLogin(`#/join/${code}`);
  try {
    const { group } = await api("/groups/join", { method: "POST", body: { code } });
    toast(`You joined ${group.name}!`);
    go(`#/group/${group.id}`);
  } catch (e) {
    if (e.status === 401) return needLogin(`#/join/${code}`);
    view().innerHTML = `<div class="empty"><p>${esc(e.message)}</p><a class="btn" href="#/groups">Your groups</a></div>`;
  }
}

const fmtDate = (ms) =>
  new Date(ms).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function infoLine(info) {
  if (!info) return "";
  const cats = (info.cats || []).map((c) => categoryInfo(c)).filter(Boolean);
  return [cats.map((c) => `${c.emoji} ${c.label}`).join(" · "), info.price ? dollars(info.price) : "", info.kind === "sit" ? "Sit-down" : info.kind ? "Fast food" : ""]
    .filter(Boolean)
    .join(" · ");
}

async function renderGroup(id) {
  if (state.user === null) return needLogin(`#/group/${id}`);
  const myRender = state.renderId;
  view().innerHTML = `<a class="back" href="#/groups">← Groups</a><div class="card skeleton tall"></div>`;
  let data;
  try {
    data = await api(`/groups/${id}`);
  } catch (e) {
    if (e.status === 401) return needLogin(`#/group/${id}`);
    view().innerHTML = `<a class="back" href="#/groups">← Groups</a><div class="empty"><p>${esc(e.message)}</p></div>`;
    return;
  }
  if (myRender !== state.renderId) return;
  const { group, members, openSession, pastSessions, favorites } = data;
  const link = `${location.origin}/#/join/${group.inviteCode}`;
  view().innerHTML = `
    <a class="back" href="#/groups">← Groups</a>
    <section class="place-head">
      <div>
        <h1>${esc(group.name)}</h1>
        <div class="meta">Invite code <code class="big">${esc(group.inviteCode)}</code></div>
      </div>
      <div class="place-actions">
        <button class="btn ghost" data-action="copy">🔗 Copy invite link</button>
      </div>
    </section>
    <section class="panel highlight">
      ${
        openSession
          ? `<h2>🗳️ A session is live</h2><p class="muted">Started ${fmtDate(openSession.createdAt)}. Add your picks and see what everyone wants.</p>
             <a class="btn" href="#/session/${openSession.id}">Open session</a>`
          : `<h2>Hungry?</h2><p class="muted">Start a session. Everyone picks the places they'd go, and Munchies finds what the group wants most.</p>
             <form data-form="start" class="inline-form"><input name="title" placeholder="Optional: e.g. After gym" maxlength="60" aria-label="Session name"><button class="btn">Start a session</button></form>`
      }
    </section>
    <div class="two-col">
      <section class="panel">
        <h2>Members (${members.length})</h2>
        <ul class="list">${members.map((m) => `<li>${esc(m.displayName)} <span class="muted">@${esc(m.username)}</span>${m.id === group.ownerId ? ` <span class="tag">creator</span>` : ""}</li>`).join("")}</ul>
      </section>
      <section class="panel">
        <h2>Group favorites</h2>
        ${
          favorites.length
            ? `<ul class="list">${favorites
                .map((f) => `<li><a href="#/place/${esc(f.placeId)}">${esc(f.name)}</a><div class="muted small">${f.wins ? `Went ${f.wins}× · ` : ""}picked ${f.picks}×</div></li>`)
                .join("")}</ul>`
            : `<p class="muted">Your favorites show up here after a few sessions.</p>`
        }
      </section>
    </div>
    <section class="panel">
      <h2>Past sessions</h2>
      ${
        pastSessions.length
          ? `<ul class="list">${pastSessions
              .map(
                (s) => `<li><a href="#/session/${s.id}">${esc(s.title || "Session")} · ${fmtDate(s.createdAt)}</a>
                  <div class="muted small">${s.finalPlaceName ? `Went to <strong>${esc(s.finalPlaceName)}</strong>` : "No final choice"} · ${s.pickers} voted</div></li>`
              )
              .join("")}</ul>`
          : `<p class="muted">No past sessions yet.</p>`
      }
    </section>
    <button class="link danger" data-action="leave">Leave group</button>`;

  view().onclick = async (e) => {
    const t = e.target.closest("[data-action]");
    if (!t) return;
    if (t.dataset.action === "copy") {
      try {
        await navigator.clipboard.writeText(link);
        toast("Invite link copied — send it to your group chat.");
      } catch {
        prompt("Copy this invite link:", link);
      }
    }
    if (t.dataset.action === "leave" && confirm(`Leave ${group.name}?`)) {
      await api(`/groups/${id}/leave`, { method: "POST" }).catch((err) => toast(err.message, "error"));
      go("#/groups");
    }
  };
  view().onsubmit = async (e) => {
    e.preventDefault();
    try {
      const { session } = await api(`/groups/${id}/sessions`, { method: "POST", body: { title: e.target.elements.title.value } });
      startPicking(session.id, group.name);
    } catch (err) {
      toast(err.message, "error");
    }
  };
}

function startPicking(sessionId, groupName) {
  state.picking = { sessionId, groupName };
  save("picking", state.picking);
  state.myPicks = new Set();
  go("#/");
}

// ---------- session ----------

async function renderSession(id) {
  if (state.user === null) return needLogin(`#/session/${id}`);
  const myRender = state.renderId;
  view().innerHTML = `<div class="card skeleton tall"></div>`;
  const refresh = async () => {
    let data;
    try {
      data = await api(`/sessions/${id}`);
    } catch (e) {
      if (myRender !== state.renderId) return;
      if (e.status === 401) return needLogin(`#/session/${id}`);
      view().innerHTML = `<div class="empty"><p>${esc(e.message)}</p><a class="btn" href="#/groups">Your groups</a></div>`;
      clearInterval(state.timer);
      return;
    }
    if (myRender !== state.renderId) return;
    drawSession(data);
  };
  await refresh();
  if (myRender !== state.renderId) return;
  state.timer = setInterval(() => {
    if (document.visibilityState === "visible") refresh();
  }, 5000);

  view().onclick = async (e) => {
    const t = e.target.closest("button[data-act]");
    if (!t) return;
    const { act, place, name } = t.dataset;
    try {
      if (act === "pick-more") {
        const d = state.lastSession;
        return startPicking(id, d.group.name);
      }
      if (act === "add") {
        const s = state.lastSession.suggestions.find((x) => x.placeId === place);
        await api(`/sessions/${id}/picks`, { method: "POST", body: { placeId: place, name, info: s?.info || null } });
      }
      if (act === "remove") await api(`/sessions/${id}/picks/${encodeURIComponent(place)}`, { method: "DELETE" });
      if (act === "decide") {
        if (!confirm(`Lock it in: ${name}?`)) return;
        await api(`/sessions/${id}/close`, { method: "POST", body: { placeId: place, name } });
        if (state.picking?.sessionId === id) {
          state.picking = null;
          save("picking", null);
        }
      }
      if (act === "reopen") await api(`/sessions/${id}/reopen`, { method: "POST" });
      if (act === "end") {
        if (!confirm("End this session without picking a place?")) return;
        await api(`/sessions/${id}/close`, { method: "POST", body: {} });
      }
      await refresh();
    } catch (err) {
      toast(err.message, "error");
    }
  };
}

function drawSession(d) {
  state.lastSession = d;
  const open = d.session.status === "open";
  const picked = d.members.filter((m) => m.picked).length;
  const maxVotes = Math.max(1, ...d.ranked.map((r) => r.votes));
  const dirLink = (info) => (info?.lat ? `<a class="btn small ghost" href="https://www.google.com/maps/dir/?api=1&destination=${info.lat},${info.lon}" target="_blank" rel="noopener">Directions</a>` : "");
  const winner = d.ranked.find((r) => r.placeId === d.session.finalPlaceId);

  view().innerHTML = `
    <a class="back" href="#/group/${d.group.id}">← ${esc(d.group.name)}</a>
    <section class="place-head">
      <div>
        <h1>${esc(d.session.title || "Where are we eating?")}</h1>
        <div class="meta">${open ? `<span class="live">● Live</span> · ` : ""}${picked} of ${d.members.length} have picked · updates automatically</div>
      </div>
      <div class="place-actions">
        ${open ? `<button class="btn" data-act="pick-more">+ Add my picks</button>` : `<button class="btn ghost" data-act="reopen">Reopen voting</button>`}
      </div>
    </section>

    ${
      !open
        ? `<section class="panel highlight decided">
            <h2>${d.session.finalPlaceName ? `🎉 Decided: ${esc(d.session.finalPlaceName)}` : "Session ended"}</h2>
            ${winner ? `<div class="row">${dirLink(winner.info)}<a class="btn small ghost" href="#/place/${esc(winner.placeId)}">Menu & macros</a></div>` : ""}
          </section>`
        : ""
    }

    <div class="chips-line">${d.members
      .map((m) => `<span class="person ${m.picked ? "done" : ""}">${m.picked ? "✓" : "…"} ${esc(m.displayName)}</span>`)
      .join("")}</div>

    <section>
      <h2>Results</h2>
      ${
        d.ranked.length
          ? `<div class="ranked">${d.ranked
              .map(
                (r, i) => `
        <div class="rank-item ${i === 0 ? "top" : ""} ${r.placeId === d.session.finalPlaceId ? "winner" : ""}">
          <div class="rank-num">${i + 1}</div>
          <div class="rank-body">
            <div class="card-top"><a href="#/place/${esc(r.placeId)}"><h3>${esc(r.name)}</h3></a>${r.unanimous ? `<span class="tag good">Everyone</span>` : ""}</div>
            <div class="meta">${infoLine(r.info)}</div>
            <div class="bar"><span style="width:${Math.round((r.votes / maxVotes) * 100)}%"></span></div>
            <div class="muted small">${r.reasons.map(esc).join(" · ")}</div>
            <div class="muted small">Picked by ${r.voters.map((v) => esc(v.name)).join(", ")}</div>
            <div class="row">
              ${open ? `<button class="btn small" data-act="decide" data-place="${esc(r.placeId)}" data-name="${esc(r.name)}">Let's go here</button>` : ""}
              ${dirLink(r.info)}
            </div>
          </div>
        </div>`
              )
              .join("")}</div>`
          : `<div class="empty left"><p>No picks yet. Tap <strong>+ Add my picks</strong> to choose places you'd go to.</p></div>`
      }
    </section>

    ${
      open && d.suggestions.length
        ? `<section class="panel">
            <h2>Based on your group's history</h2>
            <ul class="list">${d.suggestions
              .map(
                (s) => `<li class="row between"><div><a href="#/place/${esc(s.placeId)}">${esc(s.name)}</a><div class="muted small">${esc(s.reason)}${infoLine(s.info) ? " · " + infoLine(s.info) : ""}</div></div>
                <button class="btn small ghost" data-act="add" data-place="${esc(s.placeId)}" data-name="${esc(s.name)}">+ Pick</button></li>`
              )
              .join("")}</ul>
          </section>`
        : ""
    }

    <section class="panel">
      <h2>Your picks (${d.myPicks.length})</h2>
      ${
        d.myPicks.length
          ? `<ul class="list">${d.myPicks
              .map(
                (p) => `<li class="row between"><a href="#/place/${esc(p.placeId)}">${esc(p.name)}</a>
                ${open ? `<button class="link danger" data-act="remove" data-place="${esc(p.placeId)}">Remove</button>` : ""}</li>`
              )
              .join("")}</ul>`
          : `<p class="muted">You haven't picked anything yet.</p>`
      }
    </section>
    ${open ? `<button class="link danger" data-act="end">End session without deciding</button>` : ""}`;
}

// ---------- boot ----------

window.addEventListener("hashchange", render);
loadUser().then(render);
