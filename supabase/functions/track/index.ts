// HUMANOID//LAB visit tracker. The site sends one small JSON message per page view (and one when the visitor leaves);
// a no-JavaScript visitor (most crawlers) can only be counted if it loads the 1x1 image GET /track?p=... in <noscript>.
// Here the request's IP is looked up once (ipwho.is) for the city, country and VPN signs and then dropped, the user agent is sorted
// into human / AI agent / AI crawler / search bot / other bot / automation, and one row goes into public.visits with
// the service role. Only site admins can read that table (row rules in supabase/analytics.sql).
import { createClient } from "jsr:@supabase/supabase-js@2";

const ORIGINS = ["https://stanislavnapalkov.github.io", "http://localhost:8765", "http://localhost:8000", "http://127.0.0.1:8000"];
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

// [pattern, name, kind]; first match wins. AI agents act for a person in real time; AI crawlers collect pages.
const AGENTS: [RegExp, string, string][] = [
  [/ChatGPT-User/i, "ChatGPT-User (OpenAI)", "ai_agent"], [/OAI-SearchBot/i, "OAI-SearchBot (OpenAI)", "ai_crawler"], [/GPTBot/i, "GPTBot (OpenAI)", "ai_crawler"],
  [/Claude-User/i, "Claude-User (Anthropic)", "ai_agent"], [/Claude-SearchBot/i, "Claude-SearchBot (Anthropic)", "ai_crawler"], [/ClaudeBot|anthropic-ai|Claude-Web/i, "ClaudeBot (Anthropic)", "ai_crawler"],
  [/Perplexity-User/i, "Perplexity-User", "ai_agent"], [/PerplexityBot/i, "PerplexityBot", "ai_crawler"],
  [/Google-Extended|Google-CloudVertexBot|GoogleAgent/i, "Google AI", "ai_crawler"], [/Gemini/i, "Gemini", "ai_agent"],
  [/MistralAI-User/i, "MistralAI-User", "ai_agent"], [/DuckAssistBot/i, "DuckAssistBot", "ai_crawler"], [/YouBot/i, "YouBot", "ai_crawler"],
  [/cohere-ai|cohere-training/i, "Cohere", "ai_crawler"], [/meta-externalagent|meta-externalfetcher|FacebookBot/i, "Meta AI", "ai_crawler"],
  [/Bytespider|TikTokSpider/i, "Bytespider (ByteDance)", "ai_crawler"], [/Amazonbot/i, "Amazonbot", "ai_crawler"], [/Applebot-Extended/i, "Applebot-Extended", "ai_crawler"],
  [/CCBot/i, "CCBot (Common Crawl)", "ai_crawler"], [/Diffbot/i, "Diffbot", "ai_crawler"], [/AI2Bot|Ai2Bot/i, "AI2Bot", "ai_crawler"], [/xAI|Grok/i, "xAI / Grok", "ai_agent"],
  [/Manus|Operator|ComputerUse|BrowserUse|browser-use|Skyvern|MultiOn|Devin/i, "Browser AI agent", "ai_agent"],
  [/Googlebot|Google-InspectionTool|AdsBot-Google|Storebot-Google/i, "Googlebot", "search_bot"], [/bingbot|BingPreview/i, "Bingbot", "search_bot"],
  [/YandexBot|YandexMobileBot/i, "YandexBot", "search_bot"], [/Baiduspider/i, "Baiduspider", "search_bot"], [/DuckDuckBot/i, "DuckDuckBot", "search_bot"],
  [/Applebot/i, "Applebot", "search_bot"], [/Slurp/i, "Yahoo Slurp", "search_bot"], [/SeznamBot|Sogou|Exabot|Qwantify|PetalBot/i, "Search bot", "search_bot"],
  [/facebookexternalhit|Twitterbot|LinkedInBot|Slackbot|Discordbot|TelegramBot|WhatsApp|redditbot|Pinterest|SkypeUriPreview|Iframely|Embedly/i, "Link preview bot", "bot"],
  [/AhrefsBot|SemrushBot|MJ12bot|DotBot|BLEXBot|DataForSeoBot|Screaming Frog|serpstatbot/i, "SEO crawler", "bot"],
  [/UptimeRobot|Pingdom|StatusCake|Site24x7|GTmetrix|Lighthouse|PageSpeed|Chrome-Lighthouse/i, "Monitoring / speed test", "bot"],
  [/HeadlessChrome|PhantomJS|Puppeteer|Playwright|Selenium|wv\)|electron/i, "Headless browser", "automation"],
  [/curl|wget|python-requests|python-urllib|aiohttp|httpx|Go-http-client|node-fetch|axios|okhttp|Java\/|libwww|Scrapy|HttpClient/i, "Script / HTTP library", "bot"],
  [/bot|crawl|spider|scrape|fetch/i, "Other bot", "bot"],
];
function classify(ua: string, webdriver: boolean) {
  for (const [re, name, kind] of AGENTS) if (re.test(ua)) return { kind, agent_name: name };
  if (webdriver) return { kind: "automation", agent_name: "Automated browser (webdriver)" };
  if (!ua) return { kind: "bot", agent_name: "No user agent" };
  return { kind: "human", agent_name: null };
}
function parseUA(ua: string) {
  const m = (re: RegExp) => (ua.match(re) || [])[1];
  let browser = "Other", version = "";
  if (/Edg\//.test(ua)) { browser = "Edge"; version = m(/Edg\/([\d.]+)/) || ""; }
  else if (/OPR\//.test(ua)) { browser = "Opera"; version = m(/OPR\/([\d.]+)/) || ""; }
  else if (/SamsungBrowser/.test(ua)) { browser = "Samsung Internet"; version = m(/SamsungBrowser\/([\d.]+)/) || ""; }
  else if (/Firefox\//.test(ua)) { browser = "Firefox"; version = m(/Firefox\/([\d.]+)/) || ""; }
  else if (/CriOS/.test(ua)) { browser = "Chrome (iOS)"; version = m(/CriOS\/([\d.]+)/) || ""; }
  else if (/Chrome\//.test(ua)) { browser = "Chrome"; version = m(/Chrome\/([\d.]+)/) || ""; }
  else if (/Safari\//.test(ua) && /Version\//.test(ua)) { browser = "Safari"; version = m(/Version\/([\d.]+)/) || ""; }
  let os = "Other";
  if (/iPhone|iPad|iPod/.test(ua)) os = "iOS " + (m(/OS ([\d_]+)/) || "").replace(/_/g, ".");
  else if (/Android/.test(ua)) os = "Android " + (m(/Android ([\d.]+)/) || "");
  else if (/Mac OS X/.test(ua)) os = "macOS";
  else if (/Windows NT/.test(ua)) os = "Windows";
  else if (/CrOS/.test(ua)) os = "ChromeOS";
  else if (/Linux/.test(ua)) os = "Linux";
  const device = /iPad|Tablet/.test(ua) ? "tablet" : /Mobi|iPhone|Android/.test(ua) ? "mobile" : "desktop";
  return { browser, browser_version: version, os: os.trim(), device };
}
const str = (v: unknown, n = 300) => (v == null || v === "" ? null : String(v).slice(0, n));
const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : null);
const PIXEL = Uint8Array.from(atob("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"), (c) => c.charCodeAt(0));

// The IP address is used only here, for this one lookup, and never stored: what is kept is the city and country, whether
// the visit came through a VPN or proxy (and why we think so), and whether it came from a data centre.
const VPN_NAMES = /nordvpn|expressvpn|surfshark|proton ?(vpn|ag)|mullvad|private internet access|\bpia\b|cyberghost|ipvanish|windscribe|torguard|hide\.?me|purevpn|hotspot shield|tunnelbear|vyprvpn|strongvpn|privado|astrill|ivpn|airvpn|perfect privacy|zenmate|atlas ?vpn|m247|datacamp|cdn77|packethub|tzulo|clouvider|xtom|31173|creanova|zappie|leaseweb|choopa|\bvpn\b|proxy|tor exit/i;
const HOSTING = /amazon|aws|google|microsoft|azure|digitalocean|ovh|hetzner|linode|akamai|cloudflare|oracle|alibaba|tencent|vultr|leaseweb|contabo|choopa|m247|datacamp|fastly|scaleway|upcloud|kamatera|hostinger|ionos|equinix|cogent|psychz|quadranet|colocrossing/i;
async function geo(ip: string, tzOffsetMin: number | null) {
  try {
    const r = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country,country_code,city,timezone,connection,security`, { signal: AbortSignal.timeout(2500) });
    const g = await r.json();
    if (!g.success) return {};
    const net = `${g.connection?.org || ""} ${g.connection?.isp || ""}`;
    const hosting = HOSTING.test(net);
    // VPN / proxy: the network belongs to a VPN or proxy provider, the lookup service flags it, or the browser's clock
    // is set to a different time zone than the place the address points to (a typical sign of a VPN)
    const why: string[] = [];
    const sec = g.security || {};
    if (sec.vpn || sec.proxy || sec.tor || sec.anonymous) why.push("flagged by lookup");
    if (VPN_NAMES.test(net)) why.push("VPN or proxy provider network");
    const ipOff = typeof g.timezone?.offset === "number" ? Math.round(g.timezone.offset / 60) : null;
    if (tzOffsetMin != null && ipOff != null && Math.abs(ipOff - tzOffsetMin) >= 60) why.push("browser time zone differs from the address's");
    return { country: g.country, country_code: g.country_code, city: g.city, is_hosting: hosting, is_proxy: why.length > 0, vpn_reason: why.join("; ") || null };
  } catch { return {}; }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  const cors = { "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0], "Access-Control-Allow-Methods": "POST, GET, OPTIONS", "Access-Control-Allow-Headers": "content-type", "Vary": "Origin" };
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const ua = (req.headers.get("user-agent") || "").slice(0, 600);
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0] || "").trim();
  let b: Record<string, any> = {};
  if (req.method === "GET") {
    const u = new URL(req.url);
    b = { event: "pixel", path: u.searchParams.get("p"), referrer: req.headers.get("referer") };
  } else {
    const text = await req.text();
    if (text.length > 8000) return new Response("too big", { status: 413, headers: cors });
    try { b = JSON.parse(text); } catch { return new Response("bad json", { status: 400, headers: cors }); }
    if (origin && !ORIGINS.includes(origin)) return new Response("forbidden", { status: 403, headers: cors });
  }
  const { kind, agent_name } = classify(ua, !!b.webdriver) as { kind: string; agent_name: string | null };
  let ref_host: string | null = null;
  try { ref_host = b.referrer ? new URL(b.referrer).hostname : null; } catch { /* not a URL */ }
  const row = {
    event: ["view", "leave", "pixel"].includes(b.event) ? b.event : "view",
    path: str(b.path, 400), title: str(b.title, 200), referrer: str(b.referrer, 500), ref_host,
    utm_source: str(b.utm_source, 100), utm_medium: str(b.utm_medium, 100), utm_campaign: str(b.utm_campaign, 100),
    visitor_id: str(b.visitor_id, 40), session_id: str(b.session_id, 40), user_id: /^[0-9a-f-]{36}$/.test(b.user_id || "") ? b.user_id : null,
    kind, agent_name, user_agent: ua || null, ...parseUA(ua),
    ua_brands: str(b.ua_brands, 300), ua_mobile: typeof b.ua_mobile === "boolean" ? b.ua_mobile : null, ua_platform: str(b.ua_platform, 60),
    screen: str(b.screen, 30), viewport: str(b.viewport, 30), dpr: num(b.dpr), color_depth: num(b.color_depth), touch_points: num(b.touch_points),
    cpu_cores: num(b.cpu_cores), memory_gb: num(b.memory_gb), connection: str(b.connection, 30), color_scheme: str(b.color_scheme, 10),
    language: str(b.language, 20), languages: str(b.languages, 200), timezone: str(b.timezone, 60), tz_offset_min: num(b.tz_offset_min),
    webdriver: typeof b.webdriver === "boolean" ? b.webdriver : null, cookies: typeof b.cookies === "boolean" ? b.cookies : null,
    dnt: str(b.dnt, 10), gpc: typeof b.gpc === "boolean" ? b.gpc : null,
    load_ms: num(b.load_ms), time_on_page_s: num(b.time_on_page_s), scroll_pct: num(b.scroll_pct),
    ...(ip ? await geo(ip, num(b.tz_offset_min)) : {}),
  };
  // a normal-looking browser in a data centre that is not a known VPN is almost always an AI agent or other automation
  const rr = row as any;
  if (row.kind === "human" && rr.is_hosting && !/VPN or proxy provider|flagged/.test(rr.vpn_reason || "")) { row.kind = "automation"; row.agent_name = "Cloud browser (data centre network), likely an AI agent"; }
  const { error } = await db.from("visits").insert(row);
  if (error) console.error("insert", error.message);
  if (req.method === "GET") return new Response(PIXEL, { headers: { ...cors, "Content-Type": "image/gif", "Cache-Control": "no-store" } });
  return new Response(null, { status: 204, headers: cors });
});
