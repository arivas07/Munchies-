// A live group session: picks, ranking, vetoes, drivers, budget, timer, tiebreaker wheel, ratings.
import { $, view, esc, toast, api, state, requireUserView, startPicking, stopPicking, infoLine, dollars, shareLink, shareUrls } from "../core.js";
import { showProposal, closeProposal, decideFromPicks } from "../matches.js";

let spinning = false;

export async function renderSession(id) {
  if (state.user === null) return requireUserView(`#/session/${id}`);
  const myRender = state.renderId;
  view().innerHTML = `<div class="card skeleton tall"></div>`;
  const refresh = async () => {
    if (spinning) return;
    let data;
    try {
      data = await api(`/sessions/${id}`);
    } catch (e) {
      if (myRender !== state.renderId) return;
      if (e.status === 401) return requireUserView(`#/session/${id}`);
      view().innerHTML = `<div class="empty"><p>${esc(e.message)}</p><a class="btn" href="#/groups">Your groups</a></div>`;
      return;
    }
    if (myRender !== state.renderId) return;
    draw(data, refresh);
    if (data.session.status === "open") showProposal(data, id, refresh);
    else closeProposal();
  };
  await refresh();
  if (myRender !== state.renderId) return;
  state.timers.push(
    setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 3000),
    setInterval(() => tickCountdown(refresh), 1000)
  );

  view().onclick = async (e) => {
    const t = e.target.closest("button[data-act]");
    if (!t) return;
    const { act, place, name } = t.dataset;
    const d = state.lastSession;
    try {
      if (act === "pick-more") return startPicking(id, d.group.name);
      if (act === "decide-for-us") return decideFromPicks(d, id, refresh);
      if (act === "share")
        return shareLink(shareUrls.session(d.group.inviteCode, id), {
          title: `Where should ${d.group.name} eat?`,
          text: d.session.status !== "open" ? `See where ${d.group.name} is eating 🍔` : `Vote on where ${d.group.name} eats 🍔`,
        });
      if (act === "add") {
        const s = d.suggestions.find((x) => x.placeId === place);
        await api(`/sessions/${id}/picks`, { method: "POST", body: { placeId: place, name, info: s?.info || null } });
      }
      if (act === "remove") await api(`/sessions/${id}/picks/${encodeURIComponent(place)}`, { method: "DELETE" });
      if (act === "decide") {
        if (!confirm(`Lock it in: ${name}?`)) return;
        await api(`/sessions/${id}/close`, { method: "POST", body: { placeId: place, name } });
        if (state.picking?.sessionId === id) stopPicking();
      }
      if (act === "veto") {
        const msg = d.myVeto
          ? `You already vetoed ${d.myVeto.name}. Move your veto to ${name}?`
          : `Veto ${name}? You only get one veto per session.`;
        if (!confirm(msg)) return;
        await api(`/sessions/${id}/veto`, { method: "POST", body: { placeId: place, name } });
      }
      if (act === "unveto") await api(`/sessions/${id}/veto`, { method: "DELETE" });
      if (act === "spin") await api(`/sessions/${id}/spin`, { method: "POST" });
      if (act === "rate") await api(`/sessions/${id}/rate`, { method: "POST", body: { value: Number(t.dataset.value) } });
      if (act === "reopen") await api(`/sessions/${id}/reopen`, { method: "POST" });
      if (act === "end") {
        if (!confirm("End this session without picking a place?")) return;
        await api(`/sessions/${id}/close`, { method: "POST", body: {} });
      }
      await refresh();
    } catch (err) {
      toast(err.message, "error");
    }
  };
  view().onchange = async (e) => {
    if (!e.target.matches("[data-seats]")) return;
    try {
      await api(`/sessions/${id}/driver`, { method: "POST", body: { seats: Number(e.target.value) } });
      await refresh();
    } catch (err) {
      toast(err.message, "error");
    }
  };
}

function fmtLeft(ms) {
  if (ms <= 0) return "0:00";
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

function tickCountdown(refresh) {
  const el = $("#countdown");
  const d = state.lastSession;
  if (!el || !d?.session.endsAt || d.session.status !== "open") return;
  const left = d.session.endsAt - Date.now();
  el.textContent = left > 0 ? `${fmtLeft(left)} left to vote` : "Time's up! Locking in the winner…";
  el.classList.toggle("urgent", left < 60000);
  if (left <= 0 && !el.dataset.done) {
    el.dataset.done = "1";
    setTimeout(refresh, 800);
  }
}

function driversHtml(d) {
  const mine = d.drivers.find((x) => x.id === d.me.id);
  const needed = Math.max(0, d.riders - d.seats);
  const status = !d.drivers.length
    ? "Nobody's driving yet."
    : needed
    ? `${d.seats} seat${d.seats === 1 ? "" : "s"} for ${d.riders} people. Need room for ${needed} more.`
    : `${d.seats} seats for ${d.riders} people. Everyone fits.`;
  return `
    <section class="panel">
      <h2>Who's driving?</h2>
      ${d.drivers.length ? `<p>${d.drivers.map((x) => `<strong>${esc(x.name)}</strong> (${x.seats} seat${x.seats === 1 ? "" : "s"} incl. driver)`).join(", ")}</p>` : ""}
      <p class="muted ${needed && d.drivers.length ? "warn-text" : ""}">${status}</p>
      <label class="row">I'm driving:
        <select data-seats aria-label="Seats in your car">
          <option value="0" ${!mine ? "selected" : ""}>Not driving</option>
          ${[2, 3, 4, 5, 6, 7, 8].map((n) => `<option value="${n}" ${mine?.seats === n ? "selected" : ""}>${n} seats (incl. me)</option>`).join("")}
        </select>
      </label>
    </section>`;
}

function wheelHtml(names) {
  const n = names.length;
  const colors = ["#ff7a45", "#4cc38a", "#f2b84b", "#6aa6ff", "#d47cff", "#f0645a", "#3fc6c6", "#c9a36b"];
  const seg = 360 / n;
  const grad = names.map((_, i) => `${colors[i % colors.length]} ${i * seg}deg ${(i + 1) * seg}deg`).join(", ");
  return `
    <div class="wheel-wrap">
      <div class="wheel-pointer">▼</div>
      <div class="wheel" style="background: conic-gradient(${grad})">
        ${names.map((nm, i) => `<span class="wheel-label" style="transform: translate(-50%, -50%) rotate(${i * seg + seg / 2}deg) translateY(-62px) rotate(-90deg)">${esc(nm.length > 16 ? nm.slice(0, 15) + "…" : nm)}</span>`).join("")}
      </div>
    </div>`;
}

function playSpin(d, refresh) {
  // A wheel from a match vote carries its own options; a tiebreaker spins between the tied places.
  const opts = d.spin.options?.length ? d.spin.options : d.ranked.filter((r) => d.tiedIds.includes(r.placeId));
  const winnerIdx = opts.findIndex((r) => r.placeId === d.spin.placeId);
  if (opts.length < 2 || winnerIdx < 0) return;
  spinning = true;
  closeProposal();
  const box = document.createElement("div");
  box.className = "modal-wrap";
  box.innerHTML = `<div class="modal center"><h2>${d.spin.options?.length ? "The group spun the wheel!" : "Tiebreaker!"}</h2>${wheelHtml(opts.map((t) => t.name))}<p class="spin-result muted">Get ready…</p></div>`;
  document.body.appendChild(box);
  const wheel = box.querySelector(".wheel");
  const seg = 360 / opts.length;
  const target = 360 * 6 + (360 - (winnerIdx * seg + seg / 2));
  // Everyone's wheel starts at the same moment (spin.at), so the group watches it together.
  const SPIN_MS = 3500;
  const wait = Math.max(0, d.spin.at - Date.now());
  const late = Math.min(SPIN_MS, Math.max(0, Date.now() - d.spin.at));
  setTimeout(() => {
    box.querySelector(".spin-result").textContent = "Spinning…";
    wheel.style.transition = `transform ${(SPIN_MS - late) / 1000}s cubic-bezier(.12,.75,.2,1)`;
    wheel.style.transform = `rotate(${target}deg)`;
  }, wait + 50);
  setTimeout(() => {
    box.querySelector(".spin-result").innerHTML = `<strong>${esc(d.spin.name)}</strong> wins! <button class="btn small" data-close-spin>Nice</button>`;
    const done = () => {
      box.remove();
      spinning = false;
      refresh();
    };
    box.querySelector("[data-close-spin]").onclick = done;
    box.onclick = (e) => e.target === box && done();
  }, wait + 50 + SPIN_MS - late + 200);
}

function draw(d, refresh) {
  state.lastSession = d;
  const open = d.session.status === "open";
  const picked = d.members.filter((m) => m.picked).length;
  const maxVotes = Math.max(1, ...d.ranked.map((r) => r.votes));
  const dirLink = (info) =>
    info?.lat
      ? `<a class="btn small ghost" href="https://www.google.com/maps/dir/?api=1&destination=${info.lat},${info.lon}" target="_blank" rel="noopener">Directions</a>`
      : "";
  const winner = d.ranked.find((r) => r.placeId === d.session.finalPlaceId);
  const isTie = open && d.tiedIds.length > 1;
  // Don't give away the wheel's answer before it stops.
  const suspense = !open && d.spin?.options?.length > 1 && Date.now() < d.spin.at + 4000;

  // Play the wheel for everyone the first time they see a new spin
  const seenKey = `munchies:spin:${d.session.id}`;
  if (d.spin && sessionStorage.getItem(seenKey) !== String(d.spin.at)) {
    sessionStorage.setItem(seenKey, String(d.spin.at));
    if (Date.now() - d.spin.at < 20000) setTimeout(() => playSpin(d, refresh), 0);
  }

  view().innerHTML = `
    <a class="back" href="#/group/${d.group.id}">← ${esc(d.group.name)}</a>
    <section class="place-head">
      <div>
        <h1>${esc(d.session.title || "Where are we eating?")}</h1>
        <div class="meta">${open ? `<span class="live">● Live</span> · ` : ""}${picked} of ${d.members.length} have picked · updates automatically</div>
        ${d.session.budget ? `<div class="meta">Budget: ${dollars(d.session.budget)} or less</div>` : ""}
        ${open && d.session.endsAt ? `<div class="countdown" id="countdown"></div>` : ""}
      </div>
      <div class="place-actions">
        ${open ? `<button class="btn" data-act="pick-more">+ Add my picks</button>` : `<button class="btn ghost" data-act="reopen">Reopen voting</button>`}
        ${open && d.ranked.length && !d.proposal ? `<button class="btn accent" data-act="decide-for-us">Decide for us</button>` : ""}
        ${d.group.inviteCode ? `<button class="btn ghost" data-act="share">Share</button>` : ""}
      </div>
    </section>

    ${
      !open
        ? `<section class="panel highlight decided">
            <h2>${suspense ? "The wheel is spinning…" : d.session.finalPlaceName ? `Decided: ${esc(d.session.finalPlaceName)}` : "Session ended"}</h2>
            ${
              d.session.finalPlaceId && !suspense
                ? `<div class="row">${winner ? dirLink(winner.info) : ""}<a class="btn small ghost" href="#/place/${esc(d.session.finalPlaceId)}">${winner ? "Menu & macros" : "Directions, menu & macros"}</a></div>`
                : ""
            }
            ${
              d.session.finalPlaceId && !suspense
                ? `<div class="rate"><span>Was it good?</span>
                    <button class="chip ${d.ratings.mine === 1 ? "on" : ""}" data-act="rate" data-value="${d.ratings.mine === 1 ? 0 : 1}">👍 ${d.ratings.up}</button>
                    <button class="chip ${d.ratings.mine === -1 ? "on" : ""}" data-act="rate" data-value="${d.ratings.mine === -1 ? 0 : -1}">👎 ${d.ratings.down}</button>
                    <span class="muted small">Ratings shape future suggestions.</span></div>`
                : ""
            }
          </section>`
        : ""
    }

    <div class="chips-line">${d.members
      .map((m) => `<span class="person ${m.picked ? "done" : ""}">${m.picked ? "✓" : "…"} ${esc(m.displayName)}</span>`)
      .join("")}</div>

    ${
      isTie
        ? `<div class="tie-banner">It's a tie between ${d.ranked
            .filter((r) => d.tiedIds.includes(r.placeId))
            .map((r) => `<strong>${esc(r.name)}</strong>`)
            .join(" and ")}.
            <button class="btn small" data-act="spin">${d.spin ? "Spin again" : "Spin the wheel"}</button></div>`
        : ""
    }

    <section>
      <h2>Results</h2>
      ${
        d.ranked.length
          ? `<div class="ranked">${d.ranked
              .map(
                (r, i) => `
        <div class="rank-item ${i === 0 ? "top" : ""} ${r.placeId === d.session.finalPlaceId ? "winner" : ""}">
          <div class="rank-num">${i + 1}</div>
          <div class="rank-body">
            <div class="card-top"><a href="#/place/${esc(r.placeId)}"><h3>${esc(r.name)}</h3></a>
              <span class="row">${r.unanimous ? `<span class="tag good">Everyone</span>` : ""}${r.overBudget ? `<span class="tag bad">Over budget</span>` : ""}</span></div>
            <div class="meta">${infoLine(r.info)}</div>
            <div class="bar"><span style="width:${Math.round((r.votes / maxVotes) * 100)}%"></span></div>
            <div class="muted small">${r.reasons.map(esc).join(" · ")}</div>
            <div class="muted small">Picked by ${r.voters.map((v) => esc(v.name)).join(", ")}</div>
            <div class="row">
              ${open ? `<button class="btn small" data-act="decide" data-place="${esc(r.placeId)}" data-name="${esc(r.name)}">Let's go here</button>` : ""}
              ${dirLink(r.info)}
              ${open ? `<button class="link danger small" data-act="veto" data-place="${esc(r.placeId)}" data-name="${esc(r.name)}">Veto</button>` : ""}
            </div>
          </div>
        </div>`
              )
              .join("")}</div>`
          : `<div class="empty left"><p>No picks yet. Tap <strong>+ Add my picks</strong> to choose places you'd go to.</p></div>`
      }
      ${
        d.vetoes.length
          ? `<div class="vetoes">${d.vetoes
              .map(
                (v) => `<div class="veto"><s>${esc(v.name)}</s> vetoed by ${esc(v.by)}
                  ${open && v.userId === d.me.id ? `<button class="link small" data-act="unveto">Undo</button>` : ""}</div>`
              )
              .join("")}</div>`
          : open
          ? `<p class="muted small">Everyone gets one veto per session to knock a place out.</p>`
          : ""
      }
    </section>

    ${open ? driversHtml(d) : ""}

    ${
      open && d.suggestions.length
        ? `<section class="panel">
            <h2>Based on your group's history</h2>
            <ul class="list">${d.suggestions
              .map(
                (s) => `<li class="row between"><div><a href="#/place/${esc(s.placeId)}">${esc(s.name)}</a><div class="muted small">${esc(s.reason)}${infoLine(s.info) ? " · " + infoLine(s.info) : ""}</div></div>
                <button class="btn small ghost" data-act="add" data-place="${esc(s.placeId)}" data-name="${esc(s.name)}">+ Pick</button></li>`
              )
              .join("")}</ul>
          </section>`
        : ""
    }

    <section class="panel">
      <h2>Your picks (${d.myPicks.length})</h2>
      ${
        d.myPicks.length
          ? `<ul class="list">${d.myPicks
              .map(
                (p) => `<li class="row between"><a href="#/place/${esc(p.placeId)}">${esc(p.name)}</a>
                ${open ? `<button class="link danger" data-act="remove" data-place="${esc(p.placeId)}">Remove</button>` : ""}</li>`
              )
              .join("")}</ul>`
          : `<p class="muted">You haven't picked anything yet.</p>`
      }
    </section>
    ${open ? `<button class="link danger" data-act="end">End session without deciding</button>` : ""}`;
  tickCountdown(refresh);
}
