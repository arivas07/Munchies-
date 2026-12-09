// Welcome walkthrough for new people, and the landing page for website invite links (#/welcome/CODE).
import { view, esc, api, state, modal, save, load, feedbackModal } from "../core.js";

const STEPS = [
  {
    emoji: "🍔",
    title: "Welcome to Munchies",
    text: "Find cheap food near you, late at night or any time, with prices and macros for the menu.",
  },
  {
    emoji: "🔎",
    title: "Filter it your way",
    text: "Set a max price per meal, distance, open late, healthy options, diets, walking or driving. Can't decide? Tap 🎲 Surprise me.",
  },
  {
    emoji: "👥",
    title: "Decide with friends",
    text: "Make a group and start a session. Everyone picks places, the top choice wins, and a tie gets a spin of the wheel. You can veto one place and say who's driving.",
  },
  {
    emoji: "🎯",
    title: "Hit your goals",
    text: "Set protein, calorie and price goals to see what fits you. Build a meal from a menu and log it in your tracker.",
  },
  {
    emoji: "💬",
    title: "Tell us what you think",
    text: "Munchies is new. Tap 💬 Feedback at the bottom of any page to share ideas or report something wrong. Every message gets read.",
  },
];

// Shown once per device, the first time someone visits (or from "How it works" in the footer).
export function showTour({ force = false, invitedBy = null } = {}) {
  if (!force && load("toured")) return;
  save("toured", true);
  let i = 0;
  const { el, close } = modal(`<div class="tour"></div>`);
  const draw = () => {
    const s = STEPS[i];
    const last = i === STEPS.length - 1;
    el.querySelector(".tour").innerHTML = `
      <div class="tour-emoji" aria-hidden="true">${s.emoji}</div>
      <h2>${esc(s.title)}</h2>
      <p>${esc(s.text)}</p>
      ${i === 0 && invitedBy ? `<p class="muted">${esc(invitedBy)} invited you to try it and share feedback.</p>` : ""}
      <div class="dots" aria-hidden="true">${STEPS.map((_, n) => `<span class="${n === i ? "on" : ""}"></span>`).join("")}</div>
      <div class="row wide">
        ${i ? `<button class="btn ghost" data-step="-1">Back</button>` : `<button class="btn ghost" data-close>Skip</button>`}
        <button class="btn" ${last ? "data-close" : 'data-step="1"'}>${last ? "Let's eat" : "Next"}</button>
      </div>
      <p class="muted small">Step ${i + 1} of ${STEPS.length}</p>`;
  };
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-step]");
    if (!b) return;
    i = Math.max(0, Math.min(STEPS.length - 1, i + Number(b.dataset.step)));
    draw();
  });
  draw();
  return close;
}

export async function renderWelcome(code) {
  let invite = null;
  try {
    ({ invite } = await api(`/invites/${encodeURIComponent(code)}`));
    save("invite", invite.code); // sent along when they sign up
  } catch {}
  const by = invite?.by;
  view().innerHTML = `
    <section class="welcome">
      <div class="tour-emoji" aria-hidden="true">🍔</div>
      <h1>${by ? `${esc(by)} invited you to try Munchies` : "Welcome to Munchies"}</h1>
      <p class="lead">Find cheap late-night food near you, see the macros, and vote with friends on where to eat.</p>
      ${by ? `<p class="muted">Munchies is brand new. Try it out and tell ${esc(by)} what you think: what's great, what's broken, what's missing.</p>` : ""}
      <div class="row center">
        ${state.user ? `<a class="btn" href="#/">Find food</a>` : `<a class="btn" href="#/signup?next=${encodeURIComponent("#/")}">Create a free account</a><a class="btn ghost" href="#/">Look around first</a>`}
      </div>
      <div class="row center">
        <button class="link" data-act="tour">❓ See how it works</button>
        <button class="link" data-act="feedback">💬 Send feedback</button>
      </div>
    </section>`;
  view().onclick = (e) => {
    const t = e.target.closest("[data-act]");
    if (t?.dataset.act === "tour") showTour({ force: true, invitedBy: by });
    if (t?.dataset.act === "feedback") feedbackModal();
  };
  showTour({ invitedBy: by });
}
