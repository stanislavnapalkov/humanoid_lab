// Visit statistics for the site owner (shown only to the admin, at #/admin/stats).
// One small message per page view, and one when the visitor leaves the page (time on page, how far they scrolled),
// goes to the "track" function on Supabase. That function adds the IP address, the approximate place and network
// looked up from it, and sorts the visitor into person / AI agent / AI crawler / search bot / other bot / automation.
// What is sent from here: the page, where the visitor came from, browser and device details, language and time zone,
// a random visitor id kept in this browser, and the account id if signed in. See the Privacy page.
(function () {
  "use strict";
  var cfg = (window.SITE_CONFIG || {}).supabase || {};
  if (!cfg.url) return;
  var END = cfg.url.replace(/\/$/, "") + "/functions/v1/track";
  var ref = (cfg.url.match(/https:\/\/([^.]+)\./) || [])[1];

  function rid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
  function store(s, k) { try { var v = s.getItem(k); if (!v) { v = rid(); s.setItem(k, v); } return v; } catch (e) { return null; } }
  var visitor = store(window.localStorage, "hl_vid");
  var session = store(window.sessionStorage, "hl_sid");
  function userId() {
    try { var t = JSON.parse(localStorage.getItem("sb-" + ref + "-auth-token") || "null"); return (t && t.user && t.user.id) || null; } catch (e) { return null; }
  }
  var q = new URLSearchParams(location.search);
  var firstRef = document.referrer && document.referrer.indexOf(location.host) < 0 ? document.referrer : "";
  var nav = navigator, uad = nav.userAgentData;
  var base = {
    visitor_id: visitor, session_id: session,
    utm_source: q.get("utm_source"), utm_medium: q.get("utm_medium"), utm_campaign: q.get("utm_campaign"),
    ua_brands: uad && uad.brands ? uad.brands.map(function (b) { return b.brand + " " + b.version; }).join(", ") : null,
    ua_mobile: uad ? !!uad.mobile : null, ua_platform: uad ? uad.platform : null,
    screen: screen.width + "x" + screen.height, dpr: window.devicePixelRatio || 1, color_depth: screen.colorDepth,
    touch_points: nav.maxTouchPoints || 0, cpu_cores: nav.hardwareConcurrency || null, memory_gb: nav.deviceMemory || null,
    connection: nav.connection && nav.connection.effectiveType || null,
    color_scheme: window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
    language: nav.language, languages: (nav.languages || []).join(", "),
    timezone: (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return null; } })(),
    tz_offset_min: -new Date().getTimezoneOffset(), webdriver: !!nav.webdriver, cookies: !!nav.cookieEnabled,
    dnt: nav.doNotTrack || window.doNotTrack || null, gpc: nav.globalPrivacyControl === true
  };
  function send(o, beacon) {
    var body = JSON.stringify(Object.assign({}, base, o, { user_id: userId(), viewport: innerWidth + "x" + innerHeight }));
    try {
      if (beacon && nav.sendBeacon) { nav.sendBeacon(END, new Blob([body], { type: "text/plain" })); return; }
      fetch(END, { method: "POST", body: body, keepalive: true, headers: { "content-type": "text/plain" }, mode: "cors", credentials: "omit" }).catch(function () {});
    } catch (e) { /* statistics never break the page */ }
  }
  function pathNow() {
    var p = location.pathname.replace(/^.*\/humanoid_lab/, "").replace(/\/index\.html$/, "/") || "/";
    return p === "/" ? (location.hash || "#/") : p + location.hash;
  }
  var shown = Date.now(), maxScroll = 0, current = null;
  addEventListener("scroll", function () {
    var h = document.documentElement.scrollHeight - innerHeight;
    if (h > 0) maxScroll = Math.max(maxScroll, Math.round((scrollY / h) * 100));
  }, { passive: true });
  function leave() {
    if (!current) return;
    send({ event: "leave", path: current, time_on_page_s: Math.round((Date.now() - shown) / 1000), scroll_pct: maxScroll }, true);
    current = null;
  }
  function view() {
    var p = pathNow();
    if (p === current) return;
    leave();
    current = p; shown = Date.now(); maxScroll = 0;
    var t = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    // the route has drawn its title a moment after the hash changes
    setTimeout(function () {
      send({ event: "view", path: p, title: document.title, referrer: firstRef || null, load_ms: t ? Math.round(t.duration) : null });
      firstRef = "";
    }, 300);
  }
  addEventListener("hashchange", view);
  addEventListener("pagehide", leave);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") leave(); else view(); });
  if (document.readyState === "complete") view(); else addEventListener("load", view);
})();
