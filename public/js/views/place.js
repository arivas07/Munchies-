// Place page: details, menu + macros (chain + community), meal builder, favorites, reports.
import { fetchPlace, directionsUrl, refreshDerived, applyCommunityHours, DIETS } from "../places.js";
import { hoursStatus, weekLines } from "../hours.js";
import { MENU_DATA_NOTE, placeItems, fitsGoals, hasGoals, proteinPerDollar } from "../menus.js";
import {
  $, view, esc, money, dollars, round, save, toast, api, go, state, modal, pickingBanner, syncPicks, togglePick,
  toggleFavorite, catText, macroPills, localDay, fmtDate, travelMin, travelText, shareLink, shareUrls,
} from "../core.js";
import { ensureCollege, cardMatch, nearCampus, resetCollege } from "../college.js";

let current = null; // the place being shown
let menuOpts = { show: "all", sort: "protein" };

export async function renderPlace(id) {
  const myRender = state.renderId;
  view().innerHTML = `<a class="back" href="#/">← Back to results</a><div class="card skeleton tall"></div>`;
  let place = state.places.find((p) => p.id === id);
  try {
    if (!place) place = await fetchPlace(id, state.loc);
    const extra = await api(`/places/${encodeURIComponent(id)}`).catch(() => ({ items: [], reports: {}, favorite: null }));
    place.communityItems = extra.items;
    place.votes = extra.votes || {};
    place.hoursInfo = extra.hours || null;
    if (extra.hours) applyCommunityHours(place, extra.hours.hours);
    place.reports = extra.reports || {};
    place.closedReports = place.reports.closed?.count || 0;
    if (extra.favorite && state.favorites.has(id)) state.favorites.get(id).usual = extra.favorite.usual;
    refreshDerived(place);
  } catch (e) {
    if (myRender !== state.renderId) return;
    view().innerHTML = `<a class="back" href="#/">← Back</a><div class="empty"><p>${esc(e.message)}</p></div>`;
    return;
  }
  if (myRender !== state.renderId) return;
  if (state.picking && !state.myPicks.size) await syncPicks();
  await ensureCollege().catch(() => null);
  if (myRender !== state.renderId) return;
  current = place;
  menuOpts = { show: "all", sort: hasGoals(state.goals) ? "best" : "protein" };
  draw();
}

function draw() {
  const place = current;
  place.hours = hoursStatus(place.week);
  const lines = weekLines(place.week);
  const picked = state.myPicks.has(place.id);
  const fav = state.favorites.get(place.id);
  const h = place.hours;
  const statusClass = h.open === true ? (h.closingSoon ? "soon" : "open") : h.open === false ? "closed" : "unknown";
  const reports = place.reports || {};
  const reportNotes = [
    reports.closed && `${reports.closed.count} ${reports.closed.count === 1 ? "person says" : "people say"} it's permanently closed`,
    reports.hours && `hours may be wrong`,
    reports.price && `prices may be out of date`,
    reports.menu && `menu info may be wrong`,
  ].filter(Boolean);

  view().innerHTML = `
    <a class="back" href="#/">← Back to results</a>
    <div id="picking-slot">${pickingBanner()}</div>
    ${reportNotes.length ? `<div class="warn-banner">Reported by users: ${reportNotes.join(" · ")}.</div>` : ""}
    <section class="place-head">
      <div>
        <h1>${esc(place.name)}</h1>
        <div class="meta">${catText(place.categories)} · ~$${Math.round(place.mealPrice)} a meal${place.mealPriceEstimated ? " (est.)" : ""}</div>
        <div class="meta">${place.kind === "sit" ? "Sit-down" : "Fast food"} · ${place.chain ? "Chain" : "Local"}${place.driveThrough ? (place.driveThruLikely ? " · Usually has a drive-thru" : " · Drive-thru") : ""}${place.delivery ? " · Delivery" : ""}</div>
        ${place.diets?.length ? `<div class="meta">Options for: ${DIETS.filter((d) => place.diets.includes(d.key)).map((d) => d.label).join(" · ")}</div>` : ""}
        ${place.distance != null ? `<div class="meta">${place.distance.toFixed(1)} mi away · ${travelText(place)}</div>` : ""}
        ${place.address ? `<div class="meta">${esc(place.address)}</div>` : ""}
        <div class="status ${statusClass}">${esc(h.label)}${
          h.open && h.minutesLeft != null && place.distance != null && h.minutesLeft <= 60
            ? travelMin(place) + 5 >= h.minutesLeft
              ? " · you might not make it in time"
              : ` · ${h.minutesLeft} min left`
            : ""
        }</div>
      </div>
      <div class="place-actions">
        <button class="btn ghost" data-act="fav">${fav ? "Saved" : "Save"}</button>
        <a class="btn" href="${directionsUrl(place)}" target="_blank" rel="noopener">Directions</a>
        <button class="btn ghost" data-act="share">Share</button>
        ${place.phone ? `<a class="btn ghost" href="tel:${esc(place.phone.replace(/[^+\d]/g, ""))}">Call</a>` : ""}
        ${place.website && /^https?:\/\//.test(place.website) ? `<a class="btn ghost" href="${esc(place.website)}" target="_blank" rel="noopener">Website</a>` : ""}
        ${state.picking ? `<button class="btn ${picked ? "picked" : ""}" data-pick="${esc(place.id)}">${picked ? "✓ Picked" : "+ Pick"}</button>` : ""}
      </div>
    </section>
    ${collegeHtml(place)}
    ${
      fav
        ? `<section class="panel usual">
            <h2>Your usual order</h2>
            <form data-form="usual" class="inline-form">
              <input name="usual" maxlength="300" placeholder="e.g. 2 Crunchwraps, no tomato, Baja Blast" value="${esc(fav.usual || "")}" aria-label="Your usual order">
              <button class="btn small">Save</button>
            </form>
          </section>`
        : ""
    }
    <section class="panel hours-panel">
      <div class="menu-head">
        <h2>Hours</h2>
        <button class="link" data-act="hours">${lines.length ? "Fix hours" : "Add hours"}</button>
      </div>
      ${
        lines.length
          ? `<table class="hours-table">${lines.map((l) => `<tr><td>${l.day}</td><td>${esc(l.text)}</td></tr>`).join("")}</table>
             <p class="muted small">${
               place.hoursSource === "community"
                 ? `Added by ${esc(place.hoursInfo?.by || "a Munchies user")}${place.hoursInfo?.at ? ` on ${fmtDate(place.hoursInfo.at)}` : ""}`
                 : "From OpenStreetMap"
             }</p>
             ${voteRow("hours", "Are these hours right?")}`
          : `<p class="muted">No hours available yet. Know them? Add them so everyone can see when it's open.</p>`
      }
    </section>
    <section class="delivery">
      <span>Get it delivered:</span>
      <a class="btn small ghost" href="https://www.doordash.com/search/store/${encodeURIComponent(place.name)}/" target="_blank" rel="noopener">DoorDash</a>
      <a class="btn small ghost" href="https://www.ubereats.com/search?q=${encodeURIComponent(place.name)}" target="_blank" rel="noopener">Uber Eats</a>
      <a class="btn small ghost" href="https://www.grubhub.com/search?queryText=${encodeURIComponent(place.name)}" target="_blank" rel="noopener">Grubhub</a>
      <span class="muted small">Searches the app for this place, if it delivers to you.</span>
    </section>
    <section class="menu" id="menu"></section>
    <div class="row space-top">
      <button class="link" data-act="add-item">Add a menu item</button>
      <button class="link" data-act="report">Report a problem</button>
    </div>
    <div id="meal-slot"></div>`;

  renderMenu();
  renderMeal();
  bind();
}

// Campus money (like Zagbucks): only for students of that college, and only near its campus.
function collegeHtml(place) {
  const c = state.college;
  if (!c || !nearCampus(place, 2)) return "";
  const m = cardMatch(place);
  if (m)
    return `<section class="money-panel"><span class="money-badge">Takes ${esc(c.label)}</span>
      <span class="muted small">${m.source === "official" ? `On ${esc(c.name)}'s list` : "Marked by a student"}</span>
      ${m.placeId && (m.addedBy === state.user?.id || state.user?.isAdmin) ? `<button class="link small" data-act="card-remove" data-id="${m.id}">Remove</button>` : ""}</section>`;
  return `<section class="money-panel"><span class="muted small">Does this place take ${esc(c.label)}?</span>
    <button class="btn small ghost" data-act="card-add">Yes, it takes ${esc(c.short)}</button></section>`;
}

function bind() {
  const root = view();
  root.onclick = async (e) => {
    const t = e.target.closest("[data-pick], [data-act], [data-add], [data-del], [data-show], [data-qty], [data-meal], [data-vote]");
    if (!t) return;
    try {
      if (t.dataset.pick) return togglePick(current, t);
      if (t.dataset.vote) return castVote(t.closest("[data-vote-item]").dataset.voteItem, Number(t.dataset.vote));
      if (t.dataset.show) {
        menuOpts.show = t.dataset.show;
        return renderMenu();
      }
      if (t.dataset.add) return addToMeal(JSON.parse(t.dataset.add));
      if (t.dataset.del) {
        if (!confirm("Remove this item you added?")) return;
        await api(`/items/${t.dataset.del}`, { method: "DELETE" });
        current.communityItems = current.communityItems.filter((i) => String(i.id) !== t.dataset.del);
        refreshDerived(current);
        return renderMenu();
      }
      if (t.dataset.qty) return changeQty(Number(t.dataset.index), Number(t.dataset.qty));
      if (t.dataset.meal === "clear") {
        state.meal = null;
        save("meal", null);
        return renderMeal();
      }
      if (t.dataset.meal === "log") return logMeal();
      const act = t.dataset.act;
      if (act === "fav") {
        if (await toggleFavorite(current)) draw();
      }
      if (act === "card-add" || act === "card-remove") {
        const c = state.college;
        if (act === "card-add")
          await api(`/colleges/${c.key}/places`, { method: "POST", body: { placeId: current.id, name: current.name, lat: current.lat, lon: current.lon } });
        else await api(`/colleges/${c.key}/places/${t.dataset.id}`, { method: "DELETE" });
        toast(act === "card-add" ? `Thanks! Marked as taking ${c.short}` : "Removed");
        resetCollege();
        await ensureCollege();
        return draw();
      }
      if (act === "add-item") return addItemDialog();
      if (act === "report") return reportDialog();
      if (act === "hours") return hoursDialog();
      if (act === "share") return shareLink(shareUrls.place(current), { title: current.name, text: `${current.name} on Munchies` });
    } catch (err) {
      toast(err.message, "error");
    }
  };
  root.onchange = (e) => {
    if (e.target.matches("[data-menusort]")) {
      menuOpts.sort = e.target.value;
      renderMenu();
    }
  };
  root.onsubmit = async (e) => {
    if (e.target.dataset.form !== "usual") return;
    e.preventDefault();
    const usual = e.target.usual.value.trim();
    try {
      const fav = state.favorites.get(current.id);
      await api(`/favorites/${current.id}`, { method: "PUT", body: { name: current.name, info: fav?.info || null, usual } });
      if (fav) fav.usual = usual;
      toast("Saved your usual order");
    } catch (err) {
      toast(err.message, "error");
    }
  };
}

// ---------- menu ----------

function renderMenu() {
  const el = $("#menu");
  const place = current;
  const all = placeItems(place);
  const goals = state.goals;
  const goalsSet = hasGoals(goals);
  if (!all.length) {
    const q = encodeURIComponent(`${place.name} menu`);
    el.innerHTML = `
      <h2>Menu & macros</h2>
      <div class="empty left">
        <p>No menu here yet. Know what they serve? Add items with their macros so everyone can see them.</p>
        <div class="row">
          <button class="btn" data-act="add-item">Add the first item</button>
          <a class="btn ghost" href="https://www.google.com/search?q=${q}" target="_blank" rel="noopener">Search for the menu</a>
        </div>
      </div>`;
    return;
  }
  const filters = {
    all: () => true,
    fit: (i) => fitsGoals(i, goals),
    protein: (i) => i.p >= 30,
    light: (i) => i.cal < 600,
    cheap: (i) => i.price != null && i.price < 7,
  };
  const sorters = {
    best: (a, b) => fitsGoals(b, goals) - fitsGoals(a, goals) || proteinPerDollar(b) - proteinPerDollar(a),
    protein: (a, b) => b.p - a.p,
    ppd: (a, b) => proteinPerDollar(b) - proteinPerDollar(a),
    cal: (a, b) => a.cal - b.cal,
    price: (a, b) => (a.price ?? 999) - (b.price ?? 999),
  };
  if (menuOpts.show === "fit" && !goalsSet) menuOpts.show = "all";
  if (menuOpts.sort === "best" && !goalsSet) menuOpts.sort = "protein";
  const items = all.filter(filters[menuOpts.show]).sort(sorters[menuOpts.sort]);
  const maxP = Math.max(...all.map((i) => i.p), 1);
  const chip = (v, label) => `<button class="chip ${menuOpts.show === v ? "on" : ""}" data-show="${v}">${label}</button>`;
  const chain = place.chainData;
  el.innerHTML = `
    <div class="menu-head">
      <h2>Menu & macros</h2>
      <label class="sort">Sort
        <select data-menusort>
          ${goalsSet ? `<option value="best" ${menuOpts.sort === "best" ? "selected" : ""}>Best for me</option>` : ""}
          <option value="protein" ${menuOpts.sort === "protein" ? "selected" : ""}>Most protein</option>
          <option value="ppd" ${menuOpts.sort === "ppd" ? "selected" : ""}>Protein per $</option>
          <option value="cal" ${menuOpts.sort === "cal" ? "selected" : ""}>Fewest calories</option>
          <option value="price" ${menuOpts.sort === "price" ? "selected" : ""}>Cheapest</option>
        </select>
      </label>
    </div>
    ${goalsSet ? "" : `<p class="muted small">Tip: <a href="#/account">set your macro goals</a> to see which items fit you.</p>`}
    <div class="filter-row">${goalsSet ? chip("fit", "Fits my goals") : ""}${chip("all", "All")}${chip("protein", "30g+ protein")}${chip("light", "Under 600 cal")}${chip("cheap", "Under $7")}</div>
    <div class="items">
      ${
        items.length
          ? items
              .map((i) => {
                const fits = fitsGoals(i, goals);
                const payload = esc(JSON.stringify({ name: i.name, cal: i.cal, p: i.p, c: i.c, f: i.f, price: i.price ?? null }));
                return `
        <div class="item ${fits ? "fits" : ""} ${isFlagged(itemKey(i)) ? "flagged" : ""}">
          <div class="item-top">
            <div><div class="item-name">${esc(i.name)}</div><div class="muted small">${esc(i.cat || "")}${i.community ? " · community" : ""}</div></div>
            <div class="item-price">${i.price != null ? money(i.price) : "–"}</div>
          </div>
          ${fits ? `<div class="fit-badge">✓ Fits your goals</div>` : ""}
          <div class="macros">${macroPills(i)}</div>
          <div class="bar"><span style="width:${Math.round((i.p / maxP) * 100)}%"></span></div>
          <div class="muted small">${i.price ? `${proteinPerDollar(i).toFixed(1)}g protein per $ · ` : ""}${i.cal ? Math.round((i.p * 4 * 100) / i.cal) : 0}% of calories from protein</div>
          <div class="row">
            <button class="btn small ghost" data-add="${payload}">+ Add to meal</button>
            ${i.community && i.mine ? `<button class="link danger small" data-del="${i.id}">Remove</button>` : ""}
          </div>
          ${voteRow(itemKey(i), "Still accurate?")}
        </div>`;
              })
              .join("")
          : `<p class="muted">No items match.</p>`
      }
    </div>
    <p class="muted small">${chain ? `${MENU_DATA_NOTE} <a href="${esc(chain.nutritionUrl)}" target="_blank" rel="noopener">Official ${esc(chain.name)} nutrition info ↗</a>` : ""}
      ${place.communityItems.length ? ` Items marked "community" were added by Munchies users and aren't checked.` : ""}</p>`;
}

// ---------- meal builder ----------

function addToMeal(item) {
  const place = current;
  if (state.meal && state.meal.placeId !== place.id && state.meal.items.length) {
    if (!confirm(`Your meal has items from ${state.meal.placeName}. Start a new meal from ${place.name}?`)) return;
    state.meal = null;
  }
  state.meal ||= { placeId: place.id, placeName: place.name, items: [] };
  const existing = state.meal.items.find((i) => i.name === item.name);
  if (existing) existing.qty++;
  else state.meal.items.push({ ...item, qty: 1 });
  save("meal", state.meal);
  // On phones keep the tray collapsed so it doesn't cover the menu.
  renderMeal(window.innerWidth > 700);
}

function changeQty(index, delta) {
  const it = state.meal?.items[index];
  if (!it) return;
  it.qty += delta;
  if (it.qty <= 0) state.meal.items.splice(index, 1);
  if (!state.meal.items.length) state.meal = null;
  save("meal", state.meal);
  renderMeal(true);
}

export function mealTotals(meal) {
  const t = { cal: 0, p: 0, c: 0, f: 0, price: 0, priced: true };
  for (const i of meal?.items || []) {
    t.cal += i.cal * i.qty;
    t.p += i.p * i.qty;
    t.c += i.c * i.qty;
    t.f += i.f * i.qty;
    if (i.price == null) t.priced = false;
    else t.price += i.price * i.qty;
  }
  return t;
}

function renderMeal(open = false) {
  const slot = $("#meal-slot");
  if (!slot) return;
  const meal = state.meal;
  if (!meal || !meal.items.length) {
    slot.innerHTML = "";
    document.body.classList.remove("has-tray");
    return;
  }
  document.body.classList.add("has-tray");
  const t = mealTotals(meal);
  const g = state.goals || {};
  const checks = [
    g.protein ? `${t.p >= g.protein ? "✅" : "⬜"} ${g.protein}g+ protein` : "",
    g.cal ? `${t.cal <= g.cal ? "✅" : "❌"} under ${g.cal} cal` : "",
    g.price ? `${t.priced && t.price <= g.price ? "✅" : "❌"} under ${money(g.price)}` : "",
  ].filter(Boolean);
  const count = meal.items.reduce((s, i) => s + i.qty, 0);
  slot.innerHTML = `
    <details class="tray" ${open ? "open" : ""}>
      <summary>
        <span><strong>Your meal</strong> · ${count} item${count === 1 ? "" : "s"} · ${round(t.cal)} cal · ${round(t.p)}g protein${t.price ? ` · ${money(t.price)}` : ""}</span>
        <span class="muted small">tap to ${open ? "close" : "open"}</span>
      </summary>
      <div class="tray-body">
        <div class="muted small">From ${esc(meal.placeName)}</div>
        <ul class="list">${meal.items
          .map(
            (i, idx) => `<li class="row between"><span>${esc(i.name)}</span>
              <span class="row"><button class="qty" data-qty="-1" data-index="${idx}" aria-label="One less">−</button><strong>${i.qty}</strong><button class="qty" data-qty="1" data-index="${idx}" aria-label="One more">+</button></span></li>`
          )
          .join("")}</ul>
        <div class="macros">${macroPills(t)}${t.price ? `<span class="m">${money(t.price)}${t.priced ? "" : "+"}</span>` : ""}</div>
        ${checks.length ? `<div class="small">${checks.join(" · ")}</div>` : ""}
        <div class="row">
          <button class="btn small" data-meal="log">Log to today</button>
          <button class="link" data-meal="clear">Clear meal</button>
        </div>
      </div>
    </details>`;
}

async function logMeal() {
  if (!state.user) {
    toast("Log in to use the tracker.");
    return go(`#/login?next=${encodeURIComponent(location.hash)}`);
  }
  const meal = state.meal;
  const items = [];
  const times = (v, q) => (v == null ? null : Math.round(v * q * 100) / 100);
  for (const i of meal.items) {
    const q = i.qty;
    const name = q > 1 ? `${i.name.slice(0, 74)} ×${q}` : i.name;
    items.push({ name, place: meal.placeName, cal: Math.round(i.cal * q), p: times(i.p, q), c: times(i.c, q), f: times(i.f, q), price: times(i.price, q) });
  }
  await api("/log", { method: "POST", body: { day: localDay(), items } });
  state.meal = null;
  save("meal", null);
  renderMeal();
  toast("Logged to today's tracker");
}

// ---------- "still accurate?" votes ----------

// Chain items are voted on by name; community items by their id.
const itemKey = (i) => (i.community ? `c${i.id}` : i.name).slice(0, 100);
const isFlagged = (key) => {
  const v = current.votes?.[key];
  return Boolean(v && v.down >= 2 && v.down > v.up);
};

function voteRow(key, question) {
  const v = current.votes?.[key] || { up: 0, down: 0, mine: 0 };
  return `
    <div class="vote" data-vote-item="${esc(key)}">
      <span class="muted small">${question}</span>
      <button class="vote-btn ${v.mine === 1 ? "on" : ""}" data-vote="1" aria-pressed="${v.mine === 1}" aria-label="Yes, still accurate">👍 ${v.up || ""}</button>
      <button class="vote-btn ${v.mine === -1 ? "on down" : ""}" data-vote="-1" aria-pressed="${v.mine === -1}" aria-label="No, this is off">👎 ${v.down || ""}</button>
      ${isFlagged(key) ? `<span class="flag small">People say this may be off</span>` : ""}
    </div>`;
}

async function castVote(item, value) {
  if (!state.user) {
    toast("Log in to vote.");
    return go(`#/login?next=${encodeURIComponent(location.hash)}`);
  }
  const mine = current.votes?.[item]?.mine || 0;
  const { votes } = await api(`/places/${current.id}/votes`, {
    method: "POST",
    body: { item, value: mine === value ? 0 : value, placeName: current.name },
  });
  current.votes = votes;
  draw();
}

// ---------- community hours ----------

const WEEK = [["Mo", "Monday", 1], ["Tu", "Tuesday", 2], ["We", "Wednesday", 3], ["Th", "Thursday", 4], ["Fr", "Friday", 5], ["Sa", "Saturday", 6], ["Su", "Sunday", 0]];
const hhmm = (mins) => `${String(Math.floor((mins % 1440) / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;

function hoursDialog() {
  if (!state.user) {
    toast("Log in to add hours.");
    return go(`#/login?next=${encodeURIComponent(location.hash)}`);
  }
  const week = current.week;
  const always = week && week.every((d) => d.length === 1 && d[0][0] === 0 && d[0][1] >= 1440);
  const rows = WEEK.map(([code, name, idx]) => {
    const iv = week?.[idx] || [];
    const closed = week ? iv.length === 0 : false;
    const open = iv.length ? hhmm(iv[0][0]) : "";
    const close = iv.length ? hhmm(iv[iv.length - 1][1]) : "";
    return `
      <tr data-day="${code}">
        <td>${name}</td>
        <td><input type="time" name="open-${code}" value="${open}" aria-label="${name} opens" ${closed ? "disabled" : ""}></td>
        <td><input type="time" name="close-${code}" value="${close}" aria-label="${name} closes" ${closed ? "disabled" : ""}></td>
        <td><label class="radio small"><input type="checkbox" name="closed-${code}" ${closed ? "checked" : ""}> Closed</label></td>
      </tr>`;
  }).join("");
  const m = modal(`
    <h2>${week ? "Fix" : "Add"} hours</h2>
    <p class="muted small">For ${esc(current.name)}. If it closes after midnight, just enter the closing time (like 2:00 AM).</p>
    <form data-form="hours" class="stack">
      <label class="radio"><input type="checkbox" name="always" ${always ? "checked" : ""}> Open 24 hours, every day</label>
      <table class="hours-edit ${always ? "off" : ""}"><thead><tr><th></th><th>Opens</th><th>Closes</th><th></th></tr></thead><tbody>${rows}</tbody></table>
      <button type="button" class="link" data-copy-monday>Copy Monday to every day</button>
      <p class="error" role="alert"></p>
      <div class="row"><button class="btn">Save hours</button><button type="button" class="btn ghost" data-close>Cancel</button></div>
    </form>`);
  const form = m.el.querySelector("form");
  const f = form.elements;
  form.onchange = (e) => {
    const n = e.target.name || "";
    if (n === "always") form.querySelector(".hours-edit").classList.toggle("off", e.target.checked);
    if (n.startsWith("closed-")) {
      const code = n.slice(7);
      f[`open-${code}`].disabled = f[`close-${code}`].disabled = e.target.checked;
    }
  };
  form.querySelector("[data-copy-monday]").onclick = () => {
    for (const [code] of WEEK.slice(1)) {
      f[`open-${code}`].value = f["open-Mo"].value;
      f[`close-${code}`].value = f["close-Mo"].value;
      f[`closed-${code}`].checked = f["closed-Mo"].checked;
      f[`open-${code}`].disabled = f[`close-${code}`].disabled = f["closed-Mo"].checked;
    }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const err = form.querySelector(".error");
    let hours;
    if (f.always.checked) hours = "24/7";
    else {
      const days = [];
      for (const [code, name] of WEEK) {
        if (f[`closed-${code}`].checked) {
          days.push([code, "off"]);
          continue;
        }
        const o = f[`open-${code}`].value;
        const c = f[`close-${code}`].value;
        if (!o || !c) return (err.textContent = `Add opening and closing times for ${name}, or mark it closed.`);
        days.push([code, `${o}-${c === "00:00" ? "24:00" : c}`]);
      }
      // Group days in a row with the same hours: "Mo-Th 11:00-22:00; Fr-Sa 11:00-02:00; Su off"
      const rules = [];
      for (let i = 0; i < days.length; ) {
        let j = i;
        while (j + 1 < days.length && days[j + 1][1] === days[i][1]) j++;
        rules.push(`${days[i][0]}${j > i ? `-${days[j][0]}` : ""} ${days[i][1]}`);
        i = j + 1;
      }
      hours = rules.join("; ");
    }
    try {
      await api(`/places/${current.id}/hours`, { method: "POST", body: { hours, placeName: current.name } });
      applyCommunityHours(current, hours);
      const listed = state.places.find((p) => p.id === current.id);
      if (listed && listed !== current) applyCommunityHours(listed, hours);
      current.hoursInfo = { hours, by: state.user.displayName, at: Date.now(), mine: true };
      if (current.votes) delete current.votes.hours;
      m.close();
      toast("Thanks! Everyone will see these hours now.");
      draw();
    } catch (e2) {
      err.textContent = e2.message;
    }
  };
}

// ---------- community: add items + report problems ----------

function addItemDialog() {
  if (!state.user) {
    toast("Log in to add menu items.");
    return go(`#/login?next=${encodeURIComponent(location.hash)}`);
  }
  const m = modal(`
    <h2>Add a menu item</h2>
    <p class="muted small">For ${esc(current.name)}. Use the nutrition info from the restaurant if you can. Everyone will see what you add.</p>
    <form class="form-grid" data-form="item">
      <label class="wide">Item name <input name="name" required maxlength="80" placeholder="e.g. Chicken Shawarma Plate"></label>
      <label class="wide">Section <input name="cat" maxlength="40" placeholder="e.g. Plates (optional)"></label>
      <label>Calories <input name="cal" type="number" min="0" max="5000" required inputmode="numeric"></label>
      <label>Protein (g) <input name="p" type="number" min="0" max="500" step="0.5" required inputmode="decimal"></label>
      <label>Carbs (g) <input name="c" type="number" min="0" max="500" step="0.5" required inputmode="decimal"></label>
      <label>Fat (g) <input name="f" type="number" min="0" max="500" step="0.5" required inputmode="decimal"></label>
      <label>Price ($) <input name="price" type="number" min="0" max="200" step="0.01" inputmode="decimal" placeholder="optional"></label>
      <p class="error wide" role="alert"></p>
      <div class="row wide"><button class="btn">Add item</button><button type="button" class="btn ghost" data-close>Cancel</button></div>
    </form>`);
  m.el.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const est = data.p * 4 + data.c * 4 + data.f * 9;
    if (data.cal > 0 && Math.abs(est - data.cal) / data.cal > 0.35 && !confirm("Those macros don't add up to the calories. Add it anyway?")) return;
    try {
      await api(`/places/${current.id}/items`, { method: "POST", body: { ...data, placeName: current.name } });
      const { items } = await api(`/places/${current.id}`);
      current.communityItems = items;
      refreshDerived(current);
      m.close();
      toast("Thanks! Item added.");
      draw();
    } catch (err) {
      e.target.querySelector(".error").textContent = err.message;
    }
  };
}

function reportDialog() {
  if (!state.user) {
    toast("Log in to report a problem.");
    return go(`#/login?next=${encodeURIComponent(location.hash)}`);
  }
  const m = modal(`
    <h2>What's wrong?</h2>
    <form data-form="report" class="stack">
      <label class="radio"><input type="radio" name="kind" value="closed" required> It's permanently closed</label>
      <label class="radio"><input type="radio" name="kind" value="hours"> The hours are wrong</label>
      <label class="radio"><input type="radio" name="kind" value="price"> The prices are wrong</label>
      <label class="radio"><input type="radio" name="kind" value="menu"> The menu or macros are wrong</label>
      <label class="radio"><input type="radio" name="kind" value="other"> Something else</label>
      <textarea name="note" maxlength="300" placeholder="Details (optional)" aria-label="Details"></textarea>
      <div class="row"><button class="btn">Send report</button><button type="button" class="btn ghost" data-close>Cancel</button></div>
    </form>`);
  m.el.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    try {
      await api(`/places/${current.id}/reports`, { method: "POST", body: { ...data, placeName: current.name } });
      m.close();
      toast("Thanks. Others will see a warning on this place.");
      renderPlace(current.id);
    } catch (err) {
      toast(err.message, "error");
    }
  };
}
