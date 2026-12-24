// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: teal; icon-glyph: home;

// =============================================================================
// Rock Family Hub – today at a glance (Scriptable widget)
//
// Setup: paste this whole file into a new Scriptable script, tap ▶ once, choose
// "Set the key" and paste the SUMMARY_API_KEY. Then add a Scriptable widget to
// the Home Screen (or Lock Screen), long-press it, Edit Widget, and pick this
// script. Works in small, medium and large, and on the Lock Screen.
//
// It only reads GET /api/summary. The key lives in Scriptable's Keychain on
// this device, never in this file, so the file itself is safe to share.
// =============================================================================

const BASE_URL = "https://rock-family-hub.vercel.app";
const KEYCHAIN_NAME = "rock-family-hub-summary-key";
const CACHE_NAME = "rock-family-hub-summary.json";
const REFRESH_MINUTES = 15;
const SUPPORTED_VERSION = 1;
/** Shown in the in-app menu, so you can tell which copy a phone has. */
const SCRIPT_VERSION = 4;

// Colours from the app (light, dark).
const C = {
  bg: Color.dynamic(new Color("#F6F1E9"), new Color("#1C1916")),
  ink: Color.dynamic(new Color("#2A2420"), new Color("#F3EEE7")),
  muted: Color.dynamic(new Color("#6B6158"), new Color("#B5AA9E")),
  line: Color.dynamic(new Color("#EAE2D6"), new Color("#3A342E")),
  accent: Color.dynamic(new Color("#0F766E"), new Color("#5EC4B6")),
  danger: Color.dynamic(new Color("#B42318"), new Color("#F6ABA3")),
  warn: Color.dynamic(new Color("#9A5B00"), new Color("#F6CD7D")),
};

// ---------------------------------------------------------------- data ------

/** Fetch the summary; fall back to the last good copy if offline. */
async function loadSummary() {
  if (!Keychain.contains(KEYCHAIN_NAME)) return { state: "no-key" };
  const key = Keychain.get(KEYCHAIN_NAME);

  try {
    const req = new Request(`${BASE_URL}/api/summary`);
    req.headers = { Authorization: `Bearer ${key}` };
    req.timeoutInterval = 15;
    const json = await req.loadJSON();
    const status = req.response ? req.response.statusCode : 0;
    if (status === 401) return { state: "bad-key" };
    if (status !== 200 || !json || typeof json.version !== "number") throw new Error(`HTTP ${status}`);
    if (json.version > SUPPORTED_VERSION) return { state: "update-script" };
    saveCache(json);
    return { state: "ok", data: json, stale: false };
  } catch {
    const cached = readCache();
    if (cached) return { state: "ok", data: cached, stale: true };
    return { state: "offline" };
  }
}

function cachePath() {
  const fm = FileManager.local();
  return fm.joinPath(fm.documentsDirectory(), CACHE_NAME);
}

function saveCache(json) {
  try {
    FileManager.local().writeString(cachePath(), JSON.stringify(json));
  } catch {}
}

function readCache() {
  try {
    const fm = FileManager.local();
    if (!fm.fileExists(cachePath())) return null;
    return JSON.parse(fm.readString(cachePath()));
  } catch {
    return null;
  }
}

// ------------------------------------------------------------- helpers ------

function text(stack, value, { size = 13, weight = "regular", color = C.ink, lines = 1, scale = 0.8 } = {}) {
  const t = stack.addText(String(value));
  t.font =
    weight === "bold"
      ? Font.boldSystemFont(size)
      : weight === "semibold"
        ? Font.semiboldSystemFont(size)
        : weight === "medium"
          ? Font.mediumSystemFont(size)
          : Font.systemFont(size);
  t.textColor = color;
  t.lineLimit = lines;
  t.minimumScaleFactor = scale;
  return t;
}

function row(stack, spacing = 6) {
  const r = stack.addStack();
  r.layoutHorizontally();
  r.centerAlignContent();
  r.spacing = spacing;
  return r;
}

function dot(stack, hex, size = 8) {
  const d = stack.addStack();
  d.size = new Size(size, size);
  d.cornerRadius = size / 2;
  d.backgroundColor = new Color(hex);
  return d;
}

function symbol(stack, name, color, size = 12) {
  const sym = SFSymbol.named(name);
  if (!sym) return null;
  const img = stack.addImage(sym.image);
  img.imageSize = new Size(size, size);
  img.tintColor = color;
  return img;
}

/** The next timed event, or else an all-day one, for the small and Lock Screen widgets. */
function leadEvent(data) {
  return data.events.next || data.events.items.find((e) => !e.started) || null;
}

/** What's still to come today: the next timed event first, then all-day ones. */
function remaining(data, count) {
  const list = [];
  if (data.events.next) list.push(data.events.next);
  for (const e of data.events.items) {
    if (e.started || list.some((x) => x.time === e.time && x.title === e.title)) continue;
    list.push(e);
  }
  return { shown: list.slice(0, count), more: Math.max(0, list.length - count) + data.events.more };
}

function choresLine(data) {
  const { done, total } = data.chores;
  if (total === 0) return "No chores today";
  if (done === total) return "Chores all done";
  return `Chores ${done} of ${total} done`;
}

/** The most urgent bill line, or null. */
function billsLine(data) {
  const b = data.bills;
  if (b.overdue > 0) {
    const first = b.items.find((i) => i.tone === "overdue");
    return { text: b.overdue === 1 && first ? `${first.name} overdue` : `${b.overdue} bills overdue`, color: C.danger };
  }
  if (b.dueSoon > 0) {
    const first = b.items[0];
    return { text: b.dueSoon === 1 && first ? `${first.name} due ${first.label.toLowerCase()}` : `${b.dueSoon} bills due soon`, color: C.warn };
  }
  return null;
}

function eventRow(stack, e, size) {
  const r = row(stack, 6);
  dot(r, e.colour, size >= 14 ? 9 : 8);
  text(r, e.time, { size: size - 1, weight: "semibold", color: e.started ? C.muted : C.ink });
  text(r, e.title, { size, weight: "medium", color: e.started ? C.muted : C.ink });
  r.addSpacer();
}

function header(widget, data, stale) {
  const h = row(widget, 4);
  text(h, data.date.short, { size: 15, weight: "bold" });
  h.addSpacer();
  text(h, stale ? `Offline · ${data.updatedAt}` : data.updatedAt, { size: 10, color: stale ? C.warn : C.muted });
  specialLine(widget, data);
}

/** Today's birthdays, anniversaries and holidays (from summary v1's `special`, if any). */
function specialsOf(data) {
  return Array.isArray(data.special) ? data.special : [];
}

/** "🎂 Laura's birthday · turns 36 +1" under the date, when there's something special today. */
function specialLine(widget, data, size = 11) {
  const list = specialsOf(data);
  if (list.length === 0) return false;
  widget.addSpacer(2);
  const first = list[0];
  text(widget, `${first.icon} ${first.text}${list.length > 1 ? `  +${list.length - 1}` : ""}`, {
    size,
    weight: "semibold",
    color: C.ink,
  });
  return true;
}

// --------------------------------------------------------------- sizes ------

function buildSmall(widget, data, stale) {
  header(widget, data, stale);
  widget.addSpacer(6);

  // Up to two events still to come, all-day ones included.
  const { shown, more } = remaining(data, 2);
  if (shown.length === 0) {
    text(widget, data.events.items.length ? "Nothing else on today" : "Nothing on today", { size: 13, color: C.muted, lines: 2 });
  }
  for (const e of shown) {
    const r = row(widget, 5);
    dot(r, e.colour, 7);
    text(r, e.time, { size: 11, weight: "semibold", color: C.muted });
    text(widget, e.title, { size: 14, weight: "bold", lines: shown.length === 1 ? 2 : 1 });
    widget.addSpacer(3);
  }
  if (more > 0) text(widget, `+${more} more`, { size: 10, color: C.muted });

  // Two short lines at the bottom: dinner, then a bill problem or the chores.
  widget.addSpacer();
  if (data.meals.dinner) {
    const r = row(widget, 4);
    symbol(r, "fork.knife", C.muted, 10);
    text(r, data.meals.dinner, { size: 11, weight: "medium" });
  }
  const bill = billsLine(data);
  const r2 = row(widget, 4);
  if (bill) {
    symbol(r2, "exclamationmark.circle", bill.color, 10);
    text(r2, bill.text, { size: 11, weight: "semibold", color: bill.color });
  } else {
    symbol(r2, "checkmark.circle", C.accent, 10);
    text(r2, data.chores.total ? `${data.chores.done}/${data.chores.total} chores` : "No chores", { size: 11, weight: "medium" });
  }
}

/**
 * Today's events for a fixed number of rows, in time order: everything still to
 * come first; if there's room left, the most recent ones that have started.
 */
function eventsForRows(data, rows) {
  const items = data.events.items;
  const ahead = items.filter((e) => !e.started);
  const started = items.filter((e) => e.started);
  const keepStarted = started.slice(Math.max(0, started.length - Math.max(0, rows - ahead.length)));
  const shown = items.filter((e) => ahead.slice(0, rows).includes(e) || keepStarted.includes(e));
  return { shown, more: items.length - shown.length + data.events.more };
}

/** Small grey heading over a group, e.g. "DINNER". */
function eyebrow(stack, value) {
  text(stack, value.toUpperCase(), { size: 9, weight: "bold", color: C.muted });
}

const MEDIUM_EVENT_ROWS = 4;
const MEDIUM_RIGHT_WIDTH = 118;

/** Two columns: today's events on the left; meals, chores and bills on the right. */
function buildMedium(widget, data, stale) {
  header(widget, data, stale);
  widget.addSpacer(8);

  const columns = widget.addStack();
  columns.layoutHorizontally();
  columns.topAlignContent();

  // ---- Left: today's events
  const left = columns.addStack();
  left.layoutVertically();
  // One row fewer when the special-date line is showing under the date.
  const { shown, more } = eventsForRows(data, specialsOf(data).length ? MEDIUM_EVENT_ROWS - 1 : MEDIUM_EVENT_ROWS);
  if (shown.length === 0) text(left, "Nothing on today", { size: 12, color: C.muted, lines: 2 });
  for (const e of shown) {
    const r = row(left, 5);
    dot(r, e.colour, 7);
    text(r, e.time, { size: 10, weight: "semibold", color: C.muted, scale: 0.9 });
    text(r, e.title, { size: 12, weight: "semibold", color: e.started ? C.muted : C.ink, scale: 0.85 });
    r.addSpacer();
    left.addSpacer(5);
  }
  if (more > 0) text(left, `+${more} more`, { size: 10, color: C.muted });
  left.addSpacer();

  // ---- Divider
  columns.addSpacer(8);
  const line = columns.addStack();
  line.size = new Size(1, 96);
  line.backgroundColor = C.line;
  columns.addSpacer(8);

  // ---- Right: meals, chores, bills
  const right = columns.addStack();
  right.layoutVertically();
  right.size = new Size(MEDIUM_RIGHT_WIDTH, 0);

  eyebrow(right, "Dinner");
  right.addSpacer(1);
  text(right, data.meals.dinner || "Not planned", {
    size: 13,
    weight: "semibold",
    color: data.meals.dinner ? C.ink : C.muted,
    lines: data.meals.lunch ? 1 : 2,
  });
  if (data.meals.lunch) text(right, `Lunch · ${data.meals.lunch}`, { size: 10, color: C.muted });

  right.addSpacer(8);
  const { done, total, left: todo } = data.chores;
  const c = row(right, 4);
  symbol(c, total > 0 && done === total ? "checkmark.circle.fill" : "checkmark.circle", C.accent, 11);
  text(c, total === 0 ? "No chores" : done === total ? "Chores done" : `${done} of ${total} chores`, {
    size: 12,
    weight: "semibold",
  });
  const bill = billsLine(data);
  if (todo.length > 0 && !bill) {
    const first = todo[0];
    text(right, first.time ? `Next: ${first.title} · ${first.time}` : `Next: ${first.title}`, { size: 10, color: C.muted });
  }

  if (bill) {
    right.addSpacer(6);
    const b = row(right, 4);
    symbol(b, "exclamationmark.circle", bill.color, 11);
    text(b, bill.text, { size: 11, weight: "semibold", color: bill.color, scale: 0.85 });
  }
  right.addSpacer();
}

function section(widget, title) {
  widget.addSpacer(8);
  text(widget, title.toUpperCase(), { size: 10, weight: "bold", color: C.muted });
  widget.addSpacer(3);
}

function buildLarge(widget, data, stale) {
  const h = row(widget, 4);
  text(h, data.date.long, { size: 17, weight: "bold" });
  h.addSpacer();
  text(h, stale ? `Offline · ${data.updatedAt}` : data.updatedAt, { size: 10, color: stale ? C.warn : C.muted });
  for (const s of specialsOf(data).slice(0, 2)) {
    widget.addSpacer(2);
    text(widget, `${s.icon} ${s.text}`, { size: 13, weight: "semibold" });
  }

  section(widget, "Today");
  if (data.events.items.length === 0) text(widget, "Nothing on today", { size: 13, color: C.muted });
  for (const e of data.events.items.slice(0, 5)) {
    eventRow(widget, e, 14);
    widget.addSpacer(3);
  }
  const more = data.events.more + Math.max(0, data.events.items.length - 5);
  if (more > 0) text(widget, `+${more} more`, { size: 11, color: C.muted });

  section(widget, "Meals");
  if (data.meals.lunch) text(widget, `Lunch · ${data.meals.lunch}`, { size: 13, weight: "medium" });
  text(widget, data.meals.dinner ? `Dinner · ${data.meals.dinner}` : "Dinner not planned", {
    size: 13,
    weight: "medium",
    color: data.meals.dinner ? C.ink : C.muted,
  });

  section(widget, choresLine(data));
  for (const c of data.chores.left.slice(0, 4)) {
    const r = row(widget, 6);
    dot(r, c.colour, 7);
    text(r, c.time ? `${c.title} · ${c.time}` : c.title, { size: 13 });
    r.addSpacer();
    widget.addSpacer(2);
  }

  if (data.bills.items.length > 0) {
    section(widget, "Bills due soon");
    for (const b of data.bills.items.slice(0, 3)) {
      const r = row(widget, 6);
      text(r, b.name, { size: 13, weight: "medium" });
      r.addSpacer();
      text(r, b.label, { size: 12, weight: "semibold", color: b.tone === "overdue" ? C.danger : C.warn });
      text(r, b.amount, { size: 13, weight: "semibold" });
      widget.addSpacer(2);
    }
  }
  widget.addSpacer();
}

// Lock Screen widgets are tinted by iOS, so they use plain text only.
function buildAccessory(widget, family, data) {
  const plain = Color.white();
  const next = leadEvent(data);
  const left = data.chores.total - data.chores.done;
  if (family === "accessoryInline") {
    const line = next ? `${next.time} ${next.title}` : left > 0 ? `${left} chores left` : "All clear today";
    text(widget, line, { size: 12, color: plain });
    return;
  }
  if (family === "accessoryCircular") {
    widget.addAccessoryWidgetBackground = true;
    const t = text(widget, left, { size: 20, weight: "bold", color: plain });
    t.centerAlignText();
    const s = text(widget, "chores", { size: 9, color: plain });
    s.centerAlignText();
    return;
  }
  // accessoryRectangular (three lines: a special date takes the first when there is one)
  const special = specialsOf(data)[0];
  if (special) text(widget, `${special.icon} ${special.text}`, { size: 13, weight: "semibold", color: plain });
  text(widget, next ? `${next.time} · ${next.title}` : "Nothing else on today", {
    size: special ? 12 : 13,
    weight: special ? "regular" : "semibold",
    color: plain,
  });
  if (!special) text(widget, data.meals.dinner ? `Dinner: ${data.meals.dinner}` : "Dinner not planned", { size: 12, color: plain });
  text(widget, left > 0 ? `${left} chores left` : data.chores.total ? "Chores all done" : "No chores today", { size: 12, color: plain });
}

// ------------------------------------------------------------- messages -----

const MESSAGES = {
  "no-key": "Open Scriptable and run this script to add the key.",
  "bad-key": "The key wasn't accepted. Run the script in Scriptable to set it again.",
  offline: "Can't reach Rock Family Hub right now.",
  "update-script": "The app has moved on. Update the widget script.",
};

function buildMessage(widget, family, state) {
  if (family && family.startsWith("accessory")) {
    text(widget, "Family Hub: open Scriptable", { size: 12, color: Color.white() });
    return;
  }
  text(widget, "Rock Family Hub", { size: 14, weight: "bold" });
  widget.addSpacer(6);
  text(widget, MESSAGES[state], { size: 12, color: C.muted, lines: 4 });
}

// ---------------------------------------------------------------- main ------

async function buildWidget(family) {
  const result = await loadSummary();
  const widget = new ListWidget();
  const accessory = family && family.startsWith("accessory");
  if (!accessory) {
    widget.backgroundColor = C.bg;
    widget.setPadding(14, 14, 14, 14);
  }
  widget.url = `${BASE_URL}/today`;
  widget.refreshAfterDate = new Date(Date.now() + REFRESH_MINUTES * 60_000);

  if (result.state !== "ok") {
    buildMessage(widget, family, result.state);
    return widget;
  }
  const { data, stale } = result;
  if (accessory) buildAccessory(widget, family, data);
  else if (family === "small") buildSmall(widget, data, stale);
  else if (family === "large" || family === "extraLarge") buildLarge(widget, data, stale);
  else buildMedium(widget, data, stale);
  return widget;
}

/** In the app: set or clear the key, or preview each size. */
async function setupMenu() {
  const menu = new Alert();
  menu.title = `Rock Family Hub widget (v${SCRIPT_VERSION})`;
  menu.message = Keychain.contains(KEYCHAIN_NAME)
    ? "The key is saved on this device."
    : "No key yet. Choose \"Set the key\" and paste the SUMMARY_API_KEY.";
  menu.addAction("Set the key");
  menu.addAction("Preview medium");
  menu.addAction("Preview small");
  menu.addAction("Preview large");
  menu.addDestructiveAction("Remove the key");
  menu.addCancelAction("Done");
  const choice = await menu.presentSheet();

  if (choice === 0) {
    const ask = new Alert();
    ask.title = "Paste the widget key";
    ask.message = "The SUMMARY_API_KEY value. It stays in this device's Keychain.";
    ask.addSecureTextField("Key", "");
    ask.addAction("Save");
    ask.addCancelAction("Cancel");
    if ((await ask.presentAlert()) === 0) {
      const value = ask.textFieldValue(0).trim();
      if (value) Keychain.set(KEYCHAIN_NAME, value);
    }
    return setupMenu();
  }
  if (choice === 1) return (await buildWidget("medium")).presentMedium();
  if (choice === 2) return (await buildWidget("small")).presentSmall();
  if (choice === 3) return (await buildWidget("large")).presentLarge();
  if (choice === 4 && Keychain.contains(KEYCHAIN_NAME)) Keychain.remove(KEYCHAIN_NAME);
}

if (config.runsInWidget || config.runsInAccessoryWidget) {
  Script.setWidget(await buildWidget(config.widgetFamily));
} else {
  await setupMenu();
}
Script.complete();
