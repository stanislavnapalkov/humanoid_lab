// Daily refresh. Run with: node scripts/refresh.mjs
// For every robot that has a "refresh" block, fetch its page, try to read the price,
// and stamp last_checked. If the page can't be read, the old values are KEPT and the
// robot is flagged "needs_review" so a human can look. Nothing is ever guessed.
import { readFile, writeFile } from "node:fs/promises";

const FILE = new URL("../data/robots.json", import.meta.url);
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());   // Pacific date, like the changelog
const db = JSON.parse(await readFile(FILE, "utf8"));
const report = [];

for (const r of db.robots) {
  if (!r.refresh || !r.refresh.url) continue;
  try {
    const res = await fetch(r.refresh.url, {
      headers: { "user-agent": "humanoid-lab-refresh/1.0 (+spec comparison site)" },
      signal: AbortSignal.timeout(20000)
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const html = await res.text();
    r.last_checked = today;
    if (r.refresh.price_regex) {
      const m = html.match(new RegExp(r.refresh.price_regex));
      if (m) {
        const price = Math.round(parseFloat(m[1].replace(/,/g, "")) * (r.refresh.price_multiplier || 1));   // "4,900" reads as 4900
        // a figure far from the last one is more likely a misread page than a real price change: keep the old one and flag it
        if (r.price_usd && (price < r.price_usd * 0.5 || price > r.price_usd * 2)) {
          r.status = "needs_review";
          report.push(`${r.id}: read ${price}, kept ${r.price_usd} (change too large, check by hand)`);
          continue;
        }
        if (price !== r.price_usd) report.push(`${r.id}: price ${r.price_usd} -> ${price}`);
        r.price_usd = price;
        r.status = "ok";
      } else {
        r.status = "needs_review";
        report.push(`${r.id}: price pattern not found (page layout may have changed)`);
      }
    } else {
      r.status = r.status === "needs_review" ? r.status : "ok";
    }
  } catch (e) {
    // "fetch failed" / timeout = our own network could not reach the site (blocked proxy, DNS, offline).
    // That says nothing about the robot, so keep its status and only report it.
    // An HTTP error (404, 500…) means the site answered badly: flag it for a human.
    if (String(e.message).startsWith("HTTP ")) {
      r.status = "needs_review";
      report.push(`${r.id}: could not fetch (${e.message})`);
    } else {
      report.push(`${r.id}: skipped, network could not reach ${new URL(r.refresh.url).host} (${e.message}); status kept`);
    }
  }
}

db.updated = today;
await writeFile(FILE, JSON.stringify(db, null, 2) + "\n");
console.log(report.length ? report.join("\n") : "No changes.");
