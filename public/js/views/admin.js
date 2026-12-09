// Admin page (only for the site owner): usage, feedback, site invites, and cleaning up community info.
import { view, esc, toast, api, state, requireUserView, fmtDate, shareLink, shareUrls } from "../core.js";
import { geocode } from "../places.js";
import { resetCollege } from "../college.js";

export async function renderAdmin() {
  if (state.user === null) return requireUserView("#/admin");
  if (!state.user?.isAdmin) {
    view().innerHTML = `<div class="empty"><h2>Admins only</h2><a class="btn" href="#/">Find food</a></div>`;
    return;
  }
  const myRender = state.renderId;
  view().innerHTML = `<h1>Admin</h1><div class="card skeleton tall"></div>`;
  let d;
  try {
    d = await api("/admin");
  } catch (e) {
    if (myRender === state.renderId) view().innerHTML = `<div class="empty"><p>${esc(e.message)}</p></div>`;
    return;
  }
  if (myRender !== state.renderId) return;
  draw(d);
}

const stars = (n) => (n ? `<span class="stars-show" title="${n} out of 5">${"★".repeat(n)}${"☆".repeat(5 - n)}</span>` : "");
const placeLink = (id, name) => `<a href="#/place/${esc(id)}">${esc(name)}</a>`;
const del = (kind, id, label = "Delete") => `<button class="link danger small" data-del="${kind}" data-id="${esc(id)}">${label}</button>`;
const section = (title, count, body, open = false) =>
  `<details class="panel admin-sec" ${open ? "open" : ""}><summary><h2>${title} <span class="count">${count}</span></h2></summary>${body}</details>`;
const empty = (text) => `<p class="muted">${text}</p>`;

function draw(d) {
  const s = d.stats;
  const tile = (n, label) => `<div class="stat"><strong>${n}</strong><span>${label}</span></div>`;
  view().innerHTML = `
    <h1>Admin</h1>
    <div class="stat-row">
      ${tile(s.users, "users")}${tile(s.newUsers, "new this week")}${tile(s.activeUsers, "active this week")}
      ${tile(s.groups, "groups")}${tile(s.sessionsWeek, "sessions this week")}${tile(s.logsWeek, "meals logged this week")}
      ${tile(s.menuItems, "community menu items")}${tile(s.feedback, "feedback")}
    </div>

    <section class="panel">
      <h2>Invite friends to try Munchies</h2>
      <p class="muted">Makes a link to the website (not a group). People who sign up with it are counted below, and they're asked for feedback.</p>
      <form data-form="invite" class="inline-form">
        <input name="label" maxlength="60" placeholder="Who's it for? (e.g. Jake, gym friends)" aria-label="Who the invite is for">
        <button class="btn">Make invite link</button>
      </form>
      ${
        d.invites.length
          ? `<ul class="list">${d.invites
              .map(
                (i) => `<li>
                  <div><strong>${i.label === "personal" ? `${esc(i.by_name || "Someone")}'s personal link` : esc(i.label || "Invite")}</strong> · <code>${esc(i.code)}</code><div class="muted small">${i.signups} signed up · made ${fmtDate(i.created_at)}</div></div>
                  <div class="row"><button class="btn small ghost" data-share-invite="${esc(i.code)}">Share</button>${del("invites", i.code)}</div>
                </li>`
              )
              .join("")}</ul>`
          : ""
      }
    </section>

    ${section(
      "Colleges & campus money",
      d.colleges.length,
      `<p class="muted">Students pick their college when they sign up (or on their profile). Places on a college's list show "Takes …" to its students when they're near campus. Names here match every location with that name near campus (chains). Students can also mark single places themselves.</p>
      <ul class="list">${d.colleges
        .map((c) => {
          const places = d.collegePlaces.filter((p) => p.college_key === c.key);
          return `<li><div><strong>${esc(c.name)}</strong> · ${esc(c.card_name)}${c.nickname ? ` (${esc(c.nickname)})` : ""} · ${c.radius_mi} mi · ${c.students} student${c.students === 1 ? "" : "s"}
            <div class="small">${
              places.length
                ? places
                    .map((p) => `<span class="admin-tag">${esc(p.place_name)}${p.source === "student" ? ` <span class="muted">by ${esc(p.by_name || "a student")}</span>` : ""} ${del("college-places", p.id, "×")}</span>`)
                    .join(" ")
                : `<span class="muted">No places yet.</span>`
            }</div></div></li>`;
        })
        .join("")}</ul>
      <form data-form="college-place" class="inline-form">
        <select name="college" aria-label="College">${d.colleges.map((c) => `<option value="${esc(c.key)}">${esc(c.name)}</option>`).join("")}</select>
        <input name="name" required maxlength="100" placeholder="Place name, e.g. Jimmy John's" aria-label="Place name">
        <button class="btn small">Add to list</button>
      </form>
      <h3>Add a college</h3>
      <form data-form="college" class="admin-grid">
        <input name="name" required maxlength="100" placeholder="College name" aria-label="College name">
        <input name="cardName" required maxlength="60" placeholder="Money name (e.g. Bulldog Bucks)" aria-label="Money name">
        <input name="nickname" maxlength="60" placeholder="What students call it (optional)" aria-label="Nickname">
        <input name="address" required maxlength="160" placeholder="Campus address or city" aria-label="Campus address">
        <input name="radiusMi" type="number" min="1" max="15" value="3" aria-label="Miles around campus">
        <button class="btn small">Add college</button>
      </form>`
    )}

    ${section(
      "Feedback",
      d.feedback.length,
      d.feedback.length
        ? `<ul class="list">${d.feedback
            .map(
              (f) => `<li><div>${stars(f.rating)}<p class="feedback-msg">${esc(f.message)}</p>
                <div class="muted small">${f.by_name ? `${esc(f.by_name)} (@${esc(f.username)})` : "Someone not logged in"} · ${fmtDate(f.created_at)}${f.page ? ` · on ${esc(f.page)}` : ""}</div></div>${del("feedback", f.id)}</li>`
            )
            .join("")}</ul>`
        : empty("No feedback yet. Make an invite link above and send it to friends."),
      true
    )}

    ${section(
      "Reports",
      d.reports.length,
      d.reports.length
        ? `<ul class="list">${d.reports
            .map(
              (r) => `<li><div>${placeLink(r.place_id, r.place_name)} · <strong>${esc(r.kind)}</strong>${r.note ? `: ${esc(r.note)}` : ""}
                <div class="muted small">${esc(r.by_name)} · ${fmtDate(r.created_at)}</div></div>${del("reports", r.id)}</li>`
            )
            .join("")}</ul>`
        : empty("No reports.")
    )}

    ${section(
      "Flagged as not accurate",
      d.flagged.length,
      d.flagged.length
        ? `<ul class="list">${d.flagged
            .map(
              (v) => `<li><div>${placeLink(v.place_id, v.place_name)} · ${v.item === "hours" ? "Hours" : esc(v.item.replace(/^c\d+$/, "a community item"))}
                <div class="muted small">${v.up} said right · ${v.down} said wrong · last vote ${fmtDate(v.last)}</div></div>
                <button class="link small" data-reset-votes data-place="${esc(v.place_id)}" data-item="${esc(v.item)}">Reset votes</button></li>`
            )
            .join("")}</ul>`
        : empty("Nothing flagged. Items show up here when 2+ people say they're off.")
    )}

    ${section(
      "Community menu items",
      d.items.length,
      d.items.length
        ? `<ul class="list">${d.items
            .map(
              (i) => `<li><div><strong>${esc(i.name)}</strong> at ${placeLink(i.place_id, i.place_name)}
                <div class="muted small">${i.cal} cal · ${i.p}g P · ${i.c}g C · ${i.f}g F${i.price != null ? ` · $${Number(i.price).toFixed(2)}` : ""} · by ${esc(i.by_name)} · ${fmtDate(i.created_at)}</div></div>${del("items", i.id)}</li>`
            )
            .join("")}</ul>`
        : empty("None yet.")
    )}

    ${section(
      "Community hours",
      d.hours.length,
      d.hours.length
        ? `<ul class="list">${d.hours
            .map(
              (h) => `<li><div>${placeLink(h.place_id, h.place_name)} · <code>${esc(h.hours)}</code>
                <div class="muted small">by ${esc(h.by_name)} · ${fmtDate(h.created_at)}</div></div>${del("hours", h.id)}</li>`
            )
            .join("")}</ul>`
        : empty("None yet.")
    )}

    ${section(
      "Users",
      d.users.length,
      `<ul class="list">${d.users
        .map(
          (u) => `<li><div><strong>${esc(u.display_name)}</strong> @${esc(u.username)}${u.is_admin ? " · admin" : ""}
            <div class="muted small">Joined ${fmtDate(u.created_at)} · ${u.groups} group${u.groups === 1 ? "" : "s"}${u.invite_code ? ` · invite ${esc(u.invite_code)}` : ""}</div></div></li>`
        )
        .join("")}</ul>`
    )}`;
  bind();
}

function bind() {
  const root = view();
  root.onsubmit = async (e) => {
    const kind = e.target.dataset.form;
    if (kind === "college" || kind === "college-place") {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target));
      try {
        if (kind === "college") {
          const spot = await geocode(data.address);
          await api("/admin/colleges", { method: "POST", body: { ...data, lat: spot.lat, lon: spot.lon } });
          toast(`Added. Campus set to ${spot.label}`);
        } else {
          await api("/admin/college-places", { method: "POST", body: data });
          toast("Added to the list");
        }
        resetCollege();
        renderAdmin();
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }
    if (kind !== "invite") return;
    e.preventDefault();
    try {
      const label = e.target.elements.label.value.trim();
      const { code } = await api("/admin/invites", { method: "POST", body: { label } });
      await shareLink(shareUrls.invite(code), { title: "Try Munchies", text: "Try Munchies and tell me what you think 🍔" });
      renderAdmin();
    } catch (err) {
      toast(err.message, "error");
    }
  };
  root.onclick = async (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    try {
      if (t.dataset.shareInvite) return shareLink(shareUrls.invite(t.dataset.shareInvite), { title: "Try Munchies", text: "Try Munchies and tell me what you think 🍔" });
      if (t.dataset.del) {
        if (!confirm("Delete this? This can't be undone.")) return;
        await api(`/admin/${t.dataset.del}/${encodeURIComponent(t.dataset.id)}`, { method: "DELETE" });
        toast("Deleted");
        return renderAdmin();
      }
      if (t.hasAttribute("data-reset-votes")) {
        await api(`/admin/votes?place=${encodeURIComponent(t.dataset.place)}&item=${encodeURIComponent(t.dataset.item)}`, { method: "DELETE" });
        toast("Votes reset");
        return renderAdmin();
      }
    } catch (err) {
      toast(err.message, "error");
    }
  };
}
