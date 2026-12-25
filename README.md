# HUMANOID//LAB

A free website for comparing humanoid robots and learning how to train them. No build step: plain HTML, CSS, and JavaScript.

**Live site:** https://stanislavnapalkov.github.io/humanoid_lab/

**Tools it uses:** HTML, CSS and plain JavaScript; Supabase (accounts, forum, progress); GitHub Pages (hosting) and GitHub Actions (daily data refresh); jsDelivr (loads the Supabase library); GitHub and Google sign-in (optional).

**Pages:** Finder, Robots, Compare, Guides, Forum, Your progress, plus About, Contact, Privacy policy and Terms of use (their text lives in `js/pages.js`) and a friendly `404.html`. The privacy policy and terms are drafts, not legal advice: review them and fill in the [brackets] before relying on them.

**License:** MIT, see `LICENSE`. **Security:** see `SECURITY.md`.

## 3D teardown

`teardown/kage-lb-2.html` is an interactive 3D teardown of KAGE LB-2, the site's own humanoid robot (modelled in Blender; its performance numbers follow Figure 03's published specs) (WebGL, three.js bundled into `teardown/kage-lb-2.js`, no network calls). It is reached from the home page. A robot's spec sheet can also link to a teardown: give its entry in `data/robots.json` a `teardown` block (`url`, `image`, `note`) and its card shows a **3D** tag (no robot has one now). It carries the site header (`teardown/header.js` fills Sign in / progress / Sign up from this browser). `teardown/figure-03.html` forwards the old address. The home page embeds it under Newest guides as `teardown/kage-lb-2.html#kiosk` (header hidden): the auto tour plays and repeats for good and input is ignored. It is built from the `teardown` kit (github.com/elvarofficial/teardown) with the `lab-figure03` entry, which applies this site's colours. It is an independent 3D model, not Figure's own design: the numbers (height, weight, speed, battery, charging, sensors) come from Figure's published specs at figure.ai, while the look, limb lengths and power model are our own estimates. The page's 4K STILL button saves a 3840 x 2160 render. The page carries the site header; its styles in `teardown/header.css` are generated from `css/style.css` by `python3 scripts/extract_header_css.py` (needs `pip install tinycss2`), so run that after changing the header's CSS and both pages stay identical. When you are signed in, the site keeps a small copy of the header (`hl_header_v1` in the browser: username, XP and streak only) so the teardown page can draw the same chip, @username and Sign out; its Sign out goes to `#/signout`.

## Run it on your computer

**Easiest:** unzip the folder first (do not open files from inside the zip), then double-click `start-mac.command` (Mac) or `start-windows.bat` (Windows). The site opens at http://localhost:8000. Needs Python 3 installed.

Do not open `index.html` by double-clicking it: the page cannot load its data from a `file://` address, and sign-up will not work. Always use http://localhost:8000 (the Supabase redirect list is set for exactly that address).

Manual way:

```
cd robot-site
python3 -m http.server 8000
```

Open http://localhost:8000. (Opening index.html directly will not work, because the page loads JSON files.)

## Put it online for free

1. Create a GitHub repo and push this folder.
2. Repo Settings > Pages > deploy from the main branch, root folder.
3. Your site is live at `https://YOURNAME.github.io/REPO/`.

## Forum and accounts (free)

The forum has sign up, sign in, threads, replies, and a "delete my own post" button. Anyone can read. Only signed-in members can post. Robot and guide pages show the threads for their topic.

**Status:** the Supabase project `Huma_lab` is already set up. The tables and security rules from `supabase/schema.sql` are installed, and `js/config.js` holds its URL and public key, so the forum runs LIVE when you serve or deploy this folder. The steps below are only needed to rebuild it in a new project.

**If the keys in `js/config.js` are empty, it runs in DEMO mode:** accounts and posts live only in each visitor's own browser. That is fine for trying it out, but nobody else sees your posts. To make it real:

1. Create a free project at https://supabase.com.
2. In the project: SQL Editor > New query. Paste the whole of `supabase/schema.sql` and press Run.
3. Project Settings > API. Copy the Project URL and the `anon` public key into `js/config.js`.
4. Authentication > Providers: Email is on by default. Keep "Confirm email" on so fake sign-ups are harder.
5. Authentication > URL Configuration: set Site URL to your GitHub Pages address.
6. Recommended: Authentication > Attack Protection > turn on CAPTCHA to reduce spam.

Password reset:
- Sign-in page has "Forgot password?". Live mode emails a reset link through Supabase; the link opens the site's "Choose a new password" screen.
- Supabase only sends the link back to addresses on its allow list: Authentication > URL Configuration > Redirect URLs. `http://localhost:8000/**` is already added for local testing. **When you deploy, add your public address there (for example `https://YOURNAME.github.io/REPO/**`) and set it as the Site URL.**
- Supabase's built-in email sender allows only a few emails per hour. For a public launch, connect your own email service under Authentication > Emails > SMTP Settings.

Notes:
- The `anon` key is meant to be public. Safety comes from the row rules in `schema.sql`: members can only write as themselves and delete their own posts.
- To remove someone else's post (moderation), delete the row in Supabase > Table Editor.
- Emails are stored by Supabase and are never shown on the site. Only the username is public.
- The live (Supabase) path was written to Supabase's documented API but has not been run against a real project yet. Test sign up, posting, and sign out once after you add keys.

## Daily data refresh

Daily updates, two parts:

- **Claude scheduled task, every day at about 6:00 AM Pacific.** Checks every robot's sources, searches for new humanoids you can buy, pre-order or lease, adds new robots with every field filled (null where the maker publishes nothing), then runs `scripts/changelog.mjs` and pushes. Needs the Claude GitHub App on this repo to push.
- **GitHub Action** (`.github/workflows/refresh.yml`, 5:20 AM PST) runs `scripts/refresh.mjs` (prices from robots with a `refresh` block, with a check that skips a price that jumped more than 2x) and the changelog, as a backup.

`scripts/changelog.mjs <old robots.json>` compares the data before and after any edit, writes one entry per robot that changed into `changelog` in `data/robots.json` (field, old value, new value; new robots get `added`), and stamps `updated` with today's Pacific date. The site shows the log at `#/updates`, the last few changes on each robot page, a **New** tag on robots added in the last 14 days, and the date in the footer links to the log.

- Only robots with a `refresh` block are checked. Today that is Unitree G1 and Unitree R1 (price) and Figure 03 (reachable check). Prices with commas ("$4,900") are read correctly.
- If a page can't be read or its layout changed, old values stay and the robot is flagged `needs_review`.
- To add auto-updates for another robot, add a `refresh` block with `url` and a `price_regex`, then look at the run log.

## Adding robots and guides

- Robots: add an entry to `data/robots.json`. Use `null` for anything you can't verify. The site shows it as unverified.
- Guides: add an entry to `data/guides.json`.

## Known limits (see the PRD open questions)

- 127 robots from 84 makers, checked 2026-12-25 (partial): humanoids that walk on legs that you can buy, pre-order or lease, plus the big names not for sale yet. Wheeled, legless and transforming robots are not listed; trackers' robots whose body type is not confirmed yet wait in `data/pending.json` until the daily check confirms they walk on legs. Robots from HumanoidStore open data (CC BY 4.0, credited on the site under `datasets` in `data/robots.json`) are marked `needs_review` until a maker's page confirms them; the daily check confirms them; robots found in other humanoid trackers (Origin of Bots, humanoid.guide, Robozaps) are listed with their sales status from those trackers and empty specs until confirmed. Each entry has `country`, `form` (Bipedal) and, where a range is listed, `price_max_usd` next to `price_usd` (the lowest listed price).
- Sources are the makers' own pages. Anything not official sits under "other_sources" and is labeled on the site.
- Only some robots have automatic updates. Most maker sites have no data feed.
- Many robots are marked "needs review": the maker has not published all specs, or only older-version numbers were found. Read each robot's `spec_note`.
- Tesla does not publish a spec sheet, so its numbers are unconfirmed.

## Forum update (post types, code blocks, solved answers)

Run `supabase/forum-v2.sql` once in the Supabase SQL Editor. It adds post type, language, robots, and the accepted answer to threads. Code in posts: wrap it in three backticks, for example a line with ```python, the code, then a line with ```.

## Community features

- **Discord and Reddit buttons:** put your invite links in `js/config.js` under `community`. The buttons show on the forum when a link is set.
- **One-click sign-in (GitHub, Google):** in Supabase open Authentication > Providers, turn the provider on and paste the client ID and secret from GitHub or Google (never into this site's files). Add the callback URL Supabase shows to the provider. Then list it in `js/config.js`, for example `oauth: ["github"]`. People who sign in this way get a generated name like `user_ab12cd34`.
- **Weekly challenge and starter prompts:** edit `data/community.json`.
- **Video and images in posts:** a YouTube link or an image link (png, jpg, gif, webp) on its own is shown inline. Other https links become clickable.
- See `LAUNCH.md` for a checklist to get the first members.

## Engagement features

- **Back button:** a spec sheet opened from the forum or a thread shows "Back" and returns to that page.
- **First minute:** the home page shows a real robot (robot of the day) right away; tapping a budget gives the best match without signing up.
- **Feedback:** toasts confirm every action (saves, posts, copy, compare picks, sign in/out) and errors are explained in plain words. Buttons pulse on press.
- **Account page:** `#/account` (click your username) lets members download their data as JSON and delete their account. Deleting needs `supabase/delete-account.sql` run once in the Supabase SQL Editor.
- **Progress:** XP, 6 levels, a daily streak and 8 missions, shown in the header chip and on `#/progress`. Signed out: saved only in this browser (`hl_progress_v1`). Signed in: saved in the `progress` table (`supabase/progress.sql`, already installed) and removed from the browser; progress earned before signing in is merged into the account once, so it follows members between devices.

## Credits

The KAGE LB-2 robot is our own model, built in Blender from `teardown/model/build_kage.py` (run it with `pip install bpy`, then quantize the GLB with `npx gltf-transform quantize`), and loaded by the page from `teardown/kage.glb`.


The 3D teardown is built with [teardown](https://github.com/elvarofficial/teardown) by elvarofficial and whaleyxbt (MIT License) and bundles [three.js](https://threejs.org) (MIT License). Full licence texts: `THIRD_PARTY_NOTICES.md`, `teardown/LICENSE-teardown.txt`, `teardown/LICENSE-three.txt`. They are also credited on the About page, under the home page tour and in the simulator's footer.
