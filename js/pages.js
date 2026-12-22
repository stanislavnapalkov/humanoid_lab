// Text pages: About, Contact, Privacy policy, Terms of use, and the friendly 404 view.
// Everything in [square brackets] is something the site owner still needs to fill in or confirm.
(function () {
  var REPO = "https://github.com/stanislavnapalkov/humanoid_lab";
  var ISSUES = REPO + "/issues";
  var UPDATED = "December 21, 2026";
  var DRAFT = '<p class="notice"><b>Draft. Not legal advice. Review before relying on it.</b></p>';
  var TODO = function (t) { return '<span class="red">[' + t + "]</span>"; };

  function page(title, lead, body) {
    return "<article class=\"legal\"><h1>" + title + "</h1>" + (lead ? '<p class="lead">' + lead + "</p>" : "") + body + "</article>";
  }

  var about = function () {
    return page("About", "A free place to compare humanoid robots and learn how to train them.",
      "<p>I'm Stan, a Software QA Engineer who enjoys testing web and mobile apps and building AI-powered prototypes. I made HUMANOID//LAB for tech enthusiasts who like comparing robots, write code, and want to train humanoid robots themselves.</p>" +
      "<h2>What you can do here</h2>" +
      "<ul><li><b>Find a robot:</b> answer four quick questions about budget, size, software and what it should do at home (like laundry), and see which robots fit.</li>" +
      "<li><b>Compare:</b> put up to three robots side by side. Specs nobody has published stay marked <b class=\"red\">?</b> so you never mistake a gap for a fact.</li>" +
      "<li><b>Learn:</b> read the starter training guides.</li>" +
      "<li><b>Ask and share:</b> use the forum to ask questions, post code and show your builds.</li></ul>" +
      "<h2>Where the specs come from</h2><p>Specs come from the makers' own websites and press releases first. Where a maker publishes nothing, we use dealer listings and reporting, list them under &ldquo;Other sources (not official)&rdquo; and mark the robot &ldquo;specs being checked&rdquo;. Prices in yuan and euros are converted to dollars as approximate figures. Open datasets help us find robots and fill gaps: <a href=\"https://humanoidstore.co/data\" rel=\"noopener\" target=\"_blank\">HumanoidStore open data</a> (CC BY 4.0, HumanoidStore 2026, doi:10.5281/zenodo.23840370) is used for new robots and empty fields, and those figures are marked as not yet confirmed until a maker&rsquo;s own page backs them. Robots found in humanoid trackers (Origin of Bots, humanoid.guide, Robozaps) are listed with empty specs until a maker&rsquo;s page or reliable press confirms them; tracker prices are shown only as estimates. Every morning we check makers&rsquo; pages, news and open-data sites (Kaggle, Google Dataset Search, Hugging Face, data.gov, World Bank, FiveThirtyEight) and list every change on the <a href=\"#/updates\">What changed</a> page. If something looks wrong, tell us on the <a href=\"#/contact\">Contact</a> page.</p>" +
      "<h2>KAGE LB-2</h2><p>KAGE LB-2 is the site&rsquo;s own humanoid robot, the one walking in the 3D teardown on the home page. It was modelled in Blender for HUMANOID//LAB as a concept for a robot people would want at home and in class. <b>Its big idea is Tendon Drive.</b> Instead of motors bolted into every joint, artificial muscle packs in the thigh, calf, upper arm and forearm pull the joints through tendons, the way muscles pull bones: a quadriceps tendon over the kneecap, an Achilles tendon to the heel, biceps and triceps across the elbow, and one flexor tendon for every finger. Tendons can be soft when the robot works next to people and firm when it lifts, and the Achilles tendon stores energy as the foot lands and gives it back as it pushes off. In the simulator every tendon glows with its tension, so you can see the load move through the body as it walks or grips. The joints are shaped like a person&rsquo;s: ball joints at the shoulders, hips, wrists and ankles, an elbow with its olecranon, knees with two condyles and a kneecap, rounded finger knuckles, and a rubber gaiter over each one. The materials mix polished chrome, matte ceramic armour, soft-touch rubber grip pads on the fingers, palm and soles, and sapphire-glass windows over the forearm and shin tendons and over the visor. It walks heel to toe with relaxed arms and a level gaze, nods hello when it sets off, and holds a glass with its thumb opposite its fingers. For home it is meant for everyday chores like carrying, tidying and fetching; for school it is a body you can open and learn from, joint by joint. It is a design concept, not a product for sale. KAGE is Japanese for shadow. Its height, weight, speed, battery and charging numbers follow the specs Figure AI publishes for Figure 03; KAGE LB-2 is not affiliated with Figure AI.</p>" +
      "<h2>Credits</h2><p>The teardown simulator is built with <a href=\"https://github.com/elvarofficial/teardown\" rel=\"noopener\" target=\"_blank\">teardown</a> by elvarofficial and whaleyxbt (MIT License, <a href=\"teardown/LICENSE-teardown.txt\">full licence</a>) and <a href=\"https://threejs.org\" rel=\"noopener\" target=\"_blank\">three.js</a> (MIT License, <a href=\"teardown/LICENSE-three.txt\">full licence</a>). The KAGE LB-2 model is original work: its look follows the general mecha-anatomy style, but it copies no other artist&rsquo;s design, logo or lettering, and its Blender build script is in the code under teardown/model. Everything is listed in THIRD_PARTY_NOTICES.md.</p>" +
      "<p>The site is free and the code is open: <a href=\"" + REPO + "\" rel=\"noopener\" target=\"_blank\">see it on GitHub</a>.</p>");
  };

  var contact = function () {
    return page("Contact and feedback", "Found a wrong spec, a bug, or have an idea? Tell us.",
      "<p>The simplest way is to open an issue on our GitHub page. An <b>issue</b> is a public note that anyone can read and reply to. You need a free GitHub account.</p>" +
      '<p><a class="btn" href="' + ISSUES + '" rel="noopener" target="_blank">Open the GitHub issues page</a></p>' +
      "<h2>Please do not post private details</h2><p>Issues are public. Never put your password, your email address, or any other private detail in one. If you need to report a security problem, read <a href=\"" + REPO + "/blob/main/SECURITY.md\" rel=\"noopener\" target=\"_blank\">SECURITY.md</a> first.</p>" +
      "<h2>Privacy requests</h2><p>You can download your data or delete your account yourself on the <a href=\"#/account\">Your account</a> page (sign in first). If that does not work, open an issue titled \"Data request\" with your username only. See the <a href=\"#/privacy\">Privacy policy</a>.</p>");
  };

  var privacy = function () {
    return page("Privacy policy", "Last updated " + UPDATED + ".",
      DRAFT +
      "<p>This page explains what HUMANOID//LAB collects when you use it, why, where it is kept, and what you can do about it. We only describe what the site really does.</p>" +
      "<h2>What you can do without an account</h2><p>You can browse robots, compare them and read guides with no account. The site does not use advertising, and it does not track you across other sites. It does keep its own visit statistics (see below).</p>" +
      "<p>Your <b>progress</b> (experience points, streak, finished missions) is saved in your own browser using <b>local storage</b>, a small space in your browser that only this site can read. It never leaves your device unless you sign in. Clearing your browser data erases it.</p>" +
      "<h2>Visit statistics</h2><p>To see how many people and AI agents use the site and which pages help them, every page view is recorded in our own database (Supabase). For each visit we store: the time, the page, the page you came from, any campaign tags in the address, the <b>city and country</b> your internet address points to and whether the visit seems to come through a VPN or proxy (your internet address is used once for this lookup with the service ipwho.is and is <b>not stored</b>), your browser, system and device type, screen and window size, language and time zone, how long you stayed on the page and how far you scrolled, a random visitor id kept in your browser's local storage (<code>hl_vid</code>) and a random visit id for this tab, and your account id if you are signed in. From the browser name we sort visits into people, AI agents, AI crawlers, search bots and other bots. Visitors without JavaScript are counted by a tiny image instead.</p><p>Only the site admin can see these statistics. They are used only to understand and improve the site, never sold or shared, and deleted automatically after <b>13 months</b>. To ask us to delete your visits, open an issue on the <a href=\"#/contact\">Contact</a> page with your visitor id (in your browser's local storage as <code>hl_vid</code>).</p>" +
      "<h2>What we collect when you sign up</h2><ul>" +
      "<li><b>Email address and password.</b> Used to create your account and sign you in. The password is stored by Supabase in a scrambled (hashed) form, which means it cannot be read back. Your email is never shown to other people.</li>" +
      "<li><b>Username.</b> Shown next to your posts. Choose one that does not reveal who you are if you prefer.</li>" +
      "<li><b>Posts and replies.</b> The title, text, code, robots and tags you submit to the forum. They are public: anyone can read them.</li>" +
      "<li><b>Progress.</b> While you are signed in, your experience points, streak and missions are saved to your account instead of your browser, so they follow you between devices.</li>" +
      "<li><b>Sign-in with GitHub or Google (optional).</b> If you choose it, that service sends us your email address and basic profile details, which can include your name and profile picture. Supabase keeps what the service sends as part of your account. We do not show your picture or name on the site, and we do not receive your password for that service.</li>" +
      "<li><b>A sign-in token in your browser.</b> When you sign in, the Supabase code stores a sign-in token in your browser's local storage so you stay signed in. It is removed when you sign out.</li><li><b>A copy of your header.</b> While you are signed in, your username, experience points and streak are also kept in local storage, so the 3D teardown page can show the same header. It is removed when you sign out.</li></ul>" +
      "<h2>Who else receives data</h2><p>These outside services handle data on our behalf or load content you see:</p><ul>" +
      "<li><b>Supabase</b> stores accounts, posts and progress, and sends account emails (such as password resets).</li>" +
      "<li><b>GitHub</b> hosts the website (on GitHub Pages). Like any web host, it can see the address of visitors who load the pages. GitHub and Google also receive a request if you use their sign-in.</li>" +
      "<li><b>ipwho.is</b> receives your internet address once per page view, to look up the city, country and VPN signs for the visit statistics; we do not keep the address.</li>" +
      "<li><b>jsDelivr</b> delivers a code library (the Supabase client) that the site needs. It can see your internet address when the page loads.</li>" +
      "" + (((window.SITE_CONFIG || {}).turnstileSiteKey) ? "<li><b>Cloudflare Turnstile</b> runs a quick human check on the sign-up, sign-in and password-reset pages, to keep bots out. It sees your internet address and browser details when it runs.</li>" : "") + "<li><b>YouTube</b> (in its no-cookie mode) and <b>image websites</b>: if someone posts a YouTube link or an image link in the forum, your browser loads that video or image from its own site when you open the post. That site can see your internet address and browser details. We tell your browser not to send it the address of our page.</li></ul>" +
      "<p>There are no AI services in this site, and we do not sell your data.</p>" +
      "<h2>Where it is stored</h2><p>" + (((window.SITE_CONFIG || {}).dataRegion) ? "Our database is hosted by Supabase in this region: " + ((window.SITE_CONFIG || {}).dataRegion).replace(/</g, "&lt;") + "." : "Supabase hosts our database in the region chosen when the project was created, which may be outside your country.") + " The other services above may handle data in the United States and other countries.</p>" +
      "<h2>How long we keep it</h2><ul><li>Account details and progress: until you ask us to delete the account.</li><li>Visit statistics: 13 months, then deleted automatically.</li><li>Posts and replies: until you delete them or your account is deleted. Deleting an account also deletes its posts and threads, and replies from other people under a deleted thread go with it.</li><li>Progress in your browser: until you clear your browser data.</li><li>Backups: Supabase may keep backup copies for a limited time, so deleted data can stay in a backup for a short while before it is overwritten.</li></ul>" +
      "<h2>Your choices</h2><ul>" +
      "<li><b>See your data:</b> your username, posts and progress are visible to you when you are signed in.</li>" +
      "<li><b>Delete your posts:</b> use the Delete button on any of your own posts or threads.</li>" +
      "<li><b>Download or delete your account:</b> sign in, click your username at the top right, and use the buttons on the <b>Your account</b> page. Deleting removes your account, progress, posts and threads. If the buttons do not work, open an issue on the <a href=\"#/contact\">Contact</a> page titled \"Data request\" with your username only, never your email or password. We then email a confirmation to the address on the account and only act after you reply from that same address.</li></ul>" +
      "<h2>Your rights (GDPR and CCPA basics)</h2><p><b>GDPR</b> is the European Union law on personal data and <b>CCPA</b> is the California law. If they apply to you, you can ask to see, correct, export or delete the personal data we hold about you. We do not sell personal data. Use the steps above, and we will answer within 30 days.</p>" +
      "<h2>Children</h2><p>HUMANOID//LAB is not meant for children under 13, and we do not knowingly collect their data. If you think a child has made an account, tell us and we will delete it.</p>" +
      "<h2>Changes and contact</h2><p>If this policy changes, the date at the top changes too. Questions go through the <a href=\"#/contact\">Contact</a> page.</p>");
  };

  var terms = function () {
    return page("Terms of use", "Last updated " + UPDATED + ".",
      DRAFT +
      "<p>By using HUMANOID//LAB you agree to these simple rules.</p>" +
      "<h2>What the site is for</h2><p>HUMANOID//LAB helps people compare humanoid robots and learn how to train them. It is free and run by one person as a hobby project.</p>" +
      "<h2>Please do not</h2><ul>" +
      "<li>post anything illegal, hateful, threatening or harassing, or other people's private information;</li>" +
      "<li>spam, advertise, or post links meant to trick people;</li>" +
      "<li>post malware, or code or instructions meant to hurt people or break into systems you do not own;</li>" +
      "<li>try to break the site, overload it, or get into other people's accounts;</li>" +
      "<li>pretend to be someone else.</li></ul>" +
      "<h2>Your account and posts</h2><p>You are responsible for what you post and for keeping your password safe. You keep the rights to what you write. By posting you let this site show it publicly. We may remove posts or accounts that break these rules.</p>" +
      "<h2>Information on the site</h2><p>Robot specs, prices and guides are gathered from public sources and may be out of date or wrong. Values marked <b class=\"red\">?</b> are unknown. Check with the maker before you buy anything. Training a real robot can be dangerous: follow the maker's safety instructions and the safety guide.</p>" +
      "<h2>Provided as is</h2><p>The site and everything on it is provided \"as is\" and \"as available\", with no promise (warranty) of any kind: we do not promise that it will always work, be free of mistakes, be up to date, or stay online. To the extent the law allows, we are not responsible for any loss or damage that comes from using the site or from relying on its robot information. Some places do not allow these limits, so they apply only as far as your local law permits.</p>" +
      "<h2>Changes and contact</h2><p>We may update these terms and the date above will change. Questions go through the <a href=\"#/contact\">Contact</a> page.</p>");
  };

  var notfound = function () {
    return '<article class="legal nf"><h1>404</h1><p class="lead">We could not find that page. It may have moved, or the link may have a typo. No harm done.</p><p><a class="btn" href="#/">Back to the home page</a></p></article>';
  };

  window.SitePages = { about: about, contact: contact, privacy: privacy, terms: terms, notfound: notfound };
})();
