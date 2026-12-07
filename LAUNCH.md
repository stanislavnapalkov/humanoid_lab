# Launch checklist: first 30 days

An empty forum keeps nobody. Do these in order.

1. **Seed it yourself (week 1).** Post 15 to 20 real items: your own questions, build logs, and snippets. Use the starter prompts on the forum page. Mark answers as solved.
2. **Set up Discord (week 1).** One server with three channels: chat, help, show-your-build. Paste the invite link in `js/config.js`. Say in the welcome message that solved answers live on the website.
3. **Invite 10 to 20 people (week 2).** Post your best thread where robot hobbyists already are, such as robotics and ROS communities on Reddit and Discord. Follow each community's self-promotion rules. Answer questions there first, then link.
4. **Run the weekly challenge (every week).** Change the text in `data/community.json`, post your own result first, and thank every entry.
5. **Highlight members.** Mention the build of the week and the top helpers in your Discord and on social media.
6. **Turn on one-click sign-in** (see README), so people do not need another password.
7. **Measure.** Each week count new posts, replies per post, and the share of questions that get an answer within a day.

## Keeping it safe and running

- **Run `supabase/security-hardening.sql` once** (SQL Editor). It limits spam and tightens who can edit threads.
- **Turn on CAPTCHA:** Supabase > Authentication > Attack Protection > enable CAPTCHA (Cloudflare Turnstile is free).
- **Free projects pause after about a week with no activity.** Open the site or the Supabase dashboard at least weekly. If the forum shows errors, check the project page and click Restore.
- **Weekly copy of your data:** Supabase > Table Editor > pick a table (`threads`, `posts`, `profiles`) > Export as CSV. Keep the files somewhere outside Supabase.
- **Google sign-in:** in Google Cloud > Credentials, the only allowed redirect address should be your Supabase callback, and the consent screen should be in Production.
- **The daily data bot pushes to `main`.** Before copying a new version into your folder, run `git pull --rebase` (the `~/sync-site.sh` script does this for you).
