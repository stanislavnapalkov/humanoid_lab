// The site header on the teardown page: the same links as the home page, and the right-hand side filled the way the
// site does it. Signed out: Sign in, the progress chip from this browser's saved progress, Sign up. Signed in (a
// Supabase session in this browser): the progress chip and @username. Hidden in #kiosk, where the home page embeds it.
(function () {
  var head = document.querySelector("header.top");
  if (!head) return;
  if (location.hash === "#kiosk") { head.style.display = "none"; return; }
  var LEVELS = [[0, "Booting"], [30, "Servo"], [80, "Tinkerer"], [160, "Builder"], [300, "Trainer"], [500, "Architect"]];
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]; }); };
  var p = null;
  try { p = JSON.parse(localStorage.getItem("hl_progress_v1")); } catch (e) { p = null; }
  var xp = p && +p.xp > 0 ? Math.floor(+p.xp) : 0;
  var streak = p && +p.streak > 0 ? Math.floor(+p.streak) : 0;
  var i = 0;
  for (var k = 0; k < LEVELS.length; k++) if (xp >= LEVELS[k][0]) i = k;
  var nx = LEVELS[i + 1];
  var pct = nx ? Math.round((xp - LEVELS[i][0]) / (nx[0] - LEVELS[i][0]) * 100) : 100;
  var user = null;
  try {
    for (var j = 0; j < localStorage.length; j++) {
      var key = localStorage.key(j);
      if (!/^sb-.+-auth-token$/.test(key)) continue;
      var s = JSON.parse(localStorage.getItem(key));
      var u = s && (s.user || (s.currentSession && s.currentSession.user));
      if (u) { var m = u.user_metadata || {}; user = m.username || m.user_name || m.preferred_username || (u.email ? u.email.split("@")[0] : "account"); }
    }
  } catch (e) { user = null; }
  var chip = '<a class="chip" href="../#/progress" aria-label="Level ' + (i + 1) + " " + LEVELS[i][1] + ", " + xp + " XP" + (user ? "" : ", " + streak + " day streak") + '. Open your progress.">' +
    (user ? "<span>PROGRESS</span>" : "<span>LV " + (i + 1) + '</span><span class="cx">' + xp + " XP</span>" + (streak > 1 ? '<span class="cs">&#128293; ' + streak + "</span>" : "")) +
    '<i class="cb" aria-hidden="true"><i style="width:' + (user ? 0 : pct) + '%"></i></i></a>';
  document.getElementById("auth").innerHTML = user ? chip + '<a class="who" href="../#/account">@' + esc(user) + "</a>" : '<a href="../#/signin">Sign in</a>' + chip + '<a class="cta" href="../#/signup">Sign up</a>';
  dispatchEvent(new Event("resize"));
})();
