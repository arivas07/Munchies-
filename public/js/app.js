// Munchies front end: header, page routing and startup.
import { $, view, api, state, save, go, clearTimers, afterLogin, stopPicking } from "./core.js";
import { renderDiscover } from "./views/discover.js";
import { renderPlace } from "./views/place.js";
import { renderGroups, renderGroup, renderJoin } from "./views/groups.js";
import { renderSession } from "./views/session.js";
import { renderLogin, renderReset, renderAccount } from "./views/account.js";
import { renderTracker } from "./views/tracker.js";
import { renderAdmin } from "./views/admin.js";
import { renderWelcome, showTour } from "./views/welcome.js";
import { renderProject, leaveProject } from "./views/project.js";
import { feedbackModal } from "./core.js";
import { report } from "./places.js";

// Send crashes to the server log (message and file only), so a broken page can be fixed fast.
let reported = 0;
const reportError = (msg, where) => reported++ < 5 && report("js-error", { error: String(msg).slice(0, 200), where: String(where || "").slice(0, 120) });
window.addEventListener("error", (e) => reportError(e.message, `${(e.filename || "").split("/").pop()}:${e.lineno}`));
window.addEventListener("unhandledrejection", (e) => reportError(e.reason?.message || e.reason, (e.reason?.stack || "").split("\n")[1]));
import { startActivityChecks, stopActivityChecks, activityOn } from "./notify.js";

async function loadUser() {
  try {
    const { user } = await api("/me");
    if (user) await afterLogin(user);
    else state.user = null;
  } catch {
    state.user = null;
  }
}

function renderHeader() {
  const route = location.hash.split("?")[0].split("/")[1] || "";
  const is = (...r) => (r.includes(route) ? "active" : "");
  $("#nav").innerHTML = `
    <a href="#/" class="${is("", "place")}">Find food</a>
    <a href="#/groups" class="${is("groups", "group", "session")} groups-link">Groups</a>
    <a href="#/tracker" class="${is("tracker")}">Tracker</a>
    ${state.user?.isAdmin ? `<a href="#/admin" class="${is("admin")}">Admin</a>` : ""}
    ${
      state.user
        ? `<a href="#/account" class="${is("account")}" title="Your profile"><span class="who">${state.user.displayName.replace(/[<>&"]/g, "")}</span></a>`
        : `<a href="#/account" class="${is("account")}">Settings</a><a class="btn small" href="#/login">Log in</a>`
    }`;
}

// Footer and account-page buttons: feedback and the walkthrough.
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-global]");
  if (!t) return;
  e.preventDefault();
  if (t.dataset.global === "feedback") feedbackModal();
  if (t.dataset.global === "tour") showTour({ force: true });
});

document.addEventListener("click", async (e) => {
  if (!e.target.closest("[data-action='logout']")) return;
  await api("/auth/logout", { method: "POST" }).catch(() => {});
  state.user = null;
  state.favorites = new Map();
  stopPicking();
  stopActivityChecks();
  go("#/");
});

function render() {
  clearTimers();
  state.renderId++;
  document.body.classList.remove("has-tray");
  view().onclick = view().onchange = view().oninput = view().onsubmit = null;
  // The main link (no "#" at all) is the BMIS 235 project page; the app starts at "#/".
  if (!location.hash) return renderProject();
  leaveProject();
  renderHeader();
  if (state.user && !activityOn()) startActivityChecks();
  const [page, arg] = location.hash.replace(/^#\/?/, "").split("?")[0].split("/");
  window.scrollTo(0, 0);
  if (page === "session" && location.hash.startsWith(`#/session/${arg}`)) $("#alert").innerHTML = "";
  switch (page) {
    case undefined:
    case "":
      return renderDiscover();
    case "place":
      return renderPlace(decodeURIComponent(arg || ""));
    case "login":
      return renderLogin();
    case "signup":
      return renderLogin("signup");
    case "admin":
      return renderAdmin();
    case "welcome":
      return renderWelcome(decodeURIComponent(arg || ""));
    case "reset":
      return renderReset();
    case "account":
      return renderAccount();
    case "tracker":
      return renderTracker();
    case "groups":
      return renderGroups();
    case "group":
      return renderGroup(Number(arg));
    case "session":
      return renderSession(Number(arg));
    case "join":
      return renderJoin(arg);
    default:
      view().innerHTML = `<div class="empty"><h2>Page not found</h2><a class="btn" href="#/">Find food</a></div>`;
  }
}

// Install-to-home-screen support
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  state.installPrompt = e;
});
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  navigator.serviceWorker.addEventListener?.("message", (e) => {
    if (e.data?.url) location.href = e.data.url;
  });
}

window.addEventListener("hashchange", render);
loadUser()
  .then(render)
  .then(() => {
    // First visit on this device: show the walkthrough (invite and group links show their own pages first).
    if (!location.hash) return; // project page
    const page = location.hash.replace(/^#\/?/, "").split(/[/?]/)[0];
    if (["", "place", "groups", "tracker", "account"].includes(page)) showTour();
  });
