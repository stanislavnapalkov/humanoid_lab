// Forum + accounts backend.
// LIVE mode: Supabase (free tier), used when js/config.js has url + anonKey.
// DEMO mode: everything is kept in this browser only, so you can try the forum without any setup.
// Both modes expose the same functions, so the screens in app.js do not care which is active.
(function () {
  "use strict";
  var cfg = (window.SITE_CONFIG || {}).supabase || {};
  var live = !!(cfg.url && cfg.anonKey && window.supabase && window.supabase.createClient);
  var B = { mode: live ? "live" : "demo" };
  window.ForumBackend = B;
  // Read this before the Supabase client cleans the address bar: tells the app the visitor
  // arrived from a password-reset email link (or from one that has expired).
  var startHash = String(location.hash || "");
  B.recovery = /[#&]type=recovery/.test(startHash);
  B.confirmed = /[#&]type=signup/.test(startHash);   // the person just clicked the confirmation link in the sign-up email
  B.linkError = /error_code=otp_expired|error=access_denied/.test(startHash) ? "expired" : null;

  var LIMITS = { titleMin: 3, titleMax: 120, bodyMax: 5000, userRe: /^[A-Za-z0-9_]{3,24}$/, passMin: 8 };
  B.limits = LIMITS;
  B.kinds = ["ask", "code", "build", "compare"];
  B.langs = ["Python", "C++", "ROS 2", "Rust"];
  function checkMeta(o) {
    if (B.kinds.indexOf(o.kind) < 0) return "Choose what you want to do.";
    if (o.lang && B.langs.indexOf(o.lang) < 0) return "Unknown language.";
    if ((o.robots || []).length > 3) return "Pick up to 3 robots.";
    if (o.kind === "compare" && (o.robots || []).length < 2) return "Pick 2 or 3 robots to compare.";
    return null;
  }

  function fail(msg) { return Promise.reject(new Error(msg)); }
  function checkPost(title, body) {
    if (title != null && (title.length < LIMITS.titleMin || title.length > LIMITS.titleMax)) return "Title must be " + LIMITS.titleMin + " to " + LIMITS.titleMax + " characters.";
    if (!body || body.length > LIMITS.bodyMax) return "Message must be 1 to " + LIMITS.bodyMax + " characters.";
    return null;
  }
  function checkSignup(email, pass, username) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return "Enter a valid email address.";
    if (!LIMITS.userRe.test(username)) return "Username: 3 to 24 letters, numbers, or underscores.";
    if (pass.length < LIMITS.passMin) return "Password must be at least " + LIMITS.passMin + " characters.";
    return null;
  }

  // Score = replies + 5 per accepted answer.
  function tally(replies, accepted) {
    var m = {};
    replies.forEach(function (r) { m[r.who] = m[r.who] || { name: r.who, replies: 0, solved: 0 }; m[r.who].replies++; });
    accepted.forEach(function (r) { m[r.who] = m[r.who] || { name: r.who, replies: 0, solved: 0 }; m[r.who].solved++; });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return (b.solved * 5 + b.replies) - (a.solved * 5 + a.replies); }).slice(0, 5);
  }
  B.oauth = function () { return fail("One-click sign-in needs the live site."); };
  B.loadProgress = function () { return Promise.resolve(null); };   // demo mode: progress stays in this browser
  B.saveProgress = function () { return Promise.resolve(); };

  // ================= LIVE (Supabase) =================
  if (live) {
    // Signed out on the 3D teardown page (teardown/header.js): that page cleared the session in this browser and left the
    // tokens here, so end the session with Supabase too (best effort; an expired token has nothing left to end)
    try {
      var gone = JSON.parse(localStorage.getItem("hl_signout_v1") || "null");
      localStorage.removeItem("hl_signout_v1");
      var tok = gone && (gone.access_token || (gone.currentSession && gone.currentSession.access_token));
      if (tok) fetch(cfg.url.replace(/\/$/, "") + "/auth/v1/logout?scope=global", { method: "POST", headers: { apikey: cfg.anonKey, Authorization: "Bearer " + tok } }).catch(function () {});
    } catch (e) { /* storage blocked */ }
    var sb = window.supabase.createClient(cfg.url, cfg.anonKey);
    var toUser = function (u) { return u ? { id: u.id, username: (u.user_metadata && u.user_metadata.username) || "member" } : null; };
    // The public profile holds the real username (also for users created by one-click sign-in).
    var hydrate = function (u) {
      var base = toUser(u); if (!base) return Promise.resolve(null);
      return sb.from("profiles").select("username").eq("id", base.id).maybeSingle().then(function (r) {
        if (r && r.data && r.data.username) base.username = r.data.username; return base;
      }, function () { return base; });
    };
    var friendly = function (e) {
      var m = (e && e.message) || "Something went wrong.";
      if (/duplicate key|already registered|unique/i.test(m)) return "That username or email is already taken.";
      if (/Database error saving new user/i.test(m)) return "That username is not allowed or is already taken.";
      return m;
    };
    var unwrap = function (r) { if (r.error) throw new Error(friendly(r.error)); return r.data; };

    B.getUser = function () { return sb.auth.getSession().then(function (r) { return hydrate(r.data && r.data.session && r.data.session.user); }); };
    B.oauth = function (provider) {
      return sb.auth.signInWithOAuth({ provider: provider, options: { redirectTo: location.origin + location.pathname } }).then(function (r) { if (r.error) throw new Error(friendly(r.error)); });
    };
    B.signUp = function (email, pass, username, captcha) {
      var bad = checkSignup(email, pass, username); if (bad) return fail(bad);
      return sb.auth.signUp({ email: email, password: pass, options: { data: { username: username }, captchaToken: captcha || undefined, emailRedirectTo: location.origin + location.pathname } }).then(function (r) {
        if (r.error) throw new Error(friendly(r.error));
        return { user: toUser(r.data.user), needsConfirm: !r.data.session };
      });
    };
    B.signIn = function (email, pass, captcha) {
      return sb.auth.signInWithPassword({ email: email, password: pass, options: { captchaToken: captcha || undefined } }).then(function (r) {
        if (r.error) throw new Error(/captcha/i.test(r.error.message || "") ? "The human check did not pass. Please try again." : "Wrong email or password, or the email is not confirmed yet.");
        return hydrate(r.data.user);
      });
    };
    B.signOut = function () { return sb.auth.signOut(); };
    B.exportData = function () {
      return B.getUser().then(function (u) {
        if (!u) throw new Error("Sign in first.");
        return Promise.all([
          sb.auth.getUser(),
          sb.from("profiles").select("*").eq("id", u.id).maybeSingle(),
          sb.from("threads").select("*").eq("author_id", u.id),
          sb.from("posts").select("*").eq("author_id", u.id),
          sb.from("progress").select("data,updated_at").eq("user_id", u.id).maybeSingle()
        ]).then(function (r) {
          var au = (r[0].data && r[0].data.user) || {};
          return { account: { id: u.id, email: au.email || null, created_at: au.created_at || null, sign_in_providers: (au.app_metadata && au.app_metadata.providers) || [], profile_from_sign_in: au.user_metadata || {} },
            profile: unwrap(r[1]), threads: unwrap(r[2]), posts: unwrap(r[3]), progress: r[4].error ? null : r[4].data };
        });
      });
    };
    B.deleteAccount = function () {
      return sb.rpc("delete_my_account").then(function (r) {
        if (r.error) throw new Error(/function|schema cache/i.test(r.error.message || "") ? "Account deletion is not available right now. Please open a data request on the Contact page." : friendly(r.error));
        return sb.auth.signOut({ scope: "local" }).catch(function () { /* the account is already gone */ });
      });
    };

    B.requestReset = function (email, captcha) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Enter a valid email address.");
      return sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname, captchaToken: captcha || undefined }).then(function (r) {
        if (r.error) throw new Error(friendly(r.error));
        return { demo: false };
      });
    };
    B.updatePassword = function (pass) {
      if (pass.length < LIMITS.passMin) return fail("Password must be at least " + LIMITS.passMin + " characters.");
      return sb.auth.getSession().then(function (r) {
        if (!(r.data && r.data.session)) throw new Error("This reset link has expired or was already used. Request a new one.");
        return sb.auth.updateUser({ password: pass }).then(function (u) { if (u.error) throw new Error(friendly(u.error)); });
      });
    };
    // Progress (XP, streak, missions) is saved per account so it follows you between devices.
    B.loadProgress = function () {
      return B.getUser().then(function (u) {
        if (!u) return null;
        return sb.from("progress").select("data").eq("user_id", u.id).maybeSingle().then(function (r) { return r.error || !r.data ? null : r.data.data; });
      });
    };
    B.saveProgress = function (data) {
      return B.getUser().then(function (u) {
        if (!u) return;
        return sb.from("progress").upsert({ user_id: u.id, data: data, updated_at: new Date().toISOString() }).then(function (r) { if (r.error) throw new Error(r.error.message); });
      });
    };
    B.onChange = function (cb) {
      sb.auth.onAuthStateChange(function (ev, session) {
        var u = session && session.user;
        // Defer: calling Supabase from inside this callback can block it.
        setTimeout(function () { hydrate(u).then(function (user) { cb(ev, user); }); }, 0);
      });
    };
    B.helpers = function () {
      return Promise.all([
        sb.from("posts").select("author_id,profiles(username)").order("created_at", { ascending: false }).limit(500),
        sb.from("threads").select("accepted_post_id").not("accepted_post_id", "is", null).limit(500)
      ]).then(function (res) {
        var posts = unwrap(res[0]), acc = unwrap(res[1]).map(function (t) { return t.accepted_post_id; });
        return sb.from("posts").select("id,author_id,profiles(username)").in("id", acc.length ? acc : [-1]).then(function (ar) {
          return tally(posts.map(function (p) { return { who: (p.profiles && p.profiles.username) || "member" }; }),
            unwrap(ar).map(function (p) { return { who: (p.profiles && p.profiles.username) || "member" }; }));
        });
      });
    };

    var normThread = function (t) {
      return { id: t.id, title: t.title, body: t.body, topic: t.topic, created_at: t.created_at, author_id: t.author_id,
        kind: t.kind || "ask", lang: t.lang || null, robots: t.robots || [], accepted_post_id: t.accepted_post_id || null,
        author: (t.profiles && t.profiles.username) || "member",
        replies: Array.isArray(t.posts) ? t.posts.length : 0,
        others: Array.isArray(t.posts) ? t.posts.filter(function (p) { return p.author_id !== t.author_id; }).length : 0 };
    };
    B.listThreads = function (topic) {
      var q = sb.from("threads").select("id,title,body,topic,kind,lang,robots,accepted_post_id,created_at,author_id,profiles(username),posts(author_id)").order("created_at", { ascending: false }).limit(100);
      if (topic) q = q.eq("topic", topic);
      return q.then(function (r) { return unwrap(r).map(normThread); });
    };
    B.getThread = function (id) {
      return sb.from("threads").select("id,title,body,topic,kind,lang,robots,accepted_post_id,created_at,author_id,profiles(username)").eq("id", id).maybeSingle().then(function (r) {
        var t = unwrap(r); if (!t) return null;
        return sb.from("posts").select("id,body,created_at,author_id,profiles(username)").eq("thread_id", id).order("created_at").then(function (pr) {
          return { thread: normThread(t), posts: unwrap(pr).map(function (p) { return { id: p.id, body: p.body, created_at: p.created_at, author_id: p.author_id, author: (p.profiles && p.profiles.username) || "member" }; }) };
        });
      });
    };
    B.createThread = function (o) {
      o.kind = o.kind || "ask";
      var bad = checkPost(o.title, o.body) || checkMeta(o); if (bad) return fail(bad);
      return B.getUser().then(function (u) {
        if (!u) throw new Error("Sign in first.");
        return sb.from("threads").insert({ author_id: u.id, topic: o.topic || "general", title: o.title, body: o.body, kind: o.kind, lang: o.lang || null, robots: o.robots || [] }).select("id").single().then(function (r) { return unwrap(r).id; });
      });
    };
    B.setAccepted = function (threadId, postId) { return sb.from("threads").update({ accepted_post_id: postId }).eq("id", threadId).then(unwrap); };
    B.createPost = function (o) {
      var bad = checkPost(null, o.body); if (bad) return fail(bad);
      return B.getUser().then(function (u) {
        if (!u) throw new Error("Sign in first.");
        return sb.from("posts").insert({ thread_id: o.thread_id, author_id: u.id, body: o.body }).then(unwrap);
      });
    };
    B.deletePost = function (id) { return sb.from("posts").delete().eq("id", id).then(unwrap); };
    B.deleteThread = function (id) { return sb.from("threads").delete().eq("id", id).then(unwrap); };
    // Visit statistics, admin only. The database itself refuses these reads for anyone who is not in site_admins.
    B.isAdmin = function () { return sb.rpc("is_admin").then(function (r) { return !r.error && r.data === true; }, function () { return false; }); };
    B.visits = function (sinceIso) {
      var all = [], page = 1000;
      var step = function (from) {
        var q = sb.from("visits").select("*").order("ts", { ascending: false }).range(from, from + page - 1);
        if (sinceIso) q = q.gte("ts", sinceIso);
        return q.then(unwrap).then(function (rows) { all = all.concat(rows); return rows.length === page && all.length < 50000 ? step(from + page) : all; });
      };
      return step(0);
    };
    B.githubTraffic = function () {
      return Promise.all([sb.from("traffic_github").select("*").order("day").then(unwrap), sb.from("traffic_github_top").select("*").order("views", { ascending: false }).then(unwrap)])
        .then(function (r) { return { days: r[0], top: r[1] }; });
    };
    return;
  }
  B.isAdmin = function () { return Promise.resolve(false); };

  // ================= DEMO (this browser only) =================
  var KEY = "hl_demo_forum_v1";
  var mem = null;
  function load() {
    if (mem) return mem;
    try { mem = JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { mem = null; }
    if (!mem) mem = { seq: 1, users: [], session: null, threads: [], posts: [] };
    return mem;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* storage unavailable: stays in memory */ } }
  function hash(s) {
    if (window.crypto && crypto.subtle) {
      return crypto.subtle.digest("SHA-256", new TextEncoder().encode("hl-demo:" + s)).then(function (b) {
        return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      });
    }
    return Promise.resolve("plain:" + s);
  }
  function userById(id) { return load().users.find(function (u) { return u.id === id; }); }
  function pub(u) { return u ? { id: u.id, username: u.username } : null; }
  function name(id) { var u = userById(id); return u ? u.username : "member"; }

  B.getUser = function () { var d = load(); return Promise.resolve(pub(userById(d.session))); };
  B.signUp = function (email, pass, username) {
    var bad = checkSignup(email, pass, username); if (bad) return fail(bad);
    var d = load();
    if (d.users.some(function (u) { return u.email === email.toLowerCase() || u.username.toLowerCase() === username.toLowerCase(); })) return fail("That username or email is already taken.");
    return hash(pass).then(function (h) {
      var u = { id: "u" + d.seq++, email: email.toLowerCase(), username: username, pass: h };
      d.users.push(u); d.session = u.id; save();
      return { user: pub(u), needsConfirm: false };
    });
  };
  B.signIn = function (email, pass) {
    var d = load();
    var u = d.users.find(function (x) { return x.email === email.toLowerCase(); });
    if (!u) return fail("Wrong email or password.");
    return hash(pass).then(function (h) {
      if (h !== u.pass) throw new Error("Wrong email or password.");
      d.session = u.id; save(); return pub(u);
    });
  };
  B.signOut = function () { var d = load(); d.session = null; save(); return Promise.resolve(); };
  B.exportData = function () {
    var d = load(), u = userById(d.session); if (!u) return fail("Sign in first.");
    return Promise.resolve({ account: { username: u.username, email: u.email }, threads: d.threads.filter(function (t) { return t.author_id === u.id; }),
      posts: d.posts.filter(function (p) { return p.author_id === u.id; }) });
  };
  B.deleteAccount = function () {
    var d = load(), u = userById(d.session); if (!u) return fail("Sign in first.");
    var gone = {}; d.threads.forEach(function (t) { if (t.author_id === u.id) gone[t.id] = 1; });
    d.threads = d.threads.filter(function (t) { return !gone[t.id]; });
    d.posts = d.posts.filter(function (p) { return p.author_id !== u.id && !gone[p.thread_id]; });
    d.users = d.users.filter(function (x) { return x.id !== u.id; }); d.session = null; save();
    return Promise.resolve();
  };

  // No email is sent in demo mode. The reset screen just opens right away.
  B.requestReset = function (email) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Enter a valid email address.");
    var d = load();
    var u = d.users.find(function (x) { return x.email === email.toLowerCase(); });
    d.resetFor = u ? u.id : null; save();
    return Promise.resolve({ demo: true });
  };
  B.updatePassword = function (pass) {
    if (pass.length < LIMITS.passMin) return fail("Password must be at least " + LIMITS.passMin + " characters.");
    var d = load(); var u = d.resetFor && userById(d.resetFor);
    if (!u) return fail("This reset link has expired or was already used. Request a new one.");
    return hash(pass).then(function (h) { u.pass = h; d.session = u.id; d.resetFor = null; save(); });
  };

  function normT(t) {
    var d = load();
    return { id: t.id, title: t.title, body: t.body, topic: t.topic, created_at: t.created_at, author_id: t.author_id, author: name(t.author_id),
      kind: t.kind || "ask", lang: t.lang || null, robots: t.robots || [], accepted_post_id: t.accepted_post_id || null,
      replies: d.posts.filter(function (p) { return p.thread_id === t.id; }).length,
      others: d.posts.filter(function (p) { return p.thread_id === t.id && p.author_id !== t.author_id; }).length };
  }
  B.listThreads = function (topic) {
    var d = load();
    var list = d.threads.filter(function (t) { return !topic || t.topic === topic; }).slice().reverse().slice(0, 100);
    return Promise.resolve(list.map(normT));
  };
  B.getThread = function (id) {
    var d = load();
    var t = d.threads.find(function (x) { return String(x.id) === String(id); });
    if (!t) return Promise.resolve(null);
    return Promise.resolve({ thread: normT(t), posts: d.posts.filter(function (p) { return p.thread_id === t.id; }).map(function (p) {
      return { id: p.id, body: p.body, created_at: p.created_at, author_id: p.author_id, author: name(p.author_id) };
    }) });
  };
  B.createThread = function (o) {
    o.kind = o.kind || "ask";
    var bad = checkPost(o.title, o.body) || checkMeta(o); if (bad) return fail(bad);
    var d = load(); if (!d.session) return fail("Sign in first.");
    var t = { id: d.seq++, author_id: d.session, topic: o.topic || "general", title: o.title, body: o.body, kind: o.kind, lang: o.lang || null, robots: o.robots || [], accepted_post_id: null, created_at: new Date().toISOString() };
    d.threads.push(t); save(); return Promise.resolve(t.id);
  };
  B.helpers = function () {
    var d = load();
    var who = function (p) { return { who: name(p.author_id) }; };
    var acc = d.threads.filter(function (t) { return t.accepted_post_id; }).map(function (t) { return d.posts.find(function (p) { return p.id === t.accepted_post_id; }); }).filter(Boolean);
    return Promise.resolve(tally(d.posts.map(who), acc.map(who)));
  };
  B.setAccepted = function (threadId, postId) {
    var d = load(); var t = d.threads.find(function (x) { return x.id === threadId; });
    if (t && t.author_id === d.session) { t.accepted_post_id = postId; save(); }
    return Promise.resolve();
  };
  B.createPost = function (o) {
    var bad = checkPost(null, o.body); if (bad) return fail(bad);
    var d = load(); if (!d.session) return fail("Sign in first.");
    d.posts.push({ id: d.seq++, thread_id: o.thread_id, author_id: d.session, body: o.body, created_at: new Date().toISOString() });
    save(); return Promise.resolve();
  };
  B.deletePost = function (id) {
    var d = load();
    d.posts = d.posts.filter(function (p) { return !(p.id === id && p.author_id === d.session); }); save(); return Promise.resolve();
  };
  B.deleteThread = function (id) {
    var d = load();
    var t = d.threads.find(function (x) { return x.id === id; });
    if (t && t.author_id === d.session) {
      d.threads = d.threads.filter(function (x) { return x.id !== id; });
      d.posts = d.posts.filter(function (p) { return p.thread_id !== id; }); save();
    }
    return Promise.resolve();
  };
})();
