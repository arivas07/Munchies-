// Daily food tracker: what you ate today vs your goals, plus the last 7 days.
import { view, esc, money, round, toast, api, state, requireUserView, localDay, addDays, macroPills } from "../core.js";

let day = null;

function bar(label, value, goal, { max = true, unit = "" } = {}) {
  if (!goal) return `<div class="goal"><div class="row between"><span>${label}</span><strong>${round(value)}${unit}</strong></div></div>`;
  const pct = Math.min(100, Math.round((value / goal) * 100));
  const over = max && value > goal;
  const done = !max && value >= goal;
  return `
    <div class="goal">
      <div class="row between"><span>${label}</span><span><strong>${round(value)}${unit}</strong> / ${goal}${unit}</span></div>
      <div class="bar big ${over ? "over" : done ? "done" : ""}"><span style="width:${pct}%"></span></div>
      <div class="muted small">${over ? `${round(value - goal)}${unit} over` : max ? `${round(goal - value)}${unit} left` : done ? "Goal hit 💪" : `${round(goal - value)}${unit} to go`}</div>
    </div>`;
}

export async function renderTracker() {
  if (state.user === null) return requireUserView("#/tracker");
  day ||= localDay();
  const myRender = state.renderId;
  view().innerHTML = `<h1>📒 Tracker</h1><div class="card skeleton tall"></div>`;
  let entries, week;
  try {
    [{ entries }, { days: week }] = await Promise.all([
      api(`/log?day=${day}`),
      api(`/log/range?from=${addDays(day, -6)}&to=${day}`),
    ]);
  } catch (e) {
    if (e.status === 401) return requireUserView("#/tracker");
    view().innerHTML = `<div class="empty"><p>${esc(e.message)}</p></div>`;
    return;
  }
  if (myRender !== state.renderId) return;
  const g = state.goals || {};
  const t = entries.reduce((s, e) => ({ cal: s.cal + e.cal, p: s.p + e.p, c: s.c + e.c, f: s.f + e.f, price: s.price + (e.price || 0) }), { cal: 0, p: 0, c: 0, f: 0, price: 0 });
  const isToday = day === localDay();
  const label = isToday ? "Today" : day === addDays(localDay(), -1) ? "Yesterday" : new Date(day + "T12:00").toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" });
  const byDay = Object.fromEntries(week.map((d) => [d.day, d]));
  const days = Array.from({ length: 7 }, (_, i) => addDays(day, i - 6));
  const maxCal = Math.max(g.dailyCal || 0, ...week.map((d) => d.cal), 1);

  view().innerHTML = `
    <h1>📒 Tracker</h1>
    <div class="day-nav">
      <button class="btn small ghost" data-day="-1" aria-label="Previous day">←</button>
      <strong>${esc(label)}</strong>
      <button class="btn small ghost" data-day="1" ${isToday ? "disabled" : ""} aria-label="Next day">→</button>
    </div>
    <section class="panel">
      <div class="two-col tight">
        ${bar("Calories", t.cal, g.dailyCal)}
        ${bar("Protein", t.p, g.dailyProtein, { max: false, unit: "g" })}
      </div>
      <div class="macros">${macroPills(t)}${t.price ? `<span class="m">${money(t.price)} spent</span>` : ""}</div>
      ${!g.dailyCal && !g.dailyProtein ? `<p class="muted small"><a href="#/account">Set daily goals</a> to see progress bars.</p>` : ""}
    </section>
    <section class="panel">
      <h2>What you ate</h2>
      ${
        entries.length
          ? `<ul class="list">${entries
              .map(
                (e) => `<li class="row between"><div><strong>${esc(e.name)}</strong>${e.place ? ` <span class="muted small">· ${esc(e.place)}</span>` : ""}
                  <div class="muted small">${e.cal} cal · ${round(e.p)}g P · ${round(e.c)}g C · ${round(e.f)}g F${e.price ? ` · ${money(e.price)}` : ""}</div></div>
                  <button class="link danger small" data-del="${e.id}">Remove</button></li>`
              )
              .join("")}</ul>`
          : `<p class="muted">Nothing logged ${isToday ? "yet today" : "this day"}. Build a meal on any place's menu and tap <strong>Log to today</strong>, or add something below.</p>`
      }
    </section>
    <form class="panel form-grid" data-form="quick">
      <h2 class="wide">Quick add</h2>
      <label class="wide">Food <input name="name" required maxlength="80" placeholder="e.g. Protein shake"></label>
      <label>Calories <input name="cal" type="number" min="0" max="10000" required inputmode="numeric"></label>
      <label>Protein (g) <input name="p" type="number" min="0" max="1000" step="0.5" value="0" inputmode="decimal"></label>
      <label>Carbs (g) <input name="c" type="number" min="0" max="1000" step="0.5" value="0" inputmode="decimal"></label>
      <label>Fat (g) <input name="f" type="number" min="0" max="1000" step="0.5" value="0" inputmode="decimal"></label>
      <label>Price ($) <input name="price" type="number" min="0" max="500" step="0.01" placeholder="optional" inputmode="decimal"></label>
      <div class="wide"><button class="btn">Add</button></div>
    </form>
    <section class="panel">
      <h2>Last 7 days</h2>
      <div class="week">
        ${days
          .map((d) => {
            const v = byDay[d];
            const h = v ? Math.max(4, Math.round((v.cal / maxCal) * 100)) : 0;
            const wd = new Date(d + "T12:00").toLocaleDateString([], { weekday: "short" });
            return `<button class="week-day ${d === day ? "on" : ""}" data-goto="${d}" title="${v ? `${v.cal} cal, ${round(v.p)}g protein` : "Nothing logged"}">
              <span class="week-bar"><span style="height:${h}%" class="${g.dailyCal && v?.cal > g.dailyCal ? "over" : ""}"></span></span>
              <span class="small">${wd}</span><span class="muted small">${v ? round(v.p) + "g" : "–"}</span></button>`;
          })
          .join("")}
      </div>
      <p class="muted small">Bars show calories${g.dailyCal ? " (red = over your goal)" : ""}; the number under each day is protein.</p>
    </section>`;

  view().onclick = async (e) => {
    const t = e.target.closest("[data-day], [data-del], [data-goto]");
    if (!t) return;
    if (t.dataset.day) {
      day = addDays(day, Number(t.dataset.day));
      return renderTracker();
    }
    if (t.dataset.goto) {
      day = t.dataset.goto;
      return renderTracker();
    }
    if (t.dataset.del) {
      await api(`/log/${t.dataset.del}`, { method: "DELETE" }).catch((err) => toast(err.message, "error"));
      renderTracker();
    }
  };
  view().onsubmit = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    try {
      await api("/log", { method: "POST", body: { day, items: [data] } });
      toast("Added");
      renderTracker();
    } catch (err) {
      toast(err.message, "error");
    }
  };
}
