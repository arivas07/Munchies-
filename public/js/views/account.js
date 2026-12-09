// Log in / sign up, forgot password, and the account page (goals, password, alerts, install).
import { view, esc, toast, api, go, state, afterLogin, saveGoals, recoveryCodeModal, requireUserView, $, load, save, feedbackModal, shareUrls, shareLink } from "../core.js";
import { showTour } from "./welcome.js";
import { notificationsSupported, enableNotifications } from "../notify.js";
import { loadColleges, resetCollege } from "../college.js";

const nextFrom = () => new URLSearchParams(location.hash.split("?")[1] || "").get("next") || "#/groups";

export function renderLogin(mode = "login") {
  const next = nextFrom();
  if (state.user) return go(next);
  view().innerHTML = `
    <section class="auth">
      <div class="tabs">
        <button class="${mode === "login" ? "on" : ""}" data-mode="login">Log in</button>
        <button class="${mode === "signup" ? "on" : ""}" data-mode="signup">Create account</button>
      </div>
      <form data-form="auth">
        ${mode === "signup" ? `<label>Your name <input name="displayName" maxlength="30" placeholder="What your friends call you" autocomplete="nickname"></label>` : ""}
        <label>Username <input name="username" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_.]+" autocomplete="username" autocapitalize="off" title="3–20 letters, numbers, dots or underscores"></label>
        <label>Password <input name="password" type="password" required minlength="${mode === "signup" ? 8 : 1}" autocomplete="${mode === "signup" ? "new-password" : "current-password"}"></label>
        ${mode === "signup" ? `<p class="muted small">At least 8 characters. You'll stay logged in on this device.</p>` : ""}
        ${
          mode === "signup"
            ? `<fieldset class="college-q">
                <legend>Do you go to college?</legend>
                <label class="inline"><input type="radio" name="inCollege" value="no" checked> No</label>
                <label class="inline"><input type="radio" name="inCollege" value="yes"> Yes</label>
                <div class="college-pick" hidden>
                  <label>Which one? <select name="college" aria-label="Your college"><option value="">Loading…</option></select></label>
                  <p class="muted small">We'll show which places near your campus take your school's money (like Zagbucks). Your college isn't listed? <button type="button" class="link" data-global="feedback">Tell us</button> and we'll add it.</p>
                </div>
              </fieldset>`
            : ""
        }
        <button class="btn wide">${mode === "signup" ? "Create account" : "Log in"}</button>
        <p class="error" role="alert"></p>
        ${mode === "login" ? `<a class="small" href="#/reset">Forgot your password?</a>` : ""}
      </form>
    </section>`;
  view().onclick = (e) => {
    const t = e.target.closest("[data-mode]");
    if (t) renderLogin(t.dataset.mode);
  };
  if (mode === "signup") {
    const pick = $(".college-pick");
    const sel = $("select[name=college]");
    loadColleges().then((list) => {
      if (sel.isConnected) sel.innerHTML = `<option value="">Pick your college</option>` + collegeOptions(list, null);
    });
    view().onchange = (e) => {
      if (e.target.name === "inCollege") pick.hidden = e.target.value !== "yes";
    };
  }
  view().onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const data = Object.fromEntries(new FormData(form));
    const btn = form.querySelector("button.btn");
    btn.disabled = true;
    try {
      if (mode === "signup" && load("invite")) data.inviteCode = load("invite");
      if (data.inCollege !== "yes") delete data.college;
      delete data.inCollege;
      const res = await api(`/auth/${mode}`, { method: "POST", body: data });
      if (res.recoveryCode) save("invite", null);
      await afterLogin(res.user);
      if (res.recoveryCode) {
        recoveryCodeModal(res.recoveryCode, {
          onDone: () => {
            toast(`Welcome, ${res.user.displayName}!`);
            go(next);
          },
        });
      } else {
        toast(`Welcome back, ${res.user.displayName}!`);
        go(next);
      }
    } catch (err) {
      $(".error", form).textContent = err.message;
      btn.disabled = false;
    }
  };
}

export function renderReset() {
  view().innerHTML = `
    <section class="auth">
      <h1>Reset your password</h1>
      <p class="muted small">Use the recovery code you saved when you made your account.</p>
      <form data-form="reset">
        <label>Username <input name="username" required autocomplete="username" autocapitalize="off"></label>
        <label>Recovery code <input name="recoveryCode" required placeholder="XXXX-XXXX-XXXX" autocapitalize="characters" autocomplete="off"></label>
        <label>New password <input name="newPassword" type="password" required minlength="8" autocomplete="new-password"></label>
        <button class="btn wide">Reset password</button>
        <p class="error" role="alert"></p>
        <p class="muted small">Lost your recovery code too? A friend can't reset it for you, so you'll need to make a new account.</p>
      </form>
    </section>`;
  view().onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    try {
      const res = await api("/auth/reset", { method: "POST", body: Object.fromEntries(new FormData(form)) });
      await afterLogin(res.user);
      recoveryCodeModal(res.recoveryCode, {
        title: "Password changed. Here's your new recovery code",
        onDone: () => go("#/account"),
      });
    } catch (err) {
      $(".error", form).textContent = err.message;
    }
  };
}

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isInstalled = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

function installHtml() {
  if (isInstalled()) return `<p>Munchies is installed on this device.</p>`;
  if (state.installPrompt) return `<p>Add Munchies to your home screen so it opens like an app.</p><button class="btn" data-act="install">Install Munchies</button>`;
  if (isIos())
    return `<p>On iPhone: open this page in <strong>Safari</strong>, tap the <strong>Share</strong> button, then <strong>Add to Home Screen</strong>.</p>`;
  return `<p>In Chrome or Edge: open the browser menu (⋮) and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>`;
}

function goalsForm() {
  const g = state.goals || {};
  const v = (k) => (g[k] == null ? "" : g[k]);
  return `
    <form data-form="goals" class="form-grid">
      <p class="wide muted small">Per meal. Used for <strong>Best for me</strong> and the "fits your goals" badges. Leave blank for no limit.</p>
      <label>At least (g protein) <input name="protein" type="number" min="0" max="300" value="${v("protein")}" inputmode="numeric" placeholder="e.g. 35"></label>
      <label>At most (calories) <input name="cal" type="number" min="0" max="5000" value="${v("cal")}" inputmode="numeric" placeholder="e.g. 800"></label>
      <label>At most ($) <input name="price" type="number" min="0" max="200" step="0.5" value="${v("price")}" inputmode="decimal" placeholder="e.g. 12"></label>
      <p class="wide muted small">Per day, for the tracker.</p>
      <label>Daily calories <input name="dailyCal" type="number" min="0" max="10000" value="${v("dailyCal")}" inputmode="numeric" placeholder="e.g. 2500"></label>
      <label>Daily protein (g) <input name="dailyProtein" type="number" min="0" max="500" value="${v("dailyProtein")}" inputmode="numeric" placeholder="e.g. 160"></label>
      <div class="wide"><button class="btn">Save goals</button></div>
    </form>`;
}

export function renderAccount() {
  const u = state.user;
  const notif = notificationsSupported()
    ? Notification.permission === "granted"
      ? `<p>Alerts are on. You'll get a notification when someone starts a session, as long as Munchies is open in a tab or installed.</p>`
      : Notification.permission === "denied"
      ? `<p>Alerts are blocked in your browser settings for this site.</p>`
      : `<p>Get a notification when someone in your groups starts a session.</p><button class="btn ghost" data-act="notify">Turn on alerts</button>`
    : `<p class="muted">This browser doesn't support alerts. On iPhone, install Munchies to your home screen first.</p>`;

  view().innerHTML = `
    <h1>${u ? `${esc(u.displayName)}` : "Your settings"}</h1>
    ${u ? `<p class="muted">@${esc(u.username)}</p>` : `<p class="muted">You're not logged in. Goals are saved on this device only. <a href="#/login?next=%23%2Faccount">Log in</a> to keep them everywhere.</p>`}
    <section class="panel" id="goals">
      <h2>Macro goals</h2>
      ${goalsForm()}
    </section>
    <section class="panel">
      <h2>Get the app</h2>
      ${installHtml()}
    </section>
    ${
      u
        ? `<section class="panel">
            <h2>Session alerts</h2>
            ${notif}
          </section>
          <div class="two-col">
            <form class="panel" data-form="password">
              <h2>Change password</h2>
              <input name="currentPassword" type="password" required placeholder="Current password" autocomplete="current-password" aria-label="Current password">
              <input name="newPassword" type="password" required minlength="8" placeholder="New password (8+ characters)" autocomplete="new-password" aria-label="New password">
              <button class="btn ghost">Change password</button>
            </form>
            <form class="panel" data-form="recovery">
              <h2>Recovery code</h2>
              <p class="muted small">Lost your recovery code? Make a new one. The old one stops working.</p>
              <input name="currentPassword" type="password" required placeholder="Current password" autocomplete="current-password" aria-label="Current password">
              <button class="btn ghost">Make a new code</button>
            </form>
          </div>
          <button class="link" data-action="logout">Log out</button>`
        : ""
    }
    ${
      u
        ? `<form class="panel" data-form="college" id="college-panel">
      <h2>Your college</h2>
      <p class="muted small">Places near your campus that take your school's money (like Gonzaga's Zagbucks) get a badge. It only shows when you're near campus.</p>
      <div class="row">
        <select name="college" aria-label="Your college"><option value="">Loading…</option></select>
        <button class="btn ghost">Save</button>
      </div>
      <p class="small" id="college-note"></p>
      <p class="muted small">Not listed? <button type="button" class="link" data-global="feedback">Tell us your college</button>.</p>
    </form>`
        : ""
    }
    ${
      u
        ? `<section class="panel" id="invite-panel">
      <h2>Invite friends</h2>
      <p>Share your link with anyone. They can use Munchies right away; they don't have to join a group.</p>
      <div id="invite-box" class="invite-box"><p class="muted small">Making your link…</p></div>
    </section>`
        : ""
    }
    <section class="panel">
      <h2>Help & feedback</h2>
      <div class="row">
        <button class="btn ghost" data-global="feedback">Send feedback</button>
        <button class="btn ghost" data-global="tour">How Munchies works</button>
        ${u?.isAdmin ? `<a class="btn ghost" href="#/admin">Admin</a>` : ""}
      </div>
    </section>`;

  if (u) loadInvite();
  if (u)
    loadColleges().then((list) => {
      const sel = $("#college-panel select");
      if (!sel) return;
      sel.innerHTML = `<option value="">I don't go to college</option>` + collegeOptions(list, u.college);
      const note = () => {
        const c = list.find((x) => x.key === sel.value);
        $("#college-note").textContent = c?.note || "";
      };
      sel.onchange = note;
      note();
    });

  if (location.hash.includes("goals")) setTimeout(() => $("#goals")?.scrollIntoView({ behavior: "smooth" }), 50);

  view().onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const data = Object.fromEntries(new FormData(form));
    try {
      if (form.dataset.form === "goals") {
        await saveGoals(data);
        toast("Goals saved");
      }
      if (form.dataset.form === "college") {
        const { college } = await api("/account/college", { method: "PUT", body: { college: data.college || null } });
        state.user.college = college;
        resetCollege();
        toast(college ? `Saved: ${form.college.selectedOptions[0].textContent.split(" · ")[0]}` : "College removed");
      }
      if (form.dataset.form === "password") {
        await api("/account/password", { method: "POST", body: data });
        form.reset();
        toast("Password changed");
      }
      if (form.dataset.form === "recovery") {
        const { recoveryCode } = await api("/account/recovery", { method: "POST", body: data });
        form.reset();
        recoveryCodeModal(recoveryCode, { title: "Your new recovery code" });
      }
    } catch (err) {
      toast(err.message, "error");
    }
  };
  view().onclick = async (e) => {
    const t = e.target.closest("[data-act]");
    if (!t) return;
    if (t.dataset.act === "install" && state.installPrompt) {
      state.installPrompt.prompt();
      await state.installPrompt.userChoice.catch(() => {});
      state.installPrompt = null;
      renderAccount();
    }
    if (t.dataset.act === "share-invite" || t.dataset.act === "copy-invite") {
      const url = t.dataset.url;
      if (t.dataset.act === "share-invite") {
        return shareLink(url, { title: "Munchies", text: `${u?.displayName || "A friend"} invited you to Munchies: late-night food near you, with menus, macros and group votes.` });
      }
      try {
        await navigator.clipboard.writeText(url);
        toast("Link copied");
      } catch {
        prompt("Copy your invite link:", url);
      }
      return;
    }
    if (t.dataset.act === "notify") {
      const ok = await enableNotifications();
      toast(ok ? "Alerts are on" : "Alerts weren't allowed", ok ? "" : "error");
      renderAccount();
    }
  };
}

function collegeOptions(list, current) {
  return list
    .map((c) => `<option value="${esc(c.key)}" ${c.key === current ? "selected" : ""}>${esc(c.name)} · ${esc(c.nickname || c.cardName)}</option>`)
    .join("");
}

async function loadInvite() {
  const box = $("#invite-box");
  try {
    const { code, signups } = await api("/invite");
    const url = shareUrls.invite(code);
    if (!box.isConnected) return;
    box.innerHTML = `
      <input class="invite-url" value="${esc(url)}" readonly aria-label="Your invite link" onclick="this.select()">
      <div class="row">
        <button class="btn" data-act="share-invite" data-url="${esc(url)}">Send invite</button>
        <button class="btn ghost" data-act="copy-invite" data-url="${esc(url)}">Copy link</button>
      </div>
      <p class="muted small">${signups ? `${signups} ${signups === 1 ? "person has" : "people have"} signed up with your link.` : "Nobody has signed up with your link yet."}</p>`;
  } catch (e) {
    if (box.isConnected) box.innerHTML = `<p class="muted small">Couldn't make your link: ${esc(e.message)}</p>`;
  }
}

export { requireUserView };
