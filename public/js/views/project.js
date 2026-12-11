// BMIS 235 final project page: the home page at the site's main link (no "#" in the address).
// The app itself lives one click in, at "#/".
//
// One screen: the problem on the left; on the right, boxes for the solution, a link into the app, and
// "Did it work?". The solution and "Did it work?" boxes open their details in a pop-up.
//
// THE TEXT ON THIS PAGE: edit the PAGE object below. The problem lines, "Did it work?" answers and
// the three lessons are the student's own words (polished for grammar at the student's request).
import { esc } from "../core.js";

const PAGE = {
  name: "Arnie Rivas",
  course: "BMIS 235 · Final Project · Gonzaga University",
  problem: {
    // What's slow, broken or missing, and for whom?
    problem: "When my friends and I get together, we struggle to agree on where to eat.",
    // What you noticed, and how you know it's real.
    found: "I found this problem through personal experience: it came up almost every time my friends and I were together.",
    // How you'd know your solution worked.
    fixed: "We agree on a place to eat in under five minutes, and we enjoy the process.",
  },
  solution: {
    summary: "Munchies is a website that helps friends find late-night food nearby and decide together where to eat.",
    points: [
      "Swipe through places that are open now, with prices, menus and macros.",
      "Decide as a group: when everyone swipes right on the same place, it's a match, and the group votes to go, keep swiping, or spin a shared wheel.",
      "Decide for Us picks a place based on the group's picks, its past choices, and what's open.",
      "Shows which places near campus accept Zagbucks (Bulldog Bucks), only when you're near campus.",
    ],
  },
  didItWork: {
    // How it was used, and by whom
    used: "My friend group tested it together. We created a group on the site and used its features to choose where to eat.",
    // Did it fix the problem? How do you know
    fixed: "Yes. It solved the problem by helping us make decisions faster.",
    // What you changed after testing
    changed: "Throughout testing, I refined the layout and made the site more practical to use:",
    changes: [
      "Layout: replaced the original design, which felt generic, with swipeable cards after comparing four alternatives.",
      "Search: restored the search bar after it was lost in the redesign.",
      "Speed: rebuilt how places load so results appear quickly, and nearby searches are shared.",
      "Invitations: added a personal invite link that doesn't require joining a group.",
      "Group decisions: added matches, a group vote (go, keep swiping, or spin a shared wheel), and Decide for Us.",
      "Group history: places the group chose and liked before now appear first.",
      "Zagbucks: added badges for places near campus that accept Bulldog Bucks, and filled in missing locations.",
      "Duplicates: fixed places that appeared twice in the results.",
    ],
  },
  // 3 main things you learned
  learned: [
    "How to build a website with Claude Code and HTML, and deploy it through Cloudflare.",
    "How to use the tools available to me to design a solution to a real problem.",
    "Trial and error is essential. It took about 15 failed attempts before I had a product I was satisfied with, and I still plan to keep improving it.",
  ],
};

function solutionHtml() {
  const s = PAGE.solution;
  return `
    <div class="pj-kicker">02 · The solution</div>
    <h2 class="pj-pop-title">${esc(s.summary)}</h2>
    <ul class="pj-points">${s.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    <a class="pj-cta" href="#/">Open Munchies <span aria-hidden="true">→</span></a>`;
}

function resultHtml() {
  const w = PAGE.didItWork;
  return `
    <div class="pj-kicker">03 · Did it work?</div>
    <dl class="pj-lines">
      <div><dt>How it was used, and by whom</dt><dd>${esc(w.used)}</dd></div>
      <div><dt>Did it fix the problem? How I know</dt><dd>${esc(w.fixed)}</dd></div>
      <div><dt>What I changed after testing</dt><dd>${esc(w.changed)}
        <ul class="pj-changes">${w.changes.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></dd></div>
    </dl>`;
}

export function renderProject() {
  document.body.classList.add("project-mode");
  document.title = "Munchies · BMIS 235 Final Project";
  const p = PAGE.problem;
  document.querySelector("#view").innerHTML = `
    <div class="project">
      <header class="pj-head"><span class="pj-logo">munchies<span>.</span></span><span class="pj-who">${esc(PAGE.name)}</span></header>

      <section class="pj-problem" aria-labelledby="pj-problem-h">
        <div class="pj-kicker" id="pj-problem-h">01 · The problem</div>
        <dl class="pj-lines">
          <div><dt>The problem</dt><dd>${esc(p.problem)}</dd></div>
          <div><dt>How I found it</dt><dd>${esc(p.found)}</dd></div>
          <div><dt>What "fixed" looks like</dt><dd>${esc(p.fixed)}</dd></div>
        </dl>
      </section>

      <div class="pj-boxes">
        <button class="pj-box" data-pop="solution" aria-haspopup="dialog">
          <span class="pj-kicker">02 · The solution</span>
          <span class="pj-box-text">${esc(PAGE.solution.summary)}</span>
          <span class="pj-box-more">See the solution →</span>
        </button>
        <a class="pj-box pj-box-open" href="#/">
          <span class="pj-box-label">Open Munchies</span>
          <span class="pj-box-url">${esc(location.host)}</span>
          <span class="pj-box-arrow" aria-hidden="true">→</span>
        </a>
        <button class="pj-box" data-pop="result" aria-haspopup="dialog">
          <span class="pj-kicker">03 · Did it work?</span>
          <span class="pj-box-text">${esc(PAGE.didItWork.fixed)}</span>
          <span class="pj-box-more">See how it was tested →</span>
        </button>
      </div>

      <section class="pj-learned" aria-labelledby="pj-learned-h">
        <div class="pj-kicker" id="pj-learned-h">04 · What I learned</div>
        <ol>${PAGE.learned.map((x, i) => `<li><span class="pj-num">${i + 1}</span><p>${esc(x)}</p></li>`).join("")}</ol>
      </section>

      <footer class="pj-foot"><strong>${esc(PAGE.name)}</strong> · ${esc(PAGE.course)}</footer>
    </div>`;

  document.querySelector(".project").onclick = (e) => {
    const t = e.target.closest("[data-pop]");
    if (t) openPop(t.dataset.pop, t);
  };
}

// Pop-up with the details for the solution or "Did it work?". Closes with ✕, Esc, or a click outside.
function openPop(kind, opener) {
  closePop();
  const wrap = document.createElement("div");
  wrap.className = "pj-pop-wrap";
  wrap.innerHTML = `
    <div class="pj-pop" role="dialog" aria-modal="true" aria-label="${kind === "solution" ? "The solution" : "Did it work?"}" tabindex="-1">
      <button class="pj-close" aria-label="Close">✕</button>
      ${kind === "solution" ? solutionHtml() : resultHtml()}
    </div>`;
  document.body.appendChild(wrap);
  const pop = wrap.querySelector(".pj-pop");
  const close = () => {
    closePop();
    opener?.focus();
  };
  wrap.onclick = (e) => {
    if (e.target === wrap || e.target.closest(".pj-close")) close();
    if (e.target.closest(".pj-cta")) closePop();
  };
  onKey = (e) => e.key === "Escape" && close();
  document.addEventListener("keydown", onKey);
  requestAnimationFrame(() => {
    wrap.classList.add("on");
    pop.focus();
  });
}

let onKey = null;
function closePop() {
  document.querySelector(".pj-pop-wrap")?.remove();
  if (onKey) document.removeEventListener("keydown", onKey);
  onKey = null;
}

export function leaveProject() {
  closePop();
  if (!document.body.classList.contains("project-mode")) return;
  document.body.classList.remove("project-mode");
  document.title = "Munchies";
}
