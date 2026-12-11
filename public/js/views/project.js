// BMIS 235 final project page: the home page at the site's main link (no "#" in the address).
// The app itself lives one click in, at "#/".
//
// THE TEXT ON THIS PAGE: edit the PAGE object below. The problem lines, "Did it work?" answers and
// the three lessons are the student's own words, word for word. Anything left as null shows as a
// marked placeholder.
import { esc } from "../core.js";

const PAGE = {
  name: "Arnie Rivas",
  course: "BMIS 235 · Final Project · Gonzaga University",
  problem: {
    // What's slow, broken or missing, and for whom?
    problem:
      "The problem I'm solving is choosing a place to eat for when all my friends are together and we can't come to a consensus.",
    // What you noticed, and how you know it's real.
    found: "Found it from experience, it was a constant problem for us when we were together.",
    // How you'd know your solution worked.
    fixed:
      "I know it worked because we can have fun using the website and come to an agreement. We tried it last night and it worked for us: we went with what we came up with.",
  },
  solution: {
    summary:
      "Munchies is a website for finding late-night food near you and deciding where to eat with your friends.",
    points: [
      "Swipe through places that are open now, with prices, menus and macros.",
      "Pick with your group: when everyone swipes right on the same place it's a match, and the group votes to go, keep swiping, or spin a shared wheel.",
      "Decide for us picks a place from what the group picked, where it went before, and what's open.",
      "Shows which places near campus take Zagbucks (Bulldog Bucks), and only when you're near campus.",
    ],
  },
  didItWork: {
    // How it was used, and by whom
    used: 'It was used by my friend group. We joined a "group" and used the processes the website provided us.',
    // Did it fix the problem? How do you know
    fixed: "Yes, it fixed the problem.",
    // What you changed after testing
    changed: "Some things I changed throughout testing were the layouts, practicality, etc.",
    changes: [
      "Layout: the first design felt generic, so we tried four new layouts and switched to swiping cards.",
      "Search: the new layout lost the search bar, so it came back.",
      "Speed: places loaded slowly or not at all, so loading was rebuilt and nearby searches are now shared.",
      "Getting friends in: added an invite link that doesn't require joining a group first.",
      "Agreeing: added matches when everyone swipes right, a group vote (go, keep swiping, or spin a wheel everyone sees), and Decide for us.",
      "Past choices: places the group picked and liked before now come first.",
      "Zagbucks: shows which places near campus take Bulldog Bucks, and fixed missing places like McDonald's, Domino's and Rincon Tapatio.",
      "Duplicates: the same place sometimes showed up twice, so each place now shows once.",
    ],
  },
  // 3 main things you learned
  learned: [
    "How to use Claude Code and HTML, and connect them to Cloudflare.",
    "How to use the tools given to come up with a solution.",
    "Trial and error is super important for the whole process. We failed about 15 times before having a finished product I was content with, and even then I want to continue to make changes with it.",
  ],
};

const text = (v, hint) => (v ? esc(v) : `<span class="pj-todo">${esc(hint)}</span>`);

export function renderProject() {
  document.body.classList.add("project-mode");
  document.title = "Munchies · BMIS 235 Final Project";
  const host = location.host;
  const p = PAGE.problem;
  const w = PAGE.didItWork;
  const sections = ["problem", "solution", "result", "learned", "about"];
  document.querySelector("#view").innerHTML = `
    <div class="project">
      <nav class="pj-dots" aria-label="Sections">
        ${sections.map((s) => `<a href="#" data-jump="${s}" aria-label="${s}"></a>`).join("")}
      </nav>

      <section class="pj-sec" id="pj-problem">
        <div class="pj-inner">
          <div class="pj-top"><span class="pj-logo">munchies<span>.</span></span><span>${esc(PAGE.name)}</span></div>
          <div class="pj-kicker">01 · The problem</div>
          <dl class="pj-lines">
            <div><dt>The problem</dt><dd>${text(p.problem, "What's slow, broken or missing, and for whom?")}</dd></div>
            <div><dt>How I found it</dt><dd>${text(p.found, "What you noticed, and how you know it's real.")}</dd></div>
            <div><dt>What "fixed" looks like</dt><dd>${text(p.fixed, "How you'd know your solution worked.")}</dd></div>
          </dl>
        </div>
        <a class="pj-next" href="#" data-jump="solution" aria-label="Next section">↓</a>
      </section>

      <section class="pj-sec" id="pj-solution">
        <div class="pj-inner">
          <div class="pj-kicker">02 · The solution</div>
          <h2 class="pj-title">${esc(PAGE.solution.summary)}</h2>
          <ul class="pj-points">${PAGE.solution.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          <a class="pj-open" href="#/">
            <span class="pj-open-label">Open Munchies</span>
            <span class="pj-open-url">${esc(host)}</span>
            <span class="pj-open-arrow" aria-hidden="true">→</span>
          </a>
        </div>
        <a class="pj-next" href="#" data-jump="result" aria-label="Next section">↓</a>
      </section>

      <section class="pj-sec" id="pj-result">
        <div class="pj-inner">
          <div class="pj-kicker">03 · Did it work?</div>
          <dl class="pj-lines">
            <div><dt>How it was used, and by whom</dt><dd>${text(w.used, "Who used it, and how.")}</dd></div>
            <div><dt>Did it fix the problem? How I know</dt><dd>${text(w.fixed, "Did it fix it, and what shows that.")}</dd></div>
            <div><dt>What I changed after testing</dt><dd>${text(w.changed, "What you changed based on what you saw.")}
              ${w.changes?.length ? `<ul class="pj-changes">${w.changes.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}</dd></div>
          </dl>
        </div>
        <a class="pj-next" href="#" data-jump="learned" aria-label="Next section">↓</a>
      </section>

      <section class="pj-sec" id="pj-learned">
        <div class="pj-inner">
          <div class="pj-kicker">04 · 3 things I learned</div>
          <ol class="pj-learned">
            ${PAGE.learned.map((x, i) => `<li><span class="pj-num">${i + 1}</span><p>${text(x, `Lesson ${i + 1}`)}</p></li>`).join("")}
          </ol>
        </div>
        <a class="pj-next" href="#" data-jump="about" aria-label="Next section">↓</a>
      </section>

      <footer class="pj-sec pj-about" id="pj-about">
        <div class="pj-inner">
          <div class="pj-name">${esc(PAGE.name)}</div>
          <div class="pj-course">${esc(PAGE.course)}</div>
          <a class="pj-open small" href="#/"><span class="pj-open-label">Open Munchies</span><span class="pj-open-arrow" aria-hidden="true">→</span></a>
        </div>
      </footer>
    </div>`;

  // Section dots and arrows scroll without touching the address (a "#" there would open the app).
  const root = document.querySelector(".project");
  root.onclick = (e) => {
    const t = e.target.closest("[data-jump]");
    if (!t) return;
    e.preventDefault();
    document.getElementById(`pj-${t.dataset.jump}`)?.scrollIntoView({ behavior: "smooth" });
  };
  const dots = [...root.querySelectorAll(".pj-dots a")];
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const i = sections.indexOf(en.target.id.replace("pj-", ""));
        dots.forEach((d, n) => d.classList.toggle("on", n === i));
      }
    },
    { threshold: 0.55 }
  );
  root.querySelectorAll(".pj-sec").forEach((s) => io.observe(s));
}

export function leaveProject() {
  if (!document.body.classList.contains("project-mode")) return;
  document.body.classList.remove("project-mode");
  document.title = "Munchies";
}
