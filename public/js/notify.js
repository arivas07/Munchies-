// Session alerts: checks your groups every 30 seconds and tells you when a friend starts a session.
// Works while Munchies is open (in a tab or as an installed app). It can't reach you when it's fully closed.
import { api, state, esc, $ } from "./core.js";

let timer = null;
const seenKey = "munchies:seenSessions";
const seen = () => new Set(JSON.parse(localStorage.getItem(seenKey) || "[]"));
const markSeen = (ids) => localStorage.setItem(seenKey, JSON.stringify([...ids].slice(-200)));

export const notificationsSupported = () => "Notification" in window;

export async function enableNotifications() {
  if (!notificationsSupported()) return false;
  const res = await Notification.requestPermission();
  return res === "granted";
}

async function systemNotify(title, body, url) {
  if (!notificationsSupported() || Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) return reg.showNotification(title, { body, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", data: { url }, tag: url });
    new Notification(title, { body, icon: "/icons/icon-192.png" });
  } catch {}
}

function showAlert(g) {
  const el = $("#alert");
  if (!el) return;
  el.innerHTML = `<div class="alert-bar">🍔 <strong>${esc(g.openSession.createdByName || "Someone")}</strong> started a session in <strong>${esc(g.name)}</strong>
    <a class="btn small" href="#/session/${g.openSession.id}">Pick now</a><button class="link" data-dismiss aria-label="Dismiss">✕</button></div>`;
  el.querySelector("[data-dismiss]").onclick = () => (el.innerHTML = "");
}

export async function checkActivity() {
  if (!state.user) return;
  let groups;
  try {
    ({ groups } = await api("/groups"));
  } catch {
    return;
  }
  const s = seen();
  const live = groups.filter((g) => g.openSession);
  document.body.classList.toggle("groups-live", live.length > 0);
  for (const g of live) {
    const sid = g.openSession.id;
    if (s.has(sid)) continue;
    s.add(sid);
    const mine = g.openSession.createdBy === state.user.id;
    const recent = Date.now() - g.openSession.createdAt < 3 * 3600000;
    if (mine || !recent) continue;
    if (!location.hash.startsWith(`#/session/${sid}`)) showAlert(g);
    if (document.visibilityState !== "visible")
      systemNotify(`${g.openSession.createdByName || "Someone"} wants food 🍔`, `New session in ${g.name}. Tap to pick.`, `/#/session/${sid}`);
  }
  markSeen(s);
}

export const activityOn = () => timer !== null;

export function startActivityChecks() {
  stopActivityChecks();
  checkActivity();
  timer = setInterval(checkActivity, 30000);
}

export function stopActivityChecks() {
  clearInterval(timer);
  timer = null;
  document.body.classList.remove("groups-live");
}
