// Writes the "What changed" log. Run after any edit to data/robots.json:
//   node scripts/changelog.mjs <copy of robots.json from before the edit> [--date=YYYY-MM-DD]
// It compares the two versions robot by robot, adds one entry per robot that changed (which fields, old -> new),
// marks new robots with "added", stamps "updated" with the check date, and keeps the newest 3000 entries.
// Nothing here is guessed: it only reports differences that are already in the data.
import { readFile, writeFile } from "node:fs/promises";

const FILE = new URL("../data/robots.json", import.meta.url);
const args = process.argv.slice(2);
const oldPath = args.find((a) => !a.startsWith("--"));
const dateArg = (args.find((a) => a.startsWith("--date=")) || "").slice(7);
const today = dateArg || new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
if (!oldPath) { console.error("usage: node scripts/changelog.mjs <old robots.json> [--date=YYYY-MM-DD]"); process.exit(1); }

const before = JSON.parse(await readFile(oldPath, "utf8"));
const db = JSON.parse(await readFile(FILE, "utf8"));

// fields shown to visitors, in the order they read them; values are compared, text fields only say "updated"
const FIELDS = [
  ["name", "Name"], ["maker", "Maker"], ["country", "Country"], ["form", "Type"], ["availability", "Availability"],
  ["price_usd", "Price"], ["price_max_usd", "Top price"], ["height_cm", "Height"], ["weight_kg", "Weight"],
  ["battery_hours", "Battery"], ["payload_kg", "Payload"], ["dof", "DOF"]
];
const TEXT = [["summary", "Description"], ["availability_note", "Availability note"], ["price_note", "Price details"], ["spec_note", "Spec notes"], ["software", "Software"], ["sources", "Official sources"], ["other_sources", "Other sources"]];
const UNIT = { price_usd: "$", price_max_usd: "$", height_cm: " cm", weight_kg: " kg", battery_hours: " h", payload_kg: " kg" };
const show = (k, v) => v == null || v === "" ? "?" : UNIT[k] === "$" ? "$" + Number(v).toLocaleString("en-US") : UNIT[k] ? v + UNIT[k] : String(v);

const old = new Map(before.robots.map((r) => [r.id, r]));
const now = new Set(db.robots.map((r) => r.id));
const entries = [];

for (const r of db.robots) {
  const o = old.get(r.id);
  if (!o) {
    r.added = r.added || today;
    entries.push({ date: today, robot: r.id, name: r.name, maker: r.maker, type: "added", text: "New robot added: " + r.name + " by " + r.maker + "." });
    continue;
  }
  const changes = [];
  for (const [k, label] of FIELDS) {
    if (JSON.stringify(o[k] ?? null) !== JSON.stringify(r[k] ?? null)) changes.push({ field: label, from: show(k, o[k]), to: show(k, r[k]) });
  }
  const textChanged = TEXT.filter(([k]) => JSON.stringify(o[k] ?? null) !== JSON.stringify(r[k] ?? null)).map(([, label]) => label);
  if (changes.length || textChanged.length) {
    entries.push({ date: today, robot: r.id, name: r.name, maker: r.maker, type: "changed", changes, updated: textChanged });
  }
}
for (const o of before.robots) {
  if (!now.has(o.id)) entries.push({ date: today, robot: o.id, name: o.name, maker: o.maker, type: "removed", text: o.name + " was removed from the list." });
}

db.updated = today;   // the date of the last check, shown in the footer and on the robots page
db.changelog = entries.concat(db.changelog || []).slice(0, 3000);
await writeFile(FILE, JSON.stringify(db, null, 2) + "\n");
const added = entries.filter((e) => e.type === "added").length, changed = entries.filter((e) => e.type === "changed").length;
console.log(`${today}: ${added} added, ${changed} changed, ${entries.length - added - changed} removed`);
for (const e of entries.slice(0, 60)) console.log(" -", e.name + ":", e.type === "changed" ? e.changes.map((c) => `${c.field} ${c.from} -> ${c.to}`).concat(e.updated).join("; ") : e.type);
