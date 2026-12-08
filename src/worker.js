// Munchies API — runs on Cloudflare Workers with a D1 database.
// Everything under /api/* is handled here; all other paths are static files in /public.

const COOKIE = "munchies_token";
const TOKEN_DAYS = 60;
const MAX_PICKS_PER_PERSON = 15;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });

const now = () => Date.now();

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    try {
      return await route(request, env, url);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status);
      console.error(err);
      return json({ error: "Something went wrong. Try again." }, 500);
    }
  },
};

// ---------- routing ----------

async function route(req, env, url) {
  const method = req.method;
  const parts = url.pathname.replace(/^\/api\//, "").replace(/\/$/, "").split("/");
  const db = env.DB;

  // Auth
  if (parts[0] === "auth") {
    if (method === "POST" && parts[1] === "signup") return signup(req, db);
    if (method === "POST" && parts[1] === "login") return login(req, db);
    if (method === "POST" && parts[1] === "logout") return logout(req, db);
  }

  // Quick check that the site and database are working: /api/health
  if (method === "GET" && parts[0] === "health") {
    const row = await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'").first();
    return json({ ok: true, database: row.n > 0 ? "connected" : "empty" });
  }

  if (method === "GET" && parts[0] === "me") {
    const user = await currentUser(req, db);
    return json({ user: user ? publicUser(user) : null });
  }

  // Everything below needs an account
  const user = await currentUser(req, db);
  if (!user) throw new HttpError(401, "Log in first.");

  if (parts[0] === "groups") {
    if (parts.length === 1 && method === "GET") return listGroups(db, user);
    if (parts.length === 1 && method === "POST") return createGroup(req, db, user);
    if (parts[1] === "join" && method === "POST") return joinGroup(req, db, user);
    const groupId = toId(parts[1]);
    if (parts.length === 2 && method === "GET") return getGroup(db, user, groupId);
    if (parts[2] === "leave" && method === "POST") return leaveGroup(db, user, groupId);
    if (parts[2] === "sessions" && method === "POST") return startSession(req, db, user, groupId);
  }

  if (parts[0] === "sessions") {
    const sessionId = toId(parts[1]);
    if (parts.length === 2 && method === "GET") return getSession(db, user, sessionId);
    if (parts[2] === "picks" && parts.length === 3 && method === "POST") return addPick(req, db, user, sessionId);
    if (parts[2] === "picks" && parts.length === 4 && method === "DELETE")
      return removePick(db, user, sessionId, decodeURIComponent(parts[3]));
    if (parts[2] === "close" && method === "POST") return closeSession(req, db, user, sessionId);
    if (parts[2] === "reopen" && method === "POST") return reopenSession(db, user, sessionId);
  }

  throw new HttpError(404, "Not found.");
}

function toId(v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, "Not found.");
  return n;
}

async function body(req) {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Bad request.");
  }
}

// ---------- auth ----------

function b64(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
function unb64(str) {
  return Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
}

async function hashPassword(password, saltB64) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, key, 256);
  return { hash: b64(new Uint8Array(bits)), salt: b64(salt) };
}

function sameString(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function randomToken(bytes = 32) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function readCookie(req, name) {
  const header = req.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}

function tokenCookie(token, maxAge) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

async function issueToken(db, userId) {
  const token = randomToken();
  await db
    .prepare("INSERT INTO auth_tokens (token, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(token, userId, now() + TOKEN_DAYS * 86400000)
    .run();
  return tokenCookie(token, TOKEN_DAYS * 86400);
}

async function currentUser(req, db) {
  const token = readCookie(req, COOKIE);
  if (!token) return null;
  return db
    .prepare(
      "SELECT u.* FROM auth_tokens t JOIN users u ON u.id = t.user_id WHERE t.token = ? AND t.expires_at > ?"
    )
    .bind(token, now())
    .first();
}

const publicUser = (u) => ({ id: u.id, username: u.username, displayName: u.display_name });

async function signup(req, db) {
  const { username, password, displayName } = await body(req);
  const name = String(username || "").trim();
  if (!/^[a-zA-Z0-9_.]{3,20}$/.test(name))
    throw new HttpError(400, "Username must be 3–20 letters, numbers, dots or underscores.");
  if (typeof password !== "string" || password.length < 8)
    throw new HttpError(400, "Password must be at least 8 characters.");
  const display = String(displayName || name).trim().slice(0, 30) || name;

  const existing = await db.prepare("SELECT id FROM users WHERE username = ?").bind(name).first();
  if (existing) throw new HttpError(409, "That username is taken.");

  const { hash, salt } = await hashPassword(password);
  const res = await db
    .prepare("INSERT INTO users (username, display_name, pass_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(name, display, hash, salt, now())
    .run();
  const id = res.meta.last_row_id;
  const cookie = await issueToken(db, id);
  return json({ user: { id, username: name, displayName: display } }, 201, { "set-cookie": cookie });
}

async function login(req, db) {
  const { username, password } = await body(req);
  const user = await db.prepare("SELECT * FROM users WHERE username = ?").bind(String(username || "").trim()).first();
  const fail = () => new HttpError(401, "Wrong username or password.");
  if (!user || typeof password !== "string") throw fail();
  const { hash } = await hashPassword(password, user.salt);
  if (!sameString(hash, user.pass_hash)) throw fail();
  await db.prepare("DELETE FROM auth_tokens WHERE expires_at < ?").bind(now()).run();
  const cookie = await issueToken(db, user.id);
  return json({ user: publicUser(user) }, 200, { "set-cookie": cookie });
}

async function logout(req, db) {
  const token = readCookie(req, COOKIE);
  if (token) await db.prepare("DELETE FROM auth_tokens WHERE token = ?").bind(token).run();
  return json({ ok: true }, 200, { "set-cookie": tokenCookie("", 0) });
}

// ---------- groups ----------

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function inviteCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
}

async function requireMember(db, userId, groupId) {
  const group = await db
    .prepare(
      "SELECT g.* FROM groups g JOIN group_members m ON m.group_id = g.id WHERE g.id = ? AND m.user_id = ?"
    )
    .bind(groupId, userId)
    .first();
  if (!group) throw new HttpError(404, "Group not found, or you're not in it.");
  return group;
}

async function listGroups(db, user) {
  const { results } = await db
    .prepare(
      `SELECT g.id, g.name, g.invite_code,
         (SELECT COUNT(*) FROM group_members WHERE group_id = g.id) AS member_count,
         (SELECT id FROM food_sessions WHERE group_id = g.id AND status = 'open' ORDER BY id DESC LIMIT 1) AS open_session_id
       FROM groups g JOIN group_members m ON m.group_id = g.id
       WHERE m.user_id = ? ORDER BY m.joined_at DESC`
    )
    .bind(user.id)
    .all();
  return json({
    groups: results.map((g) => ({
      id: g.id,
      name: g.name,
      inviteCode: g.invite_code,
      memberCount: g.member_count,
      openSessionId: g.open_session_id,
    })),
  });
}

async function createGroup(req, db, user) {
  const { name } = await body(req);
  const clean = String(name || "").trim().slice(0, 40);
  if (!clean) throw new HttpError(400, "Give your group a name.");
  let code;
  for (let i = 0; i < 5; i++) {
    code = inviteCode();
    const taken = await db.prepare("SELECT 1 FROM groups WHERE invite_code = ?").bind(code).first();
    if (!taken) break;
  }
  const res = await db
    .prepare("INSERT INTO groups (name, invite_code, owner_id, created_at) VALUES (?, ?, ?, ?)")
    .bind(clean, code, user.id, now())
    .run();
  const id = res.meta.last_row_id;
  await db.prepare("INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)").bind(id, user.id, now()).run();
  return json({ group: { id, name: clean, inviteCode: code } }, 201);
}

async function joinGroup(req, db, user) {
  const { code } = await body(req);
  const clean = String(code || "").trim().toUpperCase();
  const group = await db.prepare("SELECT * FROM groups WHERE invite_code = ?").bind(clean).first();
  if (!group) throw new HttpError(404, "No group with that code.");
  await db
    .prepare("INSERT OR IGNORE INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)")
    .bind(group.id, user.id, now())
    .run();
  return json({ group: { id: group.id, name: group.name } });
}

async function leaveGroup(db, user, groupId) {
  await requireMember(db, user.id, groupId);
  await db.prepare("DELETE FROM group_members WHERE group_id = ? AND user_id = ?").bind(groupId, user.id).run();
  const left = await db.prepare("SELECT COUNT(*) AS n FROM group_members WHERE group_id = ?").bind(groupId).first();
  if (!left.n) await db.prepare("DELETE FROM groups WHERE id = ?").bind(groupId).run();
  return json({ ok: true });
}

async function groupMembers(db, groupId) {
  const { results } = await db
    .prepare(
      `SELECT u.id, u.username, u.display_name FROM group_members m JOIN users u ON u.id = m.user_id
       WHERE m.group_id = ? ORDER BY m.joined_at`
    )
    .bind(groupId)
    .all();
  return results.map(publicUser);
}

// Places this group has picked / chosen in closed sessions, best first.
async function groupHistory(db, groupId) {
  const { results: pickRows } = await db
    .prepare(
      `SELECT p.place_id, p.place_name, p.place_info, p.user_id, s.final_place_id
       FROM picks p JOIN food_sessions s ON s.id = p.session_id
       WHERE s.group_id = ? AND s.status = 'closed'`
    )
    .bind(groupId)
    .all();
  const { results: finals } = await db
    .prepare(
      `SELECT final_place_id, final_place_name, COUNT(*) AS n FROM food_sessions
       WHERE group_id = ? AND status = 'closed' AND final_place_id IS NOT NULL GROUP BY final_place_id`
    )
    .bind(groupId)
    .all();

  const places = new Map();
  const get = (id, name, info) => {
    if (!places.has(id)) places.set(id, { placeId: id, name, info: parseInfo(info), picks: 0, wins: 0, byUser: {} });
    return places.get(id);
  };
  for (const r of pickRows) {
    const p = get(r.place_id, r.place_name, r.place_info);
    p.picks++;
    p.byUser[r.user_id] = (p.byUser[r.user_id] || 0) + 1;
  }
  for (const f of finals) get(f.final_place_id, f.final_place_name, null).wins = f.n;
  const list = [...places.values()].map((p) => ({ ...p, score: p.picks + p.wins * 3 }));
  list.sort((a, b) => b.score - a.score);
  return list;
}

function parseInfo(s) {
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

async function getGroup(db, user, groupId) {
  const group = await requireMember(db, user.id, groupId);
  const members = await groupMembers(db, groupId);
  const openSession = await db
    .prepare("SELECT * FROM food_sessions WHERE group_id = ? AND status = 'open' ORDER BY id DESC LIMIT 1")
    .bind(groupId)
    .first();
  const { results: past } = await db
    .prepare(
      `SELECT s.*, (SELECT COUNT(DISTINCT user_id) FROM picks WHERE session_id = s.id) AS pickers
       FROM food_sessions s WHERE s.group_id = ? AND s.status = 'closed' ORDER BY s.closed_at DESC LIMIT 10`
    )
    .bind(groupId)
    .all();
  const history = await groupHistory(db, groupId);
  return json({
    group: { id: group.id, name: group.name, inviteCode: group.invite_code, ownerId: group.owner_id },
    members,
    openSession: openSession ? sessionSummary(openSession) : null,
    pastSessions: past.map((s) => ({ ...sessionSummary(s), pickers: s.pickers })),
    favorites: history.slice(0, 5).map(({ placeId, name, info, picks, wins }) => ({ placeId, name, info, picks, wins })),
  });
}

const sessionSummary = (s) => ({
  id: s.id,
  groupId: s.group_id,
  title: s.title,
  status: s.status,
  finalPlaceId: s.final_place_id,
  finalPlaceName: s.final_place_name,
  createdAt: s.created_at,
  closedAt: s.closed_at,
});

// ---------- food sessions ----------

async function startSession(req, db, user, groupId) {
  await requireMember(db, user.id, groupId);
  const { title } = await body(req).catch(() => ({}));
  const open = await db
    .prepare("SELECT * FROM food_sessions WHERE group_id = ? AND status = 'open' ORDER BY id DESC LIMIT 1")
    .bind(groupId)
    .first();
  if (open) return json({ session: sessionSummary(open), existing: true });
  const res = await db
    .prepare("INSERT INTO food_sessions (group_id, created_by, title, status, created_at) VALUES (?, ?, ?, 'open', ?)")
    .bind(groupId, user.id, String(title || "").trim().slice(0, 60) || null, now())
    .run();
  const s = await db.prepare("SELECT * FROM food_sessions WHERE id = ?").bind(res.meta.last_row_id).first();
  return json({ session: sessionSummary(s) }, 201);
}

async function requireSession(db, userId, sessionId) {
  const s = await db.prepare("SELECT * FROM food_sessions WHERE id = ?").bind(sessionId).first();
  if (!s) throw new HttpError(404, "Session not found.");
  const group = await requireMember(db, userId, s.group_id);
  return { session: s, group };
}

async function getSession(db, user, sessionId) {
  const { session, group } = await requireSession(db, user.id, sessionId);
  const members = await groupMembers(db, group.id);
  const { results: picks } = await db
    .prepare("SELECT * FROM picks WHERE session_id = ? ORDER BY created_at")
    .bind(sessionId)
    .all();
  const history = await groupHistory(db, group.id);
  const nameOf = Object.fromEntries(members.map((m) => [m.id, m.displayName]));

  // Tally the current picks
  const tally = new Map();
  for (const p of picks) {
    if (!tally.has(p.place_id))
      tally.set(p.place_id, { placeId: p.place_id, name: p.place_name, info: parseInfo(p.place_info), voters: [] });
    tally.get(p.place_id).voters.push({ id: p.user_id, name: nameOf[p.user_id] || "Someone" });
  }
  const pickers = new Set(picks.map((p) => p.user_id));
  const histById = new Map(history.map((h) => [h.placeId, h]));

  const ranked = [...tally.values()].map((t) => {
    const h = histById.get(t.placeId);
    const votes = t.voters.length;
    const reasons = [];
    if (pickers.size > 1 && votes === pickers.size) reasons.push("Everyone picked this");
    else reasons.push(`${votes} of ${pickers.size} picked this`);
    if (h?.wins) reasons.push(`Group went here ${h.wins} time${h.wins > 1 ? "s" : ""} before`);
    else if (h?.picks) reasons.push(`Picked ${h.picks} time${h.picks > 1 ? "s" : ""} in past sessions`);
    return { ...t, votes, score: votes * 10 + (h ? h.score : 0), reasons, unanimous: pickers.size > 1 && votes === pickers.size };
  });
  ranked.sort((a, b) => b.score - a.score || b.votes - a.votes);

  // Suggestions: places the group liked before that nobody has picked yet
  const suggestions = history
    .filter((h) => !tally.has(h.placeId))
    .slice(0, 4)
    .map((h) => {
      const fans = Object.entries(h.byUser)
        .sort((a, b) => b[1] - a[1])
        .map(([id]) => nameOf[id])
        .filter(Boolean);
      const reason = h.wins
        ? `You've gone here ${h.wins} time${h.wins > 1 ? "s" : ""}`
        : fans.length
        ? `${fans.slice(0, 2).join(" & ")} usually pick this`
        : "Picked before";
      return { placeId: h.placeId, name: h.name, info: h.info, reason };
    });

  return json({
    session: sessionSummary(session),
    group: { id: group.id, name: group.name },
    members: members.map((m) => ({ ...m, picked: pickers.has(m.id) })),
    myPicks: picks.filter((p) => p.user_id === user.id).map((p) => ({ placeId: p.place_id, name: p.place_name, info: parseInfo(p.place_info) })),
    ranked,
    suggestions,
    me: publicUser(user),
  });
}

async function addPick(req, db, user, sessionId) {
  const { session } = await requireSession(db, user.id, sessionId);
  if (session.status !== "open") throw new HttpError(409, "This session is already decided.");
  const { placeId, name, info } = await body(req);
  const id = String(placeId || "").slice(0, 64);
  const placeName = String(name || "").trim().slice(0, 100);
  if (!id || !placeName) throw new HttpError(400, "Missing place.");
  const count = await db
    .prepare("SELECT COUNT(*) AS n FROM picks WHERE session_id = ? AND user_id = ?")
    .bind(sessionId, user.id)
    .first();
  if (count.n >= MAX_PICKS_PER_PERSON) throw new HttpError(400, `You can pick up to ${MAX_PICKS_PER_PERSON} places.`);
  let infoStr = null;
  if (info && typeof info === "object") {
    infoStr = JSON.stringify(info);
    if (infoStr.length > 1500) infoStr = null;
  }
  await db
    .prepare(
      "INSERT OR REPLACE INTO picks (session_id, user_id, place_id, place_name, place_info, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .bind(sessionId, user.id, id, placeName, infoStr, now())
    .run();
  return json({ ok: true });
}

async function removePick(db, user, sessionId, placeId) {
  const { session } = await requireSession(db, user.id, sessionId);
  if (session.status !== "open") throw new HttpError(409, "This session is already decided.");
  await db
    .prepare("DELETE FROM picks WHERE session_id = ? AND user_id = ? AND place_id = ?")
    .bind(sessionId, user.id, placeId)
    .run();
  return json({ ok: true });
}

async function closeSession(req, db, user, sessionId) {
  const { session } = await requireSession(db, user.id, sessionId);
  if (session.status !== "open") throw new HttpError(409, "Already decided.");
  const { placeId, name } = await body(req);
  await db
    .prepare("UPDATE food_sessions SET status = 'closed', final_place_id = ?, final_place_name = ?, closed_at = ? WHERE id = ?")
    .bind(placeId ? String(placeId).slice(0, 64) : null, name ? String(name).slice(0, 100) : null, now(), sessionId)
    .run();
  return json({ ok: true });
}

async function reopenSession(db, user, sessionId) {
  const { session } = await requireSession(db, user.id, sessionId);
  const open = await db
    .prepare("SELECT id FROM food_sessions WHERE group_id = ? AND status = 'open'")
    .bind(session.group_id)
    .first();
  if (open) throw new HttpError(409, "This group already has an open session.");
  await db
    .prepare("UPDATE food_sessions SET status = 'open', final_place_id = NULL, final_place_name = NULL, closed_at = NULL WHERE id = ?")
    .bind(sessionId)
    .run();
  return json({ ok: true });
}
