// Group swipe matches and "Decide for us".
// While someone is picking for a group, this checks the session every few seconds. When everyone swiping
// has swiped right on the same place (or someone tapped "Decide for us"), everyone gets a popup to vote:
// keep swiping, let's go here, or spin the wheel. The majority decides.
import { $, api, esc, state, toast, go, stopPicking } from "./core.js";
import { tasteFor } from "./taste.js";
import { pickInfo } from "./places.js";

const POLL_MS = 3000;
let polling = false;
let lastProposalAt = null;
let hiddenAt = null;

// Ask for a fresh look right away (after a swipe that might have made a match).
window.addEventListener("munchies:poll", () => pollNow());

let onChangeCb = null;
export function watchPicking(onChange) {
  onChangeCb = onChange;
  join();
  pollNow();
  state.timers.push(setInterval(() => document.visibilityState === "visible" && pollNow(), POLL_MS));
}

async function join() {
  const sid = state.picking?.sessionId;
  if (!sid || state.joinedSession === sid) return;
  state.joinedSession = sid;
  await api(`/sessions/${sid}/join`, { method: "POST" }).catch(() => (state.joinedSession = null));
}

async function pollNow() {
  const sid = state.picking?.sessionId;
  if (!sid || polling) return;
  polling = true;
  try {
    const d = await api(`/sessions/${sid}`);
    if (state.picking?.sessionId !== sid) return;
    state.sessionData = d;
    if (d.session.status !== "open") {
      closeProposal();
      stopPicking();
      const wheel = d.spin?.options?.length && Date.now() - d.spin.at < 20000;
      toast(wheel ? "Your group is spinning the wheel!" : d.session.finalPlaceName ? `Decided: ${d.session.finalPlaceName}` : "The vote is over");
      return go(`#/session/${sid}`);
    }
    const before = [...state.myPicks].sort().join();
    state.myPicks = new Set(d.myPicks.map((p) => p.placeId));
    showProposal(d, sid, pollNow);
    if (before !== [...state.myPicks].sort().join()) onChangeCb?.();
  } catch {
    // offline or the session went away: try again next time
  } finally {
    polling = false;
  }
}

// ---------- the vote popup (used on Find food and on the session page) ----------

const LABELS = { accept: "Let's go here", continue: "Keep swiping", wheel: "Spin the wheel" };

export function closeProposal() {
  $("#proposal")?.remove();
}

// Other places for the wheel if the group spins it: what this person is looking at, or the group's ranking.
let currentData = null;
function altsFor(list, d) {
  const skip = new Set([d?.proposal?.placeId, ...(d?.dismissed || []), ...(d?.vetoes || []).map((v) => v.placeId)]);
  const src = list?.length ? list.map((p) => ({ placeId: p.id, name: p.name })) : (d?.ranked || []).map((r) => ({ placeId: r.placeId, name: r.name }));
  return src.filter((x) => !skip.has(x.placeId)).slice(0, 6);
}

export function showProposal(d, sessionId, refresh) {
  currentData = d;
  const p = d.proposal;
  if (!p) {
    if ($("#proposal") && lastProposalAt) toast("No majority to go: keep swiping!");
    lastProposalAt = null;
    return closeProposal();
  }
  if (lastProposalAt !== p.at) {
    lastProposalAt = p.at;
    hiddenAt = null;
  }
  if (hiddenAt === p.at) return;
  let box = $("#proposal");
  if (!box) {
    box = document.createElement("div");
    box.id = "proposal";
    box.className = "modal-wrap";
    document.body.appendChild(box);
    box.onclick = async (e) => {
      const t = e.target.closest("[data-choice], [data-hide]");
      if (!t) return;
      if (t.dataset.hide != null) {
        hiddenAt = lastProposalAt;
        return closeProposal();
      }
      t.disabled = true;
      try {
        const r = await api(`/sessions/${sessionId}/proposal`, { method: "POST", body: { choice: t.dataset.choice, alts: altsFor(state.picking ? state.shownPlaces : null, currentData) } });
        if (r.result?.decision === "continue") toast("Keep swiping!");
      } catch (err) {
        toast(err.message, "error");
      }
      refresh();
    };
  }
  const voted = p.counts.accept + p.counts.continue + p.counts.wheel;
  const title = p.source === "match" ? "It's a match!" : "Munchies picked for you";
  box.innerHTML = `
    <div class="modal center proposal" role="dialog" aria-live="polite" aria-label="${esc(title)}">
      <div class="kicker">${esc(title)}</div>
      <h2 class="proposal-name">${esc(p.name)}</h2>
      ${p.reason ? `<p class="muted">${esc(p.reason)}</p>` : ""}
      <div class="proposal-btns">
        ${["accept", "continue", "wheel"]
          .map(
            (c) => `<button class="btn ${c === "accept" ? "accent" : "ghost"} ${p.mine === c ? "mine" : ""}" data-choice="${c}" aria-pressed="${p.mine === c}">
              ${LABELS[c]}<span class="tally">${p.counts[c]}</span></button>`
          )
          .join("")}
      </div>
      <p class="small muted">${voted} of ${p.total} voted · ${p.needed} vote${p.needed === 1 ? "" : "s"} decide${p.needed === 1 ? "s" : ""} it</p>
      ${p.voters.length ? `<p class="small">${p.voters.map((v) => `${esc(v.name)}: ${esc(LABELS[v.choice].toLowerCase())}`).join(" · ")}</p>` : ""}
      ${p.mine ? `<button class="link small" data-hide>Hide while everyone votes</button>` : ""}
    </div>`;
}

// ---------- Decide for us ----------
// Picks one place using what the group picked this session, its history, what's open, distance,
// budget and campus money, then puts it up for the same vote.

export async function decideForUs(list) {
  const sid = state.picking?.sessionId;
  if (!sid) return;
  let d = state.sessionData;
  try {
    d = await api(`/sessions/${sid}`);
  } catch {}
  const votes = new Map((d?.ranked || []).map((r) => [r.placeId, r.votes]));
  const vetoed = new Set([...(d?.vetoes || []).map((v) => v.placeId), ...(d?.dismissed || [])]);
  const budget = d?.session?.budget;
  const people = Math.max(1, d?.participants || 1);
  const scored = list
    .filter((p) => !vetoed.has(p.id) && p.hours?.open !== false && (p.closedReports || 0) < 2)
    .map((p) => {
      const t = p.taste || tasteFor(p, state.groupTaste);
      const v = votes.get(p.id) || 0;
      const score =
        v * 4 +
        (t?.history || 0) +
        (p.hours?.open === true ? 2 : 0) +
        (p.card ? 1.5 : 0) -
        p.distance * 0.6 -
        (budget && p.price > budget ? 5 : 0);
      return { p, v, t, score };
    })
    .sort((a, b) => b.score - a.score);
  const best = scored[0];
  const alts = scored.slice(1, 7).map((x) => ({ placeId: x.p.id, name: x.p.name }));
  if (!best) return toast("Nothing open matches these filters. Try fewer filters.", "error");
  const { p, v, t } = best;
  const why = [];
  if (v) why.push(`${v} of ${people} picked it`);
  if (t?.reason && t.history > 0) why.push(t.reason.replace(/^Your group /, "you "));
  if (p.hours?.open === true) why.push(p.hours.always ? "open 24 hours" : p.hours.label.replace(/^Open · /, "").toLowerCase());
  if (p.card && state.college) why.push(`takes ${state.college.short}`);
  why.push(`${p.distance.toFixed(1)} mi away`);
  try {
    await api(`/sessions/${sid}/propose`, {
      method: "POST",
      body: { placeId: p.id, name: p.name, info: pickInfo(p), reason: why.join(" · "), alts },
    });
  } catch (e) {
    toast(e.message, "error");
  }
  pollNow();
}

// Session page version: choose among what the group already picked.
export async function decideFromPicks(d, sessionId, refresh) {
  const skip = new Set(d.dismissed || []);
  const pool = d.ranked.filter((x) => !skip.has(x.placeId));
  const r = pool.find((x) => !x.overBudget) || pool[0];
  if (!r) return toast("Nobody has picked anything new yet. Keep swiping first!", "error");
  const alts = pool.filter((x) => x !== r).slice(0, 6).map((x) => ({ placeId: x.placeId, name: x.name }));
  try {
    await api(`/sessions/${sessionId}/propose`, { method: "POST", body: { placeId: r.placeId, name: r.name, info: r.info, reason: r.reasons.join(" · "), alts } });
  } catch (e) {
    toast(e.message, "error");
  }
  refresh();
}
