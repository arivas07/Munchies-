// Shared state and helpers used by every page.
import { categoryInfo, pickInfo } from "./places.js";
import { prepareTaste } from "./taste.js";

export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
export const view = () => $("#view");

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const money = (n) => (n == null ? "" : `$${Number(n).toFixed(2)}`);
export const dollars = (n) => "$".repeat(n || 1);
export const round = (n) => Math.round(Number(n) || 0);

export const load = (k) => {
  try {
    return JSON.parse(localStorage.getItem("munchies:" + k));
  } catch {
    return null;
  }
};
export const save = (k, v) => {
  try {
    localStorage.setItem("munchies:" + k, JSON.stringify(v));
  } catch {}
};

// Local date as YYYY-MM-DD (the tracker works in your own time zone).
export function localDay(d = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function addDays(day, n) {
  const [y, m, d] = day.split("-").map(Number);
  return localDay(new Date(y, m - 1, d + n));
}

export function toast(msg, kind = "") {
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.textContent = msg;
  $("#toasts").appendChild(el);
  setTimeout(() => el.classList.add("show"), 10);
  setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => el.remove(), 300);
  }, 3500);
}

// A simple dialog. Returns { el, close }.
export function modal(html, { onClose } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap";
  wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  const close = () => {
    wrap.remove();
    document.removeEventListener("keydown", onKey);
    onClose?.();
  };
  const onKey = (e) => e.key === "Escape" && close();
  wrap.addEventListener("click", (e) => {
    if (e.target === wrap || e.target.closest("[data-close]")) close();
  });
  document.addEventListener("keydown", onKey);
  document.body.appendChild(wrap);
  wrap.querySelector("input, button, textarea, select")?.focus();
  return { el: wrap.firstElementChild, close };
}

export async function api(path, { method = "GET", body } = {}) {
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

export const go = (hash) => {
  if (location.hash === hash) window.dispatchEvent(new HashChangeEvent("hashchange"));
  else location.hash = hash;
};

// ---------- app state ----------

export const DEFAULT_FILTERS = {
  q: "",
  distance: 5,
  maxPrice: 100, // per meal, in dollars; 100 means "any price"
  kind: "any",
  chain: "any",
  openNow: false,
  late: false,
  macros: false,
  protein: false,
  driveThru: false,
  favs: false,
  card: false, // takes my college's money
  cats: [],
  diets: [],
  sort: "distance",
};

export const state = {
  user: undefined, // undefined = still loading, null = logged out
  loc: load("loc"),
  places: [],
  fetchedKey: null,
  loading: false,
  error: null,
  filters: (({ prices, ...saved }) => ({ ...DEFAULT_FILTERS, ...saved, q: "" }))(load("filters") || {}),
  filtersOpen: false,
  view: load("view2") || "swipe",
  picking: load("picking"), // { sessionId, groupName }
  myPicks: new Set(),
  favorites: new Map(), // placeId -> { name, info, usual }
  goals: load("goals") || null,
  travel: load("travel") || "drive", // "drive" or "walk"
  meal: load("meal") || null, // { placeId, placeName, items: [{ name, cal, p, c, f, price, qty }] }
  installPrompt: null,
  timers: [],
  renderId: 0,
};

export function clearTimers() {
  for (const t of state.timers) clearInterval(t);
  state.timers = [];
}

export function requireUserView(next) {
  view().innerHTML = `
    <div class="empty">
      <h2>You need an account for this</h2>
      <p class="muted">It's free. You'll stay logged in on this device.</p>
      <a class="btn" href="#/login?next=${encodeURIComponent(next)}">Log in or sign up</a>
    </div>`;
}

// ---------- user data: goals + favorites ----------

export async function afterLogin(user) {
  state.user = user;
  // Keep goals set before logging in
  if (!user.goals && state.goals && Object.values(state.goals).some(Boolean)) {
    try {
      await api("/account/goals", { method: "PUT", body: state.goals });
    } catch {}
  } else if (user.goals) {
    state.goals = user.goals;
    save("goals", state.goals);
  }
  await loadFavorites();
}

export async function loadFavorites() {
  state.favorites = new Map();
  if (!state.user) return;
  try {
    const { favorites } = await api("/favorites");
    for (const f of favorites) state.favorites.set(f.placeId, f);
  } catch {}
}

export async function saveGoals(goals) {
  const clean = {};
  for (const k of ["protein", "cal", "price", "dailyCal", "dailyProtein"]) {
    const v = goals[k];
    clean[k] = v === "" || v == null || Number(v) === 0 ? null : Number(v);
  }
  if (state.user) {
    const res = await api("/account/goals", { method: "PUT", body: clean });
    state.goals = res.goals;
  } else state.goals = clean;
  save("goals", state.goals);
  return state.goals;
}

export async function toggleFavorite(place) {
  if (!state.user) {
    toast("Log in to save favorites.");
    go(`#/login?next=${encodeURIComponent(location.hash)}`);
    return false;
  }
  const fav = state.favorites.get(place.id);
  if (fav) {
    await api(`/favorites/${place.id}`, { method: "DELETE" });
    state.favorites.delete(place.id);
    toast(`Removed ${place.name} from favorites`);
  } else {
    await api(`/favorites/${place.id}`, { method: "PUT", body: { name: place.name, info: pickInfo(place), usual: null } });
    state.favorites.set(place.id, { placeId: place.id, name: place.name, info: pickInfo(place), usual: null });
    toast(`Saved ${place.name}`);
  }
  return true;
}

// ---------- group picking ----------

export function pickingBanner() {
  if (!state.picking) return "";
  return `
    <div class="picking-banner">
      <div>Picking for <strong>${esc(state.picking.groupName)}</strong>. Swipe right or tap <strong>+ Pick</strong> on every place you'd go to.
        <span class="muted">(${state.myPicks.size} picked)</span>
        ${state.groupTaste ? `<div class="small muted">★ Places your group chose and liked before come first. Places it voted down come last.</div>` : ""}</div>
      <div class="row">
        <button class="btn small accent" data-action="decide-for-us">Decide for us</button>
        <a class="btn small" href="#/session/${state.picking.sessionId}">Done: see results</a>
        <button class="link" data-action="stop-picking">Stop picking</button>
      </div>
    </div>`;
}

export function refreshPickingBanner() {
  const slot = $("#picking-slot");
  if (slot) slot.innerHTML = pickingBanner();
}

export function stopPicking() {
  state.picking = null;
  state.groupTaste = null;
  state.tasteFor = null;
  save("picking", null);
  state.myPicks = new Set();
}

export async function syncPicks() {
  if (!state.picking || !state.user) {
    state.myPicks = new Set();
    return;
  }
  try {
    const data = await api(`/sessions/${state.picking.sessionId}`);
    if (data.session.status !== "open") return stopPicking();
    state.myPicks = new Set(data.myPicks.map((p) => p.placeId));
    // Learn from the group's past sessions so its usual places come first.
    const gid = data.group?.id;
    if (gid && state.tasteFor !== gid) {
      state.tasteFor = gid;
      state.groupTaste = prepareTaste(await api(`/groups/${gid}/taste`).catch(() => null));
    }
  } catch {
    stopPicking();
  }
}

export function startPicking(sessionId, groupName) {
  state.picking = { sessionId, groupName };
  save("picking", state.picking);
  state.myPicks = new Set();
  go("#/");
}

export async function togglePick(place, btn) {
  if (!place || !state.picking) return;
  btn.disabled = true;
  const sid = state.picking.sessionId;
  try {
    if (state.myPicks.has(place.id)) {
      await api(`/sessions/${sid}/picks/${encodeURIComponent(place.id)}`, { method: "DELETE" });
      state.myPicks.delete(place.id);
    } else {
      await api(`/sessions/${sid}/picks`, { method: "POST", body: { placeId: place.id, name: place.name, info: pickInfo(place) } });
      state.myPicks.add(place.id);
      // A new pick might complete a match: check right away instead of waiting for the next poll.
      window.dispatchEvent(new Event("munchies:poll"));
    }
  } catch (e) {
    toast(e.message, "error");
    if (e.status === 409 || e.status === 404) stopPicking();
  }
  btn.disabled = false;
  const picked = state.myPicks.has(place.id);
  btn.classList.toggle("picked", picked);
  if (!btn.classList.contains("round")) btn.textContent = picked ? "✓ Picked" : "+ Pick";
  else btn.classList.toggle("on", picked);
  refreshPickingBanner();
}

// ---------- display helpers ----------

export function catText(cats) {
  const list = (cats || []).map((c) => categoryInfo(c)).filter(Boolean);
  return list.length ? list.map((c) => c.label).join(" · ") : "Food";
}

export function infoLine(info) {
  if (!info) return "";
  return [
    info.cats?.length ? catText(info.cats) : "",
    info.price ? dollars(info.price) : "",
    info.kind === "sit" ? "Sit-down" : info.kind ? "Fast food" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export const fmtDate = (ms) =>
  new Date(ms).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export function macroPills(i) {
  return `
    <span class="m cal"><strong>${round(i.cal)}</strong> cal</span>
    <span class="m p"><strong>${round(i.p)}g</strong> protein</span>
    <span class="m c"><strong>${round(i.c)}g</strong> carbs</span>
    <span class="m f"><strong>${round(i.f)}g</strong> fat</span>`;
}

export function recoveryCodeModal(code, { title = "Save your recovery code", onDone } = {}) {
  const m = modal(
    `<h2>${esc(title)}</h2>
     <p>If you ever forget your password, this code is the only way back into your account. Screenshot it or save it in your notes.</p>
     <div class="code-box">${esc(code)}</div>
     <div class="row">
       <button class="btn ghost" data-copy>Copy code</button>
       <button class="btn" data-close>I saved it</button>
     </div>
     <p class="muted small">It works once. After you use it, you get a new one.</p>`,
    { onClose: onDone }
  );
  m.el.querySelector("[data-copy]").onclick = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast("Copied");
    } catch {
      toast("Couldn't copy. Write it down instead.", "error");
    }
  };
  return m;
}

// ---------- travel mode (walking or driving) ----------

export const travelMin = (p) => (state.travel === "walk" ? p.walkMin : p.driveMin);
export const travelText = (p) => (p.distance == null ? "" : `~${travelMin(p)} min ${state.travel === "walk" ? "walk" : "drive"}`);

// ---------- sharing ----------

// Short links that show a preview card in group chats (served by the worker as /j, /p and /i pages).
export const shareUrls = {
  group: (code) => `${location.origin}/j/${encodeURIComponent(code)}`,
  session: (code, id) => `${location.origin}/j/${encodeURIComponent(code)}?s=${id}`,
  place: (p) => `${location.origin}/p/${encodeURIComponent(p.id)}?n=${encodeURIComponent(p.name)}`,
  invite: (code) => `${location.origin}/i/${encodeURIComponent(code)}`,
};

// Opens the phone's share sheet when there is one, otherwise copies the link.
export async function shareLink(url, { title = "Munchies", text = "" } = {}) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast("Link copied. Paste it in your group chat.");
  } catch {
    prompt("Copy this link:", url);
  }
}

// ---------- feedback ----------

export function feedbackModal() {
  const { el, close } = modal(`
    <h2>Send feedback</h2>
    <p class="muted">Ideas, bugs, wrong info, anything. It goes straight to the person who makes Munchies.</p>
    <form data-form="feedback" class="stack">
      <div class="stars" role="radiogroup" aria-label="How do you like Munchies?">
        ${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="rating" value="${n}"><span>${"★".repeat(1)}</span></label>`).join("")}
      </div>
      <textarea name="message" rows="5" maxlength="2000" required placeholder="What should we add, change or fix?"></textarea>
      <div class="row wide"><button class="btn">Send</button><button type="button" class="btn ghost" data-close>Cancel</button></div>
    </form>`);
  const stars = [...el.querySelectorAll(".stars label")];
  el.querySelector(".stars").addEventListener("change", (e) => {
    const n = Number(e.target.value);
    stars.forEach((s, i) => s.classList.toggle("on", i < n));
  });
  el.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    try {
      await api("/feedback", { method: "POST", body: { message: f.message.value, rating: f.rating.value || null, page: location.hash || "#/" } });
      close();
      toast("Thanks! Your feedback was sent.");
    } catch (err) {
      toast(err.message, "error");
    }
  };
}
