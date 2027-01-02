(function () {
  "use strict";
  var main = document.getElementById("main");
  var DATA = { robots: [], guides: [], updated: "" };
  var picked = [];            // robot ids chosen for comparison
  var finderAnswers = { budget: "any", height: "any", lang: "any", task: "any" };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function siteName(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  function robot(id) { return DATA.robots.find(function (r) { return r.id === id; }); }
  function guide(id) { return DATA.guides.find(function (g) { return g.id === id; }); }
  function fullName(r) { return r.maker + " " + r.name; }

  // ---- value formatting: null shows as a red "?" (unverified)
  var UNK = '<span class="red">? unverified</span>';
  function money(v) { return v == null ? null : "$" + v.toLocaleString("en-US"); }
  // a robot's price: one figure, or the listed range ("$13,500 to $73,900"); price_usd is always the lowest listed price
  function priceText(r) {
    if (r.price_usd == null) return null;
    return r.price_max_usd && r.price_max_usd > r.price_usd ? money(r.price_usd) + " to " + money(r.price_max_usd) : money(r.price_usd);
  }
  function shortMoney(v) { return v >= 1000 ? "$" + (Math.round(v / 100) / 10).toString().replace(/\.0$/, "") + "K" : "$" + v; }
  function cardPrice(r) {
    if (r.price_usd == null) return null;
    return r.price_max_usd && r.price_max_usd > r.price_usd ? "from " + shortMoney(r.price_usd) : money(r.price_usd);
  }
  function isNew(r) { return !!r.added && DATA.updated && (Date.parse(DATA.updated) - Date.parse(r.added)) / 864e5 <= 14; }
  // one line per change: "Price $13,500 -> $14,900"
  function changeLines(e) {
    if (e.type !== "changed") return "<li>" + esc(e.text) + "</li>";
    return e.changes.map(function (c) { return "<li><b>" + esc(c.field) + "</b> " + esc(c.from) + ' <span class="arrow">&rarr;</span> ' + esc(c.to) + "</li>"; }).join("") +
      (e.updated && e.updated.length ? '<li class="meta">Updated: ' + esc(e.updated.join(", ")) + "</li>" : "");
  }
  // CC BY 4.0 asks for the publisher's name and a link wherever the data is used
  function datasetCredit(r) {
    var ds = (DATA.datasets || []).filter(function (d) { return !r || (r.other_sources || []).indexOf(d.url) !== -1; });
    if (!ds.length) return "";
    return '<p class="meta dscredit">' + (r ? "Some figures on this page come from " : "Includes data from ") + ds.map(function (d) {
      return '<a href="' + esc(d.url) + '" rel="noopener" target="_blank">' + esc(d.publisher) + "</a>, licensed " + '<a href="' + esc(d.license_url) + '" rel="noopener license" target="_blank">' + esc(d.license) + "</a>";
    }).join("; ") + ". Figures from open data are checked against the makers&rsquo; sites every day.</p>";
  }
  function robotChanges(r) {
    var mine = (DATA.changelog || []).filter(function (e) { return e.robot === r.id; }).slice(0, 5);
    if (!mine.length) return "";
    return '<h2>Recent changes</h2><div class="chrobot">' + mine.map(function (e) {
      return '<div class="chblock"><h3 class="meta">' + esc(e.date) + "</h3><ul class=\"chlist\">" + (e.type === "added" ? "<li>Added to HUMANOID//LAB.</li>" : changeLines(e)) + "</ul></div>";
    }).join("") + '<p class="meta"><a href="#/updates">All changes &rarr;</a></p></div>';
  }
  function updatesPage() {
    var log = DATA.changelog || [], byDay = {}, days = [];
    log.forEach(function (e) { if (!byDay[e.date]) { byDay[e.date] = []; days.push(e.date); } byDay[e.date].push(e); });
    main.innerHTML = '<p class="crumb"><a href="#/robots" title="Back to all robots">&larr; Back</a></p>' + "<h1>What changed</h1><p class=\"lead\">We check every robot's sources each morning. Last check: " + esc(DATA.updated || "?") +
      ". New robots, prices, specs and availability changes are listed here by day.</p>" +
      (days.length ? days.map(function (d, di) {
        var list = byDay[d], added = list.filter(function (e) { return e.type === "added"; }), rest = list.filter(function (e) { return e.type !== "added"; });
        var counts = [added.length ? added.length + " new" : "", rest.length ? rest.length + " changed" : ""].filter(Boolean).join(" · ");
        return '<details class="chday"><summary><span class="chdate">' + esc(d) + '</span><span class="chcount">' + esc(counts) + '</span><span class="chev" aria-hidden="true"></span></summary><div class="chbody">' +
          (added.length ? '<div class="chblock"><h3>New robots (' + added.length + ")</h3><div class=\"chips\">" + added.map(function (e) {
            return robot(e.robot) ? '<a class="tag new" href="#/robot/' + esc(e.robot) + '" title="' + esc(e.maker || "") + '">' + esc(e.name) + "</a>" : '<span class="tag">' + esc(e.name) + "</span>";
          }).join("") + "</div></div>" : "") +
          rest.map(function (e) {
            return '<div class="chblock"><h3>' + (robot(e.robot) ? '<a href="#/robot/' + esc(e.robot) + '">' + esc(e.name) + "</a>" : esc(e.name)) + ' <small class="meta">' + esc(e.maker || "") + "</small></h3><ul class=\"chlist\">" + changeLines(e) + "</ul></div>";
          }).join("") + "</div></details>";
      }).join("") : '<div class="empty">No changes logged yet.</div>');
  }
  function availClass(a) { return a === "For sale" ? "y" : a === "Pre-order" ? "p" : a === "Discontinued" ? "w" : ""; }
  function fmt(v, unit) { return v == null ? null : v + (unit || ""); }
  function langs(r) {
    if (!r.software) return null;
    if (typeof r.software === "string") r.software = { languages: [], ros2: false, sdk: null, notes: r.software }; // tolerate a plain note
    var out = (r.software.languages || []).slice();
    if (r.software.ros2) out.push("ROS 2");
    return out.length ? out.join(", ") : "None public";
  }


  function by(name) { return "@" + esc(name) + (name === "Admin" ? ' <span class="by">site author</span>' : ""); }

  // ---- data loading
  function load() {
    return Promise.all([
      fetch("data/robots.json").then(function (r) { return r.json(); }),
      fetch("data/guides.json").then(function (r) { return r.json(); }),
      fetch("data/community.json").then(function (r) { return r.json(); }).catch(function () { return {}; })
    ]).then(function (res) {
      DATA.community = res[2] || {};
      DATA.robots = res[0].robots;
      DATA.updated = res[0].updated;
      DATA.changelog = res[0].changelog || [];
      DATA.datasets = res[0].datasets || [];
      DATA.guides = res[1].guides;
      document.getElementById("updated").innerHTML = '<a href="#/updates" title="See what changed">DATA UPDATED ' + esc(DATA.updated) + "</a>";
    });
  }


  // ---- feedback: toasts, friendly errors, tap animation
  var toastBox = document.getElementById("toasts");
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  function toast(text, kind, sub) {
    if (!toastBox) return;
    var k = kind || "ok", icon = { ok: "&#10003;", err: "!", xp: "+", lvl: "&#9650;", info: "i" }[k] || "&#10003;";
    var t = document.createElement("div");
    t.className = "toast " + k;
    t.innerHTML = k === "xp" ? '<span class="tt">' + esc(text) + (sub ? " <small>" + esc(sub) + "</small>" : "") + "</span>" : '<span class="ti" aria-hidden="true">' + icon + '</span><span class="tt">' + esc(text) + (sub ? "<small>" + esc(sub) + "</small>" : "") + "</span>";
    toastBox.appendChild(t);
    while (toastBox.children.length > (k === "xp" ? 2 : 4)) toastBox.removeChild(toastBox.firstChild);
    setTimeout(function () { t.classList.add("out"); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 250); }, k === "lvl" ? 4800 : k === "err" ? 5500 : k === "xp" ? 1800 : 2800);
  }
  var FRIENDLY = [
    [/invalid login credentials/i, "That email and password do not match. Check both, or use Forgot password."],
    [/email not confirmed/i, "Please confirm your email first. Open the link we sent you, then sign in."],
    [/already registered|already been registered|already exists/i, "An account with this email already exists. Sign in instead."],
    [/captcha/i, "The human check did not pass. Please try again."],
    [/posting too fast/i, "You are posting too fast. Wait a few minutes and try again."],
    [/rate limit|too many requests|over_.*_rate_limit/i, "Too many attempts in a short time. Wait a few minutes and try again."],
    [/missing oauth secret|provider is not enabled|unsupported provider/i, "This sign-in method is not switched on yet. Use your email and password for now."],
    [/failed to fetch|networkerror|load failed|network request failed/i, "Cannot reach the server. Check your internet connection and try again."],
    [/password should be at least|weak password/i, "That password is too short or too easy to guess. Use at least 8 characters."],
    [/database error/i, "We could not finish that right now. Wait a minute and try again."],
    [/jwt|not authenticated|session.*(missing|expired)/i, "Your session ended. Sign in again, then retry."],
    [/row-level security|violates row/i, "You do not have permission to do that. Sign in with the account that owns it."]
  ];
  function friendly(m) {
    m = String(m == null ? "" : m);
    for (var i = 0; i < FRIENDLY.length; i++) if (FRIENDLY[i][0].test(m)) return FRIENDLY[i][1];
    return m;
  }
  // every button, chip and option "answers" a press with a short pulse
  document.addEventListener("pointerdown", function (e) {
    var el = e.target.closest && e.target.closest(".btn,.fchip,.intent,.copybtn,.linkbtn,.chip,.winchip,.sel-btn,.opts label");
    if (!el || el.disabled) return;
    var t = el.matches(".opts label") ? el.querySelector("span") : el;
    if (!t) return;
    t.classList.remove("tap"); void t.offsetWidth; t.classList.add("tap");
    setTimeout(function () { t.classList.remove("tap"); }, 380);
  });

  // ---- progress: XP, levels, streak, missions (stored on this device)
  var PKEY = "hl_progress_v1";
  var LEVELS = [[0, "Booting"], [30, "Servo"], [80, "Tinkerer"], [160, "Builder"], [300, "Trainer"], [500, "Architect"]];
  var MISSIONS = [
    { id: "match", label: "Get your first robot match", xp: 10, href: "#/finder" },
    { id: "specs3", label: "Open 3 robot spec sheets", xp: 10, href: "#/robots", goal: 3 },
    { id: "compare", label: "Compare robots side by side", xp: 10, href: "#/robots" },
    { id: "guide", label: "Read a training guide", xp: 10, href: "#/guides" },
    { id: "account", label: "Create your account", xp: 15, href: "#/signup" },
    { id: "post", label: "Ask a question or share code", xp: 15, href: "#/forum/new" },
    { id: "reply", label: "Help someone with a reply", xp: 15, href: "#/forum" },
    { id: "streak3", label: "Come back 3 days in a row", xp: 20, goal: 3 }
  ];
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function loadP() {
    var p = null;
    try { p = JSON.parse(localStorage.getItem(PKEY)); } catch (e) { p = null; }
    if (!p || typeof p !== "object") p = {};
    p.xp = +p.xp || 0; p.streak = +p.streak || 0; p.best = +p.best || 0;
    p.days = Array.isArray(p.days) ? p.days : []; p.done = p.done || {}; p.seen = p.seen || {};
    return p;
  }
  var P = loadP(), chipBump = false;
  var syncTimer = null, remoteOK = false;   // remoteOK: the account's progress row is reachable
  // Signed out: progress lives in this browser only. Signed in: it lives in the database (the browser copy is removed).
  function saveP() {
    if (me && remoteOK && FB.saveProgress) {
      clearTimeout(syncTimer);
      syncTimer = setTimeout(function () { FB.saveProgress(P).catch(function () { try { localStorage.setItem(PKEY, JSON.stringify(P)); } catch (e) { /* ignore */ } }); }, 1000);
      return;
    }
    try { localStorage.setItem(PKEY, JSON.stringify(P)); } catch (e) { /* storage blocked: progress lasts for this visit only */ }
  }
  function signedOutProgress() { remoteOK = false; clearTimeout(syncTimer); P = loadP(); refreshProgressUI(); }
  // Combine two progress records without losing anything: the larger value of each counter, union of the rest.
  function mergeP(a, b) {
    var o = { xp: Math.max(a.xp, b.xp), streak: 0, best: Math.max(a.best, b.best), days: [], done: {}, seen: {} };
    var days = {}; a.days.concat(b.days || []).forEach(function (d) { days[d] = 1; });
    o.days = Object.keys(days).sort().slice(-30);
    [a.done, b.done || {}].forEach(function (m) { Object.keys(m).forEach(function (k) { o.done[k] = 1; }); });
    [a.seen, b.seen || {}].forEach(function (m) { Object.keys(m).forEach(function (k) { o.seen[k] = 1; }); });
    // streak: whichever record was visited most recently keeps its streak
    var la = a.days[a.days.length - 1] || "", lb = (b.days || [])[(b.days || []).length - 1] || "";
    o.streak = la === lb ? Math.max(a.streak, b.streak) : la > lb ? a.streak : (+b.streak || 0);
    o.best = Math.max(o.best, o.streak);
    return o;
  }
  function syncProgress() {
    if (!me || !FB.loadProgress) return Promise.resolve();
    return FB.loadProgress().then(function (remote) {
      var r = remote && typeof remote === "object" ? remote : { xp: 0, streak: 0, best: 0, days: [], done: {}, seen: {} };
      r.xp = +r.xp || 0; r.streak = +r.streak || 0; r.best = +r.best || 0; r.days = Array.isArray(r.days) ? r.days : []; r.done = r.done || {}; r.seen = r.seen || {};
      var hadLocal = P.xp > 0;
      P = mergeP(P, r);
      remoteOK = true;
      return FB.saveProgress(P).then(function () {
        try { localStorage.removeItem(PKEY); } catch (e) { /* ignore */ }   // now stored in the account, not in the browser
        if (hadLocal) toast("Progress saved to your account", "info", "LV " + (levelOf(P.xp) + 1) + " · " + P.xp + " XP" + (hadLocal ? " (browser progress merged in)" : ""));
        refreshProgressUI();
      });
    }).catch(function () { remoteOK = false; saveP(); });   // table missing or offline: keep it in the browser for now
  }
  function levelOf(xp) { var i = 0; LEVELS.forEach(function (l, k) { if (xp >= l[0]) i = k; }); return i; }
  function levelInfo() {
    var i = levelOf(P.xp), cur = LEVELS[i][0], nx = LEVELS[i + 1];
    return { n: i + 1, name: LEVELS[i][1], pct: nx ? Math.round((P.xp - cur) / (nx[0] - cur) * 100) : 100, toNext: nx ? nx[0] - P.xp : 0, next: nx ? nx[1] : null };
  }
  function countSeen(prefix) { return Object.keys(P.seen).filter(function (k) { return k.indexOf(prefix) === 0; }).length; }
  function missionDone(id) { return !!P.done[id]; }
  function nextMission() { return MISSIONS.filter(function (m) { return !P.done[m.id]; })[0] || null; }
  // one call per player action: xp (optional), label, once-only key, mission to complete
  function award(o) {
    var xp = o.xp || 0;
    if (o.key) { if (P.seen[o.key]) xp = 0; else P.seen[o.key] = 1; }
    var m = null;
    if (o.mission && !P.done[o.mission]) { m = MISSIONS.filter(function (x) { return x.id === o.mission; })[0]; if (m) P.done[m.id] = 1; }
    var n = xp + (m ? m.xp : 0);
    saveP();
    if (!n) { if (m) refreshProgressUI(); return; }
    var before = levelOf(P.xp);
    P.xp += n; saveP();
    if (n >= 5) toast("+" + n + " XP", "xp", m ? "Mission: " + m.label : o.label);   // small +2 XP steps only move the header bar, so they never cover the page
    var after = levelOf(P.xp);
    if (after > before) setTimeout(function () { toast("Level " + (after + 1) + ": " + LEVELS[after][1], "lvl", "You levelled up. Keep going."); }, 350);
    chipBump = true;
    refreshProgressUI();
  }
  function checkin() {
    var today = dayKey(), last = P.days[P.days.length - 1];
    if (last === today) return;
    var y = new Date(); y.setDate(y.getDate() - 1);
    P.streak = last === dayKey(y) ? P.streak + 1 : 1;
    P.best = Math.max(P.best, P.streak);
    P.days.push(today); P.days = P.days.slice(-30);
    saveP();
    award({ xp: 5, label: !last ? "Welcome aboard" : P.streak > 1 ? "Day " + P.streak + " streak" : "Daily check-in" });
    if (P.streak >= 3) award({ mission: "streak3" });
  }
  function refreshProgressUI() {
    renderAuth();
    var hp = document.getElementById("homeprog"); if (hp) hp.innerHTML = progStrip();
    if (document.getElementById("pg-root")) progressPage();
  }
  function progChip() {
    var L = levelInfo();
    var html = '<a class="chip' + (chipBump ? " bump" : "") + '" href="#/progress" aria-label="Level ' + L.n + " " + esc(L.name) + ", " + P.xp + " XP, " + P.streak + ' day streak. Open your progress.">' +
      "<span>LV " + L.n + '</span><span class="cx">' + P.xp + " XP</span>" + (P.streak > 1 ? '<span class="cs">&#128293; ' + P.streak + "</span>" : "") +
      '<i class="cb" aria-hidden="true"><i style="width:' + L.pct + '%"></i></i></a>';
    chipBump = false;
    return html;
  }
  function progStrip() {
    var L = levelInfo(), nm = nextMission();
    return '<div class="pstrip"><a class="pl" href="#/progress"><b>LV ' + L.n + "</b> " + esc(L.name) + '</a>' +
      '<div class="meter sm" role="progressbar" aria-label="Level progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + L.pct + '"><i style="width:' + L.pct + '%"></i></div>' +
      '<a class="meta pxp" href="#/progress">' + P.xp + " XP" + (L.next ? " &middot; " + L.toNext + " to " + esc(L.next) : " &middot; max level") + "</a>" +
      (nm ? '<span class="pnext">Next: <a href="#/progress/' + nm.id + '">' + esc(nm.label) + "</a> <b>+" + nm.xp + " XP</b></span>" : '<span class="pnext">All missions complete.</span>') + "</div>";
  }
  function missionProgress(m) {
    if (m.id === "specs3") return Math.min(countSeen("robot:"), 3) + "/3";
    if (m.id === "streak3") return Math.min(P.streak, 3) + "/3 days";
    return "";
  }
  function progressPage(focusId) {
    var L = levelInfo(), done = MISSIONS.filter(function (m) { return P.done[m.id]; }).length, pctM = Math.round(done / MISSIONS.length * 100);
    var dots = "";
    for (var i = 6; i >= 0; i--) {
      var d = new Date(); d.setDate(d.getDate() - i);
      var on = P.days.indexOf(dayKey(d)) > -1;
      dots += '<span class="dot' + (on ? " on" : "") + (i === 0 ? " today" : "") + '" title="' + dayKey(d) + (on ? ": visited" : ": no visit") + '"><i>' + "SMTWTFS".charAt(d.getDay()) + "</i></span>";
    }
    main.innerHTML = '<div id="pg-root"></div><h1>Your progress</h1><p class="lead">Earn XP by exploring robots, reading guides and helping in the forum. Come back daily to grow your streak. ' + (me ? "Progress is saved to your account." : "Progress is saved in this browser. Sign in to save it to your account.") + "</p>" +
      '<div class="pgrid">' +
      '<section class="pcard"><span class="fl">Level</span><div class="biglv">LV ' + L.n + " <span>" + esc(L.name) + '</span></div>' +
      '<div class="meter" role="progressbar" aria-label="Level progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + L.pct + '"><i style="width:' + L.pct + '%"></i></div>' +
      '<p class="meta">' + P.xp + " XP" + (L.next ? " &middot; " + L.toNext + " XP to " + esc(L.next) : " &middot; max level reached") + "</p></section>" +
      '<section class="pcard"><span class="fl">Streak</span><div class="biglv">' + P.streak + " <span>day" + (P.streak === 1 ? "" : "s") + '</span></div><div class="dots" aria-label="Last 7 days">' + dots + "</div>" +
      '<p class="meta">Best: ' + P.best + (P.streak ? " &middot; visit tomorrow to make it " + (P.streak + 1) : " &middot; visit again tomorrow to start a streak") + "</p></section>" +
      '<section class="pcard"><span class="fl">Missions</span><div class="biglv">' + done + "/" + MISSIONS.length + " <span>complete</span></div>" +
      '<div class="meter" role="progressbar" aria-label="Missions complete" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pctM + '"><i style="width:' + pctM + '%"></i></div>' +
      '<p class="meta">' + (done === MISSIONS.length ? "Everything done. Nice work." : "Finish them all to reach the next level faster.") + "</p></section></div>" +
      "<h2>Missions</h2><ul class=\"missions\">" + MISSIONS.map(function (m) {
        var ok = !!P.done[m.id], pr = missionProgress(m);
        var name = !ok && m.href ? '<a href="' + m.href + '">' + esc(m.label) + "</a>" : esc(m.label);
        return '<li class="m' + (ok ? " done" : "") + (!ok && m.href ? " link" : "") + (focusId === m.id ? " focus" : "") + '" id="m-' + m.id + '"><span class="mk" aria-hidden="true">' + (ok ? "&#10003;" : "&#9675;") + "</span><span>" + name + (pr && !ok ? "<small>" + pr + "</small>" : "") + "</span><b>" + (ok ? "done" : "+" + m.xp + " XP") + "</b></li>";
      }).join("") + "</ul>" +
      "<h2>How XP works</h2><ul class=\"howxp\"><li>+5 XP for your first visit each day. Visit on consecutive days to grow the streak.</li><li>+2 XP for each new robot spec sheet, +3 for each new guide or comparison.</li><li>+10 XP for a post, +5 for a reply, +3 for marking an answer.</li><li>Each mission pays a one-time bonus.</li></ul>";
    if (focusId) { var fe = document.getElementById("m-" + focusId); if (fe) { try { fe.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" }); } catch (e) { /* ignore */ } } }
  }

  // ---- routing
  // In some preview frames the address-bar hash is not passed through, so keep the
  // current path in memory too and fall back to it.
  try { history.scrollRestoration = "manual"; } catch (e) { /* ignore */ }
  var currentPath = null;
  var trail = [];   // pages visited in this session, so "Back" can return to the page you came from
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#/"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    currentPath = a.getAttribute("href");
    try { location.hash = currentPath; } catch (err) { /* ignore */ }
    route();
  });
  var lastRoute = null;   // the page last drawn, so the hashchange that follows our own navigation does not draw it again
  function route() {
    var h = (currentPath || location.hash).replace(/^#\/?/, "");
    // coming back from GitHub / Google / an email link the address can still hold the sign-in tokens: that is the home page
    if (/(^|&)(access_token|refresh_token|code|error|error_code|type)=/.test(h)) { h = ""; currentPath = "#/"; }
    lastRoute = "#/" + h;
    var parts = h.split("/");
    var page = parts[0] || "home";
    var cur = "#/" + h;
    if (trail[trail.length - 1] !== cur) { trail.push(cur); if (trail.length > 30) trail.shift(); }
    document.querySelectorAll("nav a").forEach(function (a) {
      a.classList.toggle("on", a.getAttribute("href") === "#/" + page);
    });
    var views = { home: home, finder: finder, robots: robots, compare: compare, robot: robotPage, updates: updatesPage, guides: guides, guide: guidePage, progress: progressPage, forum: forum, thread: threadPage, about: textPage("about"), contact: textPage("contact"), privacy: textPage("privacy"), terms: textPage("terms"), signin: signinPage, signout: signoutPage, signup: signupPage, account: accountPage, confirmed: confirmedPage, forgot: forgotPage, reset: resetPage, admin: adminPage };
    (views[page] || notFound)(parts[1]);
    window.scrollTo(0, 0);
    main.classList.remove("pgin"); void main.offsetWidth; main.classList.add("pgin");   // soft fade-in on every page change
    main.focus({ preventScroll: true });
    setMeta(page, parts[1]);
  }
  // text pages (About, Contact, Privacy, Terms) live in js/pages.js
  function textPage(name) { return function () { main.innerHTML = (window.SitePages ? window.SitePages[name]() : "<h1>Page unavailable</h1>"); }; }
  // one clear tab title and one-sentence description per page
  var TITLES = {
    home: ["HUMANOID//LAB: compare and train humanoid robots", "Find the right humanoid robot in a minute, then learn how to train it."],
    finder: ["Robot finder | HUMANOID//LAB", "Answer four quick questions and see which humanoid robots fit your budget, size and software."],
    robots: ["All robots | HUMANOID//LAB", "Every humanoid robot we track, with price, height, battery and software where it is published."],
    compare: ["Compare robots | HUMANOID//LAB", "Put up to three humanoid robots side by side. Unknown specs stay marked."],
    updates: ["What changed | HUMANOID//LAB", "Every change to the robot list: new robots, prices, specs and availability, day by day."],
    robot: ["Robot specs | HUMANOID//LAB", "Specs, official sources and training guides for this humanoid robot."],
    guides: ["Training guides | HUMANOID//LAB", "Starter guides for learning to program and train humanoid robots."],
    guide: ["Guide | HUMANOID//LAB", "A step-by-step training guide for humanoid robots."],
    progress: ["Your progress | HUMANOID//LAB", "Your level, streak and missions on HUMANOID//LAB."],
    forum: ["Forum | HUMANOID//LAB", "Ask questions, share code and show your humanoid robot builds."],
    thread: ["Forum thread | HUMANOID//LAB", "A question, build or code snippet from the HUMANOID//LAB forum."],
    signin: ["Sign in | HUMANOID//LAB", "Sign in to post in the forum and save your progress."],
    confirmed: ["Email confirmed | HUMANOID//LAB", "Your email address is confirmed and your account is ready."],
    account: ["Your account | HUMANOID//LAB", "Download your data or delete your account."],
    signup: ["Sign up | HUMANOID//LAB", "Create a free account to post in the forum and save your progress."],
    forgot: ["Reset your password | HUMANOID//LAB", "Get an email link to choose a new password."],
    reset: ["Choose a new password | HUMANOID//LAB", "Choose a new password for your account."],
    about: ["About | HUMANOID//LAB", "Who made HUMANOID//LAB, who it is for, and what it does."],
    contact: ["Contact and feedback | HUMANOID//LAB", "Report a wrong spec, a bug, or an idea on our GitHub issues page."],
    privacy: ["Privacy policy | HUMANOID//LAB", "What HUMANOID//LAB collects, why, where it is stored, and how you can ask for deletion."],
    terms: ["Terms of use | HUMANOID//LAB", "The simple rules for using HUMANOID//LAB."],
    admin: ["Visit statistics | HUMANOID//LAB", "Admin only."]
  };
  function setMeta(page, param) {
    var t = TITLES[page] || ["Page not found | HUMANOID//LAB", "That page could not be found."], title = t[0];
    if (page === "robot" && robot(param)) title = fullName(robot(param)) + " specs | HUMANOID//LAB";
    if (page === "guide" && guide(param)) title = guide(param).title + " | HUMANOID//LAB";
    document.title = title;
    var m = document.querySelector('meta[name="description"]'); if (m) m.setAttribute("content", t[1]);
  }
  window.addEventListener("hashchange", function () {
    // Before the first page is drawn the address can change under us: coming back from Google / GitHub, Supabase wipes the
    // sign-in tokens out of it. That is not a navigation, and drawing here would draw the home page twice (and restart
    // the headline); the first draw after start-up picks the right page anyway.
    if (!lastRoute) { currentPath = location.hash || null; return; }
    var h = location.hash || "#/";
    if (h === lastRoute || (h === "#" && lastRoute === "#/")) return;   // already drawn by the click or go() that set it
    currentPath = location.hash || null; route();
  });

  // ---- views
  var HERO = "Find your humanoid robot. Then train it.";
  function home() {
    main.innerHTML =
      '<h1 class="typed-wrap" aria-label="' + HERO + '"><span class="ghost" aria-hidden="true">' + HERO + '</span><span id="typed" class="cursor" aria-hidden="true"></span></h1>' +
      '<p class="lead">Answer four quick questions, see matching humanoid robots side by side, then learn how to train them. ' +
      DATA.robots.length + ' robots tracked. Specs refresh every day.</p>' +
      '<div id="homeprog" title="Open your progress">' + progStrip() + '</div>' +
      '<div class="ctas"><a class="btn" href="#/finder">Start the finder</a><a class="btn ghost" href="#/robots">Browse all robots</a></div>' +
      '<h2>Newest guides</h2><div class="grid">' + DATA.guides.map(guideCard).join("") + "</div>" +
      // the KAGE LB-2 teardown's auto tour, under the guides, playing and repeating; the whole frame links to the full teardown
      '<h2>Live 3D teardown</h2><a class="hometour" href="teardown/kage-lb-2.html" aria-label="Open the KAGE LB-2 3D teardown">' +
      '<span class="ht-frame"><iframe data-src="teardown/kage-lb-2.html#kiosk" title="KAGE LB-2 3D teardown, auto tour" tabindex="-1" aria-hidden="true"></iframe></span>' +
      '<span class="td-cta"><b>KAGE LB-2 &middot; open the full teardown &rarr;</b><small>KAGE LB-2 is HUMANOID//LAB&rsquo;s own concept robot, built around <b>Tendon Drive</b>: artificial muscles pull every joint through tendons, as in a body, and you can watch each tendon glow with its load. Human-like joints, a heel-to-toe walk, a thumb that holds a glass the way a person does. 1.73&nbsp;m, 61&nbsp;kg. Watch it walk, charge and pick up a glass, then open its head, torso, arm, hand, leg or foot. Performance numbers follow Figure&nbsp;03&rsquo;s published specs. On a phone it opens full screen.</small></span></a>' +
      // credit for the simulator code (MIT licence: the notice travels with it, see teardown/LICENSE-teardown.txt)
      '<p class="htcredit">Built with <a href="https://github.com/elvarofficial/teardown" rel="noopener" target="_blank">teardown</a> and <a href="https://threejs.org" rel="noopener" target="_blank">three.js</a> &middot; <a href="#/about">MIT licenses</a></p>';
    typeText(document.getElementById("typed"), HERO, startTour);
    document.getElementById("homeprog").onclick = function (e) { if (!(e.target.closest && e.target.closest("a"))) go("#/progress"); };
  }

  // The headline types itself every time the home page opens (first visit, refresh, the logo). One letter per step and
  // never more, so a busy moment (the page loading, sign-in finishing) only pauses it, it never jumps ahead or shows the
  // whole line at once. It waits for the fonts and the first painted frame before the first letter.
  var typing = { el: null, i: 0, active: false };
  function typeText(el, text, done) {
    var MS = 38;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = text; if (done) done(); return; }
    var carry = typing.active;   // the home page drawn again mid-way: carry on from the same letter
    typing.el = el; typing.active = true;
    if (!carry) typing.i = 0;
    el.textContent = text.slice(0, typing.i);
    var last = 0;
    var step = function (now) {
      if (typing.el !== el || !document.body.contains(el)) { if (typing.el === el) typing.active = false; return; }
      if (!last || now - last >= MS) {
        last = last && now - last < MS * 2 ? last + MS : now;
        typing.i++;
        el.textContent = text.slice(0, typing.i);
      }
      if (typing.i < text.length) requestAnimationFrame(step);
      else { typing.active = false; if (done) done(); }
    };
    var begin = function () { requestAnimationFrame(function () { requestAnimationFrame(step); }); };
    if (carry) return begin();
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    var started = false, go1 = function () { if (!started) { started = true; setTimeout(begin, 140); } };
    fonts.then(go1, go1); setTimeout(go1, 600);
  }
  // The live 3D tour loads in a frame that shares this page's thread, so it starts once the headline is written and the
  // browser is idle: nothing on the home page jumps while it boots
  function startTour() {
    var f = document.querySelector(".ht-frame iframe[data-src]");
    if (!f) return;
    var go2 = function () { if (document.body.contains(f) && !f.src) f.src = f.getAttribute("data-src"); };
    setTimeout(function () { if (window.requestIdleCallback) requestIdleCallback(go2, { timeout: 1500 }); else go2(); }, 250);
  }

  function guideCard(g, i) {
    return '<article class="card gcard" style="--i:' + i + '"><span class="maker">' + esc(g.level) + "</span>" +
      '<h3><a class="title" href="#/guide/' + esc(g.id) + '">' + esc(g.title) + "</a></h3><p>" + esc(g.summary) + "</p></article>";
  }

  function finder() {
    function opt(name, val, label) {
      return '<label><input type="radio" name="' + name + '" value="' + val + '"' + (finderAnswers[name] === val ? " checked" : "") + "><span>" + label + "</span></label>";
    }
    main.innerHTML =
      "<h1>Robot finder</h1><p class=\"lead\">Four questions. Robots with missing data stay in the list and are marked <b class=\"red\">?</b> (the maker has not published it yet), so you never lose a match by accident.</p>" +
      '<form class="finder" id="ff">' +
      '<fieldset><legend>1. <span>What is your budget?</span></legend><div class="opts">' +
      opt("budget", "any", "Any") + opt("budget", "20000", "Under $20K") + opt("budget", "50000", "Under $50K") + opt("budget", "100000", "Under $100K") + "</div></fieldset>" +
      '<fieldset><legend>2. <span>How tall?</span></legend><div class="opts">' +
      opt("height", "any", "Any") + opt("height", "small", "Small (under 150 cm)") + opt("height", "human", "Human size (150 cm and up)") + "</div></fieldset>" +
      '<fieldset><legend>3. <span>Which programming language or software do you need?</span></legend><div class="opts">' +
      opt("lang", "any", "Any") + opt("lang", "Python", "Python") + opt("lang", "C++", "C++") + opt("lang", "ROS 2", "ROS 2") + "</div></fieldset>" +
      '<fieldset><legend>4. <span>What should it do at home?</span></legend><div class="opts">' +
      opt("task", "any", "Any") + opt("task", "laundry", "Laundry (wash, fold, put away)") + "</div></fieldset>" +
      "</form><div id=\"results\"></div>";
    var form = document.getElementById("ff");
    form.addEventListener("change", function () {
      ["budget", "height", "lang", "task"].forEach(function (n) { finderAnswers[n] = form.elements[n].value; });
      renderResults();
      award({ label: "First match", mission: "match" });
    });
    renderResults();
  }

  // Returns "yes" | "no" | "unknown" for one question
  function match(r, a) {
    var out = [];
    if (a.budget !== "any") out.push(r.price_usd == null ? "unknown" : r.price_usd <= +a.budget ? "yes" : "no");
    if (a.height !== "any") {
      if (r.height_cm == null) out.push("unknown");
      else out.push((a.height === "small" ? r.height_cm < 150 : r.height_cm >= 150) ? "yes" : "no");
    }
    if (a.lang !== "any") {
      if (!r.software) out.push("unknown");
      else {
        var has = a.lang === "ROS 2" ? r.software.ros2 : r.software.languages.indexOf(a.lang) > -1;
        out.push(has ? "yes" : "no");
      }
    }
    // a home task counts only when the maker has shown the robot doing it; robots without that are left out
    if (a.task && a.task !== "any") out.push(r.tasks && r.tasks[a.task] ? "yes" : "no");
    if (out.indexOf("no") > -1) return "no";
    return out.indexOf("unknown") > -1 ? "unknown" : "yes";
  }

  function renderResults() {
    var scored = DATA.robots.map(function (r) { return { r: r, m: match(r, finderAnswers) }; })
      .filter(function (x) { return x.m !== "no"; })
      .sort(function (a, b) { return (a.m === "yes" ? 0 : 1) - (b.m === "yes" ? 0 : 1); });
    var box = document.getElementById("results");
    var asked = ["budget", "height", "lang", "task"].filter(function (n) { return finderAnswers[n] !== "any"; });
    var unknownN = scored.filter(function (x) { return x.m === "unknown"; }).length;
    var taskNote = finderAnswers.task === "laundry" ? '<p class="notice">No humanoid you can buy does a whole load of laundry on its own yet. These are the robots whose makers have shown them doing laundry at home; check how each one does it before you buy.</p>' : "";
    box.innerHTML = bestMatch(scored, asked) + taskNote +
      "<h2>" + scored.length + " match" + (scored.length === 1 ? "" : "es") + "</h2>" +
      (unknownN && asked.length ? '<p class="meta">' + unknownN + " robot" + (unknownN === 1 ? " has" : "s have") + " answers the maker has not published, so we cannot be sure they fit. They are listed after the sure matches.</p>" : "") +
      (scored.length ? '<div class="grid">' + scored.map(function (x, i) { return robotCard(x.r, i, x.m); }).join("") + "</div>"
        : '<div class="empty">No robots match. Try a higher budget' + (finderAnswers.task !== "any" ? ", set the task to Any" : "") + " or a different language.</div>") +
      compareBar();
    wirePicks(box);
  }


  function bestMatch(scored, asked) {
    if (!asked.length) return '<p class="bm hint"><b>Pick an answer above</b> and we will name your best match.</p>';
    var known = function (r) { return [r.price_usd, r.height_cm, r.software].filter(function (v) { return v != null; }).length; };
    var sure = scored.filter(function (x) { return x.m === "yes"; }).sort(function (a, b) { return known(b.r) - known(a.r) || (a.r.availability === "For sale" ? 0 : 1) - (b.r.availability === "For sale" ? 0 : 1); });
    if (!sure.length) return '<p class="bm hint"><b>No sure match yet.</b> Try a higher budget' + (finderAnswers.task !== "any" ? ", set the task to Any" : "") + " or another language.</p>";
    var r = sure[0].r, a = finderAnswers, why = [];
    if (a.budget !== "any") why.push("from " + money(r.price_usd) + ", under $" + (+a.budget / 1000) + "K");
    if (a.height !== "any") why.push(r.height_cm + " cm");
    if (a.lang !== "any") why.push(a.lang);
    if (a.task === "laundry") why.push("laundry shown by the maker");
    return '<a class="bm" href="#/robot/' + esc(r.id) + '"><span class="fl">Best match for you</span><b>' + esc(r.maker) + " " + esc(r.name) + '</b><span class="fmeta">' + esc(why.join(" · ")) + ". Open the spec sheet &rarr;</span></a>";
  }

  // Round monogram badge for each maker: the same style for all, drawn from the company's initials (not their logos).
  var BADGE = { "1X Technologies": "1X", "AgiBot": "AB", "Agility Robotics": "AR", "Apptronik": "AP", "Boston Dynamics": "BD", "Figure AI": "FA", "NEURA Robotics": "NR", "Tesla": "TE", "UBTECH Robotics": "UB", "Unitree Robotics": "UR", "Wandercraft": "WC", "Xiaomi": "XM" };
  function makerBadge(maker) {
    var t = BADGE[maker] || String(maker).split(/\s+/).map(function (w) { return w.charAt(0); }).join("").slice(0, 2).toUpperCase();
    return '<span class="mbadge" title="' + esc(maker) + '" aria-hidden="true">' + esc(t) + "</span>";
  }
  function robotCard(r, i, m, noPick) {
    var tags = (isNew(r) ? '<span class="tag new" title="Added ' + esc(r.added) + '">New</span>' : "") + '<span class="tag ' + availClass(r.availability) + '">' + esc(r.availability) + "</span>" + (r.teardown ? '<span class="tag y" title="Has a 3D teardown">3D</span>' : "") +
      (m === "unknown" ? '<span class="tag r" title="The maker has not published this yet">some answers unknown</span>' : "") +
      (r.status === "needs_review" ? '<span class="tag w" title="We are double-checking these specs">specs being checked</span>' : "");
    return '<article class="card rc" style="--i:' + i + '">' + makerBadge(r.maker) + '<span class="maker">' + esc(r.maker) + "</span>" +
      '<h3><a class="title" href="#/robot/' + esc(r.id) + '">' + esc(r.name) + "</a></h3><p>" + esc(r.summary) + "</p>" +
      '<div class="tags">' + tags + "</div>" +
      '<div class="tags"><span class="tag">' + (cardPrice(r) || "price ?") + "</span><span class=\"tag\">" + (fmt(r.height_cm, " cm") || "height ?") + "</span>" +
      (r.country ? '<span class="tag" title="Country of the maker">' + esc(r.country) + "</span>" : "") + (r.form && r.form !== "Bipedal" ? '<span class="tag">' + esc(r.form) + "</span>" : "") + "</div>" +
      (noPick ? "" : '<label class="pick"><input type="checkbox" data-id="' + esc(r.id) + '"' + (picked.indexOf(r.id) > -1 ? " checked" : "") + "> Add to compare</label>") + "</article>";
  }

  function compareBar() {
    return '<div class="bar" id="bar"><span id="barText"></span><a id="barBtn" class="btn" href="#/compare/' + picked.join(",") + '">Compare</a></div>';
  }
  function updateBar() {
    var t = document.getElementById("barText"), b = document.getElementById("barBtn");
    if (!t) return;
    t.textContent = picked.length + " selected (choose 2 or 3)";
    b.href = "#/compare/" + picked.join(",");
    var ok = picked.length >= 2;
    b.setAttribute("aria-disabled", String(!ok));
    b.classList.toggle("ready", ok);
    b.style.opacity = ok ? 1 : 0.35;
    b.style.pointerEvents = ok ? "auto" : "none";
  }
  function wirePicks(scope) {
    scope.querySelectorAll(".pick input").forEach(function (cb) {
      cb.addEventListener("change", function () {
        var id = cb.dataset.id, at = picked.indexOf(id), r = robot(id), nm = r ? r.name : id;
        if (cb.checked) {
          if (picked.length >= 3) { cb.checked = false; toast("Compare holds up to 3 robots", "err", "Untick one first, then add " + nm + "."); return; }
          picked.push(id);
          toast("Added " + nm, "ok", picked.length + " of 3 selected" + (picked.length === 1 ? ". Pick one more to compare." : ". Tap Compare when ready."));
        } else if (at > -1) { picked.splice(at, 1); toast("Removed " + nm, "info", picked.length + " of 3 selected"); }
        updateBar();
      });
    });
    updateBar();
  }

  // ---- form Select component: label above a styled dropdown, same look everywhere
  function selectField(o) {
    return '<label class="sel" for="' + esc(o.id) + '"><span class="sellabel">' + esc(o.label) + '</span><span class="selbox"><select id="' + esc(o.id) + '">' +
      o.options.map(function (op) { return '<option value="' + esc(op[0]) + '"' + (op[0] === o.value ? " selected" : "") + ">" + esc(op[1]) + "</option>"; }).join("") + "</select></span></label>";
  }
  var robotSort = "default";
  var SORTS = [["default", "Featured order"], ["price_asc", "Price: low to high"], ["price_desc", "Price: high to low"], ["height_desc", "Height: tall to short"], ["height_asc", "Height: short to tall"], ["name", "Name: A to Z"]];
  function sortedRobots(mode) {
    var list = DATA.robots.slice(), key = { price_asc: "price_usd", price_desc: "price_usd", height_asc: "height_cm", height_desc: "height_cm" }[mode];
    if (mode === "name") return list.sort(function (a, b) { return fullName(a).localeCompare(fullName(b)); });
    if (!key) return list;
    var dir = /_desc$/.test(mode) ? -1 : 1;
    return list.sort(function (a, b) {   // robots with no published value always go last
      var x = a[key], y = b[key];
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      return (x - y) * dir;
    });
  }
  var robotFilter = { avail: "any" };
  function countOpts(key, allLabel) {
    var n = {};
    DATA.robots.forEach(function (r) { if (r[key]) n[r[key]] = (n[r[key]] || 0) + 1; });
    return [["any", allLabel]].concat(Object.keys(n).sort(function (a, b) { return n[b] - n[a] || a.localeCompare(b); }).map(function (k) { return [k, k + " (" + n[k] + ")"]; }));
  }
  function robots() {
    main.innerHTML = "<h1>All robots</h1><p class=\"lead\">" + DATA.robots.length + " humanoids tracked, checked " + esc(DATA.updated || "") + ' (<a href="#/updates">what changed</a>). Tick up to three to compare.</p>' +
      '<div class="availbtns" role="group" aria-label="Quick filter by availability">' + [["any", "All"], ["For sale", "For sale"], ["Pre-order", "Pre-order"], ["Enterprise", "Enterprise"], ["Not for sale", "Not for sale"]].map(function (b) {
        var n = b[0] === "any" ? DATA.robots.length : DATA.robots.filter(function (r) { return r.availability === b[0]; }).length;
        return '<button type="button" class="availbtn ' + ({ "For sale": "y", "Pre-order": "p", "Enterprise": "e", "Not for sale": "n" }[b[0]] || "") + '" data-avail="' + esc(b[0]) + '" aria-pressed="' + (robotFilter.avail === b[0]) + '">' + esc(b[1]) + ' <span class="n">' + n + "</span></button>";
      }).join("") + "</div>" +
      '<div class="toolrow sortrow filters">' +
      selectField({ id: "robotsort", label: "Sort by", value: robotSort, options: SORTS }) + "</div>" +
      '<p class="meta" id="sortnote" aria-live="polite"></p>' +
      '<div class="grid" id="rgrid"></div>' + datasetCredit() + compareBar();
    function syncAvail() {
      main.querySelectorAll(".availbtn").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-avail") === robotFilter.avail)); });
    }
    function paint() {
      syncAvail();
      var list = sortedRobots(robotSort).filter(function (r) {
        return robotFilter.avail === "any" || r.availability === robotFilter.avail;
      }), grid = document.getElementById("rgrid");
      grid.innerHTML = list.length ? list.map(function (r, i) { return robotCard(r, i, "yes"); }).join("") : '<div class="empty">No robot matches these filters.</div>';
      var unknownN = /^(price|height)/.test(robotSort) ? list.filter(function (r) { return r[/^price/.test(robotSort) ? "price_usd" : "height_cm"] == null; }).length : 0;
      document.getElementById("sortnote").textContent = (list.length !== DATA.robots.length ? "Showing " + list.length + " of " + DATA.robots.length + ". " : "") +
        (unknownN ? unknownN + " robot" + (unknownN === 1 ? " has" : "s have") + " no published " + (/^price/.test(robotSort) ? "price" : "height") + " yet and " + (unknownN === 1 ? "is" : "are") + " listed last." : "");
      wirePicks(main);
    }
    document.getElementById("robotsort").addEventListener("change", function (e) { robotSort = e.target.value; paint(); });
    main.querySelectorAll(".availbtn").forEach(function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-avail");
        robotFilter.avail = (robotFilter.avail === v && v !== "any") ? "any" : v;
        paint();
      });
    });
    paint();
  }

  function row(label, vals, i) {
    return '<tr style="--i:' + i + '"><th scope="row">' + label + "</th>" + vals.map(function (v) {
      return v ? "<td>" + v + "</td>" : '<td class="unk">? unverified</td>';
    }).join("") + "</tr>";
  }

  function compare(ids) {
    var list = (ids || "").split(",").map(robot).filter(Boolean).slice(0, 3);
    if (list.length < 2) {
      main.innerHTML = '<h1>Compare</h1><div class="empty">Pick 2 or 3 robots first. <a href="#/finder">Open the finder</a> or <a href="#/robots">browse all</a>.</div>';
      return;
    }
    picked = list.map(function (r) { return r.id; });
    award({ xp: 3, label: "New comparison", key: "cmp:" + picked.slice().sort().join("+"), mission: "compare" });
    var head = "<tr><th></th>" + list.map(function (r) {
      return '<th scope="col"><a href="#/robot/' + esc(r.id) + '">' + esc(fullName(r)) + "</a></th>";
    }).join("") + "</tr>";
    var rows = [
      row("Availability", list.map(function (r) { return esc(r.availability) + "<small>" + esc(r.availability_note || "") + "</small>"; }), 0),
      row("Price", list.map(function (r) { var p = priceText(r); return (p ? p : "") + (r.price_note ? "<small>" + esc(r.price_note) + "</small>" : "") || null; }), 1),
      row("Country", list.map(function (r) { return r.country ? esc(r.country) : null; }), 1),
      row("Type", list.map(function (r) { return r.form ? esc(r.form) : null; }), 1),
      row("Height", list.map(function (r) { return fmt(r.height_cm, " cm"); }), 2),
      row("Weight", list.map(function (r) { return fmt(r.weight_kg, " kg"); }), 3),
      row("Battery", list.map(function (r) { return fmt(r.battery_hours, " hours"); }), 4),
      row("Payload", list.map(function (r) { return fmt(r.payload_kg, " kg"); }), 5),
      row("Degrees of freedom", list.map(function (r) { return fmt(r.dof); }), 6),
      row("Languages and software", list.map(function (r) {
        var l = langs(r);
        return l ? esc(l) + (r.software && r.software.notes ? "<small>" + esc(r.software.notes) + "</small>" : "") : null;
      }), 7),
      row("Official sources", list.map(function (r) {
        return r.sources.map(function (s, k) { return '<a href="' + esc(s) + '" rel="noopener" target="_blank">' + esc(siteName(s) || "source " + (k + 1)) + "</a>"; }).join("<br>") +
          (r.sources.length ? "" : "<small>Not yet confirmed by the maker.</small>") + (r.spec_note ? "<small>" + esc(r.spec_note) + "</small>" : "");
      }), 8)
    ].join("");
    main.innerHTML = '<p class="crumb"><a href="#/finder">&larr; Finder</a></p><h1>Side by side</h1>' +
      '<div class="tablewrap"><table><thead>' + head + "</thead><tbody>" + rows + "</tbody></table></div>" +
      '<p class="notice">Red <b class="red">?</b> means the maker has not published it or this site has not verified it yet. Estimates are labeled as estimates.</p>';
  }

  // "Back" returns to the page you came from; with no history (opened by link or after a refresh) it goes to the parent list
  function backCrumb(fallbackHref, fallbackLabel) {
    var cur = trail[trail.length - 1], prev = "";
    for (var i = trail.length - 2; i >= 0; i--) if (trail[i] !== cur) { prev = trail[i]; break; }
    return prev ? '<p class="crumb"><a href="' + esc(prev) + '" title="Back to the page you came from">&larr; Back</a></p>'
      : '<p class="crumb"><a href="#' + fallbackHref.replace(/^#/, "") + '">&larr; ' + esc(fallbackLabel) + "</a></p>";
  }
  // the 3D teardown: a separate page (WebGL, its own script) linked from the robot's spec sheet
  function teardownBlock(r) {
    var td = r.teardown;
    if (!td || !/^teardown\/[a-z0-9-]+\.html$/.test(td.url)) return "";
    var img = /^teardown\/[a-z0-9-]+\.(jpg|png)$/.test(td.image || "") ? td.image : "";
    return '<h2>3D teardown</h2><a class="teardown" href="' + esc(td.url) + '">' +
      (img ? '<img src="' + esc(img) + '" alt="KAGE LB-2 3D model with its torso opened" loading="lazy" width="1600" height="900">' : "") +
      '<span class="td-cta"><b>KAGE LB-2 &middot; open the 3D teardown &rarr;</b><small>Walk it, dock it on the charger, grip a glass, watch its tendons glow with the load, open six assemblies. ' + esc(td.note || "") + "</small></span></a>";
  }
  function robotPage(id) {
    var r = robot(id);
    if (!r) return notFound();
    var specs = [
      ["Price", priceText(r)], ["Country", r.country], ["Type", r.form], ["Height", fmt(r.height_cm, " cm")], ["Weight", fmt(r.weight_kg, " kg")],
      ["Battery", fmt(r.battery_hours, " h")], ["Payload", fmt(r.payload_kg, " kg")], ["DOF", fmt(r.dof)], ["Software", langs(r)]
    ].map(function (s) {
      return "<div><span>" + s[0] + "</span><b" + (s[1] ? "" : ' class="unk"') + ">" + (s[1] ? esc(s[1]) : "?") + "</b></div>";
    }).join("");
    award({ xp: 2, label: "Spec sheet explored", key: "robot:" + r.id });
    if (countSeen("robot:") >= 3) award({ mission: "specs3" });
    main.innerHTML = backCrumb("#/robots", "All robots") +
      '<span class="maker tag">' + esc(r.maker) + "</span><h1>" + esc(r.name) + '</h1><p class="lead">' + esc(r.summary) + "</p>" +
      '<div class="tags"><span class="tag ' + availClass(r.availability) + '">' + esc(r.availability) + '</span><span class="tag">checked ' + esc(r.last_checked) + "</span>" +
      (r.status === "needs_review" ? '<span class="tag w" title="We are double-checking these specs">specs being checked</span>' : "") + "</div>" +
      '<div class="spec">' + specs + "</div>" +
      (/class="unk"/.test(specs) ? '<p class="legend"><b class="red">?</b> means the maker has not published this yet. We check again every day.' + (r.status === "needs_review" ? " <b>Specs being checked</b> means we are still double-checking the numbers shown." : "") + "</p>" : "") +
      "<p>" + esc(r.availability_note || "") + "</p><p>" + esc(r.price_note || "") + "</p>" +
      (r.software && r.software.notes ? "<p>" + esc(r.software.notes) + "</p>" : "") +
      (r.spec_note ? '<p class="notice">' + esc(r.spec_note) + "</p>" : "") +
      (r.tasks && r.tasks.laundry ? '<h2>Home tasks</h2><p><b>Laundry.</b> ' + esc(r.tasks.laundry.note) + ' <a href="' + esc(r.tasks.laundry.source) + '" rel="noopener" target="_blank">Maker&rsquo;s page</a></p>' : "") +
      teardownBlock(r) +
      robotChanges(r) + datasetCredit(r) +
      "<h2>Official sources</h2>" + (r.sources.length ? "<ul>" + r.sources.map(function (s) { return '<li><a href="' + esc(s) + '" rel="noopener" target="_blank">' + esc(s) + "</a></li>"; }).join("") + "</ul>"
        : '<p class="meta">Not confirmed on the maker&rsquo;s own site yet. The numbers come from the sources below; our daily check adds the official page once it confirms them.</p>') +
      ((r.other_sources || []).length ? "<h3>Other sources (not official)</h3><ul>" + r.other_sources.map(function (s) { return '<li><a href="' + esc(s) + '" rel="noopener" target="_blank">' + esc(s) + "</a></li>"; }).join("") + "</ul>" : "") +
      "<h2>Training guides</h2><div class=\"grid\">" + r.guides.map(function (gid) { return guide(gid); }).filter(Boolean).map(guideCard).join("") + "</div>" +
      '<h2>Discussion</h2><div class="comments" id="comments"></div>';
    mountDiscussion("robot:" + r.id);
  }

  function guides() {
    main.innerHTML = "<h1>Training guides</h1><p class=\"lead\">Starter guides. Add your corrections and tips in the discussion under each one.</p>" +
      '<div class="grid">' + DATA.guides.map(guideCard).join("") + "</div>";
  }

  function guidePage(id) {
    var g = guide(id);
    if (!g) return notFound();
    award({ xp: 3, label: "Guide opened", key: "guide:" + g.id, mission: "guide" });
    main.innerHTML = backCrumb("#/guides", "Guides") + '<article class="guide"><span class="tag y">' + esc(g.level) + "</span><h1>" + esc(g.title) + '</h1><p class="lead">' + esc(g.summary) + "</p>" +
      g.sections.map(function (s) { return "<h2>" + esc(s.h) + "</h2>" + s.p.map(function (p) { return "<p>" + esc(p) + "</p>"; }).join(""); }).join("") +
      '</article><h2>Discussion</h2><div class="comments" id="comments"></div>';
    mountDiscussion("guide:" + g.id);
  }

  function notFound() {
    main.innerHTML = window.SitePages ? window.SitePages.notfound() : '<h1>404</h1><div class="empty">Nothing here. <a href="#/">Go home</a>.</div>';
  }

  // ---- accounts + forum (see js/forum-backend.js)
  var FB = window.ForumBackend;
  var me = null;

  function go(path) {
    currentPath = path;
    try { location.hash = path; } catch (e) { /* preview frames may block this */ }
    route();
  }
  function when(iso) {
    var t = Date.parse(iso); if (isNaN(t)) return String(iso || "");
    var sec = Math.max(0, (Date.now() - t) / 1000);
    if (sec < 60) return "just now";
    if (sec < 3600) return Math.floor(sec / 60) + " min ago";
    if (sec < 86400) return Math.floor(sec / 3600) + " h ago";
    if (sec < 604800) return Math.floor(sec / 86400) + " d ago";
    return String(iso).slice(0, 10);
  }
  function topicLabel(t) {
    if (!t || t === "general") return "General";
    var p = t.split(":");
    if (p[0] === "robot") { var r = robot(p[1]); return r ? "Robot: " + fullName(r) : t; }
    if (p[0] === "guide") { var g = guide(p[1]); return g ? "Guide: " + g.title : t; }
    return t;
  }
  function topicOptions(sel) {
    var o = [["general", "General"]];
    DATA.robots.forEach(function (r) { o.push(["robot:" + r.id, "Robot: " + fullName(r)]); });
    DATA.guides.forEach(function (g) { o.push(["guide:" + g.id, "Guide: " + g.title]); });
    return o;
  }

  // ---- loading overlay for forum actions (appears after 150 ms so quick actions do not flicker)
  var loadCount = 0, loadTimer = null;
  function overlayEl() {
    var o = document.getElementById("loading");
    if (!o) {
      o = document.createElement("div");
      o.id = "loading"; o.className = "loading"; o.hidden = true;
      o.setAttribute("role", "status"); o.setAttribute("aria-live", "polite");
      o.innerHTML = '<div class="loadbox"><span class="spin" aria-hidden="true"></span><span id="loadtxt">Loading...</span></div>';
      document.body.appendChild(o);
    }
    return o;
  }
  function withLoading(promise, label) {
    var o = overlayEl();
    loadCount++;
    document.getElementById("loadtxt").textContent = label || "Loading...";
    if (loadCount === 1) loadTimer = setTimeout(function () { o.hidden = false; document.body.setAttribute("aria-busy", "true"); }, 150);
    function done() {
      loadCount = Math.max(0, loadCount - 1);
      if (loadCount === 0) { clearTimeout(loadTimer); o.hidden = true; document.body.removeAttribute("aria-busy"); }
    }
    return Promise.resolve(promise).then(function (v) { done(); return v; }, function (e) { done(); throw e; });
  }

  // ---- Select component: styled listbox with keyboard support; holds its value in a hidden input
  function selectHTML(name, options, selected, label) {
    var cur = options.filter(function (o) { return o[0] === selected; })[0] || options[0];
    return '<div class="select" data-select>' +
      '<input type="hidden" name="' + esc(name) + '" value="' + esc(cur[0]) + '">' +
      '<button type="button" class="sel-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="' + esc(label || name) + '"><span class="sel-val">' + esc(cur[1]) + '</span><span class="sel-arrow" aria-hidden="true">&#9662;</span></button>' +
      '<ul class="sel-list" role="listbox" tabindex="-1" hidden>' +
      options.map(function (o) { return '<li role="option" data-v="' + esc(o[0]) + '" aria-selected="' + (o[0] === cur[0]) + '">' + esc(o[1]) + "</li>"; }).join("") +
      "</ul></div>";
  }
  function initSelects(root) {
    Array.prototype.forEach.call(root.querySelectorAll("[data-select]"), function (box) {
      var btn = box.querySelector(".sel-btn"), list = box.querySelector(".sel-list"), input = box.querySelector("input");
      var items = Array.prototype.slice.call(list.children), active = 0;
      function mark(i) {
        active = Math.max(0, Math.min(items.length - 1, i));
        items.forEach(function (li, k) { li.classList.toggle("active", k === active); });
        items[active].scrollIntoView({ block: "nearest" });
      }
      function open() {
        list.hidden = false; btn.setAttribute("aria-expanded", "true");
        mark(items.map(function (li) { return li.getAttribute("data-v"); }).indexOf(input.value));
        list.focus();
      }
      function close(focusBtn) { list.hidden = true; btn.setAttribute("aria-expanded", "false"); if (focusBtn) btn.focus(); }
      function pick(i) {
        input.value = items[i].getAttribute("data-v");
        btn.querySelector(".sel-val").textContent = items[i].textContent;
        items.forEach(function (li, k) { li.setAttribute("aria-selected", k === i); });
        close(true);
      }
      btn.addEventListener("click", function () { list.hidden ? open() : close(true); });
      btn.addEventListener("keydown", function (e) { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); open(); } });
      list.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown") { e.preventDefault(); mark(active + 1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); mark(active - 1); }
        else if (e.key === "Home") { e.preventDefault(); mark(0); }
        else if (e.key === "End") { e.preventDefault(); mark(items.length - 1); }
        else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(active); }
        else if (e.key === "Escape") { e.preventDefault(); close(true); }
        else if (e.key === "Tab") { close(false); }
        else if (e.key.length === 1) {
          var ch = e.key.toLowerCase();
          for (var k = 1; k <= items.length; k++) { var j = (active + k) % items.length; if (items[j].textContent.toLowerCase().replace(/^(robot|guide): /, "").charAt(0) === ch) { mark(j); break; } }
        }
      });
      list.addEventListener("click", function (e) { var li = e.target.closest("li"); if (li) pick(items.indexOf(li)); });
      document.addEventListener("click", function (e) { if (!box.contains(e.target) && !list.hidden) close(false); });
    });
  }

  function demoBanner() {
    return FB.mode === "demo" ? '<p class="notice">DEMO MODE: accounts and posts are saved only in this browser. Add your Supabase keys in js/config.js to go live (see README). Do not use a real password here.</p>' : "";
  }
  function msg(el, text, kind) {
    var k = kind || "err";
    el.className = k; el.textContent = k === "err" ? friendly(text) : text; el.hidden = !text;
    if (text) {
      void el.offsetWidth; el.classList.add(k === "err" ? "shake" : "pulse");
      try { el.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" }); } catch (e) { /* ignore */ }
    }
  }
  function fail(er) { toast(friendly(er && er.message), "err"); }

  // The 3D teardown page (teardown/kage-lb-2.html) is a separate page without the account code; it draws the same
  // header from this small copy: the username and the chip's numbers, nothing else. Removed on sign-out.
  var HKEY = "hl_header_v1";
  function cacheHeader() {
    try {
      if (me) localStorage.setItem(HKEY, JSON.stringify({ u: me.username, xp: P.xp, streak: P.streak }));
      else localStorage.removeItem(HKEY);
    } catch (e) { /* storage blocked: the teardown page shows the signed-out header */ }
  }
  function doSignOut() {
    return (syncTimer && remoteOK ? FB.saveProgress(P).catch(function () {}) : Promise.resolve()).then(function () { return FB.signOut(); }).then(function () { me = null; signedOutProgress(); renderAuth(); toast("Signed out", "info", "See you soon."); });
  }
  // #/signout: the teardown page's Sign out link lands here
  function signoutPage() {
    if (!me) { go("#/"); return; }
    main.innerHTML = '<p>Signing out&hellip;</p>';
    doSignOut().then(function () { go("#/"); }, function (e) { fail(e); go("#/"); });
  }
  function renderAuth() {
    var el = document.getElementById("auth");
    el.classList.remove("pending");
    cacheHeader();
    if (me) {
      el.innerHTML = progChip() + '<a class="who" href="#/account" title="Your account">@' + esc(me.username) + '</a><button class="linkbtn" id="signout" type="button">Sign out</button>';
      document.getElementById("signout").onclick = function () { doSignOut().then(function () { route(); }, fail); };
    } else {
      el.innerHTML = '<a href="#/signin">Sign in</a>' + progChip() + '<a class="cta" href="#/signup">Sign up</a>';
    }
  }

  // ---- forum: spaces (post types), filters, code blocks
  var KINDS = {
    ask: { glyph: "?", label: "Ask", one: "Question", hint: "Get an answer from people who built it" },
    code: { glyph: "{ }", label: "Code", one: "Code", hint: "Copy-paste snippets that run" },
    build: { glyph: "◆", label: "Builds", one: "Build log", hint: "Training logs and results" },
    compare: { glyph: "⇄", label: "Compare", one: "Comparison", hint: "Robots side by side" }
  };
  var forumFilter = { kind: "all", robot: null, lang: null, topic: null, q: "", status: "all", sort: "new" };

  function robotNames(t) {
    var ids = (t.robots && t.robots.length) ? t.robots : (t.topic && t.topic.indexOf("robot:") === 0 ? [t.topic.slice(6)] : []);
    return ids.map(function (id) { var r = robot(id); return r ? fullName(r) : id; });
  }
  function threadStatus(t) {
    if (t.accepted_post_id) return '<span class="st ok">✓ Solved</span>';
    // an open question is marked until someone replies; once there is a reply it shows as answered until it is solved
    if (t.kind !== "ask" || /^welcome\b/i.test(t.title || "")) return "";
    if (!t.replies) return '<span class="st open">● Needs an answer</span>';
    return '<span class="st ans">● Answered</span>';
  }
  function threadRow(t, i) {
    var k = KINDS[t.kind] || KINDS.ask, names = robotNames(t);
    var meta = [names.length ? esc(names.join(" vs ")) : esc(topicLabel(t.topic)), t.lang ? esc(t.lang) : "", by(t.author) + " &middot; " + esc(when(t.created_at))].filter(Boolean).join(" &middot; ");
    return '<a class="fcard" style="--i:' + i + '" href="#/thread/' + esc(t.id) + '"><div class="fmain"><div class="frow"><span class="kchip">' + k.glyph + " " + esc(k.one) + "</span>" + threadStatus(t) + "</div>" +
      '<div class="ftitle">' + esc(t.title) + '</div><div class="fmeta">' + meta + "</div></div>" +
      '<div class="fcount"><b>' + t.replies + "</b><span>" + (t.replies === 1 ? "reply" : "replies") + "</span></div></a>";
  }

  // Message text -> safe HTML. ```lang fences become code blocks with a Copy button.
  // Plain text paragraph: links become clickable (https only); YouTube links and image links are shown inline.
  function cleanUrl(u) { return u.replace(/[.,;:!?)\]]+$/, ""); }
  function ytId(u) { var m = u.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/watch\?(?:[^#\s]*&)?v=|youtu\.be\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : null; }
  function plain(s) {
    s = s.replace(/^\s+|\s+$/g, "");
    if (!s) return "";
    var html = esc(s).replace(/https:\/\/[^\s<>"'`]+/g, function (u) {
      var m = u.match(/^(.*?)((?:&quot;|&#39;|&gt;|&lt;|[.,;:!?)\]])*)$/);
      return '<a href="' + m[1] + '" target="_blank" rel="noopener noreferrer nofollow ugc">' + m[1] + "</a>" + m[2];
    });
    var seen = {}, embeds = "";
    (s.match(/https:\/\/[^\s<>"'`]+/g) || []).slice(0, 3).forEach(function (raw) {
      var u = cleanUrl(raw); if (seen[u]) return; seen[u] = 1;
      var id = ytId(u);
      if (id) embeds += '<div class="embed"><iframe src="https://www.youtube-nocookie.com/embed/' + id + '" title="YouTube video" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>';
      else if (/\.(png|jpe?g|gif|webp)(\?[^\s]*)?$/i.test(u)) embeds += '<img class="uimg" src="' + esc(u) + '" alt="Image shared in this post" loading="lazy" referrerpolicy="no-referrer">';
    });
    return "<p>" + html + "</p>" + embeds;
  }
  function formatBody(text) {
    var out = "", re = /```([^\n`]*)\n([\s\S]*?)```/g, last = 0, m;
    text = String(text || "");
    while ((m = re.exec(text))) {
      out += plain(text.slice(last, m.index));
      out += '<div class="code"><div class="codebar"><span>' + esc(m[1].trim() || "code") + '</span><button class="copybtn" type="button">Copy</button></div><pre><code>' + esc(m[2].replace(/\n$/, "")) + "</code></pre></div>";
      last = re.lastIndex;
    }
    return out + plain(text.slice(last));
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".copybtn");
    if (!b) return;
    var text = b.closest(".code").querySelector("code").textContent;
    var done = function () { b.textContent = "Copied"; toast("Code copied", "ok", "Paste it into your editor."); setTimeout(function () { b.textContent = "Copy"; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { b.textContent = "Press Ctrl+C"; });
    else { var ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); done(); } catch (er) { /* ignore */ } ta.remove(); }
  });

  var composePrefill = null;
  function communityCfg() { return (window.SITE_CONFIG || {}).community || {}; }
  function startFrom(p) { composePrefill = p; go("#/forum/new"); }

  function forum(arg) {
    arg = arg ? decodeURIComponent(arg) : null;
    if (arg === "new") return composePage();
    composePrefill = null;
    forumFilter = { kind: "all", robot: null, lang: null, topic: null, q: "", status: "all", sort: "new" };
    if (arg && KINDS[arg]) forumFilter.kind = arg;
    else if (arg && arg.indexOf("robot:") === 0) forumFilter.robot = arg.slice(6);
    else if (arg) forumFilter.topic = arg;
    var com = DATA.community || {}, cc = communityCfg();

    var spaces = '<button type="button" class="space" data-kind="all"><b>#</b><span><i>All posts</i><small>Everything, newest first</small></span></button>' +
      Object.keys(KINDS).map(function (k) { return '<button type="button" class="space" data-kind="' + k + '"><b>' + esc(KINDS[k].glyph) + "</b><span><i>" + esc(KINDS[k].label) + "</i><small>" + esc(KINDS[k].hint) + "</small></span></button>"; }).join("");
    var robotChips = DATA.robots.map(function (r) { return '<button type="button" class="fchip" data-robot="' + esc(r.id) + '" title="' + esc(fullName(r)) + '">' + esc(r.name) + "</button>"; }).join("");
    var langChips = FB.langs.map(function (l) { return '<button type="button" class="fchip mono" data-lang="' + esc(l) + '">' + esc(l) + "</button>"; }).join("");
    var wide = window.innerWidth > 760 ? " open" : "";
    var links = (cc.discord ? '<a class="btn ghost sm" target="_blank" rel="noopener noreferrer" href="' + esc(cc.discord) + '">Join our Discord</a>' : "") +
      (cc.reddit ? '<a class="btn ghost sm" target="_blank" rel="noopener noreferrer" href="' + esc(cc.reddit) + '">Reddit</a>' : "");
    var ch = com.challenge;

    main.innerHTML = '<div class="fwrap"><aside class="fside">' +
      '<a class="btn newpost" href="#/forum/new">+ New post</a>' +
      '<h2>Spaces</h2><div class="spaces">' + spaces + "</div>" +
      "<details" + wide + "><summary>By robot</summary><div class=\"chips\">" + robotChips + "</div></details>" +
      "<details" + wide + "><summary>By language</summary><div class=\"chips\">" + langChips + "</div></details>" +
      '<div id="helpers"></div></aside>' +
      '<div class="fmainc"><div class="fhead"><h1>Forum</h1><div class="btnrow">' + links + "</div></div>" + demoBanner() +
      '<p class="lead">Ask a question, share working code, show your build, or put two robots side by side. The first threads are written by the site author while the community grows. Yours can be the next one.</p>' +
      (ch ? '<div class="challenge"><div><span class="fl">This week</span><b>' + esc(ch.title) + "</b><p>" + esc(ch.text) + '</p></div><button type="button" class="btn" id="chbtn">Post your result</button></div>' : "") +
      '<label class="searchbox"><span class="sr">Search the forum</span><input id="fsearch" type="search" placeholder="Search questions, code, robots...  (press / to focus)"></label>' +
      '<div class="toolrow"><div class="chips" id="fstatus"><button type="button" class="fchip" data-status="all">All</button><button type="button" class="fchip" data-status="open">Needs an answer</button><button type="button" class="fchip" data-status="solved">Solved</button></div>' +
      '<div class="chips" id="fsort"><button type="button" class="fchip" data-sort="new">Newest</button><button type="button" class="fchip" data-sort="top">Most replies</button></div></div>' +
      '<div id="botw"></div><h2 id="fhead">Newest</h2><div id="tlist" class="threads"><div class="empty">Loading...</div></div><div id="prompts"></div></div></div>';

    var all = [];
    function mark(sel, attr, val) {
      Array.prototype.forEach.call(main.querySelectorAll(sel), function (b) { var on = b.getAttribute(attr) === String(val); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    }
    function paint() {
      var f = forumFilter, q = f.q.toLowerCase();
      mark(".space", "data-kind", f.kind); mark("[data-robot]", "data-robot", f.robot); mark("[data-lang]", "data-lang", f.lang);
      mark("[data-status]", "data-status", f.status); mark("[data-sort]", "data-sort", f.sort);
      var list = all.filter(function (t) {
        if (f.kind !== "all" && t.kind !== f.kind) return false;
        if (f.robot && robotNames(t).join("|").indexOf(fullName(robot(f.robot) || { maker: "", name: f.robot })) < 0) return false;
        if (f.lang && t.lang !== f.lang) return false;
        if (f.topic && t.topic !== f.topic) return false;
        if (f.status === "open" && !(t.kind === "ask" && !t.accepted_post_id && !t.replies)) return false;
        if (f.status === "solved" && !t.accepted_post_id) return false;
        if (q && (t.title + " " + t.body + " " + robotNames(t).join(" ")).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      if (f.sort === "top") list = list.slice().sort(function (a, b) { return b.replies - a.replies; });
      document.getElementById("fhead").textContent = (f.kind === "all" ? "Newest" : KINDS[f.kind].label) + (f.sort === "top" ? " by replies" : "");
      var box = document.getElementById("tlist");
      if (!box) return;
      box.className = list.length ? "threads" : "empty";
      box.innerHTML = list.length ? list.map(threadRow).join("") : (all.length ? "Nothing matches these filters." : "No posts yet. Pick a prompt below or start your own.");
      // Build of the week: the most discussed build from the last 7 days
      var week = all.filter(function (t) { return t.kind === "build" && Date.now() - Date.parse(t.created_at) < 6048e5 && t.replies > 0; }).sort(function (a, b) { return b.replies - a.replies; })[0];
      var bw = document.getElementById("botw");
      bw.innerHTML = week && f.kind === "all" && !f.q && !f.robot && !f.lang ? '<a class="botw" href="#/thread/' + esc(week.id) + '"><span class="fl">★ Build of the week</span><b>' + esc(week.title) + '</b><span class="fmeta">' + by(week.author) + " &middot; " + week.replies + " replies</span></a>" : "";
      // Starter prompts while the forum is young
      var pr = document.getElementById("prompts");
      pr.innerHTML = all.length < 12 && (com.prompts || []).length ? '<h2>Not sure what to post? Start here</h2><div class="prompts">' +
        com.prompts.map(function (p, i) { return '<button type="button" class="prompt" data-p="' + i + '"><span class="kchip">' + esc(KINDS[p.kind].glyph) + " " + esc(KINDS[p.kind].one) + "</span><b>" + esc(p.title) + "</b><small>" + esc(p.text) + "</small></button>"; }).join("") + "</div>" : "";
    }
    main.querySelector(".fside").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.kind) forumFilter.kind = b.dataset.kind;
      if (b.dataset.robot) forumFilter.robot = forumFilter.robot === b.dataset.robot ? null : b.dataset.robot;
      if (b.dataset.lang) forumFilter.lang = forumFilter.lang === b.dataset.lang ? null : b.dataset.lang;
      paint();
    });
    document.getElementById("fstatus").addEventListener("click", function (e) { var b = e.target.closest("[data-status]"); if (b) { forumFilter.status = b.dataset.status; paint(); } });
    document.getElementById("fsort").addEventListener("click", function (e) { var b = e.target.closest("[data-sort]"); if (b) { forumFilter.sort = b.dataset.sort; paint(); } });
    document.getElementById("fsearch").addEventListener("input", function (e) { forumFilter.q = e.target.value.trim(); paint(); });
    document.getElementById("prompts").addEventListener("click", function (e) { var b = e.target.closest("[data-p]"); if (b) startFrom(com.prompts[+b.dataset.p]); });
    var chb = document.getElementById("chbtn");
    if (chb) chb.onclick = function () { startFrom({ kind: ch.kind || "build", title: ch.prefillTitle || "" }); };
    FB.listThreads(null).then(function (list) { all = list; paint(); })
      .catch(function (e) { var box = document.getElementById("tlist"); if (box) { box.className = "empty"; box.textContent = "Could not load posts: " + e.message; } });
    FB.helpers().then(function (hs) {
      var el = document.getElementById("helpers");
      if (el && hs.length) el.innerHTML = "<h2>Top helpers</h2>" + hs.map(function (h) { return '<div class="helper"><span>@' + esc(h.name) + "</span><span class=\"fmeta\">" + (h.solved ? "★ " + h.solved + " solved &middot; " : "") + h.replies + " replies</span></div>"; }).join("");
    }).catch(function () { /* optional */ });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key !== "/" || e.target.closest("input,textarea,select")) return;
    var s = document.getElementById("fsearch"); if (s) { e.preventDefault(); s.focus(); }
  });

  function composePage() {
    if (!me) { main.innerHTML = '<h1>New post</h1><div class="empty"><a href="#/signin">Sign in</a> or <a href="#/signup">sign up</a> to post. Anyone can read.</div><p class="lead"><a href="#/forum">&larr; Back to forum</a></p>'; return; }
    var DEF = {
      ask: { robotLabel: "Which robot? (optional)", titleHint: "What are you trying to do, and what happens instead?", tip: "Say what you expected and what you saw. Short titles get faster answers.", bodyLabel: "Details", bodyHint: "Steps you tried, error messages, your setup.", cta: "Post question" },
      code: { robotLabel: "Works with", titleHint: "What does this code do?", tip: "One clear job per snippet.", bodyLabel: "How to use it", bodyHint: "Setup, inputs, what you should see.", cta: "Share code" },
      build: { robotLabel: "Robot", titleHint: "What did you train or build?", tip: "Add a video link in the text if you have one.", bodyLabel: "What happened", bodyHint: "What worked, what failed, what you would change.", cta: "Share build" },
      compare: { robotLabel: "Pick 2 or 3 robots", titleHint: "What do you need the robot to do?", tip: "Pick the robots above. Other people see them side by side.", bodyLabel: "What matters most", bodyHint: "Budget, size, software, how you will use it.", cta: "Start comparison" }
    };
    var pre = composePrefill || {};
    var kind = KINDS[pre.kind] ? pre.kind : "ask", picked = (pre.robots || []).slice(0, 3);
    var langOpts = [["", "Not specified"]].concat(FB.langs.map(function (l) { return [l, l]; }));
    main.innerHTML = '<p class="crumb"><a href="#/forum">&larr; Back to forum</a></p><h1>New post</h1>' + demoBanner() +
      '<section class="cstep"><h2>1 &middot; What do you want to do?</h2><div class="intents">' +
      Object.keys(KINDS).map(function (k) { return '<button type="button" class="intent" data-k="' + k + '"><b>' + esc(KINDS[k].glyph) + "</b><i>" + esc(k === "ask" ? "Ask a question" : k === "code" ? "Share code" : k === "build" ? "Show a build" : "Compare robots") + "</i><small>" + esc(KINDS[k].hint) + "</small></button>"; }).join("") + "</div></section>" +
      '<form class="form wide" id="cf" novalidate><h2>2 &middot; Details</h2>' +
      '<div class="field" role="group" aria-labelledby="rl"><span class="fl" id="rl"></span><div class="chips" id="rchips">' + DATA.robots.map(function (r) { return '<button type="button" class="fchip" data-r="' + esc(r.id) + '" title="' + esc(fullName(r)) + '">' + esc(r.name) + "</button>"; }).join("") + "</div></div>" +
      '<label>Title<input name="title" maxlength="120" required><small id="tip"></small></label>' +
      '<div class="field"><span class="fl">Language</span>' + selectHTML("lang", langOpts, "", "Language") + "</div>" +
      '<label id="codelbl">Code<textarea name="code" class="mono" placeholder="Paste your snippet."></textarea></label>' +
      '<label><span id="bl"></span><textarea name="body" maxlength="5000"></textarea></label>' +
      '<div id="cfe" class="err" hidden role="alert"></div><h2>3 &middot; Post</h2><div><button class="btn" type="submit" id="cta"></button> <span class="meta">Posting as @' + esc(me.username) + "</span></div></form>";
    var f = document.getElementById("cf");
    initSelects(f);
    function paint() {
      var d = DEF[kind];
      Array.prototype.forEach.call(main.querySelectorAll(".intent"), function (b) { var on = b.dataset.k === kind; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      Array.prototype.forEach.call(main.querySelectorAll("[data-r]"), function (b) { var on = picked.indexOf(b.dataset.r) > -1; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); b.textContent = (on ? "✓ " : "") + robot(b.dataset.r).name; });
      document.getElementById("rl").textContent = d.robotLabel;
      f.title.placeholder = d.titleHint; document.getElementById("tip").textContent = d.tip;
      document.getElementById("bl").textContent = d.bodyLabel; f.body.placeholder = d.bodyHint;
      document.getElementById("codelbl").hidden = kind !== "code";
      document.getElementById("cta").textContent = d.cta;
    }
    if (pre.title) f.title.value = pre.title;
    main.querySelector(".intents").addEventListener("click", function (e) { var b = e.target.closest(".intent"); if (b) { kind = b.dataset.k; paint(); } });
    document.getElementById("rchips").addEventListener("click", function (e) {
      var b = e.target.closest("[data-r]"); if (!b) return;
      var i = picked.indexOf(b.dataset.r);
      if (i > -1) picked.splice(i, 1); else if (picked.length < 3) picked.push(b.dataset.r); else msg(document.getElementById("cfe"), "You can pick up to 3 robots.");
      paint();
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = document.getElementById("cfe"); msg(err, "");
      var body = f.body.value.trim(), lang = f.lang.value, code = f.code.value.replace(/\s+$/, "");
      if (kind === "code") {
        if (!code.trim()) { msg(err, "Paste the code you want to share."); return; }
        body = (body ? body + "\n\n" : "") + "```" + lang + "\n" + code + "\n```";
      }
      withLoading(FB.createThread({ title: f.title.value.trim(), body: body, kind: kind, lang: lang || null, robots: picked.slice(), topic: picked[0] ? "robot:" + picked[0] : "general" }), "Posting...")
        .then(function (id) { composePrefill = null; go("#/thread/" + id); award({ xp: 10, label: "Post published", mission: "post" }); })
        .catch(function (er) { msg(err, er.message); });
    });
    paint();
  }

  function threadPage(id, fresh) {
    main.innerHTML = backCrumb("#/forum", "Forum") + '<div id="tbox" class="empty">Loading...</div>';
    FB.getThread(id).then(function (res) {
      if (!res) return notFound();
      var t = res.thread, box = document.getElementById("tbox");
      var mine = function (aid) { return me && me.id === aid; };
      var k = KINDS[t.kind] || KINDS.ask, names = robotNames(t);
      var ids = (t.robots && t.robots.length) ? t.robots : (t.topic && t.topic.indexOf("robot:") === 0 ? [t.topic.slice(6)] : []);
      var accepted = res.posts.filter(function (p) { return t.accepted_post_id && String(p.id) === String(t.accepted_post_id); })[0] || null;
      var rest = res.posts.filter(function (p) { return p !== accepted; });
      t.replies = res.posts.length;   // the thread page counts the replies it just loaded, so the status matches them
      var canAccept = mine(t.author_id) && t.kind === "ask";
      function postHTML(p, isAcc) {
        return '<div class="post' + (isAcc ? " acc" : "") + '"><span class="meta">' + (isAcc ? '<b class="accl">✓ Accepted answer</b> &middot; ' : "") + by(p.author) + " &middot; " + esc(when(p.created_at)) + "</span>" +
          (mine(p.author_id) ? '<button class="linkbtn del" data-del="' + esc(p.id) + '" type="button">Delete</button>' : "") +
          (canAccept ? '<button class="linkbtn acc" data-acc="' + (isAcc ? "" : esc(p.id)) + '" type="button">' + (isAcc ? "Unmark answer" : "✓ Mark as answer") + "</button>" : "") +
          formatBody(p.body) + "</div>";
      }
      var side = ids.map(function (rid) {
        var r = robot(rid); if (!r) return "";
        return '<div class="scard"><span class="fl">Robot in this thread</span><b>' + esc(fullName(r)) + "</b><span>" + (r.price_usd ? "Price from $" + r.price_usd.toLocaleString("en-US") : "Price not published") + "</span>" +
          '<a class="btn ghost" href="#/robot/' + esc(r.id) + '">Open spec sheet &rarr;</a>' + "</div>";
      }).join("");
      var gl = [];
      ids.forEach(function (rid) { var r = robot(rid); if (r && r.guides) r.guides.forEach(function (gid) { var g = guide(gid); if (g && gl.indexOf(gid) < 0) gl.push(gid); }); });
      var related = gl.length ? '<div class="scard"><span class="fl">Related guides</span>' + gl.map(function (gid) { return '<a href="#/guide/' + esc(gid) + '">' + esc(guide(gid).title) + "</a>"; }).join("") + "</div>" : "";
      box.className = "";
      box.innerHTML = demoBanner() + '<div class="fwrap tw"><div class="fmainc">' +
        '<div class="frow"><span class="kchip">' + k.glyph + " " + esc(k.one) + "</span>" + threadStatus(t) + '<span class="fmeta">' + esc(names.join(" vs ")) + (t.lang ? (names.length ? " &middot; " : "") + esc(t.lang) : "") + "</span></div>" +
        "<h1>" + esc(t.title) + "</h1>" +
        '<div class="btnrow share"><button type="button" class="btn ghost sm" id="copylink">Copy link</button><a class="btn ghost sm" target="_blank" rel="noopener noreferrer" href="https://www.reddit.com/submit?url=' + encodeURIComponent(location.href) + "&title=" + encodeURIComponent(t.title) + '">Share on Reddit</a></div>' +
         '<div class="post op"><span class="meta">' + by(t.author) + " &middot; " + esc(when(t.created_at)) + "</span>" +
        (mine(t.author_id) ? '<button class="linkbtn del" id="delt" type="button">Delete thread</button>' : "") + formatBody(t.body) + "</div>" +
        (accepted ? postHTML(accepted, true) : "") +
        "<h2>" + rest.length + (accepted ? " more " : " ") + (rest.length === 1 ? "reply" : "replies") + "</h2>" +
        rest.map(function (p) { return postHTML(p, false); }).join("") +
        (me ? '<form class="form wide" id="rf"><label>Your reply<textarea name="body" maxlength="5000" required placeholder="Write your answer. Use the code button to add a snippet."></textarea></label><div id="rfe" class="err" hidden role="alert"></div><div class="btnrow"><button class="btn ghost" id="addcode" type="button">{ } Add code</button><button class="btn" type="submit">Post reply</button></div></form>'
          : '<div class="empty"><a href="#/signin">Sign in</a> or <a href="#/signup">sign up</a> to reply.</div>') +
        "</div>" + ((side || related) ? '<aside class="fside tside">' + side + related + "</aside>" : "") + "</div>";
      var cl = document.getElementById("copylink");
      if (cl) cl.onclick = function () {
        var done = function () { cl.textContent = "Copied"; toast("Link copied", "ok", "Share it anywhere."); setTimeout(function () { cl.textContent = "Copy link"; }, 1500); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href).then(done, function () { cl.textContent = "Press Ctrl+C"; });
      };
      var rf = document.getElementById("rf");
      if (rf) {
        rf.addEventListener("submit", function (e) {
          e.preventDefault();
          withLoading(FB.createPost({ thread_id: t.id, body: rf.body.value.trim() }), "Posting reply...").then(function () { threadPage(id, true); award({ xp: 5, label: "Reply posted", mission: "reply" }); })
            .catch(function (er) { msg(document.getElementById("rfe"), er.message); });
        });
        document.getElementById("addcode").onclick = function () {
          var ta = rf.body, s = ta.selectionStart || ta.value.length, ins = (ta.value && !/\n$/.test(ta.value.slice(0, s)) ? "\n" : "") + "```\n\n```\n";
          ta.value = ta.value.slice(0, s) + ins + ta.value.slice(s); ta.focus();
          ta.selectionStart = ta.selectionEnd = s + ins.length - 5;
        };
      }
      Array.prototype.forEach.call(box.querySelectorAll("[data-acc]"), function (b) {
        b.onclick = function () {
          var v = b.dataset.acc === "" ? null : (isNaN(+b.dataset.acc) ? b.dataset.acc : +b.dataset.acc);
          withLoading(FB.setAccepted(t.id, v), "Saving...").then(function () { threadPage(id); if (v == null) toast("Answer unmarked", "info"); else { toast("Marked as the accepted answer", "ok", "The thread now shows as solved."); award({ xp: 3, label: "Answer marked", key: "acc:" + t.id }); } }).catch(fail);
        };
      });
      var dt = document.getElementById("delt");
      if (dt) dt.onclick = function () { withLoading(FB.deleteThread(t.id), "Deleting...").then(function () { go("#/forum"); toast("Thread deleted", "info"); }, fail); };
      box.querySelectorAll("[data-del]").forEach(function (b) {
        b.onclick = function () { withLoading(FB.deletePost(isNaN(+b.dataset.del) ? b.dataset.del : +b.dataset.del), "Deleting...").then(function () { threadPage(id); toast("Reply deleted", "info"); }, fail); };
      });
      if (fresh) {
        var ps = box.querySelectorAll(".post"), lp = ps[ps.length - 1];
        if (lp) { lp.classList.add("fresh"); try { lp.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" }); } catch (e2) { /* ignore */ } }
      }
    }).catch(function (e) { document.getElementById("tbox").textContent = "Could not load thread: " + friendly(e.message); });
  }


  // ---- optional human check (Cloudflare Turnstile). Only loads on sign-in, sign-up and reset pages, and only when a site key is set in js/config.js.
  var turnstileLoad = null;
  function humanCheck(boxId) {
    var key = (window.SITE_CONFIG || {}).turnstileSiteKey, state = { token: "", on: !!(key && FB.mode === "live"), widget: null };
    if (!state.on) return state;
    var box = document.getElementById(boxId);
    turnstileLoad = turnstileLoad || new Promise(function (res, rej) {
      var sc = document.createElement("script"); sc.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; sc.async = true;
      sc.onload = res; sc.onerror = function () { turnstileLoad = null; rej(new Error("load")); }; document.head.appendChild(sc);
    });
    turnstileLoad.then(function () {
      if (!box || !box.isConnected) return;
      state.widget = window.turnstile.render(box, { sitekey: key, theme: "dark", callback: function (t) { state.token = t; }, "expired-callback": function () { state.token = ""; }, "error-callback": function () { state.token = ""; } });
    }).catch(function () { if (box) box.textContent = "The human check could not load. Check your connection and reload the page."; });
    state.reset = function () { state.token = ""; try { if (state.widget != null) window.turnstile.reset(state.widget); } catch (e) { /* ignore */ } };
    return state;
  }

  function authPage(mode) {
    var up = mode === "up";
    var provs = FB.mode === "live" ? ((window.SITE_CONFIG || {}).oauth || []) : [];
    var oauthHTML = provs.length ? '<div class="oauth">' + provs.map(function (p) { return '<button type="button" class="btn ghost" data-oauth="' + esc(p) + '">Continue with ' + esc(p.charAt(0).toUpperCase() + p.slice(1)) + "</button>"; }).join("") + '</div><p class="meta">or use your email</p>' : "";
    main.innerHTML = "<h1>" + (up ? "Sign up" : "Sign in") + "</h1>" + demoBanner() +
      (up ? '<p class="meta consent">By signing up, you agree to our <a href="#/privacy">Privacy Policy</a> and <a href="#/terms">Terms</a>. This site is not for children under 13.</p>' : "") + oauthHTML +
      '<form class="form" id="af" novalidate>' +
      (up ? '<label>Username<input name="username" autocomplete="username" maxlength="24" required><small>3 to 24 letters, numbers, or underscores. Shown on your posts.</small></label>' : "") +
      '<label>Email<input name="email" type="email" autocomplete="email" required>' + (up ? "<small>Never shown to others.</small>" : "") + "</label>" +
      '<label>Password<input name="password" type="password" autocomplete="' + (up ? "new-password" : "current-password") + '" required>' + (up ? "<small>At least 8 characters.</small>" : "") + "</label>" +
      '<div id="cf" class="cf"></div><div id="ae" class="err" hidden role="alert"></div><div id="ao" class="ok" hidden></div>' +
      '<div><button class="btn" type="submit">' + (up ? "Create account" : "Sign in") + "</button></div></form>" +
      '<p class="lead">' + (up ? 'Already a member? <a href="#/signin">Sign in</a>.' : 'New here? <a href="#/signup">Sign up</a>. &middot; <a href="#/forgot">Forgot password?</a>') + "</p>";
    var f = document.getElementById("af"), hc = humanCheck("cf");
    Array.prototype.forEach.call(main.querySelectorAll("[data-oauth]"), function (b) {
      b.onclick = function () {
        var old = b.textContent; b.disabled = true; b.textContent = "Opening " + b.dataset.oauth + "...";
        FB.oauth(b.dataset.oauth).catch(function (er) { b.disabled = false; b.textContent = old; msg(document.getElementById("ae"), er.message); });
      };
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = document.getElementById("ae"), ok = document.getElementById("ao");
      msg(err, ""); msg(ok, "", "ok");
      if (hc.on && !hc.token) { msg(err, "Please wait for the human check to finish, then try again."); return; }
      var p = up ? FB.signUp(f.email.value.trim(), f.password.value, f.username.value.trim(), hc.token) : FB.signIn(f.email.value.trim(), f.password.value, hc.token);
      p.then(function (res) {
        if (up && res.needsConfirm) { msg(ok, "Almost done. Check your email and click the confirmation link, then sign in.", "ok"); return; }
        me = up ? res.user : res; renderAuth(); go(up ? "#/finder" : "#/"); if (!up) syncProgress();
        toast(up ? "Account created. Welcome, @" + me.username : "Signed in as @" + me.username, "ok", up ? "Taking you to the robot finder." : undefined);
        syncProgress().then(function () { award({ label: "Account", mission: "account" }); });
      }).catch(function (er) { if (hc.reset) hc.reset(); msg(err, er.message); });
    });
  }

  // ---- admin: visit statistics (#/admin/stats). Only shown to site admins; the database refuses everyone else anyway.
  var ST = { range: "30", kind: "all", q: "", excludeMe: true, rows: null, gh: null, open: null };
  var KINDS = { human: ["People", "#d7ff1f"], ai_agent: ["AI agents", "#c58bff"], ai_crawler: ["AI crawlers", "#8fb8ff"], search_bot: ["Search bots", "#5fd3c4"], bot: ["Other bots", "#ffb347"], automation: ["Automation", "#ff6b6b"] };
  function adminPage(sub) {
    if (!me) { go("#/signin"); return; }
    main.innerHTML = "<h1>Visit statistics</h1><p class=\"lead\">Loading...</p>";
    FB.isAdmin().then(function (ok) {
      if (!ok) { main.innerHTML = "<h1>Admins only</h1><p class=\"lead\">This page is for the site admin.</p>"; return; }
      if (sub !== "stats") { go("#/admin/stats"); return; }
      var since = null;   // load everything once; the range buttons filter in the browser
      return Promise.all([FB.visits(since), FB.githubTraffic().catch(function () { return { days: [], top: [] }; })]).then(function (r) {
        ST.rows = r[0]; ST.gh = r[1]; drawStats();
      });
    }).catch(function (e) { main.innerHTML = "<h1>Visit statistics</h1>"; fail(e); });
  }
  function myIds() { var v = null; try { v = localStorage.getItem("hl_vid"); } catch (e) { /* ignore */ } return { v: v, u: me && me.id }; }
  function statRows() {
    var cut = ST.range === "all" ? 0 : Date.now() - (+ST.range) * 864e5, ids = myIds(), q = ST.q.toLowerCase();
    return ST.rows.filter(function (r) {
      if (cut && Date.parse(r.ts) < cut) return false;
      if (ST.excludeMe && ((ids.v && r.visitor_id === ids.v) || (ids.u && r.user_id === ids.u))) return false;
      if (ST.kind !== "all" && r.kind !== ST.kind) return false;
      if (q) { var s = [r.city, r.country, r.vpn_reason, r.agent_name, r.user_agent, r.path, r.referrer, r.browser, r.os, r.visitor_id, r.language, r.timezone].join(" ").toLowerCase(); if (s.indexOf(q) < 0) return false; }
      return true;
    });
  }
  function countBy(rows, f, n) {
    var m = {}; rows.forEach(function (r) { var k = f(r); if (k == null || k === "") return; m[k] = (m[k] || 0) + 1; });
    return Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, n || 12);
  }
  function uniq(rows, f) { var s = {}; rows.forEach(function (r) { var k = f(r); if (k) s[k] = 1; }); return Object.keys(s).length; }
  function topTable(title, list, total) {
    if (!list.length) return '<section class="card st-top"><h3>' + title + '</h3><p class="dim">No data yet.</p></section>';
    return '<section class="card st-top"><h3>' + title + "</h3><table><tbody>" + list.map(function (x) {
      var pct = total ? Math.round(x[1] / total * 100) : 0;
      return '<tr><td><span class="st-bar" style="width:' + pct + '%"></span>' + esc(String(x[0]).slice(0, 90)) + '</td><td class="n">' + x[1] + "</td></tr>";
    }).join("") + "</tbody></table></section>";
  }
  function dayKey(iso) { return String(iso).slice(0, 10); }
  // Views over time as stacked columns, one colour per kind of visitor. The buckets follow the range buttons:
  // 24 hours by the hour, 7 and 30 days by the day, all time by the day (by the week once it spans more than 90 days).
  function chart(views) {
    var now = Date.now(), H = 3600e3, D = 864e5, start, step, label, title;
    if (ST.range === "1") { step = H; start = Math.floor(now / H) * H - 23 * H; }
    else if (ST.range === "7" || ST.range === "30") { step = D; start = Math.floor(now / D) * D - (+ST.range - 1) * D; }
    else {
      var first = ST.rows.length ? Date.parse(ST.rows[ST.rows.length - 1].ts) : now;
      step = now - first > 90 * D ? 7 * D : D;
      start = Math.floor(first / step) * step;
    }
    var n = Math.max(1, Math.floor((now - start) / step) + 1), cols = [];
    for (var i = 0; i < n; i++) cols.push({});
    views.forEach(function (r) { var i = Math.floor((Date.parse(r.ts) - start) / step); if (i >= 0 && i < n) cols[i][r.kind] = (cols[i][r.kind] || 0) + 1; });
    var max = 0; cols.forEach(function (o) { var t = 0; for (var k in o) t += o[k]; max = Math.max(max, t); });
    if (!max) return '<p class="dim">No visits in this range yet.</p>';
    // a round top for the scale: 1, 2, 5, 10, 20, 50...
    var top = 1; while (top < max) top = top * (String(top)[0] === "2" ? 2.5 : 2);
    var W = 760, Hh = 200, Tm = 10, L = 34, B = 22, cw = (W - L) / n, pad = Math.min(cw * 0.22, 6), ticks = Math.min(4, top);
    var fmt = function (t) {
      var d = new Date(t);
      if (step === H) return String(d.getUTCHours()).padStart(2, "0") + ":00";
      return d.toISOString().slice(5, 10);
    };
    var svg = '<svg class="st-chart" viewBox="0 ' + -Tm + " " + W + " " + (Hh + B + Tm) + '" role="img" aria-label="Views over time">';
    for (var g = 0; g <= ticks; g++) {
      var y = Hh - (g / ticks) * Hh;
      svg += '<line x1="' + L + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="' + (L - 6) + '" y="' + (y + 3) + '" text-anchor="end">' + Math.round((g / ticks) * top) + "</text>";
    }
    var every = Math.ceil(n / 12);
    cols.forEach(function (o, i) {
      var x = L + i * cw, y = Hh, t0 = start + i * step, tip = (step === H ? new Date(t0).toISOString().slice(0, 13).replace("T", " ") + ":00 UTC" : new Date(t0).toISOString().slice(0, 10)) + (step === 7 * D ? " (week)" : ""), tot = 0;
      Object.keys(KINDS).forEach(function (kd) {
        if (!o[kd]) return; var h = (o[kd] / top) * Hh; y -= h; tot += o[kd];
        svg += '<rect x="' + (x + pad) + '" y="' + y + '" width="' + Math.max(cw - 2 * pad, 1) + '" height="' + h + '" fill="' + KINDS[kd][1] + '"/>';
        tip += " · " + KINDS[kd][0] + ": " + o[kd];
      });
      svg += '<rect x="' + x + '" y="0" width="' + cw + '" height="' + Hh + '" fill="transparent"><title>' + esc(tip + (tot ? " · total " + tot : " · no visits")) + "</title></rect>";
      if (i % every === 0) svg += '<text x="' + (x + cw / 2) + '" y="' + (Hh + 15) + '" text-anchor="middle">' + fmt(t0) + "</text>";
    });
    return svg + "</svg>";
  }
  var COLS = ["ts", "event", "kind", "agent_name", "country", "city", "is_proxy", "vpn_reason", "is_hosting", "path", "title", "referrer", "utm_source", "utm_medium", "utm_campaign", "visitor_id", "session_id", "user_id", "browser", "browser_version", "os", "device", "ua_brands", "ua_platform", "ua_mobile", "screen", "viewport", "dpr", "color_depth", "touch_points", "cpu_cores", "memory_gb", "connection", "color_scheme", "language", "languages", "timezone", "tz_offset_min", "webdriver", "cookies", "dnt", "gpc", "load_ms", "time_on_page_s", "scroll_pct", "user_agent"];
  function drawStats() {
    var rows = statRows(), views = rows.filter(function (r) { return r.event !== "leave"; }), leaves = rows.filter(function (r) { return r.event === "leave" && r.time_on_page_s != null; });
    var who = function (r) { return r.visitor_id || r.session_id; };
    var byKind = {}; views.forEach(function (r) { byKind[r.kind] = (byKind[r.kind] || 0) + 1; });
    var sess = {}; views.forEach(function (r) { if (r.session_id) sess[r.session_id] = (sess[r.session_id] || 0) + 1; });
    var sk = Object.keys(sess), bounce = sk.length ? Math.round(sk.filter(function (k) { return sess[k] === 1; }).length / sk.length * 100) : 0;
    var avgT = leaves.length ? Math.round(leaves.reduce(function (a, r) { return a + Math.min(r.time_on_page_s, 3600); }, 0) / leaves.length) : 0;
    var avgS = leaves.length ? Math.round(leaves.reduce(function (a, r) { return a + (r.scroll_pct || 0); }, 0) / leaves.length) : 0;
    var firstTracked = ST.rows.length ? ST.rows[ST.rows.length - 1].ts : null;
    var ghTotal = (ST.gh.days || []).reduce(function (a, g) { return a + g.views; }, 0), ghUniq = (ST.gh.days || []).reduce(function (a, g) { return a + g.uniques; }, 0);
    var ghFirst = (ST.gh.days || [])[0];
    var card = function (n, l, c) { return '<div class="st-num"' + (c ? ' style="--c:' + c + '"' : "") + "><b>" + n + "</b><span>" + l + "</span></div>"; };
    var btn = function (grp, v, label, on) { return '<button type="button" class="availbtn" data-' + grp + '="' + v + '" aria-pressed="' + on + '">' + label + "</button>"; };
    var shown = views.slice(0, 300);
    main.innerHTML = '<p class="crumb"><a href="#/account" title="Back to your account">&larr; Back</a></p><h1>Visit statistics</h1>' +
      '<p class="lead">People and AI agents on HUMANOID//LAB. Detailed tracking since <b>' + (firstTracked ? esc(firstTracked.slice(0, 10)) : "today") + "</b>" +
      '. Times are UTC. GitHub Pages keeps no visitor logs, so site visits from before that day cannot be recovered.</p>' +
      '<div class="availbtns">' + [["1", "24 hours"], ["7", "7 days"], ["30", "30 days"], ["all", "All time"]].map(function (x) { return btn("range", x[0], x[1], ST.range === x[0]); }).join("") + "</div>" +
      '<div class="availbtns">' + btn("kind", "all", "Everyone", ST.kind === "all") + Object.keys(KINDS).map(function (k) { return btn("kind", k, KINDS[k][0], ST.kind === k); }).join("") + "</div>" +
      '<div class="st-tools"><input id="stq" type="search" placeholder="Search IP, city, ISP, agent, page..." value="' + esc(ST.q) + '" aria-label="Search visits">' +
      '<label class="st-me"><input type="checkbox" id="stme"' + (ST.excludeMe ? " checked" : "") + "> Hide my own visits</label>" +
      '<button class="btn ghost" id="stcsv" type="button">Download CSV</button><button class="btn ghost" id="strf" type="button">Refresh</button></div>' +
      '<div class="st-nums">' + card(views.length, "Page views") + card(uniq(views, who), "Unique visitors") + card(sk.length, "Sessions") + card(views.filter(function (r) { return r.is_proxy; }).length, "Through a VPN or proxy", "#ff6b6b") +
      card(uniq(views, function (r) { return r.country_code; }), "Countries") + card(avgT + " s", "Avg time on page") + card(avgS + "%", "Avg scroll depth") + card(bounce + "%", "One-page sessions") +
      Object.keys(KINDS).map(function (k) { return card(byKind[k] || 0, KINDS[k][0], KINDS[k][1]); }).join("") +
      (ghTotal ? card(ghTotal + " / " + ghUniq, "Views / unique viewers of the GitHub repo page since " + (ghFirst ? ghFirst.day : "")) : "") + "</div>" +
      '<section class="card st-wide"><h3>' + ({ "1": "Views per hour, last 24 hours", "7": "Views per day, last 7 days", "30": "Views per day, last 30 days" }[ST.range] || "Views over time, all time") + '</h3><div class="st-legend">' + Object.keys(KINDS).map(function (k) { return '<span><i style="background:' + KINDS[k][1] + '"></i>' + KINDS[k][0] + "</span>"; }).join("") + '</div><div class="st-chartwrap">' + chart(views) + "</div></section>" +
      '<div class="st-grid">' +
      topTable("Pages", countBy(views, function (r) { return r.path; }), views.length) +
      topTable("Referrers", countBy(views, function (r) { return r.ref_host; }), views.length) +
      topTable("AI agents and bots", countBy(views, function (r) { return r.agent_name; }), views.length) +
      topTable("Countries", countBy(views, function (r) { return r.country && r.country + (r.country_code ? " (" + r.country_code + ")" : ""); }), views.length) +
      topTable("Cities", countBy(views, function (r) { return r.city && [r.city, r.country].filter(Boolean).join(", "); }), views.length) +
      topTable("VPN / proxy (why)", countBy(views, function (r) { return r.is_proxy ? r.vpn_reason || "VPN" : r.is_proxy === false ? "No VPN seen" : null; }), views.length) +
      topTable("Browsers", countBy(views, function (r) { return r.browser && r.browser + " " + String(r.browser_version || "").split(".")[0]; }), views.length) +
      topTable("Systems", countBy(views, function (r) { return r.os; }), views.length) +
      topTable("Devices", countBy(views, function (r) { return r.device; }), views.length) +
      topTable("Screens", countBy(views, function (r) { return r.screen; }), views.length) +
      topTable("Languages", countBy(views, function (r) { return r.language; }), views.length) +
      topTable("Time zones", countBy(views, function (r) { return r.timezone; }), views.length) +
      topTable("Campaigns (utm)", countBy(views, function (r) { return r.utm_source && [r.utm_source, r.utm_medium, r.utm_campaign].filter(Boolean).join(" / "); }), views.length) +
      topTable("GitHub repo page (github.com, not the site): most viewed", (ST.gh.top || []).filter(function (t) { return t.kind === "path"; }).map(function (t) { return [t.name, t.views]; }), ghTotal) +
      topTable("GitHub repo page: came from", (ST.gh.top || []).filter(function (t) { return t.kind === "referrer"; }).map(function (t) { return [t.name, t.views]; }), ghTotal) +
      "</div>" +
      '<section class="card st-wide"><h3>Visit log</h3><p class="dim">Newest first' + (views.length > shown.length ? ", first " + shown.length + " of " + views.length + " (the CSV has all)" : "") + '. Tap a row for every detail.</p><div class="tablewrap"><table class="st-log"><thead><tr><th>Time (UTC)</th><th>Who</th><th>City, country</th><th>VPN</th><th>Device</th><th>Page</th><th>From</th></tr></thead><tbody>' +
      shown.map(function (r, i) {
        var row = '<tr data-i="' + i + '" tabindex="0"><td>' + esc(r.ts.slice(0, 19).replace("T", " ")) + '</td><td><span class="st-k" style="--c:' + (KINDS[r.kind] || ["", "#888"])[1] + '">' + esc((KINDS[r.kind] || [r.kind])[0]) + "</span>" + (r.agent_name ? "<br>" + esc(r.agent_name) : "") + (r.user_id ? "<br>signed in" : "") +
          "</td><td>" + esc([r.city, r.country].filter(Boolean).join(", ")) + "</td><td>" + (r.is_proxy ? '<span class="st-vpn" title="' + esc(r.vpn_reason || "") + '">VPN</span>' : r.is_proxy === false ? "no" : "") +
          "</td><td>" + esc([r.browser, r.os, r.device].filter(Boolean).join(" · ")) + (r.screen ? "<br>" + esc(r.screen) : "") + "</td><td>" + esc(r.path || "") + "</td><td>" + esc(r.ref_host || "") + "</td></tr>";
        if (ST.open === i) row += '<tr class="st-detail"><td colspan="7"><dl>' + COLS.map(function (c) { var v = r[c]; if (v == null || v === "") return ""; return "<dt>" + c + "</dt><dd>" + esc(String(v)) + "</dd>"; }).join("") +
          "</dl></td></tr>";
        return row;
      }).join("") + "</tbody></table></div></section>" +
      '<p class="dim">City and country are looked up from the visitor&apos;s internet address (ipwho.is), which is then dropped and never stored; they are approximate, often the internet provider&apos;s location. VPN: the network belongs to a VPN or proxy provider, the lookup service flags it, or the browser&apos;s time zone differs from the address&apos;s (hover the badge for the reason). Most AI crawlers do not run JavaScript, so they show up only when they load the small image in &lt;noscript&gt; (event "pixel"). Rows older than 13 months are deleted.</p>';
    main.querySelectorAll("[data-range]").forEach(function (b) { b.onclick = function () { ST.range = b.dataset.range; ST.open = null; drawStats(); }; });
    main.querySelectorAll("[data-kind]").forEach(function (b) { b.onclick = function () { ST.kind = b.dataset.kind; ST.open = null; drawStats(); }; });
    var q = document.getElementById("stq"), qt;
    q.oninput = function () { clearTimeout(qt); qt = setTimeout(function () { ST.q = q.value; ST.open = null; drawStats(); var n = document.getElementById("stq"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 300); };
    document.getElementById("stme").onchange = function (e) { ST.excludeMe = e.target.checked; drawStats(); };
    document.getElementById("strf").onclick = function () { ST.rows = null; adminPage("stats"); };
    main.querySelectorAll(".st-log tr[data-i]").forEach(function (tr) {
      var tog = function () { var i = +tr.dataset.i; ST.open = ST.open === i ? null : i; var y = window.scrollY; drawStats(); window.scrollTo(0, y); };
      tr.onclick = tog; tr.onkeydown = function (e) { if (e.key === "Enter") tog(); };
    });
    document.getElementById("stcsv").onclick = function () {
      var cell = function (v) { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var csv = COLS.join(",") + "\n" + rows.map(function (r) { return COLS.map(function (c) { return cell(r[c]); }).join(","); }).join("\n");
      var url = URL.createObjectURL(new Blob([csv], { type: "text/csv" })), a = document.createElement("a");
      a.href = url; a.download = "humanoid-lab-visits-" + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    };
  }

  var adminKnown = null;   // null: not asked yet for this sign-in; true / false after the first answer
  function accountPage() {
    if (!me) { go("#/signin"); return; }
    // ask once whether this account is an admin, then draw the whole page together (all cards appear the same way)
    if (adminKnown === null || adminKnown.id !== me.id) {
      FB.isAdmin().then(function (ok) { adminKnown = { id: me && me.id, ok: ok }; }, function () { adminKnown = { id: me && me.id, ok: false }; })
        .then(function () { if (location.hash.indexOf("#/account") === 0) accountPage(); });
      return;
    }
    var adminCard = adminKnown.ok ? '<section class="card"><h2>Admin</h2><p>Who visits the site: people and AI agents, with city, country, VPN, device and pages.</p>' +
      '<a class="btn ghost" href="#/admin/stats">Visit statistics</a></section>' : "";
    main.innerHTML = "<h1>Your account</h1>" + demoBanner() +
      '<p class="lead">Signed in as <b>@' + esc(me.username) + '</b>. Your data is yours: take a copy, or delete it all.</p>' +
      adminCard +
      '<section class="card"><h2>Download my data</h2><p>A JSON file (a plain text file that other programs can read) with your account details, your posts and threads, and your progress.</p>' +
      '<button class="btn ghost" id="dl" type="button">Download my data</button></section>' +
      '<section class="card"><h2>Delete my account</h2><p>This permanently deletes your account, your progress, and every thread and reply you wrote. Replies from other people under your threads go too. It cannot be undone. Backups may keep a copy for a short time (see the <a href="#/privacy">Privacy policy</a>).</p>' +
      '<form class="form" id="delf" novalidate><label>Type your username (<b>' + esc(me.username) + '</b>) to confirm<input name="c" autocomplete="off" autocapitalize="off"></label>' +
      '<div id="de" class="err" hidden role="alert"></div><div><button class="btn danger" id="delb" type="submit" disabled>Delete my account</button></div></form></section>';
    var dl = document.getElementById("dl");
    dl.onclick = function () {
      dl.disabled = true; var old = dl.textContent; dl.textContent = "Preparing...";
      FB.exportData().then(function (data) {
        data.progress_in_this_browser = P;
        data.exported_at = new Date().toISOString();
        var url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
        var a = document.createElement("a"); a.href = url; a.download = "humanoid-lab-my-data.json"; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
        toast("Download started", "ok", "humanoid-lab-my-data.json");
      }).catch(fail).then(function () { dl.disabled = false; dl.textContent = old; });
    };
    var f = document.getElementById("delf"), b = document.getElementById("delb");
    f.c.oninput = function () { b.disabled = f.c.value.trim().toLowerCase() !== me.username.toLowerCase(); };
    f.addEventListener("submit", function (e) {
      e.preventDefault(); if (b.disabled) return;
      b.disabled = true; b.textContent = "Deleting...";
      FB.deleteAccount().then(function () {
        try { localStorage.removeItem("hl_progress_v1"); } catch (x) { /* ignore */ }
        me = null; signedOutProgress(); P = loadP(); renderAuth(); go("#/");
        toast("Account deleted", "info", "Your data has been removed.");
      }).catch(function (er) { b.disabled = false; b.textContent = "Delete my account"; msg(document.getElementById("de"), er.message); });
    });
  }

  var cdTimer = null;
  function confirmedPage() {
    clearInterval(cdTimer);
    main.innerHTML = '<h1>Email confirmed</h1><div class="ok" role="status">&#10003; Your email address is confirmed. Your account is ready.</div>' +
      '<p class="lead">' + (me ? "You are signed in as <b>@" + esc(me.username) + "</b>. Welcome to HUMANOID//LAB." : "You can sign in now.") + "</p>" +
      '<p>' + (me ? '<a class="btn" href="#/finder">Start the finder</a> <a class="btn ghost" href="#/forum">Open the forum</a>' : '<a class="btn" href="#/signin">Sign in</a>') + "</p>" +
      '<div class="cdwrap"><div class="cd" id="cd" role="timer" aria-label="Going to the home page"><svg viewBox="0 0 44 44" aria-hidden="true"><circle class="bg" cx="22" cy="22" r="19"/><circle class="fg" cx="22" cy="22" r="19"/></svg><b id="cdn">3</b></div>' +
      '<span class="meta">Taking you to the home page. Click a button above to go somewhere else.</span></div>';
    var n = 3, num = document.getElementById("cdn");
    cdTimer = setInterval(function () {
      if (!document.getElementById("cd")) { clearInterval(cdTimer); return; }   // the person moved to another page
      n--;
      if (n <= 0) { clearInterval(cdTimer); go("#/"); } else num.textContent = n;
    }, 1000);
  }
  function signinPage() { authPage("in"); }
  function signupPage() { authPage("up"); }


  function forgotPage() {
    main.innerHTML = "<h1>Forgot password</h1>" + demoBanner() +
      '<p class="lead">Enter your account email. If it has an account, we send a link to choose a new password.</p>' +
      '<form class="form" id="ff2" novalidate><label>Email<input name="email" type="email" autocomplete="email" required></label>' +
      '<div id="cf" class="cf"></div><div id="fe" class="err" hidden role="alert"></div><div id="fo" class="ok" hidden></div>' +
      '<div><button class="btn" type="submit">Send reset link</button></div></form>' +
      '<p class="lead"><a href="#/signin">Back to sign in</a></p>';
    var f = document.getElementById("ff2"), hc = humanCheck("cf");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = document.getElementById("fe"), ok = document.getElementById("fo");
      msg(err, ""); msg(ok, "", "ok");
      if (hc.on && !hc.token) { msg(err, "Please wait for the human check to finish, then try again."); return; }
      FB.requestReset(f.email.value.trim(), hc.token).then(function (res) {
        // Same message whether or not the email has an account, so nobody can probe for members.
        if (res.demo) { msg(ok, "Demo mode: no email is sent. Continue to choose a new password.", "ok"); ok.innerHTML += ' <a href="#/reset">Continue</a>'; }
        else msg(ok, "If that email has an account, a reset link is on its way. It can take a few minutes. Check spam too.", "ok");
        if (hc.reset) hc.reset();
      }).catch(function (er) { if (hc.reset) hc.reset(); msg(err, er.message); });
    });
  }

  function resetPage() {
    if (FB.linkError) {
      main.innerHTML = '<h1>Link expired</h1><div class="err">That reset link has expired or was already used.</div><p class="lead"><a href="#/forgot">Request a new link</a></p>';
      return;
    }
    main.innerHTML = "<h1>Choose a new password</h1>" + demoBanner() +
      '<form class="form" id="rp" novalidate>' +
      '<label>New password<input name="p1" type="password" autocomplete="new-password" required><small>At least 8 characters.</small></label>' +
      '<label>Repeat new password<input name="p2" type="password" autocomplete="new-password" required></label>' +
      '<div id="re" class="err" hidden role="alert"></div><div><button class="btn" type="submit">Save new password</button></div></form>';
    var f = document.getElementById("rp");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = document.getElementById("re"); msg(err, "");
      if (f.p1.value !== f.p2.value) { msg(err, "The two passwords do not match."); return; }
      FB.updatePassword(f.p1.value).then(function () { return FB.getUser(); }).then(function (u) {
        me = u; FB.recovery = false; renderAuth(); go("#/finder"); toast("Password updated", "ok", "You are signed in.");
      }).catch(function (er) { msg(err, er.message); });
    });
  }

  // Short discussion block on robot and guide pages
  function mountDiscussion(topic) {
    var box = document.getElementById("comments");
    box.innerHTML = '<div class="empty">Loading discussion...</div>';
    FB.listThreads(topic).then(function (list) {
      box.innerHTML = (list.length ? '<div class="threads">' + list.slice(0, 5).map(threadRow).join("") + "</div>" : '<div class="empty">No discussion yet.</div>') +
        '<p><a class="btn" href="#/forum/' + encodeURIComponent(topic) + '">' + (list.length ? "Open the forum for this topic" : "Start the first thread") + "</a></p>";
    }).catch(function (e) { box.textContent = "Could not load discussion: " + e.message; });
  }

  // The header before the account is known (no flash of the wrong header): back from GitHub / Google the right side
  // stays empty and fades in once the sign-in is done; otherwise it is drawn at once from the copy kept in this browser
  (function bootAuth() {
    var el = document.getElementById("auth"); if (!el) return;
    // (pending: an invisible stand-in the size of a signed-in header keeps the menu from moving when it is filled)
    var standIn = function () { el.innerHTML = progChip() + '<a class="who" href="#/account">@member</a><button class="linkbtn" type="button">Sign out</button>'; el.classList.add("pending"); };
    if (/(^|[#&?])(access_token|code)=/.test(location.hash + "&" + location.search)) { standIn(); return; }
    var session = false, c = null;
    try {
      for (var j = 0; j < localStorage.length; j++) if (/^sb-.+-auth-token$/.test(localStorage.key(j)) && localStorage.getItem(localStorage.key(j))) session = true;
      c = session ? JSON.parse(localStorage.getItem(HKEY) || "null") : null;
    } catch (e) { c = null; }
    if (c && c.u) {
      var keep = P; P = Object.assign({}, P, { xp: +c.xp || 0, streak: +c.streak || 0 });
      el.innerHTML = progChip() + '<a class="who" href="#/account" title="Your account">@' + esc(c.u) + '</a><button class="linkbtn" type="button">Sign out</button>';
      P = keep;
    } else if (!session) el.innerHTML = '<a href="#/signin">Sign in</a>' + progChip() + '<a class="cta" href="#/signup">Sign up</a>';
    else standIn();
  })();
  Promise.all([load(), FB.getUser().then(function (u) { me = u; }).catch(function () { me = null; })]).then(function () { renderAuth(); if (FB.recovery || FB.linkError) currentPath = "#/reset"; else if (FB.confirmed) currentPath = "#/confirmed"; if (FB.onChange) FB.onChange(function (ev, u) { var was = me; me = u; renderAuth(); if (ev === "SIGNED_IN" && u && !was) { if (FB.confirmed) { FB.confirmed = false; go("#/confirmed"); } else toast("Signed in as @" + u.username, "ok"); syncProgress(); } if (ev === "SIGNED_OUT" && was) signedOutProgress(); if (ev === "PASSWORD_RECOVERY") go("#/reset"); }); route(); renderAuth(); (me ? syncProgress() : Promise.resolve()).then(function () { checkin(); if (me) award({ label: "Account", mission: "account" }); }); }).catch(function (e) {
    main.innerHTML = '<h1>Could not load data</h1><div class="empty">' + esc(e.message) + "<br>Serve the folder with a web server (see README) instead of opening the file directly.</div>";
  });
})();
