// The site header on the teardown page: the same links as the home page, and the right-hand side filled the way the
// site does it. Signed out: Sign in, the progress chip from this browser's saved progress, Sign up. Signed in: the
// account's chip, @username and Sign out. Sign out works right here: it ends the session in this browser and the header
// turns to the signed-out one without leaving the page; the site finishes it with Supabase on its next visit
// (js/forum-backend.js, hl_signout_v1). Hidden in #kiosk, where the home page embeds it.
(function () {
  var head = document.querySelector("header.top");
  if (!head) return;
  if (location.hash === "#kiosk") { head.style.display = "none"; return; }
  var LEVELS = [[0, "Booting"], [30, "Servo"], [80, "Tinkerer"], [160, "Builder"], [300, "Trainer"], [500, "Architect"]];
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]; }); };
  // Sign out on this page: the session keys go (so this browser is signed out everywhere on the site at once), and the
  // tokens are handed to the site so it can also end the session with Supabase the next time it loads
  function signOut() {
    try {
      var keys = [];
      for (var j = 0; j < localStorage.length; j++) if (/^sb-.+-auth-token$/.test(localStorage.key(j))) keys.push(localStorage.key(j));
      keys.forEach(function (k) {
        var v = localStorage.getItem(k);
        if (v) localStorage.setItem("hl_signout_v1", v);
        localStorage.removeItem(k);
      });
      localStorage.removeItem("hl_header_v1");
    } catch (e) { /* storage blocked: nothing was signed in here */ }
    render();
  }
  function render() {
    var p = null;
    try { p = JSON.parse(localStorage.getItem("hl_progress_v1")); } catch (e) { p = null; }
    var xp = p && +p.xp > 0 ? Math.floor(+p.xp) : 0;
    var streak = p && +p.streak > 0 ? Math.floor(+p.streak) : 0;
    var i = 0;
    for (var k = 0; k < LEVELS.length; k++) if (xp >= LEVELS[k][0]) i = k;
    var nx = LEVELS[i + 1];
    var pct = nx ? Math.round((xp - LEVELS[i][0]) / (nx[0] - LEVELS[i][0]) * 100) : 100;
    // signed in: a Supabase session in this browser, and the copy of the header the site keeps for this page
    // (js/app.js cacheHeader: username, XP, streak); the chip then shows the account's numbers
    var session = false;
    try {
      for (var j = 0; j < localStorage.length; j++) if (/^sb-.+-auth-token$/.test(localStorage.key(j)) && localStorage.getItem(localStorage.key(j))) session = true;
  } catch (e) { session = false; }
    var acct = null;
    try { acct = session ? JSON.parse(localStorage.getItem("hl_header_v1")) : null; } catch (e) { acct = null; }
    if (acct && typeof acct.u === "string" && acct.u) {
      xp = +acct.xp > 0 ? Math.floor(+acct.xp) : 0;
      streak = +acct.streak > 0 ? Math.floor(+acct.streak) : 0;
      i = 0;
      for (var k2 = 0; k2 < LEVELS.length; k2++) if (xp >= LEVELS[k2][0]) i = k2;
      nx = LEVELS[i + 1];
      pct = nx ? Math.round((xp - LEVELS[i][0]) / (nx[0] - LEVELS[i][0]) * 100) : 100;
  } else acct = null;
    // the same markup as the site's renderAuth(), so the shared styles draw it the same
    var chip = '<a class="chip" href="../#/progress" aria-label="Level ' + (i + 1) + " " + LEVELS[i][1] + ", " + xp + " XP, " + streak + ' day streak. Open your progress.">' +
      "<span>LV " + (i + 1) + '</span><span class="cx">' + xp + " XP</span>" + (streak > 1 ? '<span class="cs">&#128293; ' + streak + "</span>" : "") +
      '<i class="cb" aria-hidden="true"><i style="width:' + pct + '%"></i></i></a>';
    document.getElementById("auth").innerHTML = acct
      ? chip + '<a class="who" href="../#/account" title="Your account">@' + esc(acct.u) + '</a><button class="linkbtn" id="signout" type="button">Sign out</button>'
      : '<a href="../#/signin">Sign in</a>' + chip + '<a class="cta" href="../#/signup">Sign up</a>';
    var so = document.getElementById("signout");
    if (so) so.onclick = signOut;
    dispatchEvent(new Event("resize"));
  }
  render();
})();
