// Munchies API — runs on Cloudflare Workers with a D1 database.
// Everything under /api/* is handled here; all other paths are static files in /public.

const COOKIE = "munchies_token";
const TOKEN_DAYS = 60;
const MAX_PICKS_PER_PERSON = 15;
const LOGIN_WINDOW_MS = 15 * 60000;
const LOGIN_LIMIT_USER = 10;
const LOGIN_LIMIT_IP = 40;
const PLACE_ID_RE = /^[nwr]\d{1,15}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const REPORT_KINDS = ["closed", "hours", "price", "menu", "other"];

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
    if (/^\/(j|p|i)\/[^/]+\/?$/.test(url.pathname) && request.method === "GET") {
      try {
        return await shareRoute(request, env, url);
      } catch (err) {
        console.error(err);
        return Response.redirect(url.origin + "/#/", 302);
      }
    }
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
  const parts = url.pathname.replace(/^\/api\//, "").replace(/\/$/, "").split("/").map(safeDecode);
  const db = env.DB;
  const [a, b, c] = parts;

  // Public routes
  if (method === "GET" && a === "health") {
    const row = await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'").first();
    return json({ ok: true, database: row.n > 0 ? "connected" : "empty" });
  }
  if (a === "auth") {
    if (method === "POST" && b === "signup") return signup(req, db);
    if (method === "POST" && b === "login") return login(req, db);
    if (method === "POST" && b === "logout") return logout(req, db);
    if (method === "POST" && b === "reset") return resetPassword(req, db);
  }
  if (method === "GET" && a === "nearby" && !b) return nearbyGet(url, db);
  if (method === "POST" && a === "nearby" && !b) return nearbyPut(req, db, url);
  if (method === "POST" && a === "diag" && !b) return saveDiag(req, db);
  if (a === "colleges" && !b && method === "GET") return listColleges(db);
  if (a === "colleges" && b && c === "places" && !parts[3] && method === "GET") return collegePlaces(db, str(b, 40));
  const user = await currentUser(req, db);
  if (method === "GET" && a === "me") return json({ user: user ? publicUser(user, true) : null });
  if (a === "places" && b === "summary" && method === "POST") return placesSummary(req, db);
  if (a === "feedback" && !b && method === "POST") return sendFeedback(req, db, user);
  if (a === "invites" && b && method === "GET") {
    const inv = await inviteInfo(db, b);
    if (!inv) throw new HttpError(404, "That invite link isn't valid anymore.");
    return json({ invite: { code: inv.code, by: inv.by_name } });
  }
  if (a === "places" && b && !c && method === "GET") return getPlace(db, user, placeId(b));

  // Everything below needs an account
  if (!user) throw new HttpError(401, "Log in first.");

  if (a === "invite" && !b && (method === "GET" || method === "POST")) return myInvite(db, user);
  if (a === "account") {
    if (b === "goals" && method === "PUT") return saveGoals(req, db, user);
    if (b === "college" && method === "PUT") return setCollege(req, db, user);
    if (b === "password" && method === "POST") return changePassword(req, db, user);
    if (b === "recovery" && method === "POST") return newRecoveryCode(req, db, user);
  }

  if (a === "colleges" && b && c === "places" && method === "POST") return addCollegePlace(req, db, user, str(b, 40));
  if (a === "colleges" && b && c === "places" && parts[3] && method === "DELETE") return removeCollegePlace(db, user, str(b, 40), toId(parts[3]));

  if (a === "favorites") {
    if (!b && method === "GET") return listFavorites(db, user);
    if (b && method === "PUT") return saveFavorite(req, db, user, placeId(b));
    if (b && method === "DELETE") return removeFavorite(db, user, placeId(b));
  }

  if (a === "admin") {
    requireAdmin(user);
    return adminAction(req, db, user, method, parts, url);
  }

  if (a === "places" && b) {
    if (c === "hours" && method === "POST") return addHours(req, db, user, placeId(b));
    if (c === "votes" && method === "POST") return vote(req, db, user, placeId(b));
    if (c === "items" && method === "POST") return addMenuItem(req, db, user, placeId(b));
    if (c === "reports" && method === "POST") return addReport(req, db, user, placeId(b));
  }
  if (a === "items" && b && method === "DELETE") return deleteMenuItem(db, user, toId(b));

  if (a === "log") {
    if (!b && method === "GET") return getLog(db, user, url);
    if (b === "range" && method === "GET") return getLogRange(db, user, url);
    if (!b && method === "POST") return addLog(req, db, user);
    if (b && method === "DELETE") return deleteLog(db, user, toId(b));
  }

  if (a === "groups") {
    if (!b && method === "GET") return listGroups(db, user);
    if (!b && method === "POST") return createGroup(req, db, user);
    if (b === "join" && method === "POST") return joinGroup(req, db, user);
    const groupId = toId(b);
    if (!c && method === "GET") return getGroup(db, user, groupId);
    if (c === "leave" && method === "POST") return leaveGroup(db, user, groupId);
    if (c === "kick" && method === "POST") return kickMember(req, db, user, groupId);
    if (c === "new-code" && method === "POST") return newInviteCode(db, user, groupId);
    if (c === "sessions" && method === "POST") return startSession(req, db, user, groupId);
    if (c === "taste" && method === "GET") return groupTaste(db, user, groupId);
  }

  if (a === "sessions" && b) {
    const sessionId = toId(b);
    if (!c && method === "GET") return getSession(db, user, sessionId);
    if (c === "picks" && parts.length === 3 && method === "POST") return addPick(req, db, user, sessionId);
    if (c === "picks" && parts.length === 4 && method === "DELETE") return removePick(db, user, sessionId, parts[3]);
    if (c === "close" && method === "POST") return closeSession(req, db, user, sessionId);
    if (c === "reopen" && method === "POST") return reopenSession(db, user, sessionId);
    if (c === "veto" && method === "POST") return setVeto(req, db, user, sessionId);
    if (c === "veto" && method === "DELETE") return clearVeto(db, user, sessionId);
    if (c === "driver" && method === "POST") return setDriver(req, db, user, sessionId);
    if (c === "spin" && method === "POST") return spin(db, user, sessionId);
    if (c === "rate" && method === "POST") return rate(req, db, user, sessionId);
    if (c === "join" && method === "POST") return joinSession(db, user, sessionId);
    if (c === "propose" && method === "POST") return propose(req, db, user, sessionId);
    if (c === "proposal" && method === "POST") return voteProposal(req, db, user, sessionId);
  }

  throw new HttpError(404, "Not found.");
}

function safeDecode(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function toId(v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, "Not found.");
  return n;
}

function placeId(v) {
  const s = String(v || "");
  if (!PLACE_ID_RE.test(s)) throw new HttpError(400, "Unknown place.");
  return s;
}

async function body(req) {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Bad request.");
  }
}

const str = (v, max) => String(v ?? "").trim().slice(0, max);

function num(v, { min = 0, max, label, optional = false, int = false }) {
  if ((v === null || v === undefined || v === "") && optional) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(400, `${label} must be a number from ${min} to ${max}.`);
  return int ? Math.round(n) : Math.round(n * 10) / 10;
}

function parseJson(s) {
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

function infoString(info) {
  if (!info || typeof info !== "object") return null;
  const s = JSON.stringify(info);
  return s.length > 1500 ? null : s;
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

async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return b64(new Uint8Array(digest));
}

function sameString(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function randomToken(bytes = 32) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function randomCode(len) {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return [...bytes].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
}

const normalizeRecovery = (code) => String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

async function makeRecoveryCode() {
  const raw = randomCode(12);
  return { code: raw.match(/.{4}/g).join("-"), hash: await sha256("recovery:" + raw) };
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
    .prepare("SELECT u.* FROM auth_tokens t JOIN users u ON u.id = t.user_id WHERE t.token = ? AND t.expires_at > ?")
    .bind(token, now())
    .first();
}

const publicUser = (u, withGoals = false) => ({
  id: u.id,
  username: u.username,
  displayName: u.display_name,
  ...(withGoals
    ? { goals: parseJson(u.goals), hasRecovery: Boolean(u.recovery_hash), isAdmin: Boolean(u.is_admin), college: u.college || null }
    : {}),
});

// Login rate limiting: too many failed tries for a username or from one network locks it for 15 minutes.
function attemptKeys(req, username) {
  const ip = req.headers.get("cf-connecting-ip") || "unknown";
  return [
    { key: "u:" + String(username || "").toLowerCase(), limit: LOGIN_LIMIT_USER },
    { key: "ip:" + ip, limit: LOGIN_LIMIT_IP },
  ];
}

async function checkAttempts(db, keys) {
  for (const { key, limit } of keys) {
    const row = await db.prepare("SELECT * FROM login_attempts WHERE key = ?").bind(key).first();
    if (row && now() - row.window_start < LOGIN_WINDOW_MS && row.count >= limit) {
      const mins = Math.ceil((row.window_start + LOGIN_WINDOW_MS - now()) / 60000);
      throw new HttpError(429, `Too many tries. Wait ${mins} minute${mins === 1 ? "" : "s"} and try again.`);
    }
  }
}

async function recordFailure(db, keys) {
  const t = now();
  for (const { key } of keys) {
    await db
      .prepare(
        `INSERT INTO login_attempts (key, count, window_start) VALUES (?1, 1, ?2)
         ON CONFLICT(key) DO UPDATE SET
           count = CASE WHEN ?2 - window_start > ?3 THEN 1 ELSE count + 1 END,
           window_start = CASE WHEN ?2 - window_start > ?3 THEN ?2 ELSE window_start END`
      )
      .bind(key, t, LOGIN_WINDOW_MS)
      .run();
  }
}

const clearAttempts = (db, keys) => db.prepare("DELETE FROM login_attempts WHERE key = ?").bind(keys[0].key).run();

function checkPassword(password) {
  if (typeof password !== "string" || password.length < 8) throw new HttpError(400, "Password must be at least 8 characters.");
  if (password.length > 200) throw new HttpError(400, "That password is too long.");
}

async function signup(req, db) {
  const { username, password, displayName, inviteCode, college } = await body(req);
  const name = str(username, 40);
  if (!/^[a-zA-Z0-9_.]{3,20}$/.test(name))
    throw new HttpError(400, "Username must be 3–20 letters, numbers, dots or underscores.");
  checkPassword(password);
  const display = str(displayName || name, 30) || name;

  const existing = await db.prepare("SELECT id FROM users WHERE username = ?").bind(name).first();
  if (existing) throw new HttpError(409, "That username is taken.");

  const { hash, salt } = await hashPassword(password);
  const recovery = await makeRecoveryCode();
  const res = await db
    .prepare("INSERT INTO users (username, display_name, pass_hash, salt, created_at, recovery_hash) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(name, display, hash, salt, now(), recovery.hash)
    .run();
  const id = res.meta.last_row_id;
  let collegeKey = null;
  if (college) {
    const c = await db.prepare("SELECT key FROM colleges WHERE key = ?").bind(str(college, 40)).first();
    if (c) {
      await db.prepare("UPDATE users SET college = ? WHERE id = ?").bind(c.key, id).run();
      collegeKey = c.key;
    }
  }
  if (inviteCode) {
    const inv = await inviteInfo(db, inviteCode);
    if (inv) await db.prepare("UPDATE users SET invite_code = ? WHERE id = ?").bind(inv.code, id).run();
  }
  const cookie = await issueToken(db, id);
  return json(
    { user: { id, username: name, displayName: display, goals: null, hasRecovery: true, isAdmin: false, college: collegeKey }, recoveryCode: recovery.code },
    201,
    { "set-cookie": cookie }
  );
}

async function login(req, db) {
  const { username, password } = await body(req);
  const keys = attemptKeys(req, username);
  await checkAttempts(db, keys);
  const user = await db.prepare("SELECT * FROM users WHERE username = ?").bind(str(username, 40)).first();
  const ok = user && typeof password === "string" && sameString((await hashPassword(password, user.salt)).hash, user.pass_hash);
  if (!ok) {
    await recordFailure(db, keys);
    throw new HttpError(401, "Wrong username or password.");
  }
  await clearAttempts(db, keys);
  await db.prepare("DELETE FROM auth_tokens WHERE expires_at < ?").bind(now()).run();
  const cookie = await issueToken(db, user.id);
  return json({ user: publicUser(user, true) }, 200, { "set-cookie": cookie });
}

async function logout(req, db) {
  const token = readCookie(req, COOKIE);
  if (token) await db.prepare("DELETE FROM auth_tokens WHERE token = ?").bind(token).run();
  return json({ ok: true }, 200, { "set-cookie": tokenCookie("", 0) });
}

// Forgot password: username + recovery code (shown once at signup) sets a new password.
async function resetPassword(req, db) {
  const { username, recoveryCode, newPassword } = await body(req);
  const keys = attemptKeys(req, username);
  await checkAttempts(db, keys);
  checkPassword(newPassword);
  const user = await db.prepare("SELECT * FROM users WHERE username = ?").bind(str(username, 40)).first();
  const given = await sha256("recovery:" + normalizeRecovery(recoveryCode));
  if (!user || !user.recovery_hash || !sameString(given, user.recovery_hash)) {
    await recordFailure(db, keys);
    throw new HttpError(401, "That username and recovery code don't match.");
  }
  await clearAttempts(db, keys);
  const { hash, salt } = await hashPassword(newPassword);
  const recovery = await makeRecoveryCode(); // codes are single-use
  await db.batch([
    db.prepare("UPDATE users SET pass_hash = ?, salt = ?, recovery_hash = ? WHERE id = ?").bind(hash, salt, recovery.hash, user.id),
    db.prepare("DELETE FROM auth_tokens WHERE user_id = ?").bind(user.id),
  ]);
  const cookie = await issueToken(db, user.id);
  return json({ user: publicUser({ ...user, recovery_hash: recovery.hash }, true), recoveryCode: recovery.code }, 200, {
    "set-cookie": cookie,
  });
}

async function verifyCurrentPassword(user, password) {
  if (typeof password !== "string" || !sameString((await hashPassword(password, user.salt)).hash, user.pass_hash))
    throw new HttpError(401, "Your current password is wrong.");
}

async function changePassword(req, db, user) {
  const { currentPassword, newPassword } = await body(req);
  await verifyCurrentPassword(user, currentPassword);
  checkPassword(newPassword);
  const { hash, salt } = await hashPassword(newPassword);
  await db.prepare("UPDATE users SET pass_hash = ?, salt = ? WHERE id = ?").bind(hash, salt, user.id).run();
  return json({ ok: true });
}

async function newRecoveryCode(req, db, user) {
  const { currentPassword } = await body(req);
  await verifyCurrentPassword(user, currentPassword);
  const recovery = await makeRecoveryCode();
  await db.prepare("UPDATE users SET recovery_hash = ? WHERE id = ?").bind(recovery.hash, user.id).run();
  return json({ recoveryCode: recovery.code });
}

async function saveGoals(req, db, user) {
  const g = await body(req);
  const goals = {
    protein: num(g.protein, { min: 0, max: 300, label: "Protein goal", optional: true, int: true }),
    cal: num(g.cal, { min: 0, max: 5000, label: "Calorie limit", optional: true, int: true }),
    price: num(g.price, { min: 0, max: 200, label: "Price limit", optional: true }),
    dailyCal: num(g.dailyCal, { min: 0, max: 10000, label: "Daily calories", optional: true, int: true }),
    dailyProtein: num(g.dailyProtein, { min: 0, max: 500, label: "Daily protein", optional: true, int: true }),
  };
  await db.prepare("UPDATE users SET goals = ? WHERE id = ?").bind(JSON.stringify(goals), user.id).run();
  return json({ goals });
}

// ---------- favorites ----------

async function listFavorites(db, user) {
  const { results } = await db
    .prepare("SELECT * FROM favorites WHERE user_id = ? ORDER BY created_at DESC")
    .bind(user.id)
    .all();
  return json({
    favorites: results.map((f) => ({ placeId: f.place_id, name: f.place_name, info: parseJson(f.info), usual: f.usual })),
  });
}

async function saveFavorite(req, db, user, pid) {
  const { name, info, usual } = await body(req);
  const placeName = str(name, 100);
  if (!placeName) throw new HttpError(400, "Missing place name.");
  const count = await db.prepare("SELECT COUNT(*) AS n FROM favorites WHERE user_id = ?").bind(user.id).first();
  if (count.n >= 200) throw new HttpError(400, "You have too many favorites. Remove some first.");
  await db
    .prepare(
      `INSERT INTO favorites (user_id, place_id, place_name, info, usual, created_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, place_id) DO UPDATE SET place_name = excluded.place_name,
         info = COALESCE(excluded.info, favorites.info), usual = excluded.usual`
    )
    .bind(user.id, pid, placeName, infoString(info), str(usual, 300) || null, now())
    .run();
  return json({ ok: true });
}

async function removeFavorite(db, user, pid) {
  await db.prepare("DELETE FROM favorites WHERE user_id = ? AND place_id = ?").bind(user.id, pid).run();
  return json({ ok: true });
}

// ---------- community menus + reports ----------

const itemOut = (r, userId) => ({
  id: r.id,
  name: r.name,
  cat: r.cat || "Added by the community",
  cal: r.cal,
  p: r.p,
  c: r.c,
  f: r.f,
  price: r.price,
  community: true,
  mine: userId != null && r.added_by === userId,
});

async function reportSummary(db, pid) {
  const { results } = await db
    .prepare(
      `SELECT kind, COUNT(*) AS n, MAX(created_at) AS last FROM reports
       WHERE place_id = ? AND created_at > ? GROUP BY kind`
    )
    .bind(pid, now() - 90 * 86400000)
    .all();
  return Object.fromEntries(results.map((r) => [r.kind, { count: r.n, last: r.last }]));
}

async function getPlace(db, user, pid) {
  const { results } = await db
    .prepare("SELECT * FROM menu_items WHERE place_id = ? ORDER BY p DESC LIMIT 100")
    .bind(pid)
    .all();
  const reports = await reportSummary(db, pid);
  let favorite = null;
  if (user) {
    const f = await db.prepare("SELECT * FROM favorites WHERE user_id = ? AND place_id = ?").bind(user.id, pid).first();
    if (f) favorite = { usual: f.usual };
  }
  const h = await communityHours(db, pid);
  const hours = h ? { hours: h.hours, by: h.display_name, at: h.created_at, mine: user?.id === h.user_id } : null;
  return json({ items: results.map((r) => itemOut(r, user?.id)), reports, favorite, hours, votes: await placeVotes(db, pid, user?.id) });
}

// Community items + "closed" reports for a batch of places (used by the results list).
async function placesSummary(req, db) {
  const { ids } = await body(req);
  const list = (Array.isArray(ids) ? ids : []).filter((x) => PLACE_ID_RE.test(String(x))).slice(0, 400);
  const out = {};
  for (let i = 0; i < list.length; i += 90) {
    const chunk = list.slice(i, i + 90);
    const marks = chunk.map(() => "?").join(",");
    const { results: items } = await db
      .prepare(`SELECT * FROM menu_items WHERE place_id IN (${marks}) ORDER BY p DESC`)
      .bind(...chunk)
      .all();
    for (const r of items) {
      out[r.place_id] ||= { items: [], closedReports: 0 };
      if (out[r.place_id].items.length < 40) out[r.place_id].items.push(itemOut(r, null));
    }
    const { results: reps } = await db
      .prepare(
        `SELECT place_id, COUNT(*) AS n FROM reports WHERE kind = 'closed' AND created_at > ? AND place_id IN (${marks}) GROUP BY place_id`
      )
      .bind(now() - 90 * 86400000, ...chunk)
      .all();
    for (const r of reps) {
      out[r.place_id] ||= { items: [], closedReports: 0 };
      out[r.place_id].closedReports = r.n;
    }
    const { results: hrs } = await db
      .prepare(`SELECT place_id, hours FROM place_hours WHERE place_id IN (${marks}) ORDER BY created_at DESC`)
      .bind(...chunk)
      .all();
    for (const r of hrs) {
      out[r.place_id] ||= { items: [], closedReports: 0 };
      out[r.place_id].hours ??= r.hours; // newest first
    }
  }
  return json({ places: out });
}

async function addMenuItem(req, db, user, pid) {
  const b = await body(req);
  const name = str(b.name, 80);
  const placeName = str(b.placeName, 100);
  if (!name) throw new HttpError(400, "Give the item a name.");
  if (!placeName) throw new HttpError(400, "Missing place name.");
  const item = {
    cal: num(b.cal, { max: 5000, label: "Calories", int: true }),
    p: num(b.p, { max: 500, label: "Protein" }),
    c: num(b.c, { max: 500, label: "Carbs" }),
    f: num(b.f, { max: 500, label: "Fat" }),
    price: num(b.price, { max: 200, label: "Price", optional: true }),
  };
  const count = await db.prepare("SELECT COUNT(*) AS n FROM menu_items WHERE place_id = ?").bind(pid).first();
  if (count.n >= 100) throw new HttpError(400, "This place already has 100 items.");
  const mine = await db
    .prepare("SELECT COUNT(*) AS n FROM menu_items WHERE added_by = ? AND created_at > ?")
    .bind(user.id, now() - 86400000)
    .first();
  if (mine.n >= 60) throw new HttpError(429, "You've added a lot of items today. Try again tomorrow.");
  const res = await db
    .prepare(
      "INSERT INTO menu_items (place_id, place_name, name, cat, cal, p, c, f, price, added_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .bind(pid, placeName, name, str(b.cat, 40) || null, item.cal, item.p, item.c, item.f, item.price, user.id, now())
    .run();
  return json({ id: res.meta.last_row_id }, 201);
}

async function deleteMenuItem(db, user, id) {
  const row = await db.prepare("SELECT added_by FROM menu_items WHERE id = ?").bind(id).first();
  if (!row) throw new HttpError(404, "Item not found.");
  if (row.added_by !== user.id) throw new HttpError(403, "You can only remove items you added.");
  await db.prepare("DELETE FROM menu_items WHERE id = ?").bind(id).run();
  return json({ ok: true });
}

async function addReport(req, db, user, pid) {
  const { kind, note, placeName } = await body(req);
  if (!REPORT_KINDS.includes(kind)) throw new HttpError(400, "Pick what's wrong.");
  const recent = await db
    .prepare("SELECT 1 FROM reports WHERE user_id = ? AND place_id = ? AND kind = ? AND created_at > ?")
    .bind(user.id, pid, kind, now() - 86400000)
    .first();
  if (recent) return json({ ok: true, duplicate: true });
  await db
    .prepare("INSERT INTO reports (place_id, place_name, kind, note, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(pid, str(placeName, 100) || "Unknown", kind, str(note, 300) || null, user.id, now())
    .run();
  return json({ ok: true }, 201);
}

// ---------- food log ----------

function dayParam(v) {
  const d = String(v || "");
  if (!DAY_RE.test(d)) throw new HttpError(400, "Bad date.");
  return d;
}

const logOut = (r) => ({ id: r.id, day: r.day, name: r.name, place: r.place_name, cal: r.cal, p: r.p, c: r.c, f: r.f, price: r.price, at: r.created_at });

async function getLog(db, user, url) {
  const day = dayParam(url.searchParams.get("day"));
  const { results } = await db
    .prepare("SELECT * FROM food_log WHERE user_id = ? AND day = ? ORDER BY created_at")
    .bind(user.id, day)
    .all();
  return json({ day, entries: results.map(logOut) });
}

async function getLogRange(db, user, url) {
  const from = dayParam(url.searchParams.get("from"));
  const to = dayParam(url.searchParams.get("to"));
  const { results } = await db
    .prepare(
      `SELECT day, SUM(cal) AS cal, SUM(p) AS p, SUM(c) AS c, SUM(f) AS f, SUM(price) AS price, COUNT(*) AS n
       FROM food_log WHERE user_id = ? AND day BETWEEN ? AND ? GROUP BY day ORDER BY day`
    )
    .bind(user.id, from, to)
    .all();
  return json({ days: results });
}

async function addLog(req, db, user) {
  const { day, items } = await body(req);
  const d = dayParam(day);
  if (!Array.isArray(items) || !items.length || items.length > 30) throw new HttpError(400, "Nothing to log.");
  const stmts = items.map((it) => {
    const name = str(it.name, 80);
    if (!name) throw new HttpError(400, "Every item needs a name.");
    return db
      .prepare(
        "INSERT INTO food_log (user_id, day, name, place_name, cal, p, c, f, price, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(
        user.id,
        d,
        name,
        str(it.place, 100) || null,
        num(it.cal, { max: 10000, label: "Calories", int: true }),
        num(it.p, { max: 1000, label: "Protein" }),
        num(it.c, { max: 1000, label: "Carbs" }),
        num(it.f, { max: 1000, label: "Fat" }),
        num(it.price, { max: 500, label: "Price", optional: true }),
        now()
      );
  });
  await db.batch(stmts);
  return json({ ok: true }, 201);
}

async function deleteLog(db, user, id) {
  await db.prepare("DELETE FROM food_log WHERE id = ? AND user_id = ?").bind(id, user.id).run();
  return json({ ok: true });
}

// ---------- groups ----------

async function requireMember(db, userId, groupId) {
  const group = await db
    .prepare("SELECT g.* FROM groups g JOIN group_members m ON m.group_id = g.id WHERE g.id = ? AND m.user_id = ?")
    .bind(groupId, userId)
    .first();
  if (!group) throw new HttpError(404, "Group not found, or you're not in it.");
  return group;
}

async function uniqueInviteCode(db) {
  for (let i = 0; i < 8; i++) {
    const code = randomCode(6);
    const taken = await db.prepare("SELECT 1 FROM groups WHERE invite_code = ?").bind(code).first();
    if (!taken) return code;
  }
  throw new HttpError(500, "Couldn't make an invite code. Try again.");
}

async function listGroups(db, user) {
  const { results } = await db
    .prepare(
      `SELECT g.id, g.name, g.invite_code,
         (SELECT COUNT(*) FROM group_members WHERE group_id = g.id) AS member_count,
         s.id AS open_session_id, s.created_at AS open_created_at, s.created_by AS open_created_by,
         s.title AS open_title, u.display_name AS open_created_by_name
       FROM groups g
       JOIN group_members m ON m.group_id = g.id
       LEFT JOIN food_sessions s ON s.id = (SELECT id FROM food_sessions WHERE group_id = g.id AND status = 'open' ORDER BY id DESC LIMIT 1)
       LEFT JOIN users u ON u.id = s.created_by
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
      openSession: g.open_session_id
        ? { id: g.open_session_id, title: g.open_title, createdAt: g.open_created_at, createdBy: g.open_created_by, createdByName: g.open_created_by_name }
        : null,
    })),
  });
}

async function createGroup(req, db, user) {
  const { name } = await body(req);
  const clean = str(name, 40);
  if (!clean) throw new HttpError(400, "Give your group a name.");
  const code = await uniqueInviteCode(db);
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
  const group = await db.prepare("SELECT * FROM groups WHERE invite_code = ?").bind(str(code, 12).toUpperCase()).first();
  if (!group) throw new HttpError(404, "No group with that code.");
  await db
    .prepare("INSERT OR IGNORE INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)")
    .bind(group.id, user.id, now())
    .run();
  return json({ group: { id: group.id, name: group.name } });
}

async function leaveGroup(db, user, groupId) {
  const group = await requireMember(db, user.id, groupId);
  await db.prepare("DELETE FROM group_members WHERE group_id = ? AND user_id = ?").bind(groupId, user.id).run();
  const next = await db
    .prepare("SELECT user_id FROM group_members WHERE group_id = ? ORDER BY joined_at LIMIT 1")
    .bind(groupId)
    .first();
  if (!next) await db.prepare("DELETE FROM groups WHERE id = ?").bind(groupId).run();
  else if (group.owner_id === user.id)
    await db.prepare("UPDATE groups SET owner_id = ? WHERE id = ?").bind(next.user_id, groupId).run();
  return json({ ok: true });
}

async function requireOwner(db, user, groupId) {
  const group = await requireMember(db, user.id, groupId);
  if (group.owner_id !== user.id) throw new HttpError(403, "Only the group's creator can do that.");
  return group;
}

async function kickMember(req, db, user, groupId) {
  await requireOwner(db, user, groupId);
  const { userId } = await body(req);
  const target = toId(userId);
  if (target === user.id) throw new HttpError(400, "Use Leave group to remove yourself.");
  await db.prepare("DELETE FROM group_members WHERE group_id = ? AND user_id = ?").bind(groupId, target).run();
  return json({ ok: true });
}

async function newInviteCode(db, user, groupId) {
  await requireOwner(db, user, groupId);
  const code = await uniqueInviteCode(db);
  await db.prepare("UPDATE groups SET invite_code = ? WHERE id = ?").bind(code, groupId).run();
  return json({ inviteCode: code });
}

async function groupMembers(db, groupId) {
  const { results } = await db
    .prepare(
      `SELECT u.id, u.username, u.display_name FROM group_members m JOIN users u ON u.id = m.user_id
       WHERE m.group_id = ? ORDER BY m.joined_at`
    )
    .bind(groupId)
    .all();
  return results.map((u) => publicUser(u));
}

// What this group has picked, chosen and rated in finished sessions.
async function groupHistory(db, groupId) {
  const [{ results: pickRows }, { results: finals }, { results: rated }] = await Promise.all([
    db
      .prepare(
        `SELECT p.place_id, p.place_name, p.place_info, p.user_id FROM picks p JOIN food_sessions s ON s.id = p.session_id
         WHERE s.group_id = ? AND s.status = 'closed'`
      )
      .bind(groupId)
      .all(),
    db
      .prepare(
        `SELECT final_place_id, final_place_name, COUNT(*) AS n FROM food_sessions
         WHERE group_id = ? AND status = 'closed' AND final_place_id IS NOT NULL GROUP BY final_place_id`
      )
      .bind(groupId)
      .all(),
    db
      .prepare(
        `SELECT r.place_id, SUM(CASE WHEN r.value > 0 THEN 1 ELSE 0 END) AS up, SUM(CASE WHEN r.value < 0 THEN 1 ELSE 0 END) AS down
         FROM ratings r JOIN food_sessions s ON s.id = r.session_id WHERE s.group_id = ? GROUP BY r.place_id`
      )
      .bind(groupId)
      .all(),
  ]);

  const places = new Map();
  const get = (id, name, info) => {
    if (!places.has(id)) places.set(id, { placeId: id, name, info: parseJson(info), picks: 0, wins: 0, up: 0, down: 0, byUser: {} });
    const p = places.get(id);
    if (!p.info && info) p.info = parseJson(info);
    return p;
  };
  for (const r of pickRows) {
    const p = get(r.place_id, r.place_name, r.place_info);
    p.picks++;
    p.byUser[r.user_id] = (p.byUser[r.user_id] || 0) + 1;
  }
  for (const f of finals) get(f.final_place_id, f.final_place_name, null).wins = f.n;
  for (const r of rated) {
    if (!places.has(r.place_id)) continue;
    Object.assign(places.get(r.place_id), { up: r.up, down: r.down });
  }
  const list = [...places.values()].map((p) => ({ ...p, score: p.picks + p.wins * 3 + p.up * 2 - p.down * 3 }));
  list.sort((a, b) => b.score - a.score);
  return { list, pickRows };
}

// The group's "taste": a score for every place it has dealt with, learned from finished sessions.
// Winning a vote counts most, then thumbs-up ratings, then picks. Thumbs-down and vetoes count against.
// Recent sessions count more than old ones (a session from 3 months ago counts half).
const TASTE_HALF_LIFE_DAYS = 90;
const TASTE_WEIGHTS = { pick: 1, win: 4, up: 2, down: -6, veto: -2 };

async function groupTaste(db, user, groupId) {
  await requireMember(db, user.id, groupId);
  const closed = "SELECT id, closed_at, final_place_id, final_place_name FROM food_sessions WHERE group_id = ? AND status = 'closed'";
  const [{ results: sessions }, { results: pickRows }, { results: rated }, { results: vetoed }] = await Promise.all([
    db.prepare(closed + " ORDER BY closed_at DESC LIMIT 200").bind(groupId).all(),
    db
      .prepare(`SELECT p.session_id, p.place_id, p.place_name, p.place_info FROM picks p JOIN food_sessions s ON s.id = p.session_id WHERE s.group_id = ? AND s.status = 'closed'`)
      .bind(groupId)
      .all(),
    db
      .prepare(`SELECT r.session_id, r.place_id, r.value FROM ratings r JOIN food_sessions s ON s.id = r.session_id WHERE s.group_id = ? AND s.status = 'closed'`)
      .bind(groupId)
      .all(),
    db
      .prepare(`SELECT v.session_id, v.place_id, v.place_name FROM vetoes v JOIN food_sessions s ON s.id = v.session_id WHERE s.group_id = ? AND s.status = 'closed'`)
      .bind(groupId)
      .all(),
  ]);
  const when = new Map(sessions.map((x) => [x.id, x.closed_at || now()]));
  const weight = (sessionId) => {
    const at = when.get(sessionId);
    if (at == null) return 0;
    return Math.pow(0.5, (now() - at) / 86400000 / TASTE_HALF_LIFE_DAYS);
  };
  const places = new Map();
  const cats = {};
  const get = (id, name) => {
    if (!places.has(id)) places.set(id, { placeId: id, name, cats: [], score: 0, picks: 0, wins: 0, up: 0, down: 0, vetoes: 0, lastAt: 0 });
    const p = places.get(id);
    if (!p.name && name) p.name = name;
    return p;
  };
  const add = (p, kind, sessionId) => {
    const w = weight(sessionId) * TASTE_WEIGHTS[kind];
    p.score += w;
    p.lastAt = Math.max(p.lastAt, when.get(sessionId) || 0);
    for (const c of p.cats) cats[c] = (cats[c] || 0) + w;
  };
  for (const r of pickRows) {
    const p = get(r.place_id, r.place_name);
    if (!p.cats.length) p.cats = (parseJson(r.place_info)?.cats || []).slice(0, 4);
  }
  for (const r of pickRows) {
    const p = get(r.place_id, r.place_name);
    p.picks++;
    add(p, "pick", r.session_id);
  }
  for (const x of sessions) {
    if (!x.final_place_id) continue;
    const p = get(x.final_place_id, x.final_place_name);
    p.wins++;
    add(p, "win", x.id);
  }
  for (const r of rated) {
    const p = get(r.place_id, null);
    if (r.value > 0) {
      p.up++;
      add(p, "up", r.session_id);
    } else if (r.value < 0) {
      p.down++;
      add(p, "down", r.session_id);
    }
  }
  for (const r of vetoed) {
    const p = get(r.place_id, r.place_name);
    p.vetoes++;
    add(p, "veto", r.session_id);
  }
  const list = [...places.values()]
    .filter((p) => p.name)
    .map((p) => ({ ...p, score: Math.round(p.score * 100) / 100 }))
    .sort((a, b) => b.score - a.score);
  for (const k of Object.keys(cats)) cats[k] = Math.round(cats[k] * 100) / 100;
  return json({ sessions: sessions.length, places: list.slice(0, 300), cats });
}

function groupStats(members, history, sessionCounts) {
  const perMember = members.map((m) => {
    const counts = {};
    const cats = {};
    for (const r of history.pickRows) {
      if (r.user_id !== m.id) continue;
      counts[r.place_name] = (counts[r.place_name] || 0) + 1;
      for (const c of parseJson(r.place_info)?.cats || []) cats[c] = (cats[c] || 0) + 1;
    }
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    const topCat = Object.entries(cats).sort((a, b) => b[1] - a[1])[0];
    return { id: m.id, name: m.displayName, topPlace: top?.[0] || null, topCount: top?.[1] || 0, topCat: topCat?.[0] || null };
  });
  const mostVisited = [...history.list].filter((p) => p.wins).sort((a, b) => b.wins - a.wins).slice(0, 3);
  const bestRated = [...history.list].filter((p) => p.up > p.down).sort((a, b) => b.up - b.down - (a.up - a.down))[0] || null;
  return {
    sessions: sessionCounts.total,
    decided: sessionCounts.decided,
    mostVisited: mostVisited.map((p) => ({ placeId: p.placeId, name: p.name, wins: p.wins })),
    bestRated: bestRated ? { placeId: bestRated.placeId, name: bestRated.name, up: bestRated.up, down: bestRated.down } : null,
    members: perMember,
  };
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
  const counts = await db
    .prepare(
      "SELECT COUNT(*) AS total, SUM(CASE WHEN final_place_id IS NOT NULL THEN 1 ELSE 0 END) AS decided FROM food_sessions WHERE group_id = ? AND status = 'closed'"
    )
    .bind(groupId)
    .first();
  const history = await groupHistory(db, groupId);
  return json({
    group: { id: group.id, name: group.name, inviteCode: group.invite_code, ownerId: group.owner_id },
    members,
    openSession: openSession ? sessionSummary(openSession) : null,
    pastSessions: past.map((s) => ({ ...sessionSummary(s), pickers: s.pickers })),
    favorites: history.list
      .slice(0, 5)
      .map(({ placeId, name, info, picks, wins, up, down }) => ({ placeId, name, info, picks, wins, up, down })),
    stats: groupStats(members, history, { total: counts.total || 0, decided: counts.decided || 0 }),
  });
}

const sessionSummary = (s) => ({
  id: s.id,
  groupId: s.group_id,
  title: s.title,
  status: s.status,
  budget: s.budget,
  endsAt: s.ends_at,
  finalPlaceId: s.final_place_id,
  finalPlaceName: s.final_place_name,
  createdAt: s.created_at,
  closedAt: s.closed_at,
});

// ---------- swipe matches, "Decide for us", and the group wheel ----------
// "Everyone" = the people swiping in this session. When all of them (2 or more) swipe right on the same
// place, it's a match: it goes up for a vote (keep swiping / let's go / spin the wheel). "Decide for us"
// puts a place up for the same vote. Majority wins; if everyone has voted without one, the most votes win
// and a tie spins the wheel.

const CHOICES = ["accept", "continue", "wheel"];

async function addParticipant(db, sessionId, userId) {
  await db.prepare("INSERT OR IGNORE INTO session_participants (session_id, user_id, joined_at) VALUES (?, ?, ?)").bind(sessionId, userId, now()).run();
}

async function participantIds(db, sessionId) {
  const { results } = await db.prepare("SELECT user_id FROM session_participants WHERE session_id = ?").bind(sessionId).all();
  return results.map((r) => r.user_id);
}

async function joinSession(db, user, sessionId) {
  await requireOpen(db, user, sessionId);
  await addParticipant(db, sessionId, user.id);
  return json({ ok: true });
}

async function setProposal(db, sessionId, p) {
  // Only one proposal at a time: the update only happens if nothing is up for a vote.
  const at = now();
  const r = await db
    .prepare(
      `UPDATE food_sessions SET proposal_place_id = ?, proposal_place_name = ?, proposal_info = ?, proposal_source = ?, proposal_reason = ?, proposal_at = ?,
       spin_options = NULL WHERE id = ? AND status = 'open' AND proposal_place_id IS NULL`
    )
    .bind(p.placeId, p.name, p.info || null, p.source, p.reason || null, at, sessionId)
    .run();
  return r.meta?.changes > 0;
}

async function checkMatch(db, sessionId, pid) {
  const people = await participantIds(db, sessionId);
  if (people.length < 2) return false;
  const [pickers, dismissed, vetoed] = await Promise.all([
    db.prepare("SELECT user_id, place_name, place_info FROM picks WHERE session_id = ? AND place_id = ?").bind(sessionId, pid).all(),
    db.prepare("SELECT 1 FROM session_dismissed WHERE session_id = ? AND place_id = ?").bind(sessionId, pid).first(),
    db.prepare("SELECT 1 FROM vetoes WHERE session_id = ? AND place_id = ?").bind(sessionId, pid).first(),
  ]);
  if (dismissed || vetoed) return false;
  const who = new Set(pickers.results.map((r) => r.user_id));
  if (!people.every((id) => who.has(id))) return false;
  const row = pickers.results[0];
  return setProposal(db, sessionId, {
    placeId: pid,
    name: row.place_name,
    info: row.place_info,
    source: "match",
    reason: `All ${people.length} of you swiped right`,
  });
}

// Other places for the wheel, sent by the app (what's showing on that person's screen).
function altList(v) {
  if (!Array.isArray(v)) return null;
  const out = [];
  for (const a of v.slice(0, 8)) {
    try {
      out.push({ placeId: placeId(a.placeId), name: str(a.name, 100) || "Place" });
    } catch {}
  }
  return out.length ? JSON.stringify(out) : null;
}

async function saveAlts(db, session, alts) {
  if (alts) await db.prepare("UPDATE food_sessions SET spin_options = ? WHERE id = ? AND proposal_at = ?").bind(alts, session.id, session.proposal_at).run();
}

async function propose(req, db, user, sessionId) {
  await requireOpen(db, user, sessionId);
  await addParticipant(db, sessionId, user.id);
  const b = await body(req);
  const ok = await setProposal(db, sessionId, {
    placeId: placeId(b.placeId),
    name: str(b.name, 100) || "This place",
    info: infoString(b.info),
    source: "decide",
    reason: str(b.reason, 200) || null,
  });
  if (!ok) throw new HttpError(409, "Your group is already voting on a place.");
  const alts = altList(b.alts);
  if (alts) await db.prepare("UPDATE food_sessions SET spin_options = ? WHERE id = ?").bind(alts, sessionId).run();
  return json({ ok: true });
}

async function voteProposal(req, db, user, sessionId) {
  const { session } = await requireOpen(db, user, sessionId);
  if (!session.proposal_place_id) throw new HttpError(409, "That vote is already over.");
  const b = await body(req);
  const choice = String(b.choice || "");
  if (!CHOICES.includes(choice)) throw new HttpError(400, "Pick keep swiping, let's go, or spin the wheel.");
  await addParticipant(db, sessionId, user.id);
  const alts = altList(b.alts);
  if (alts && !session.spin_options) {
    await saveAlts(db, session, alts);
    session.spin_options = alts;
  }
  await db
    .prepare("INSERT OR REPLACE INTO proposal_votes (session_id, user_id, proposal_at, choice) VALUES (?, ?, ?, ?)")
    .bind(sessionId, user.id, session.proposal_at, choice)
    .run();
  const result = await settleProposal(db, session);
  return json({ ok: true, result });
}

async function proposalTally(db, session) {
  const [people, { results }] = await Promise.all([
    participantIds(db, session.id),
    db.prepare("SELECT user_id, choice FROM proposal_votes WHERE session_id = ? AND proposal_at = ?").bind(session.id, session.proposal_at).all(),
  ]);
  const total = Math.max(people.length, results.length, 1);
  const counts = { accept: 0, continue: 0, wheel: 0 };
  for (const r of results) counts[r.choice]++;
  return { counts, total, voted: results.length, needed: Math.floor(total / 2) + 1, votes: results };
}

async function settleProposal(db, session) {
  const t = await proposalTally(db, session);
  let winner = CHOICES.find((c) => t.counts[c] >= t.needed);
  if (!winner && t.voted >= t.total) {
    const max = Math.max(...Object.values(t.counts));
    const top = CHOICES.filter((c) => t.counts[c] === max);
    winner = top.length === 1 ? top[0] : "wheel";
  }
  if (!winner) return null;
  // Only settle once, even if two votes land at the same moment.
  const claim = await db
    .prepare("UPDATE food_sessions SET proposal_place_id = NULL WHERE id = ? AND proposal_at = ? AND proposal_place_id IS NOT NULL")
    .bind(session.id, session.proposal_at)
    .run();
  if (!(claim.meta?.changes > 0)) return null;
  const pid = session.proposal_place_id;
  const name = session.proposal_place_name;
  if (winner === "accept") {
    await db
      .prepare("UPDATE food_sessions SET status = 'closed', final_place_id = ?, final_place_name = ?, closed_at = ?, spin_options = NULL WHERE id = ?")
      .bind(pid, name, now(), session.id)
      .run();
    return { decision: "accept", name };
  }
  if (winner === "continue") {
    await db.batch([
      db.prepare("INSERT OR IGNORE INTO session_dismissed (session_id, place_id) VALUES (?, ?)").bind(session.id, pid),
      db.prepare("UPDATE food_sessions SET spin_options = NULL WHERE id = ?").bind(session.id),
    ]);
    return { decision: "continue" };
  }
  // Spin the wheel: this place plus the group's other top picks. Everyone's wheel starts at the same
  // moment a few seconds from now, so phones that check in a bit later still see it from the start.
  const { results: picks } = await db
    .prepare(
      `SELECT place_id, place_name, COUNT(*) AS n FROM picks WHERE session_id = ?
       AND place_id NOT IN (SELECT place_id FROM vetoes WHERE session_id = ?)
       AND place_id NOT IN (SELECT place_id FROM session_dismissed WHERE session_id = ?) GROUP BY place_id ORDER BY n DESC, MIN(created_at) LIMIT 8`
    )
    .bind(session.id, session.id, session.id)
    .all();
  // The proposed place, then the group's picks, then other places that were on someone's screen.
  const options = [{ placeId: pid, name }];
  const add = (placeId, name) => options.length < 6 && !options.some((o) => o.placeId === placeId) && options.push({ placeId, name });
  for (const p of picks) add(p.place_id, p.place_name);
  for (const a of parseJson(session.spin_options) || []) add(a.placeId, a.name);
  const win = options[crypto.getRandomValues(new Uint32Array(1))[0] % options.length];
  await db
    .prepare(
      `UPDATE food_sessions SET spin_place_id = ?, spin_place_name = ?, spin_at = ?, spin_options = ?,
       status = 'closed', final_place_id = ?, final_place_name = ?, closed_at = ? WHERE id = ?`
    )
    .bind(win.placeId, win.name, now() + 4000, JSON.stringify(options), win.placeId, win.name, now(), session.id)
    .run();
  return { decision: "wheel", name: win.name };
}

// ---------- food sessions ----------

async function startSession(req, db, user, groupId) {
  await requireMember(db, user.id, groupId);
  const b = await body(req).catch(() => ({}));
  const open = await db
    .prepare("SELECT * FROM food_sessions WHERE group_id = ? AND status = 'open' ORDER BY id DESC LIMIT 1")
    .bind(groupId)
    .first();
  if (open) return json({ session: sessionSummary(open), existing: true });
  const budget = b.budget ? num(b.budget, { min: 1, max: 3, label: "Budget", int: true }) : null;
  const minutes = b.minutes ? num(b.minutes, { min: 1, max: 240, label: "Timer", int: true }) : null;
  const res = await db
    .prepare(
      "INSERT INTO food_sessions (group_id, created_by, title, status, created_at, budget, ends_at) VALUES (?, ?, ?, 'open', ?, ?, ?)"
    )
    .bind(groupId, user.id, str(b.title, 60) || null, now(), budget, minutes ? now() + minutes * 60000 : null)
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

// Everything about a session: votes, vetoes, drivers, ranking and suggestions.
async function sessionState(db, session, group) {
  const members = await groupMembers(db, group.id);
  const [{ results: picks }, { results: vetoRows }, { results: drivers }, { results: ratingRows }] = await Promise.all([
    db.prepare("SELECT * FROM picks WHERE session_id = ? ORDER BY created_at").bind(session.id).all(),
    db.prepare("SELECT * FROM vetoes WHERE session_id = ?").bind(session.id).all(),
    db.prepare("SELECT * FROM session_drivers WHERE session_id = ?").bind(session.id).all(),
    db.prepare("SELECT * FROM ratings WHERE session_id = ?").bind(session.id).all(),
  ]);
  const history = await groupHistory(db, group.id);
  const nameOf = Object.fromEntries(members.map((m) => [m.id, m.displayName]));
  const vetoed = new Map();
  for (const v of vetoRows) vetoed.set(v.place_id, { placeId: v.place_id, name: v.place_name, by: nameOf[v.user_id] || "Someone", userId: v.user_id });

  const tally = new Map();
  for (const p of picks) {
    if (!tally.has(p.place_id)) tally.set(p.place_id, { placeId: p.place_id, name: p.place_name, info: parseJson(p.place_info), voters: [] });
    tally.get(p.place_id).voters.push({ id: p.user_id, name: nameOf[p.user_id] || "Someone" });
  }
  const pickers = new Set(picks.map((p) => p.user_id));
  const histById = new Map(history.list.map((h) => [h.placeId, h]));

  const ranked = [];
  for (const t of tally.values()) {
    if (vetoed.has(t.placeId)) continue;
    const h = histById.get(t.placeId);
    const votes = t.voters.length;
    const unanimous = pickers.size > 1 && votes === pickers.size;
    const overBudget = Boolean(session.budget && t.info?.price && t.info.price > session.budget);
    const reasons = [unanimous ? "Everyone picked this" : `${votes} of ${pickers.size} picked this`];
    if (h?.wins) reasons.push(`Group went here ${h.wins} time${h.wins > 1 ? "s" : ""} before`);
    else if (h?.picks) reasons.push(`Picked ${h.picks} time${h.picks > 1 ? "s" : ""} in past sessions`);
    if (h?.up) reasons.push(`👍 ${h.up}${h.down ? ` · 👎 ${h.down}` : ""} from past visits`);
    if (overBudget) reasons.push("Over the session budget");
    const isSpin = session.spin_place_id === t.placeId;
    if (isSpin) reasons.push("🎡 Won the tiebreaker");
    ranked.push({
      ...t,
      votes,
      unanimous,
      overBudget,
      reasons,
      score: votes * 10 + (h ? h.score : 0) + (isSpin ? 5 : 0) - (overBudget ? 6 : 0),
    });
  }
  const maxVotes = Math.max(0, ...ranked.map((r) => r.votes));
  // The tiebreaker winner goes first as long as it's still tied for the most votes.
  for (const r of ranked) if (r.placeId === session.spin_place_id && r.votes === maxVotes) r.score += 1000;
  ranked.sort((a, b) => b.score - a.score || b.votes - a.votes);

  const tied = maxVotes > 0 ? ranked.filter((r) => r.votes === maxVotes) : [];

  const suggestions = history.list
    .filter((h) => !tally.has(h.placeId) && !vetoed.has(h.placeId) && h.down <= h.up)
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

  return { members, picks, pickers, vetoed, drivers, ratingRows, ranked, tied, suggestions, nameOf };
}

async function getSession(db, user, sessionId) {
  let { session, group } = await requireSession(db, user.id, sessionId);
  let st = await sessionState(db, session, group);

  // Timer ran out: lock in the top choice automatically.
  if (session.status === "open" && session.ends_at && now() > session.ends_at) {
    const top = st.ranked[0];
    await db
      .prepare(
        "UPDATE food_sessions SET status = 'closed', final_place_id = ?, final_place_name = ?, closed_at = ? WHERE id = ? AND status = 'open'"
      )
      .bind(top?.placeId || null, top?.name || null, now(), session.id)
      .run();
    session = await db.prepare("SELECT * FROM food_sessions WHERE id = ?").bind(session.id).first();
    st = await sessionState(db, session, group);
  }

  const seats = st.drivers.reduce((s, d) => s + d.seats, 0);
  const myRating = st.ratingRows.find((r) => r.user_id === user.id);
  return json({
    session: sessionSummary(session),
    group: { id: group.id, name: group.name, inviteCode: group.invite_code },
    members: st.members.map((m) => ({ ...m, picked: st.pickers.has(m.id) })),
    myPicks: st.picks
      .filter((p) => p.user_id === user.id)
      .map((p) => ({ placeId: p.place_id, name: p.place_name, info: parseJson(p.place_info) })),
    ranked: st.ranked,
    tiedIds: st.tied.length > 1 ? st.tied.map((t) => t.placeId) : [],
    spin: session.spin_place_id
      ? { placeId: session.spin_place_id, name: session.spin_place_name, at: session.spin_at, options: parseJson(session.spin_options) }
      : null,
    proposal: await proposalView(db, session, user, st.nameOf),
    dismissed: (await db.prepare("SELECT place_id FROM session_dismissed WHERE session_id = ?").bind(session.id).all()).results.map((r) => r.place_id),
    participants: (await participantIds(db, session.id)).length,
    vetoes: [...st.vetoed.values()],
    myVeto: [...st.vetoed.values()].find((v) => v.userId === user.id) || null,
    drivers: st.drivers.map((d) => ({ id: d.user_id, name: st.nameOf[d.user_id] || "Someone", seats: d.seats })),
    seats,
    riders: st.members.length,
    ratings: {
      up: st.ratingRows.filter((r) => r.value > 0).length,
      down: st.ratingRows.filter((r) => r.value < 0).length,
      mine: myRating ? myRating.value : 0,
    },
    suggestions: st.suggestions,
    me: publicUser(user),
  });
}

async function proposalView(db, session, user, nameOf) {
  if (!session.proposal_place_id || session.status !== "open") return null;
  const t = await proposalTally(db, session);
  const mine = t.votes.find((v) => v.user_id === user.id);
  return {
    placeId: session.proposal_place_id,
    name: session.proposal_place_name,
    info: parseJson(session.proposal_info),
    source: session.proposal_source,
    reason: session.proposal_reason,
    at: session.proposal_at,
    counts: t.counts,
    total: t.total,
    needed: t.needed,
    mine: mine?.choice || null,
    voters: t.votes.map((v) => ({ name: nameOf[v.user_id] || "Someone", choice: v.choice })),
  };
}

async function requireOpen(db, user, sessionId) {
  const ctx = await requireSession(db, user.id, sessionId);
  if (ctx.session.status !== "open") throw new HttpError(409, "This session is already decided.");
  if (ctx.session.ends_at && now() > ctx.session.ends_at) throw new HttpError(409, "Time's up for this session.");
  return ctx;
}

async function addPick(req, db, user, sessionId) {
  await requireOpen(db, user, sessionId);
  const { placeId: pidRaw, name, info } = await body(req);
  const pid = placeId(pidRaw);
  const placeName = str(name, 100);
  if (!placeName) throw new HttpError(400, "Missing place.");
  const count = await db
    .prepare("SELECT COUNT(*) AS n FROM picks WHERE session_id = ? AND user_id = ?")
    .bind(sessionId, user.id)
    .first();
  if (count.n >= MAX_PICKS_PER_PERSON) throw new HttpError(400, `You can pick up to ${MAX_PICKS_PER_PERSON} places.`);
  await db
    .prepare(
      "INSERT OR REPLACE INTO picks (session_id, user_id, place_id, place_name, place_info, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .bind(sessionId, user.id, pid, placeName, infoString(info), now())
    .run();
  await addParticipant(db, sessionId, user.id);
  const match = await checkMatch(db, sessionId, pid);
  return json({ ok: true, match });
}

async function removePick(db, user, sessionId, pid) {
  await requireOpen(db, user, sessionId);
  await db.prepare("DELETE FROM picks WHERE session_id = ? AND user_id = ? AND place_id = ?").bind(sessionId, user.id, pid).run();
  return json({ ok: true });
}

async function closeSession(req, db, user, sessionId) {
  const { session } = await requireSession(db, user.id, sessionId);
  if (session.status !== "open") throw new HttpError(409, "Already decided.");
  const { placeId: pid, name } = await body(req);
  await db
    .prepare("UPDATE food_sessions SET status = 'closed', final_place_id = ?, final_place_name = ?, closed_at = ? WHERE id = ?")
    .bind(pid ? placeId(pid) : null, name ? str(name, 100) : null, now(), sessionId)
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
  await db.batch([
    db
      .prepare(
        "UPDATE food_sessions SET status = 'open', final_place_id = NULL, final_place_name = NULL, closed_at = NULL, ends_at = NULL WHERE id = ?"
      )
      .bind(sessionId),
    db.prepare("DELETE FROM ratings WHERE session_id = ?").bind(sessionId),
  ]);
  return json({ ok: true });
}

// One veto per person per session; vetoing again moves it.
async function setVeto(req, db, user, sessionId) {
  await requireOpen(db, user, sessionId);
  const { placeId: pidRaw, name } = await body(req);
  const pid = placeId(pidRaw);
  await db
    .prepare("INSERT OR REPLACE INTO vetoes (session_id, user_id, place_id, place_name, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(sessionId, user.id, pid, str(name, 100) || "A place", now())
    .run();
  return json({ ok: true });
}

async function clearVeto(db, user, sessionId) {
  await requireOpen(db, user, sessionId);
  await db.prepare("DELETE FROM vetoes WHERE session_id = ? AND user_id = ?").bind(sessionId, user.id).run();
  return json({ ok: true });
}

async function setDriver(req, db, user, sessionId) {
  await requireSession(db, user.id, sessionId);
  const { seats } = await body(req);
  const n = num(seats, { min: 0, max: 8, label: "Seats", int: true });
  if (!n) await db.prepare("DELETE FROM session_drivers WHERE session_id = ? AND user_id = ?").bind(sessionId, user.id).run();
  else
    await db
      .prepare("INSERT OR REPLACE INTO session_drivers (session_id, user_id, seats) VALUES (?, ?, ?)")
      .bind(sessionId, user.id, n)
      .run();
  return json({ ok: true });
}

// Tiebreaker: the server picks one of the tied places at random, so everyone sees the same result.
async function spin(db, user, sessionId) {
  const { session, group } = await requireOpen(db, user, sessionId);
  const st = await sessionState(db, session, group);
  if (st.tied.length < 2) throw new HttpError(400, "There's no tie to break.");
  const pick = st.tied[crypto.getRandomValues(new Uint32Array(1))[0] % st.tied.length];
  await db
    .prepare("UPDATE food_sessions SET spin_place_id = ?, spin_place_name = ?, spin_at = ?, spin_options = NULL WHERE id = ?")
    .bind(pick.placeId, pick.name, now(), sessionId)
    .run();
  return json({ spin: { placeId: pick.placeId, name: pick.name } });
}

async function rate(req, db, user, sessionId) {
  const { session } = await requireSession(db, user.id, sessionId);
  if (session.status !== "closed" || !session.final_place_id) throw new HttpError(400, "Rate a place after the group goes there.");
  const { value } = await body(req);
  const v = Number(value);
  if (v === 0) await db.prepare("DELETE FROM ratings WHERE session_id = ? AND user_id = ?").bind(sessionId, user.id).run();
  else if (v === 1 || v === -1)
    await db
      .prepare("INSERT OR REPLACE INTO ratings (session_id, user_id, place_id, value, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(sessionId, user.id, session.final_place_id, v, now())
      .run();
  else throw new HttpError(400, "Bad rating.");
  return json({ ok: true });
}

// ---------- community hours ----------

// Hours in the simple OpenStreetMap style the site writes, e.g. "Mo-Fr 10:00-22:00; Sa 11:00-02:00; Su off" or "24/7".
const DAYS = "(?:Mo|Tu|We|Th|Fr|Sa|Su)";
const SPAN = "(?:[01]\\d|2[0-4]):[0-5]\\d-(?:[01]\\d|2[0-4]):[0-5]\\d";
const HOURS_RULE_RE = new RegExp(`^${DAYS}(?:-${DAYS})?(?:,${DAYS}(?:-${DAYS})?)* (?:off|${SPAN}(?:,${SPAN})*)$`);

function cleanHours(v) {
  const s = str(v, 300);
  if (s === "24/7") return s;
  const rules = s.split(/;\s*/).filter(Boolean);
  if (!rules.length || rules.length > 7 || !rules.every((r) => HOURS_RULE_RE.test(r))) throw new HttpError(400, "Those hours don't look right.");
  return rules.join("; ");
}

async function communityHours(db, pid) {
  return db
    .prepare(
      `SELECT h.hours, h.created_at, h.user_id, u.display_name FROM place_hours h JOIN users u ON u.id = h.user_id
       WHERE h.place_id = ? ORDER BY h.created_at DESC LIMIT 1`
    )
    .bind(pid)
    .first();
}

async function addHours(req, db, user, pid) {
  const b = await body(req);
  const hours = cleanHours(b.hours);
  const placeName = str(b.placeName, 100) || "Unknown place";
  await db
    .prepare(
      `INSERT INTO place_hours (place_id, place_name, hours, user_id, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(place_id, user_id) DO UPDATE SET hours = excluded.hours, place_name = excluded.place_name, created_at = excluded.created_at`
    )
    .bind(pid, placeName, hours, user.id, now())
    .run();
  // New hours replace the old ones, so earlier "are these right?" votes no longer apply.
  await db.prepare("DELETE FROM votes WHERE place_id = ? AND item = 'hours'").bind(pid).run();
  return json({ hours });
}

// ---------- "still accurate?" votes ----------

async function placeVotes(db, pid, userId) {
  const { results } = await db
    .prepare(
      `SELECT item, SUM(value = 1) AS up, SUM(value = -1) AS down, MAX(CASE WHEN user_id = ? THEN value END) AS mine
       FROM votes WHERE place_id = ? GROUP BY item`
    )
    .bind(userId ?? -1, pid)
    .all();
  return Object.fromEntries(results.map((r) => [r.item, { up: r.up, down: r.down, mine: r.mine ?? 0 }]));
}

async function vote(req, db, user, pid) {
  const b = await body(req);
  const item = str(b.item, 100);
  if (!item) throw new HttpError(400, "What are you voting on?");
  const value = Number(b.value);
  if (![1, -1, 0].includes(value)) throw new HttpError(400, "Vote must be 1, -1 or 0.");
  if (value === 0) {
    await db.prepare("DELETE FROM votes WHERE place_id = ? AND item = ? AND user_id = ?").bind(pid, item, user.id).run();
  } else {
    await db
      .prepare(
        `INSERT INTO votes (place_id, item, place_name, user_id, value, created_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(place_id, item, user_id) DO UPDATE SET value = excluded.value, created_at = excluded.created_at`
      )
      .bind(pid, item, str(b.placeName, 100) || "Unknown place", user.id, value, now())
      .run();
  }
  return json({ votes: await placeVotes(db, pid, user.id) });
}

// ---------- feedback + site invites ----------

async function sendFeedback(req, db, user) {
  const ip = req.headers.get("cf-connecting-ip") || "unknown";
  const keys = [{ key: "fb:" + ip, limit: 10 }];
  await checkAttempts(db, keys);
  const b = await body(req);
  const message = str(b.message, 2000);
  if (message.length < 2) throw new HttpError(400, "Write a little feedback first.");
  const rating = b.rating ? num(b.rating, { min: 1, max: 5, label: "Rating", int: true }) : null;
  await db
    .prepare("INSERT INTO feedback (user_id, rating, message, page, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(user?.id ?? null, rating, message, str(b.page, 100) || null, now())
    .run();
  await recordFailure(db, keys); // counts toward the limit of 10 messages per 15 minutes
  return json({ ok: true }, 201);
}

async function inviteInfo(db, code) {
  return db
    .prepare("SELECT i.code, i.label, u.display_name AS by_name FROM site_invites i JOIN users u ON u.id = i.created_by WHERE i.code = ?")
    .bind(str(code, 16).toUpperCase())
    .first();
}

// Everyone gets one personal invite link to the website (no group needed), made the first time they ask.
async function myInvite(db, user) {
  let row = await db.prepare("SELECT code FROM site_invites WHERE created_by = ? AND label = 'personal' LIMIT 1").bind(user.id).first();
  if (!row) {
    let code;
    for (let i = 0; i < 10; i++) {
      code = randomCode(6);
      if (!(await db.prepare("SELECT 1 FROM site_invites WHERE code = ?").bind(code).first())) break;
    }
    await db.prepare("INSERT INTO site_invites (code, label, created_by, created_at) VALUES (?, 'personal', ?, ?)").bind(code, user.id, now()).run();
    row = { code };
  }
  const n = await db.prepare("SELECT COUNT(*) AS n FROM users WHERE invite_code = ?").bind(row.code).first();
  return json({ code: row.code, signups: n?.n || 0 });
}

// ---------- admin ----------

function requireAdmin(user) {
  if (!user?.is_admin) throw new HttpError(403, "Only the admin can see this.");
}

async function adminOverview(db) {
  const week = now() - 7 * 86400000;
  const one = (sql, ...args) => db.prepare(sql).bind(...args).first();
  const all = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;
  const [users, newUsers, groups, sessions, sessionsWeek, logs, active, items, feedbackCount] = await Promise.all([
    one("SELECT COUNT(*) AS n FROM users"),
    one("SELECT COUNT(*) AS n FROM users WHERE created_at > ?", week),
    one("SELECT COUNT(*) AS n FROM groups"),
    one("SELECT COUNT(*) AS n FROM food_sessions"),
    one("SELECT COUNT(*) AS n FROM food_sessions WHERE created_at > ?", week),
    one("SELECT COUNT(*) AS n FROM food_log WHERE created_at > ?", week),
    // Active = did anything in the last 7 days (picked, logged food, added items or hours, voted, started a session)
    Promise.all(
      [["picks", "user_id"], ["food_log", "user_id"], ["menu_items", "added_by"], ["votes", "user_id"], ["place_hours", "user_id"], ["food_sessions", "created_by"]].map(
        ([table, col]) => all(`SELECT DISTINCT ${col} AS u FROM ${table} WHERE created_at > ?`, week)
      )
    ).then((lists) => ({ n: new Set(lists.flat().map((r) => r.u)).size })),
    one("SELECT COUNT(*) AS n FROM menu_items"),
    one("SELECT COUNT(*) AS n FROM feedback"),
  ]);
  return json({
    stats: {
      users: users.n, newUsers: newUsers.n, activeUsers: active.n, groups: groups.n,
      sessions: sessions.n, sessionsWeek: sessionsWeek.n, logsWeek: logs.n, menuItems: items.n, feedback: feedbackCount.n,
    },
    feedback: await all(
      `SELECT f.id, f.rating, f.message, f.page, f.created_at, u.display_name AS by_name, u.username FROM feedback f
       LEFT JOIN users u ON u.id = f.user_id ORDER BY f.created_at DESC LIMIT 100`
    ),
    reports: await all(
      `SELECT r.id, r.place_id, r.place_name, r.kind, r.note, r.created_at, u.display_name AS by_name FROM reports r
       JOIN users u ON u.id = r.user_id ORDER BY r.created_at DESC LIMIT 100`
    ),
    items: await all(
      `SELECT m.id, m.place_id, m.place_name, m.name, m.cal, m.p, m.c, m.f, m.price, m.created_at, u.display_name AS by_name
       FROM menu_items m JOIN users u ON u.id = m.added_by ORDER BY m.created_at DESC LIMIT 100`
    ),
    hours: await all(
      `SELECT h.id, h.place_id, h.place_name, h.hours, h.created_at, u.display_name AS by_name FROM place_hours h
       JOIN users u ON u.id = h.user_id ORDER BY h.created_at DESC LIMIT 100`
    ),
    flagged: await all(
      `SELECT place_id, place_name, item, SUM(value = 1) AS up, SUM(value = -1) AS down, MAX(created_at) AS last FROM votes
       GROUP BY place_id, item HAVING down >= 2 AND down > up ORDER BY last DESC LIMIT 100`
    ),
    invites: await all(
      `SELECT i.code, i.label, i.created_at, c.display_name AS by_name, (SELECT COUNT(*) FROM users u WHERE u.invite_code = i.code) AS signups
       FROM site_invites i LEFT JOIN users c ON c.id = i.created_by ORDER BY i.created_at DESC`
    ),
    colleges: await all(
      `SELECT c.key, c.name, c.card_name, c.nickname, c.radius_mi, (SELECT COUNT(*) FROM users u WHERE u.college = c.key) AS students
       FROM colleges c ORDER BY c.name`
    ),
    collegePlaces: await all(
      `SELECT p.id, p.college_key, p.place_id, p.place_name, p.source, p.created_at, u.display_name AS by_name
       FROM college_places p LEFT JOIN users u ON u.id = p.added_by ORDER BY p.created_at DESC LIMIT 300`
    ),
    users: await all(
      `SELECT u.id, u.username, u.display_name, u.created_at, u.is_admin, u.invite_code,
         (SELECT COUNT(*) FROM group_members g WHERE g.user_id = u.id) AS groups
       FROM users u ORDER BY u.created_at DESC LIMIT 200`
    ),
  });
}

async function adminAction(req, db, admin, method, parts, url) {
  const [, kind, id] = parts;
  if (method === "GET" && !kind) return adminOverview(db);
  if (method === "POST" && kind === "colleges") {
    const b = await body(req);
    const name = str(b.name, 100);
    const card = str(b.cardName, 60);
    const lat = Number(b.lat);
    const lon = Number(b.lon);
    if (!name || !card || !Number.isFinite(lat) || !Number.isFinite(lon)) throw new HttpError(400, "Name, money name and location are needed.");
    const key = name.toLowerCase().replace(/\b(university|college|of|the|at)\b/g, "").replace(/[^a-z0-9]+/g, "").slice(0, 30) || "college" + now();
    await db
      .prepare("INSERT OR REPLACE INTO colleges (key, name, card_name, nickname, lat, lon, radius_mi, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(key, name, card, str(b.nickname, 60) || null, lat, lon, Math.min(15, Math.max(1, Number(b.radiusMi) || 3)), now())
      .run();
    return json({ key }, 201);
  }
  if (method === "POST" && kind === "college-places") {
    // Official list: matches every place with this name near campus.
    const b = await body(req);
    const name = str(b.name, 100);
    const key = str(b.college, 40);
    const nameKey = name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
    if (!nameKey || !(await db.prepare("SELECT 1 FROM colleges WHERE key = ?").bind(key).first())) throw new HttpError(400, "Pick a college and a place name.");
    await db
      .prepare("INSERT INTO college_places (college_key, name_key, place_name, source, added_by, created_at) VALUES (?, ?, ?, 'official', ?, ?)")
      .bind(key, nameKey, name, admin.id, now())
      .run();
    return json({ ok: true }, 201);
  }
  if (method === "POST" && kind === "invites") {
    const label = str((await body(req)).label, 60) || null;
    let code;
    for (let i = 0; i < 10; i++) {
      code = randomCode(6);
      if (!(await db.prepare("SELECT 1 FROM site_invites WHERE code = ?").bind(code).first())) break;
    }
    await db.prepare("INSERT INTO site_invites (code, label, created_by, created_at) VALUES (?, ?, ?, ?)").bind(code, label, admin.id, now()).run();
    return json({ code }, 201);
  }
  if (method === "DELETE") {
    const tables = { items: "menu_items", reports: "reports", hours: "place_hours", feedback: "feedback", "college-places": "college_places" };
    if (tables[kind]) {
      await db.prepare(`DELETE FROM ${tables[kind]} WHERE id = ?`).bind(toId(id)).run();
      return json({ ok: true });
    }
    if (kind === "invites") {
      await db.prepare("DELETE FROM site_invites WHERE code = ?").bind(str(id, 16)).run();
      return json({ ok: true });
    }
    if (kind === "votes") {
      await db.prepare("DELETE FROM votes WHERE place_id = ? AND item = ?").bind(placeId(url.searchParams.get("place")), str(url.searchParams.get("item"), 100)).run();
      return json({ ok: true });
    }
  }
  throw new HttpError(404, "Not found.");
}

// ---------- share pages (link previews) ----------
// Group chats can't see the part of a link after "#", so shared links use these short paths instead.
// Each one answers with preview tags (title, description, picture) and then sends the visitor on to the app.

const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function sharePage(url, { title, description, target }) {
  const t = escHtml(title);
  const d = escHtml(description);
  const to = escHtml(target);
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t}</title>
<meta name="description" content="${d}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Munchies">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:url" content="${escHtml(url.href)}">
<meta property="og:image" content="${url.origin}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ff7a45">
<meta http-equiv="refresh" content="0; url=${to}">
<script>location.replace(${JSON.stringify(target).replace(/</g, "\\u003c")})</script>
</head><body style="background:#141118;color:#f4efe9;font-family:system-ui;padding:40px;text-align:center">
<p>Opening Munchies… <a style="color:#ff7a45" href="${to}">Tap here if nothing happens</a>.</p></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60" } });
}

async function shareRoute(req, env, url) {
  const [, kind, id] = url.pathname.split("/").map(safeDecode);
  const db = env.DB;
  if (kind === "j" && id) {
    const code = str(id, 12).toUpperCase();
    const group = await db
      .prepare("SELECT g.id, g.name, u.display_name AS owner FROM groups g JOIN users u ON u.id = g.owner_id WHERE g.invite_code = ?")
      .bind(code)
      .first();
    if (!group) return sharePage(url, { title: "Munchies 🍔", description: "Late-night food near you, with prices and macros.", target: "/#/" });
    const sid = Number(url.searchParams.get("s"));
    const target = `/#/join/${encodeURIComponent(code)}${Number.isInteger(sid) && sid > 0 ? `?s=${sid}` : ""}`;
    if (Number.isInteger(sid) && sid > 0) {
      const s = await db
        .prepare(
          `SELECT s.closed_at, u.display_name AS by_name, (SELECT COUNT(DISTINCT user_id) FROM picks WHERE session_id = s.id) AS pickers
           FROM food_sessions s JOIN users u ON u.id = s.created_by WHERE s.id = ? AND s.group_id = ?`
        )
        .bind(sid, group.id)
        .first();
      if (s)
        return sharePage(url, {
          title: s.closed_at ? `🍔 ${group.name} picked a place` : `🍔 ${s.by_name} wants food: vote now`,
          description: s.closed_at
            ? `See where ${group.name} decided to eat on Munchies.`
            : `Session in ${group.name}. ${s.pickers ? `${s.pickers} ${s.pickers === 1 ? "person has" : "people have"} picked so far. ` : ""}Tap to add your picks.`,
          target,
        });
    }
    return sharePage(url, {
      title: `Join ${group.name} on Munchies 🍔`,
      description: `${group.owner} invited you to vote on late-night food together: pick places, see what everyone wants, and decide fast.`,
      target,
    });
  }
  if (kind === "p" && id && PLACE_ID_RE.test(id)) {
    const name = str(url.searchParams.get("n"), 80) || "A place to eat";
    return sharePage(url, { title: `${name} · Munchies`, description: "Menu, macros, prices, hours and directions on Munchies.", target: `/#/place/${id}` });
  }
  if (kind === "i" && id) {
    const inv = await inviteInfo(db, id);
    if (inv)
      return sharePage(url, {
        title: `${inv.by_name} invited you to try Munchies 🍔`,
        description: "Find cheap late-night food near you, see macros, and vote with friends on where to eat. Try it and share your feedback!",
        target: `/#/welcome/${encodeURIComponent(inv.code)}`,
      });
  }
  return sharePage(url, { title: "Munchies 🍔", description: "Late-night food near you, with prices and macros.", target: "/#/" });
}

// ---------- nearby places: shared cache ----------
// Browsers look places up on OpenStreetMap themselves (OpenStreetMap's servers don't reliably answer
// Cloudflare), then hand the result here so the next person in the same area gets it instantly.
// Areas are snapped to a ~0.7 mile grid; each saved search covers radius + 0.5 mi around the grid point.

const NEARBY_TTL_MS = 12 * 3600000;
const NEARBY_RADII = [3.5, 5.5, 10.5, 15.5];
const NEARBY_MAX_BYTES = 1800000;
const KEEP_TAGS = new Set(["name", "amenity", "shop", "cuisine", "brand", "brand:wikidata", "opening_hours", "phone", "contact:phone", "website", "contact:website", "addr:housenumber", "addr:street", "addr:city", "takeaway", "delivery", "drive_through", "outdoor_seating", "diet:vegetarian", "diet:vegan", "diet:halal", "diet:gluten_free", "payment:cash", "price_range"]);
const CELL_RE = /^-?\d{1,2}\.\d{2},-?\d{1,3}\.\d{2}$/;

function nearbyKey(cellText, radiusText) {
  const cell = String(cellText || "");
  const radius = Number(radiusText);
  if (!CELL_RE.test(cell) || !NEARBY_RADII.includes(radius)) throw new HttpError(400, "Bad area.");
  return { cell, radius };
}

async function nearbyGet(url, db) {
  const { cell, radius } = nearbyKey(url.searchParams.get("cell"), url.searchParams.get("r"));
  const hit = await db
    .prepare("SELECT body FROM area_cache WHERE cell = ? AND radius >= ? AND created_at > ? ORDER BY radius LIMIT 1")
    .bind(cell, radius, now() - NEARBY_TTL_MS)
    .first();
  if (!hit) return json({ miss: true }, 404);
  return new Response(hit.body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, max-age=1800" } });
}

async function nearbyPut(req, db, url) {
  const { cell, radius } = nearbyKey(url.searchParams.get("cell"), url.searchParams.get("r"));
  const text = await req.text();
  if (text.length > NEARBY_MAX_BYTES) throw new HttpError(413, "Too big.");
  // First person wins: don't let anyone overwrite a fresh area.
  const fresh = await db.prepare("SELECT 1 FROM area_cache WHERE cell = ? AND radius >= ? AND created_at > ?").bind(cell, radius, now() - NEARBY_TTL_MS).first();
  if (fresh) return json({ ok: true, kept: true });
  let list;
  try {
    list = JSON.parse(text);
  } catch {
    throw new HttpError(400, "Bad data.");
  }
  if (!Array.isArray(list) || !list.length || list.length > 5000) throw new HttpError(400, "Bad data.");
  const [cLat, cLon] = cell.split(",").map(Number);
  const maxDeg = (radius + 1) / 69; // places must actually be in this area
  const clean = [];
  for (const p of list) {
    if (!p || !PLACE_ID_RE.test(p.id) || typeof p.lat !== "number" || typeof p.lon !== "number") continue;
    if (Math.abs(p.lat - cLat) > maxDeg || Math.abs(p.lon - cLon) > maxDeg * 1.6) continue;
    const tags = {};
    for (const [k, v] of Object.entries(p.tags || {})) if (KEEP_TAGS.has(k) && typeof v === "string") tags[k] = v.slice(0, 300);
    if (!tags.name) continue;
    clean.push({ id: p.id, lat: p.lat, lon: p.lon, tags });
  }
  if (!clean.length) return json({ ok: true, saved: false });
  await db.batch([
    db.prepare("INSERT OR REPLACE INTO area_cache (cell, radius, body, created_at) VALUES (?, ?, ?, ?)").bind(cell, radius, JSON.stringify(clean), now()),
    db.prepare("DELETE FROM area_cache WHERE created_at < ?").bind(now() - 2 * NEARBY_TTL_MS),
  ]);
  return json({ ok: true, saved: true });
}

// ---------- loading diagnostics ----------

async function saveDiag(req, db) {
  const text = (await req.text()).slice(0, 1500);
  let d;
  try {
    d = JSON.parse(text);
  } catch {
    return json({ ok: false }, 400);
  }
  const kind = String(d.kind || "").slice(0, 30);
  if (!/^[a-z-]+$/.test(kind)) return json({ ok: false }, 400);
  delete d.kind;
  const ua = req.headers.get("user-agent") || "";
  const device = /iPhone|iPad/.test(ua) ? "iphone" : /Android/.test(ua) ? "android" : /Mobile/.test(ua) ? "phone" : "computer";
  const browserName = /CriOS|Chrome/.test(ua) ? "chrome" : /FxiOS|Firefox/.test(ua) ? "firefox" : /Safari/.test(ua) ? "safari" : "other";
  await db.batch([
    db.prepare("INSERT INTO diag_log (created_at, kind, detail, device) VALUES (?, ?, ?, ?)").bind(now(), kind, JSON.stringify(d).slice(0, 600), `${device}/${browserName}`),
    db.prepare("DELETE FROM diag_log WHERE created_at < ? OR id <= (SELECT MAX(id) FROM diag_log) - 5000").bind(now() - 7 * 86400000),
  ]);
  return json({ ok: true });
}


// ---------- colleges and campus money ----------

async function listColleges(db) {
  const { results } = await db.prepare("SELECT key, name, card_name, nickname, lat, lon, radius_mi, note FROM colleges ORDER BY name").all();
  return json({
    colleges: results.map((c) => ({ key: c.key, name: c.name, cardName: c.card_name, nickname: c.nickname, lat: c.lat, lon: c.lon, radiusMi: c.radius_mi, note: c.note || null })),
  });
}

async function collegePlaces(db, key) {
  const { results } = await db
    .prepare("SELECT id, place_id, name_key, place_name, source, added_by FROM college_places WHERE college_key = ? ORDER BY created_at DESC LIMIT 1000")
    .bind(key)
    .all();
  return json({ places: results.map((r) => ({ id: r.id, placeId: r.place_id, nameKey: r.name_key, name: r.place_name, source: r.source, addedBy: r.added_by })) });
}

async function setCollege(req, db, user) {
  const key = (await body(req)).college;
  if (!key) {
    await db.prepare("UPDATE users SET college = NULL WHERE id = ?").bind(user.id).run();
    return json({ college: null });
  }
  const c = await db.prepare("SELECT key FROM colleges WHERE key = ?").bind(str(key, 40)).first();
  if (!c) throw new HttpError(400, "We don't have that college yet.");
  await db.prepare("UPDATE users SET college = ? WHERE id = ?").bind(c.key, user.id).run();
  return json({ college: c.key });
}

const milesApart = (aLat, aLon, bLat, bLon) => {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 3958.8 * Math.asin(Math.sqrt(h));
};

// A student marks a place near their campus as taking their school's money.
async function addCollegePlace(req, db, user, key) {
  const college = await db.prepare("SELECT * FROM colleges WHERE key = ?").bind(key).first();
  if (!college) throw new HttpError(404, "Unknown college.");
  if (user.college !== key && !user.is_admin) throw new HttpError(403, `Only ${college.name} students can mark places for ${college.card_name}.`);
  const b = await body(req);
  const pid = placeId(b.placeId);
  const lat = Number(b.lat);
  const lon = Number(b.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new HttpError(400, "Missing location.");
  if (milesApart(college.lat, college.lon, lat, lon) > college.radius_mi + 2)
    throw new HttpError(400, `That place is too far from ${college.name} to take ${college.card_name}.`);
  const exists = await db.prepare("SELECT 1 FROM college_places WHERE college_key = ? AND place_id = ?").bind(key, pid).first();
  if (!exists)
    await db
      .prepare("INSERT INTO college_places (college_key, place_id, place_name, source, added_by, created_at) VALUES (?, ?, ?, 'student', ?, ?)")
      .bind(key, pid, str(b.name, 100) || "Place", user.id, now())
      .run();
  return json({ ok: true }, 201);
}

async function removeCollegePlace(db, user, key, id) {
  const row = await db.prepare("SELECT * FROM college_places WHERE id = ? AND college_key = ?").bind(id, key).first();
  if (!row) return json({ ok: true });
  if (!user.is_admin && row.added_by !== user.id) throw new HttpError(403, "Only the person who added it or the admin can remove it.");
  await db.prepare("DELETE FROM college_places WHERE id = ?").bind(id).run();
  return json({ ok: true });
}
