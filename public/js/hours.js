// Small parser for OpenStreetMap "opening_hours" strings.
// Handles the common forms, e.g. "24/7", "Mo-Fr 10:00-22:00; Sa,Su 11:00-02:00", "Mo-Su 06:00-24:00".
// Anything it doesn't understand makes the result "unknown" rather than guessing.

const DAY_KEYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const DAY_RE = /^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?$/;

function expandDays(token) {
  const m = token.match(DAY_RE);
  if (!m) return null;
  const start = DAY_KEYS.indexOf(m[1]);
  if (!m[2]) return [start];
  const end = DAY_KEYS.indexOf(m[2]);
  const out = [];
  for (let d = start; ; d = (d + 1) % 7) {
    out.push(d);
    if (d === end) break;
  }
  return out;
}

function toMinutes(t) {
  const m = t.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

// Returns an array of 7 arrays (Sunday first) of [startMin, endMin] intervals, or null if unparseable.
export function parseHours(raw) {
  if (!raw || typeof raw !== "string") return null;
  // Clean up common ways people type hours on the map:
  // "11:00 - 22:00", "Mo-Fr 07:00-22:00, Sa 08:00-20:00", "Mo-Su 10:00-02:00 open", "Mon-Fri".
  const str = raw
    .trim()
    .replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/g, (d) => d.slice(0, 2))
    .replace(/(\d)\s*[-–]\s*(\d)/g, "$1-$2")
    .replace(/(\d{2})\s*,\s*(?=(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b)/g, "$1;")
    .replace(/\s+open\b/gi, "");
  if (str === "24/7" || /^(Mo-Su|Su-Sa) 00:00-24:00$/.test(str)) return Array.from({ length: 7 }, () => [[0, 1440]]);

  const week = Array.from({ length: 7 }, () => null);
  let understood = false;

  for (let rule of str.split(/;|\|\|/)) {
    rule = rule.trim();
    if (!rule) continue;
    // Skip holiday-only rules and anything with months / week numbers / dates
    if (/^(PH|SH)\b/.test(rule)) continue;
    // Rules for specific dates or months (e.g. "Dec 25 off") are ignored; the weekly rules still count.
    if (/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|week)\b|\d{4}|easter/i.test(rule)) continue;

    let days = [0, 1, 2, 3, 4, 5, 6];
    let timePart = rule;
    const firstSpace = rule.indexOf(" ");
    const head = firstSpace === -1 ? rule : rule.slice(0, firstSpace);
    const headTokens = head.split(",");
    if (headTokens.every((t) => DAY_RE.test(t) || t === "PH" || t === "SH")) {
      days = [];
      for (const t of headTokens) {
        const d = expandDays(t);
        if (d) days.push(...d);
      }
      timePart = firstSpace === -1 ? "" : rule.slice(firstSpace + 1).trim();
      if (!days.length) continue;
    }

    timePart = timePart.replace(/"[^"]*"/g, "").trim();
    let intervals;
    if (/^(off|closed)$/i.test(timePart)) intervals = [];
    else if (timePart === "" || timePart === "24/7") intervals = [[0, 1440]];
    else {
      intervals = [];
      for (const span of timePart.split(",")) {
        const m = span.trim().match(/^(\d{1,2}:\d{2})-(\d{1,2}:\d{2})\+?$/);
        if (!m) return null;
        const s = toMinutes(m[1]);
        let e = toMinutes(m[2]);
        if (s == null || e == null) return null;
        if (e <= s) e += 1440; // runs past midnight
        intervals.push([s, e]);
      }
    }
    for (const d of days) week[d] = intervals;
    understood = true;
  }
  if (!understood) return null;
  return week.map((d) => d || []);
}

// Is the place open at the given Date? Returns { open, closesAt (minutes from that day's midnight, may exceed 1440) }
export function openAt(week, date) {
  if (!week) return { open: null };
  const day = date.getDay();
  const mins = date.getHours() * 60 + date.getMinutes();
  for (const [s, e] of week[day]) if (mins >= s && mins < e) return { open: true, closesAt: e };
  const prev = (day + 6) % 7;
  for (const [s, e] of week[prev]) if (e > 1440 && mins + 1440 >= s && mins + 1440 < e) return { open: true, closesAt: e - 1440 };
  return { open: false };
}

export function fmtTime(mins) {
  const m = ((mins % 1440) + 1440) % 1440;
  if (m === 0) return "midnight";
  const h = Math.floor(m / 60);
  const mm = m % 60;
  const suffix = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return mm ? `${h12}:${String(mm).padStart(2, "0")} ${suffix}` : `${h12} ${suffix}`;
}

// Status summary for display + filters.
export function hoursStatus(week, now = new Date()) {
  if (!week) return { known: false, open: null, late: null, label: "Hours not listed", minutesLeft: null };
  const cur = openAt(week, now);
  // "Late night" = open at 11:30 PM on the current night (before 5 AM counts as the previous night).
  const night = new Date(now);
  if (night.getHours() < 5) night.setDate(night.getDate() - 1);
  night.setHours(23, 30, 0, 0);
  const late = openAt(week, night).open || (now.getHours() < 5 && cur.open);
  const always = week.every((d) => d.length === 1 && d[0][0] === 0 && d[0][1] >= 1440);
  let label;
  let minutesLeft = null;
  if (always) label = "Open 24 hours";
  else if (cur.open) {
    minutesLeft = cur.closesAt - (now.getHours() * 60 + now.getMinutes());
    label = minutesLeft <= 45 ? `Closing soon · ${fmtTime(cur.closesAt)}` : `Open · closes ${fmtTime(cur.closesAt)}`;
  } else label = "Closed now";
  return { known: true, open: cur.open, late: !!late, always, label, closingSoon: label.startsWith("Closing"), minutesLeft };
}

export function weekLines(week) {
  if (!week) return [];
  const order = [1, 2, 3, 4, 5, 6, 0];
  return order.map((d) => ({
    day: DAY_KEYS[d],
    text: week[d].length ? week[d].map(([s, e]) => (e - s >= 1440 ? "Open 24 hours" : `${fmtTime(s)} – ${fmtTime(e)}`)).join(", ") : "Closed",
  }));
}
