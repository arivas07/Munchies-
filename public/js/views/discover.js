// "Find food" page: location, filters, list / map of nearby places.
import { report, fetchNearby, getBrowserLocation, geocode, CATEGORIES, DIETS, categoryInfo, directionsUrl, applySummary } from "../places.js";
import { hoursStatus } from "../hours.js";
import { placeItems, fitsGoals, hasGoals, proteinPerDollar } from "../menus.js";
import {
  $, view, esc, money, dollars, save, toast, api, go, state, DEFAULT_FILTERS, pickingBanner, refreshPickingBanner,
  syncPicks, stopPicking, togglePick, toggleFavorite, catText, modal, travelMin, travelText,
} from "../core.js";
import { renderMap, destroyMap } from "../map.js";
import { tasteFor } from "../taste.js";
import { ensureCollege, cardMatch, nearCampus } from "../college.js";
import { watchPicking, decideForUs } from "../matches.js";

const FETCH_RADII = [3, 5, 10, 15];
const fetchRadiusFor = (d) => FETCH_RADII.find((r) => r >= d) || 15;

// Late-night mode: on automatically from 10 PM to 5 AM unless turned off this visit.
const isNight = (d = new Date()) => d.getHours() >= 22 || d.getHours() < 5;
const nightOn = () => isNight() && sessionStorage.getItem("munchies:nightOff") !== "1";

const isiPhone = /iPhone|iPad|iPod/.test(navigator.userAgent);

function locError() {
  const e = state.locError;
  if (!e) return "";
  const fix = e.denied
    ? isiPhone
      ? `To turn it on: open <b>Settings → Privacy &amp; Security → Location Services</b>, make sure it's on, then find your browser (Safari or Chrome) and pick <b>While Using the App</b>. In Safari you can also tap <b>aA</b> in the address bar → <b>Website Settings</b> → <b>Location: Allow</b>. Then reload this page.`
      : `To turn it on, tap the lock or settings icon next to the web address, set <b>Location</b> to <b>Allow</b>, and reload. Also check that location is on in your phone's settings.`
    : `Make sure location is turned on in your phone's settings and try again, or just type your city or ZIP code.`;
  return `<div class="loc-error" role="alert">
      <p><strong>${esc(e.message)}</strong></p>
      <p class="small">${fix}</p>
      <p class="small">Quickest fix: type your <b>ZIP code</b> ${state.loc ? "in the box above" : "below"} instead.</p>
      <button class="link small" data-action="dismiss-loc-error">Dismiss</button>
    </div>`;
}

function locationBar() {
  if (!state.loc) {
    return `
      ${locError()}
      <section class="locate">
        <h1>What are we eating?</h1>
        <p class="muted">Late-night spots, cheap eats and high-protein picks near you.</p>
        <div class="locate-actions">
          <button class="btn accent" data-action="use-location">Use my location</button>
          <span class="muted">or</span>
          <form class="inline-form" data-form="geocode">
            <input name="q" placeholder="City or ZIP code" aria-label="City or ZIP code" required>
            <button class="btn ghost">Go</button>
          </form>
        </div>
      </section>`;
  }
  const mode = (m, label) => `<button class="${state.view === m ? "on" : ""}" data-viewmode="${m}">${label}</button>`;
  const travel = (m, label) => `<button class="${state.travel === m ? "on" : ""}" data-travel="${m}">${label}</button>`;
  return `
    <div class="find-head">
      <div>
        <h1>What are we eating?</h1>
        <p class="sub" id="find-sub">Looking for food…</p>
        <p class="locline">Near <strong>${esc(state.loc.label)}</strong> · <button class="link" data-action="change-loc" aria-expanded="${!!state.locOpen}">change</button></p>
      </div>
      <div class="head-toggles">
        <span class="seg" role="group" aria-label="View">${mode("swipe", "Swipe")}${mode("list", "List")}${mode("map", "Map")}</span>
        <span class="seg" role="group" aria-label="How are you getting there?">${travel("drive", "Drive")}${travel("walk", "Walk")}</span>
      </div>
    </div>
    ${
      state.locOpen
        ? `<div class="locbar">
      <button class="btn small accent" data-action="use-location">Use my location</button>
      <span class="muted">or</span>
      <form class="inline-form small" data-form="geocode">
        <input name="q" placeholder="City or ZIP" aria-label="Search another city or ZIP">
        <button class="btn small ghost">Go</button>
      </form>
    </div>`
        : ""
    }
    ${locError()}`;
}

function activeCount() {
  const f = state.filters;
  return (
    (f.distance !== DEFAULT_FILTERS.distance) + (f.maxPrice < 100) + (f.kind !== "any") + (f.chain !== "any") +
    f.openNow + f.late + f.macros + f.protein + f.driveThru + f.favs + f.cats.length + f.diets.length
  );
}

const priceLabel = (v) => (v >= 100 ? "$100+ (any)" : `$${v} a meal`);

function filtersHtml() {
  const f = state.filters;
  const chip = (attr, val, label, on) =>
    `<button class="chip ${on ? "on" : ""}" data-${attr}="${esc(val)}" aria-pressed="${on}">${label}</button>`;
  const n = activeCount();
  const under10 = f.maxPrice <= 10;
  const quick = `
    <div class="searchbar">
      <input type="search" class="search" data-filter="q" placeholder="Search tacos, Chipotle, pho…" value="${esc(f.q)}" aria-label="Search places or food" enterkeyhint="search">
    </div>
    <div class="quick" role="group" aria-label="Quick filters">
      ${chip("toggle", "openNow", "Open now", f.openNow)}
      ${chip("toggle", "late", "Open late", f.late)}
      <button class="chip ${under10 ? "on" : ""}" data-action="under10" aria-pressed="${under10}">Under $10</button>
      ${chip("toggle", "protein", "30g+ protein", f.protein)}
      ${state.college && nearCampus(state.loc, 5) ? chip("toggle", "card", `Takes ${esc(state.college.short)}`, f.card) : ""}
      ${chip("toggle", "favs", "Favorites", f.favs)}
      <button class="chip" data-action="surprise">Surprise me</button>
      <button class="chip ${state.filtersOpen ? "on" : ""}" data-action="toggle-filters" aria-expanded="${!!state.filtersOpen}">More filters${n ? ` (${n})` : ""}</button>
    </div>`;
  if (!state.filtersOpen) return `<section class="filters-wrap">${quick}</section>`;
  return `
    <section class="filters-wrap">${quick}
    <div class="filters" aria-label="More filters">
      <div class="filter-row">
        <label class="sort">Sort
          <select data-filter="sort">
            <option value="distance" ${f.sort === "distance" ? "selected" : ""}>Closest</option>
            <option value="best" ${f.sort === "best" ? "selected" : ""}>Best for my goals</option>
            <option value="price" ${f.sort === "price" ? "selected" : ""}>Cheapest</option>
            <option value="protein" ${f.sort === "protein" ? "selected" : ""}>Most protein per $</option>
            <option value="name" ${f.sort === "name" ? "selected" : ""}>A–Z</option>
          </select>
        </label>
      </div>
      <div class="filter-row">
        <label class="range">Within <strong data-out="distance">${f.distance} mi</strong>
          <input type="range" min="1" max="15" step="1" value="${f.distance}" data-filter="distance" aria-label="Maximum distance in miles">
        </label>
        <label class="range">Up to <strong data-out="maxPrice">${priceLabel(f.maxPrice)}</strong>
          <input type="range" min="0" max="100" step="1" value="${f.maxPrice}" data-filter="maxPrice" aria-label="Maximum price per meal in dollars">
        </label>
      </div>
      <div class="filter-row">
        ${chip("kind", "fast", "Fast food", f.kind === "fast")}
        ${chip("kind", "sit", "Sit-down", f.kind === "sit")}
        ${chip("chain", "chain", "Chains", f.chain === "chain")}
        ${chip("chain", "local", "Local", f.chain === "local")}
        ${chip("toggle", "driveThru", "Drive-thru", f.driveThru)}
        ${chip("toggle", "macros", "Has macros", f.macros)}
        <button class="chip" data-action="post-workout">Post-workout</button>
      </div>
      <div class="filter-row" role="group" aria-label="Diet">
        ${DIETS.map((d) => chip("diet", d.key, d.label.replace(/^\S+\s/, ""), f.diets.includes(d.key))).join("")}
        <span class="muted small">Has options for this diet. Always check allergens with the place.</span>
      </div>
      <div class="filter-row cats" role="group" aria-label="Food type">
        ${CATEGORIES.map((c) => chip("cat", c.key, c.label, f.cats.includes(c.key))).join("")}
      </div>
      <div class="filter-row"><button class="link" data-action="reset-filters">Reset all filters</button></div>
    </div></section>`;
}

function bestFitScore(p) {
  const items = placeItems(p);
  const fits = items.filter((i) => fitsGoals(i, state.goals));
  if (fits.length) return 1000 + Math.max(...fits.map(proteinPerDollar));
  if (items.length) return Math.max(...items.map(proteinPerDollar));
  return -1;
}

function applyFilters(list, f) {
  const now = new Date();
  const night = nightOn();
  for (const p of list) p.hours = hoursStatus(p.week, now);
  let out = list.filter((p) => p.distance <= f.distance);
  if (f.q) {
    const q = f.q.toLowerCase();
    out = out.filter((p) =>
      [p.name, ...p.cuisines, ...p.categories.map((c) => categoryInfo(c)?.label || ""), ...placeItems(p).map((i) => i.name)]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }
  // Max price per meal: cheaper places always stay in.
  if (f.maxPrice < 100) out = out.filter((p) => p.mealPrice <= f.maxPrice);
  if (f.kind !== "any") out = out.filter((p) => p.kind === f.kind);
  if (f.chain === "chain") out = out.filter((p) => p.chain);
  if (f.chain === "local") out = out.filter((p) => !p.chain);
  if (f.macros) out = out.filter((p) => p.hasMenu);
  if (f.protein) out = out.filter((p) => p.topProtein && p.topProtein.p >= 30);
  if (f.driveThru) out = out.filter((p) => p.driveThrough);
  for (const p of out) p.card = cardMatch(p);
  if (f.favs) out = out.filter((p) => state.favorites.has(p.id));
  if (f.card && state.college) out = out.filter((p) => p.card);
  if (f.cats.length) out = out.filter((p) => p.categories.some((c) => f.cats.includes(c)));
  if (f.diets.length) out = out.filter((p) => f.diets.every((d) => p.diets.includes(d)));

  // Hours filters go last. Places whose hours aren't on the map aren't dropped: they're returned
  // separately as "maybe" so they can be shown below the sure matches.
  let maybe = [];
  if (f.openNow || f.late || night) {
    maybe = out.filter((p) => !p.hours.known && p.closedReports < 2);
    out = out.filter((p) => p.hours.known && (!f.openNow || p.hours.open === true) && (!(f.late || night) || p.hours.late));
  }

  const ppd = (p) => {
    const items = placeItems(p);
    return items.length ? Math.max(...items.map(proteinPerDollar)) : -1;
  };
  const sorters = {
    distance: (a, b) => a.distance - b.distance,
    best: (a, b) => bestFitScore(b) - bestFitScore(a) || a.distance - b.distance,
    price: (a, b) => a.mealPrice - b.mealPrice || a.distance - b.distance,
    protein: (a, b) => ppd(b) - ppd(a) || a.distance - b.distance,
    name: (a, b) => a.name.localeCompare(b.name),
  };
  const sorter = sorters[f.sort] || sorters.distance;
  // Reported-closed places sink to the bottom; at night, 24-hour places float to the top.
  // While picking for a group: places the group chose before (or the same chain elsewhere) come first,
  // best match first; places it voted down or vetoed go to the bottom.
  const taste = state.picking ? state.groupTaste : null;
  for (const p of [...out, ...maybe]) p.taste = taste ? tasteFor(p, taste) : null;
  const tier = (p) => (!p.taste ? 0 : p.taste.history >= 0.3 ? p.taste.history : p.taste.history < 0 ? -1 : 0);
  const order = (a, b) =>
    (a.closedReports >= 2) - (b.closedReports >= 2) ||
    tier(b) - tier(a) ||
    (night ? (b.hours.always ? 1 : 0) - (a.hours.always ? 1 : 0) : 0) ||
    sorter(a, b);
  return { list: out.sort(order), maybe: maybe.sort(order) };
}

function statusLine(p) {
  const h = p.hours;
  if (h.open === true && h.minutesLeft != null && h.minutesLeft <= 60) {
    if (travelMin(p) + 5 >= h.minutesLeft)
      return `<div class="status closed">Closes in ${h.minutesLeft} min, ${travelText(p)} away. You might not make it.</div>`;
    return `<div class="status soon">Closes in ${h.minutesLeft} min · ${travelText(p)}</div>`;
  }
  const cls = h.open === true ? (h.closingSoon ? "soon" : "open") : h.open === false ? "closed" : "unknown";
  const src = p.hoursSource === "community" ? ` <span class="muted small" title="Hours added by Munchies users">· hours from users</span>` : "";
  return `<div class="status ${cls}">${esc(h.label)}${src}</div>`;
}

function placeCard(p) {
  const items = placeItems(p);
  const goalsSet = hasGoals(state.goals);
  const fitCount = goalsSet ? items.filter((i) => fitsGoals(i, state.goals)).length : 0;
  let macro;
  if (state.filters.cats.includes("healthy") && p.healthyPick)
    macro = `<div class="macro-hint fit">Healthy pick: ${esc(p.healthyPick.name)} · <strong>${Math.round(p.healthyPick.p)}g protein</strong> · ${p.healthyPick.cal} cal${p.healthyPick.price ? ` · ${money(p.healthyPick.price)}` : ""}</div>`;
  else if (fitCount) macro = `<div class="macro-hint fit">${fitCount} item${fitCount === 1 ? "" : "s"} fit your goals</div>`;
  else if (p.topProtein)
    macro = `<div class="macro-hint">${esc(p.topProtein.name)}: <strong>${Math.round(p.topProtein.p)}g protein</strong> · ${p.topProtein.cal} cal${p.topProtein.price ? ` · ${money(p.topProtein.price)}` : ""}</div>`;
  else macro = `<div class="macro-hint none">Menu & macros not added yet</div>`;
  const picked = state.myPicks.has(p.id);
  const fav = state.favorites.has(p.id);
  return `
    <article class="card">
      <a class="card-main" href="#/place/${esc(p.id)}">
        <div class="card-top">
          <h3>${esc(p.name)}</h3>
          <span class="price" title="${p.mealPriceEstimated ? "Estimated price of one meal" : "Typical meal price, from the menu"}">~$${Math.round(p.mealPrice)}${p.mealPriceEstimated ? "<sup>est</sup>" : ""}</span>
        </div>
        <div class="meta">${catText(p.categories)}</div>
        <div class="meta">${p.distance.toFixed(1)} mi · ${travelText(p)} · ${p.kind === "sit" ? "Sit-down" : "Fast food"} · ${p.chain ? "Chain" : "Local"}${p.driveThrough ? ` · <span title="${p.driveThruLikely ? "This chain usually has a drive-thru" : "Drive-thru"}">drive-thru</span>` : ""}</div>
        ${statusLine(p)}
        ${p.card ? `<div class="money-badge">Takes ${esc(state.college.label)}</div>` : ""}
        ${p.taste?.reason ? `<div class="taste-line ${p.taste.history < 0 ? "neg" : ""}">${p.taste.history < 0 ? "" : "★ "}${esc(p.taste.reason)}</div>` : ""}
        ${p.closedReports ? `<div class="status closed small">Reported closed by ${p.closedReports} ${p.closedReports === 1 ? "person" : "people"}</div>` : ""}
        ${macro}
      </a>
      <div class="card-actions">
        <button class="icon-btn ${fav ? "on" : ""}" data-fav="${esc(p.id)}" aria-label="${fav ? "Remove from favorites" : "Save to favorites"}" title="Favorite">${fav ? "♥" : "♡"}</button>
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
    meta.innerHTML = "";
    el.className = "grid";
    el.innerHTML =
      `<p class="loading-note muted" role="status">Finding food near ${esc(state.loc.label)}… <span class="small">The first search in a new area can take 10 to 20 seconds. After that it's quick.</span></p>` +
      Array.from({ length: 6 }, () => `<div class="card skeleton"></div>`).join("");
    return;
  }
  if (state.error) {
    meta.innerHTML = "";
    el.className = "grid";
    el.innerHTML = `<div class="empty"><p>${esc(state.error)}</p><button class="btn" data-action="retry">Try again</button></div>`;
    return;
  }
  const { list, maybe } = applyFilters(state.places, state.filters);
  state.shownPlaces = list.length ? list : maybe; // other options for the group wheel
  const f = state.filters;
  const openWord = f.openNow || f.late || nightOn() ? (f.late || nightOn() ? " open late" : " open now") : "";
  const sub = $("#find-sub");
  if (sub)
    sub.innerHTML =
      `<b>${list.length} place${list.length === 1 ? "" : "s"}</b>${openWord} within ${f.distance} mi` +
      (nightOn() ? ` · late-night mode, 24-hour spots first (<button class="link" data-action="night-off">turn off</button>)` : "");
  const hidden = maybe.length ? `${maybe.length} more don't list hours` : "";
  const bestHint = f.sort === "best" && !hasGoals(state.goals) ? `<a href="#/account">Set your macro goals</a> to use Best for my goals` : "";
  const cardHint =
    f.card && state.college
      ? `Places on ${esc(state.college.name)}'s ${esc(state.college.short)} list, plus ones students marked. Missing one? Open it and tap <b>Yes, it takes ${esc(state.college.short)}</b>.`
      : "";
  meta.innerHTML = [hidden, bestHint, cardHint].filter(Boolean).map((t) => `<span>${t}</span>`).join("");
  if (state.view === "swipe") {
    destroyMap();
    el.className = "";
    el.innerHTML = deckHtml([...list, ...maybe], new Set(maybe.map((p) => p.id)));
    bindDeck();
  } else if (state.view === "map") {
    el.className = "map-wrap";
    if (!$("#map", el)) el.innerHTML = `<div id="map" class="map"></div>`;
    renderMap($("#map", el), state.loc, [...list, ...maybe]).catch((e) => {
      el.innerHTML = `<div class="empty"><p>${esc(e.message)}</p></div>`;
    });
  } else {
    destroyMap();
    el.className = "grid";
    const maybeHtml = maybe.length
      ? `<details class="maybe" ${list.length ? "" : "open"}>
          <summary>${maybe.length} more place${maybe.length === 1 ? "" : "s"} nearby that don't list their hours <span class="muted small">They might be open: check before you go</span></summary>
          <div class="grid">${maybe.slice(0, 100).map(placeCard).join("")}</div>
        </details>`
      : "";
    const missing = `<p class="muted small missing-link">Missing a place? Menus and places come from OpenStreetMap, which anyone can edit.
      <a href="https://www.openstreetmap.org/edit#map=18/${state.loc.lat.toFixed(5)}/${state.loc.lon.toFixed(5)}" target="_blank" rel="noopener">Add it on OpenStreetMap</a> and it'll show up here.</p>`;
    el.innerHTML =
      (list.length
        ? list.slice(0, 150).map(placeCard).join("")
        : `<div class="empty"><p>Nothing ${maybe.length ? "with listed hours " : ""}matches those filters. Try a bigger distance or fewer filters.</p><button class="btn ghost" data-action="reset-filters">Reset filters</button></div>`) +
      maybeHtml +
      missing;
  }
  refreshPickingBanner();
}

async function loadSummary(places) {
  if (!places.length) return;
  try {
    const ids = [...places].sort((a, b) => a.distance - b.distance).slice(0, 400).map((p) => p.id);
    const { places: summary } = await api("/places/summary", { method: "POST", body: { ids } });
    applySummary(places, summary);
  } catch {}
}

let loadTicket = 0;

export async function loadPlaces(force = false) {
  if (!state.loc) return;
  const radius = fetchRadiusFor(state.filters.distance);
  const key = `${state.loc.lat},${state.loc.lon},${radius}`;
  if (!force && state.fetchedKey) {
    const [la, lo, r] = state.fetchedKey.split(",").map(Number);
    if (la === state.loc.lat && lo === state.loc.lon && r >= radius) return renderResults();
  }
  const ticket = ++loadTicket; // a newer search (new location or distance) wins over an older one still running
  state.loading = true;
  state.error = null;
  renderResults();
  try {
    const places = await fetchNearby(state.loc, radius);
    await loadSummary(places);
    if (ticket !== loadTicket) return;
    state.places = places;
    state.fetchedKey = key;
  } catch (e) {
    if (ticket !== loadTicket) return;
    if (!/Map data|Couldn't load/.test(e.message)) report("js-error", { error: String(e.message).slice(0, 200), where: (e.stack || "").split("\n")[1] });
    state.error = e.message;
  }
  state.loading = false;
  renderResults();
}

export function renderDiscover() {
  view().innerHTML = `
    ${locationBar()}
    <div id="picking-slot">${pickingBanner()}</div>
    ${state.loc ? filtersHtml() + `<div class="results-meta" id="results-meta"></div><div id="results" class="grid"></div>` : ""}`;
  bind();
  if (state.picking) {
    syncPicks().then(renderResults);
    watchPicking(() => {
      refreshPickingBanner();
      renderResults();
    });
  }
  if (state.user?.college && state.college?.key !== state.user.college)
    ensureCollege().then(() => {
      redrawFilters();
      renderResults();
    });
  loadPlaces();
}

function redrawFilters() {
  const filters = $(".filters-wrap");
  if (filters) filters.outerHTML = filtersHtml();
}

let qTimer;
function bind() {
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
    if (t.dataset.filter === "maxPrice") {
      state.filters.maxPrice = Number(t.value);
      $("[data-out='maxPrice']").textContent = priceLabel(state.filters.maxPrice);
      save("filters", state.filters);
      renderResults();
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
    const a = t.dataset.action;
    if (t.dataset.travel) {
      state.travel = t.dataset.travel;
      save("travel", state.travel);
      return renderDiscover();
    } else if (t.dataset.diet) f.diets = toggleIn(f.diets, t.dataset.diet);
    else if (t.dataset.kind) f.kind = f.kind === t.dataset.kind ? "any" : t.dataset.kind;
    else if (t.dataset.chain) f.chain = f.chain === t.dataset.chain ? "any" : t.dataset.chain;
    else if (t.dataset.toggle) f[t.dataset.toggle] = !f[t.dataset.toggle];
    else if (t.dataset.cat) f.cats = toggleIn(f.cats, t.dataset.cat);
    else if (t.dataset.pick) return togglePick(state.places.find((p) => p.id === t.dataset.pick), t);
    else if (t.dataset.fav) {
      const place = state.places.find((p) => p.id === t.dataset.fav);
      try {
        if (place && (await toggleFavorite(place))) renderResults();
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    } else if (t.dataset.viewmode) {
      state.view = t.dataset.viewmode;
      save("view2", state.view);
      document.querySelectorAll("[data-viewmode]").forEach((b) => b.classList.toggle("on", b.dataset.viewmode === state.view));
      return renderResults();
    } else if (a === "use-location") return useMyLocation(t);
    else if (a === "dismiss-loc-error") {
      state.locError = null;
      return renderDiscover();
    }
    else if (a === "toggle-filters") state.filtersOpen = !state.filtersOpen;
    else if (a === "decide-for-us") {
      const { list } = applyFilters(state.places, state.filters);
      return decideForUs(list);
    } else if (a === "change-loc") {
      state.locOpen = !state.locOpen;
      return renderDiscover();
    } else if (a === "under10") f.maxPrice = f.maxPrice <= 10 ? 100 : 10;
    else if (a === "deck-skip") return deckMove("left");
    else if (a === "deck-save") return deckMove("right");
    else if (a === "deck-back") {
      state.deckPos = Math.max(0, (state.deckPos || 0) - 1);
      return renderResults();
    } else if (a === "deck-restart") {
      state.deckPos = 0;
      return renderResults();
    } else if (a === "unsave") {
      tonight.delete(t.dataset.id);
      saveTonight();
      return renderResults();
    }
    else if (a === "surprise") return surprise();
    else if (a === "post-workout") {
      Object.assign(f, { openNow: true, protein: true, sort: "protein" });
      toast("Post-workout: open now, 30g+ protein, most protein per dollar first");
    } else if (a === "night-off") {
      sessionStorage.setItem("munchies:nightOff", "1");
      return renderDiscover();
    } else if (a === "reset-filters") {
      state.filters = { ...DEFAULT_FILTERS };
      save("filters", state.filters);
      return renderDiscover();
    } else if (a === "retry") return loadPlaces(true);
    else if (a === "stop-picking") {
      stopPicking();
      return renderDiscover();
    } else return;
    save("filters", f);
    redrawFilters();
    renderResults();
  };
}

async function useMyLocation(btn) {
  btn.disabled = true;
  btn.textContent = "Finding you…";
  try {
    const loc = await getBrowserLocation();
    state.locError = null;
    setLocation(loc);
  } catch (e) {
    state.locError = { message: e.message, denied: !!e.denied };
    renderDiscover();
    $('[data-form="geocode"] input')?.focus();
  }
}

function setLocation(loc) {
  state.locError = null;
  state.locOpen = false;
  state.loc = { lat: +loc.lat.toFixed(4), lon: +loc.lon.toFixed(4), label: loc.label };
  save("loc", state.loc);
  state.fetchedKey = null;
  renderDiscover();
}

export { go };

// ---------- Surprise me ----------

let lastSurprise = null;

// Picks a random place from what the filters show, favoring places that are open and fit your goals.
function surprise() {
  const { list, maybe } = applyFilters(state.places, state.filters);
  let pool = list.length ? list : maybe;
  if (pool.length > 1) pool = pool.filter((p) => p.id !== lastSurprise);
  if (!pool.length) return toast("Nothing matches your filters to pick from. Try fewer filters.");
  const weight = (p) =>
    1 + (p.hours.open === true ? 2 : 0) + (hasGoals(state.goals) && placeItems(p).some((i) => fitsGoals(i, state.goals)) ? 2 : 0) + (p.closedReports ? -0.9 : 0);
  const total = pool.reduce((s, p) => s + weight(p), 0);
  let r = Math.random() * total;
  const p = pool.find((x) => (r -= weight(x)) <= 0) || pool[pool.length - 1];
  lastSurprise = p.id;

  const items = placeItems(p);
  const healthy = state.filters.cats.includes("healthy") && p.healthyPick;
  const fit = hasGoals(state.goals) && items.filter((i) => fitsGoals(i, state.goals)).sort((a, b) => b.p - a.p)[0];
  const pick = healthy || fit || p.topProtein;
  const why = healthy ? "Healthy pick" : fit ? "✓ Fits your goals" : "Most protein";
  const picked = state.myPicks.has(p.id);
  const { el, close } = modal(`
    <div class="surprise">
      <div class="muted small">Munchies picked</div>
      <h2>${esc(p.name)}</h2>
      <div class="meta">${catText(p.categories)} · ~$${Math.round(p.mealPrice)} a meal</div>
      <div class="meta">${p.distance.toFixed(1)} mi · ${travelText(p)}</div>
      ${statusLine(p)}
      ${pick ? `<div class="macro-hint fit">${why}: ${esc(pick.name)} · <strong>${Math.round(pick.p)}g protein</strong> · ${pick.cal} cal${pick.price ? ` · ${money(pick.price)}` : ""}</div>` : ""}
      <div class="row wide">
        <a class="btn" href="${directionsUrl(p)}" target="_blank" rel="noopener">Let's go</a>
        <a class="btn ghost" href="#/place/${esc(p.id)}" data-close>See menu</a>
        ${state.picking ? `<button class="btn ghost ${picked ? "picked" : ""}" data-sp-pick>${picked ? "✓ Picked" : "+ Pick for group"}</button>` : ""}
      </div>
      <button class="link" data-sp-again>Spin again</button>
    </div>`);
  el.querySelector("[data-sp-again]").onclick = () => {
    close();
    surprise();
  };
  const pb = el.querySelector("[data-sp-pick]");
  if (pb) pb.onclick = () => togglePick(p, pb).then(renderResults);
}


// ---------- Swipe deck ----------
// One big card at a time. Swipe (or tap the buttons) left to skip, right to save it for tonight.
// In a group vote, saving = picking it for the group.

const tonight = new Set(JSON.parse(sessionStorage.getItem("munchies:tonight") || "[]"));
const saveTonight = () => sessionStorage.setItem("munchies:tonight", JSON.stringify([...tonight]));
let deckList = [];

function shortHours(p) {
  const h = p.hours;
  if (!h.known) return { b: "?", s: "hours not listed" };
  if (h.always) return { b: "24/7", s: "open all night" };
  if (h.open === true) {
    const m = h.label.match(/(\d{1,2}(?::\d\d)?\s?[AP]M)/i);
    return { b: m ? m[1].replace(":00", "") : "Open", s: h.closingSoon ? "closing soon" : "closes" };
  }
  if (h.open === false) return { b: "Closed", s: "right now" };
  return { b: "?", s: h.label };
}

function deckCard(p, i, total, cls, noHours) {
  const h = shortHours(p);
  const t = travelMin(p);
  const top = p.topProtein;
  const goalsSet = hasGoals(state.goals);
  const fit = goalsSet ? placeItems(p).find((x) => fitsGoals(x, state.goals)) : null;
  const pick = fit || (state.filters.cats.includes("healthy") && p.healthyPick) || top;
  let note = "";
  if (p.closedReports) note = `<p class="deck-note warn">Reported closed by ${p.closedReports} ${p.closedReports === 1 ? "person" : "people"}. Check before you go.</p>`;
  else if (noHours) note = `<p class="deck-note warn">Its hours aren't listed, so it might be closed. Check before you go.</p>`;
  else if (p.hours.open === true && p.hours.minutesLeft != null && p.hours.minutesLeft <= 60)
    note = `<p class="deck-note warn">Closes in ${p.hours.minutesLeft} min and it's ${travelText(p)} away.${t + 5 >= p.hours.minutesLeft ? " You might not make it." : ""}</p>`;
  else if (p.taste?.reason)
    note = `<p class="deck-note ${p.taste.history < 0 ? "warn" : "taste"}">${p.taste.history < 0 ? "" : "★ "}${esc(p.taste.reason)}</p>`;
  else {
    const bits = [p.chain ? "Chain" : "Local spot", p.kind === "sit" ? "sit-down" : "fast food"];
    if (p.driveThrough) bits.push("drive-thru");
    if (p.diets?.length) bits.push(p.diets.map((d) => DIETS.find((x) => x.key === d)?.label.replace(/^\S+\s/, "").toLowerCase()).filter(Boolean).join(", ") + " options");
    if (p.hoursSource === "community") bits.push("hours added by users");
    note = `<p class="deck-note">${esc(bits.join(" · "))}</p>`;
  }
  return `
    <a class="deck-card ${cls} c${i % 5}" href="#/place/${esc(p.id)}" data-deck-id="${esc(p.id)}" draggable="false">
      <span class="deck-stamp save">${state.picking ? "PICK" : "SAVE"}</span><span class="deck-stamp skip">NOPE</span>
      <div class="deck-count">${i + 1} of ${total} · ${esc(p.hours.label)}</div>
      <div class="deck-name">${esc(p.name)}</div>
      <div class="deck-cats">${esc(catText(p.categories))}</div>
      ${p.card ? `<div class="money-badge on-color">Takes ${esc(state.college.label)}</div>` : ""}
      ${note}
      <div class="deck-facts">
        <div class="deck-fact"><b>${t} min</b><span>${p.distance.toFixed(1)} mi ${state.travel === "walk" ? "walk" : "drive"}</span></div>
        <div class="deck-fact"><b>~$${Math.round(p.mealPrice)}</b><span>per meal${p.mealPriceEstimated ? " (guess)" : ""}</span></div>
        <div class="deck-fact"><b>${top ? `${Math.round(top.p)} g` : "—"}</b><span>${top ? "protein, best item" : "menu not added yet"}</span></div>
        <div class="deck-fact"><b>${esc(h.b)}</b><span>${esc(h.s)}</span></div>
      </div>
      ${
        pick
          ? `<div class="deck-pick">${fit ? "Fits your goals: " : "Get the "}<b>${esc(pick.name)}</b>: ${Math.round(pick.p)} g protein, ${pick.cal} cal${pick.price ? `, ${money(pick.price)}` : ""}</div>`
          : `<div class="deck-pick">Tap for hours, directions and delivery links</div>`
      }
    </a>`;
}

function deckHtml(all, maybeIds) {
  deckList = all;
  const sig = all.map((p) => p.id).join(",");
  if (state.deckSig !== sig) {
    state.deckSig = sig;
    state.deckPos = 0;
  }
  const pos = Math.min(state.deckPos || 0, all.length);
  const savedHere = all.filter((p) => tonight.has(p.id));
  const side = `
    <aside class="deck-col deck-side">
      <h2>Up next</h2>
      <div class="saved-list">${
        all.slice(pos + 1, pos + 5).map((p) => `<a href="#/place/${esc(p.id)}">${esc(p.name)} <small>${p.distance.toFixed(1)} mi · ~$${Math.round(p.mealPrice)}</small></a>`).join("") ||
        `<p class="muted">That's the last one.</p>`
      }</div>
    </aside>`;
  const right = `
    <aside class="deck-col deck-side">
      <h2>${state.picking ? "Your picks" : "Saved tonight"}</h2>
      <div class="saved-list">${
        (state.picking ? all.filter((p) => state.myPicks.has(p.id)) : savedHere)
          .map((p) => `<a href="#/place/${esc(p.id)}">${esc(p.name)} <small>${p.distance.toFixed(1)} mi · ~$${Math.round(p.mealPrice)}</small></a>`)
          .join("") || `<p class="muted">Swipe right on anything that sounds good and it shows up here.</p>`
      }</div>
      ${
        state.picking
          ? ""
          : `<div class="side-box"><b>Can't decide as a group?</b><p class="small">Start a vote in a group: everyone picks their favorites and Munchies finds the winner.</p><a href="#/groups">Go to groups →</a></div>`
      }
    </aside>`;
  if (!all.length)
    return `<div class="deck-done"><h2>Nothing matches</h2><p class="muted">${state.filters.q ? `Nothing nearby matches "${esc(state.filters.q)}". Check the spelling, or try` : "Try"} a bigger distance or fewer filters.</p><button class="btn ghost" data-action="reset-filters">Reset filters</button></div>`;
  if (pos >= all.length) {
    const saved = savedHere.length;
    return `<div class="deck-done"><h2>That's everything nearby</h2>
      <p class="muted">${saved ? `You saved ${saved} place${saved === 1 ? "" : "s"}.` : "Nothing caught your eye?"}</p>
      <div class="row center"><button class="btn" data-action="deck-restart">Start over</button><button class="btn ghost" data-viewmode="list">See them as a list</button></div>
      ${saved ? `<div class="saved-list" style="max-width:420px;margin:1.5rem auto 0">${savedHere.map((p) => `<a href="#/place/${esc(p.id)}">${esc(p.name)} <small>${p.distance.toFixed(1)} mi</small></a>`).join("")}</div>` : ""}</div>`;
  }
  const cards = [pos + 2, pos + 1, pos]
    .filter((i) => i < all.length)
    .map((i) => deckCard(all[i], i, all.length, i === pos ? "top" : i === pos + 1 ? "back1" : "back2", maybeIds.has(all[i].id)))
    .join("");
  const cur = all[pos];
  const isSaved = state.picking ? state.myPicks.has(cur.id) : tonight.has(cur.id);
  return `
    <div class="deck-wrap">
      ${side}
      <section class="deck-col">
        <div class="deck" id="deck">${cards}</div>
        <div class="deck-btns">
          <button class="round" data-action="deck-skip" aria-label="Skip">✕</button>
          <a class="btn" href="#/place/${esc(cur.id)}">Let's go</a>
          <button class="round ${isSaved ? "on" : ""}" data-action="deck-save" aria-label="${state.picking ? "Pick for the group" : "Save for tonight"}">♥</button>
        </div>
        <p class="deck-hint">Swipe left to skip, right to ${state.picking ? "pick it for the group" : "save"}${pos ? ` · <button class="link" data-action="deck-back">go back</button>` : ""}</p>
      </section>
      ${right}
    </div>`;
}

async function deckMove(dir) {
  const card = $(".deck-card.top");
  const p = deckList[state.deckPos || 0];
  if (!card || !p) return;
  if (dir === "right") {
    if (state.picking) {
      if (!state.myPicks.has(p.id)) await togglePick(p, $("[data-action='deck-save']")).catch(() => {});
    } else {
      tonight.add(p.id);
      saveTonight();
    }
  }
  card.classList.add(dir === "right" ? "gone-right" : "gone-left");
  state.deckPos = (state.deckPos || 0) + 1;
  setTimeout(renderResults, 220);
}

function bindDeck() {
  const card = $(".deck-card.top");
  if (!card) return;
  let x0 = null;
  let y0 = 0;
  let dx = 0;
  let moved = false;
  const stamps = { save: $(".deck-stamp.save", card), skip: $(".deck-stamp.skip", card) };
  card.addEventListener("pointerdown", (e) => {
    x0 = e.clientX;
    y0 = e.clientY;
    dx = 0;
    moved = false;
  });
  card.addEventListener("pointermove", (e) => {
    if (x0 == null) return;
    dx = e.clientX - x0;
    if (!moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) {
      moved = true;
      card.classList.add("dragging");
      card.setPointerCapture?.(e.pointerId);
    }
    if (!moved) return;
    card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
    stamps.save.style.opacity = Math.max(0, Math.min(1, dx / 90));
    stamps.skip.style.opacity = Math.max(0, Math.min(1, -dx / 90));
  });
  const end = () => {
    if (x0 == null) return;
    x0 = null;
    if (!moved) return;
    card.classList.remove("dragging");
    card.style.transform = "";
    stamps.save.style.opacity = stamps.skip.style.opacity = 0;
    if (Math.abs(dx) > 90) deckMove(dx > 0 ? "right" : "left");
  };
  card.addEventListener("pointerup", end);
  card.addEventListener("pointercancel", end);
  // A drag shouldn't count as a tap that opens the place.
  card.addEventListener("click", (e) => {
    if (moved) {
      e.preventDefault();
      moved = false;
    }
  });
}

document.addEventListener("keydown", (e) => {
  if (state.view !== "swipe" || !$(".deck-card.top") || e.target.closest("input, textarea, select, .modal-wrap")) return;
  if (e.key === "ArrowLeft") deckMove("left");
  if (e.key === "ArrowRight") deckMove("right");
});
