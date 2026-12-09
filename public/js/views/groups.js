// Groups list, a group's page, and invite links.
import { categoryInfo } from "../places.js";
import { view, esc, toast, api, go, state, requireUserView, startPicking, infoLine, fmtDate, shareLink, shareUrls } from "../core.js";

export async function renderGroups() {
  if (state.user === null) return requireUserView("#/groups");
  const myRender = state.renderId;
  view().innerHTML = `<h1>Your groups</h1><div class="card skeleton"></div>`;
  let groups;
  try {
    ({ groups } = await api("/groups"));
  } catch (e) {
    if (e.status === 401) return requireUserView("#/groups");
    view().innerHTML = `<div class="empty"><p>${esc(e.message)}</p></div>`;
    return;
  }
  if (myRender !== state.renderId) return;
  view().innerHTML = `
    <h1>Your groups</h1>
    <p class="muted">Start a session, everyone picks where they'd go, and Munchies ranks the answers.</p>
    <div class="grid">
      ${
        groups.length
          ? groups
              .map(
                (g) => `
        <a class="card group-card" href="#/group/${g.id}">
          <div class="card-top"><h3>${esc(g.name)}</h3>${g.openSessionId ? `<span class="live">● Live</span>` : ""}</div>
          <div class="meta">${g.memberCount} member${g.memberCount === 1 ? "" : "s"} · code <code>${esc(g.inviteCode)}</code></div>
          ${g.openSession ? `<div class="meta">${esc(g.openSession.createdByName || "Someone")} started a session ${fmtDate(g.openSession.createdAt)}</div>` : ""}
        </a>`
              )
              .join("")
          : `<div class="empty left"><p>No groups yet. Make one for your friends, or join one with a code.</p></div>`
      }
    </div>
    <div class="two-col">
      <form class="panel" data-form="create">
        <h2>New group</h2>
        <input name="name" placeholder="e.g. Gym Bros, Study Squad" maxlength="40" required aria-label="Group name">
        <button class="btn">Create group</button>
      </form>
      <form class="panel" data-form="join">
        <h2>Join a group</h2>
        <input name="code" placeholder="Invite code" maxlength="6" required autocapitalize="characters" aria-label="Invite code">
        <button class="btn ghost">Join</button>
      </form>
    </div>`;
  view().onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    try {
      if (form.dataset.form === "create") {
        const { group } = await api("/groups", { method: "POST", body: { name: form.elements.name.value } });
        go(`#/group/${group.id}`);
      } else {
        const { group } = await api("/groups/join", { method: "POST", body: { code: form.elements.code.value } });
        toast(`You joined ${group.name}!`);
        go(`#/group/${group.id}`);
      }
    } catch (err) {
      toast(err.message, "error");
    }
  };
}

export async function renderJoin(code) {
  const back = location.hash.startsWith(`#/join/${code}`) ? location.hash : `#/join/${code}`;
  if (state.user === null) return requireUserView(back);
  try {
    const { group } = await api("/groups/join", { method: "POST", body: { code } });
    toast(`You're in ${group.name}!`);
    const sid = Number(new URLSearchParams(location.hash.split("?")[1] || "").get("s"));
    go(Number.isInteger(sid) && sid > 0 ? `#/session/${sid}` : `#/group/${group.id}`);
  } catch (e) {
    if (e.status === 401) return requireUserView(back);
    view().innerHTML = `<div class="empty"><p>${esc(e.message)}</p><a class="btn" href="#/groups">Your groups</a></div>`;
  }
}

function statsHtml(stats) {
  if (!stats.sessions) return `<p class="muted">Stats show up after your first session.</p>`;
  const memberLines = stats.members
    .filter((m) => m.topPlace)
    .map((m) => {
      const cat = categoryInfo(m.topCat);
      return `<li><strong>${esc(m.name)}</strong> usually picks <strong>${esc(m.topPlace)}</strong> (${m.topCount}×)${cat ? ` · loves ${cat.emoji} ${cat.label}` : ""}</li>`;
    })
    .join("");
  return `
    <div class="stat-row">
      <div class="stat"><strong>${stats.sessions}</strong><span>sessions</span></div>
      <div class="stat"><strong>${stats.decided}</strong><span>decided</span></div>
      ${stats.mostVisited[0] ? `<div class="stat"><strong>${esc(stats.mostVisited[0].name)}</strong><span>most visited (${stats.mostVisited[0].wins}×)</span></div>` : ""}
      ${stats.bestRated ? `<div class="stat"><strong>${esc(stats.bestRated.name)}</strong><span>best rated (${stats.bestRated.up} thumbs up)</span></div>` : ""}
    </div>
    ${memberLines ? `<ul class="list">${memberLines}</ul>` : ""}`;
}

export async function renderGroup(id) {
  if (state.user === null) return requireUserView(`#/group/${id}`);
  const myRender = state.renderId;
  view().innerHTML = `<a class="back" href="#/groups">← Groups</a><div class="card skeleton tall"></div>`;
  let data;
  try {
    data = await api(`/groups/${id}`);
  } catch (e) {
    if (e.status === 401) return requireUserView(`#/group/${id}`);
    view().innerHTML = `<a class="back" href="#/groups">← Groups</a><div class="empty"><p>${esc(e.message)}</p></div>`;
    return;
  }
  if (myRender !== state.renderId) return;
  const { group, members, openSession, pastSessions, favorites, stats } = data;
  const isOwner = group.ownerId === state.user.id;
  const link = shareUrls.group(group.inviteCode);
  view().innerHTML = `
    <a class="back" href="#/groups">← Groups</a>
    <section class="place-head">
      <div>
        <h1>${esc(group.name)}</h1>
        <div class="meta">Invite code <code class="big">${esc(group.inviteCode)}</code></div>
      </div>
      <div class="place-actions">
        <button class="btn ghost" data-action="copy">Share invite link</button>
        ${isOwner ? `<button class="btn ghost" data-action="new-code" title="Old invite links stop working">New code</button>` : ""}
      </div>
    </section>
    <section class="panel highlight">
      ${
        openSession
          ? `<h2>A session is live</h2><p class="muted">Started ${fmtDate(openSession.createdAt)}. Add your picks and see what everyone wants.</p>
             <a class="btn" href="#/session/${openSession.id}">Open session</a>`
          : `<h2>Hungry?</h2><p class="muted">Start a session. Everyone picks the places they'd go, and Munchies finds what the group wants most.</p>
             <form data-form="start" class="form-grid">
               <label class="wide">Name (optional) <input name="title" placeholder="e.g. After gym" maxlength="60"></label>
               <label>Budget
                 <select name="budget"><option value="">Any price</option><option value="1">$ only</option><option value="2">Up to $$</option><option value="3">Up to $$$</option></select>
               </label>
               <label>Voting timer
                 <select name="minutes"><option value="">No timer</option><option value="5">5 minutes</option><option value="10">10 minutes</option><option value="15">15 minutes</option><option value="30">30 minutes</option></select>
               </label>
               <div class="wide"><button class="btn">Start a session</button></div>
             </form>`
      }
    </section>
    <section class="panel">
      <h2>Group stats</h2>
      ${statsHtml(stats)}
    </section>
    <div class="two-col">
      <section class="panel">
        <h2>Members (${members.length})</h2>
        <ul class="list">${members
          .map(
            (m) => `<li class="row between"><span>${esc(m.displayName)} <span class="muted">@${esc(m.username)}</span>${m.id === group.ownerId ? ` <span class="tag">creator</span>` : ""}</span>
              ${isOwner && m.id !== state.user.id ? `<button class="link danger small" data-kick="${m.id}" data-name="${esc(m.displayName)}">Remove</button>` : ""}</li>`
          )
          .join("")}</ul>
      </section>
      <section class="panel">
        <h2>Group favorites</h2>
        ${
          favorites.length
            ? `<ul class="list">${favorites
                .map(
                  (f) => `<li><a href="#/place/${esc(f.placeId)}">${esc(f.name)}</a>
                    <div class="muted small">${f.wins ? `Went ${f.wins}× · ` : ""}picked ${f.picks}×${f.up || f.down ? ` · rated ${f.up} up, ${f.down} down` : ""}${infoLine(f.info) ? " · " + infoLine(f.info) : ""}</div></li>`
                )
                .join("")}</ul>`
            : `<p class="muted">Your favorites show up here after a few sessions.</p>`
        }
      </section>
    </div>
    <section class="panel">
      <h2>Past sessions</h2>
      ${
        pastSessions.length
          ? `<ul class="list">${pastSessions
              .map(
                (s) => `<li><a href="#/session/${s.id}">${esc(s.title || "Session")} · ${fmtDate(s.createdAt)}</a>
                  <div class="muted small">${s.finalPlaceName ? `Went to <strong>${esc(s.finalPlaceName)}</strong>` : "No final choice"} · ${s.pickers} voted</div></li>`
              )
              .join("")}</ul>`
          : `<p class="muted">No past sessions yet.</p>`
      }
    </section>
    <button class="link danger" data-action="leave">Leave group</button>`;

  view().onclick = async (e) => {
    const t = e.target.closest("[data-action], [data-kick]");
    if (!t) return;
    try {
      if (t.dataset.kick) {
        if (!confirm(`Remove ${t.dataset.name} from ${group.name}?`)) return;
        await api(`/groups/${id}/kick`, { method: "POST", body: { userId: Number(t.dataset.kick) } });
        toast(`Removed ${t.dataset.name}`);
        return renderGroup(id);
      }
      const a = t.dataset.action;
      if (a === "copy") await shareLink(link, { title: `Join ${group.name} on Munchies`, text: `Join ${group.name} on Munchies 🍔` });
      if (a === "new-code" && confirm("Make a new invite code? The old code and link will stop working.")) {
        await api(`/groups/${id}/new-code`, { method: "POST" });
        toast("New invite code made");
        renderGroup(id);
      }
      if (a === "leave" && confirm(`Leave ${group.name}?`)) {
        await api(`/groups/${id}/leave`, { method: "POST" });
        go("#/groups");
      }
    } catch (err) {
      toast(err.message, "error");
    }
  };
  view().onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    try {
      const { session } = await api(`/groups/${id}/sessions`, {
        method: "POST",
        body: { title: f.title.value, budget: f.budget.value || null, minutes: f.minutes.value || null },
      });
      startPicking(session.id, group.name);
    } catch (err) {
      toast(err.message, "error");
    }
  };
}
