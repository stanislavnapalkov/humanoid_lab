// Site settings.
// The Supabase URL and publishable key are public by design: safety comes from the row rules in supabase/schema.sql.
// NEVER put a secret key (sb_secret_...) or the service_role key in this file.
// Leave both empty to run the forum in DEMO mode (posts stay in the visitor's own browser).
window.SITE_CONFIG = {
  siteName: "HUMANOID//LAB",
  supabase: {
    url: "https://wbrjxnaehbjkqyliofjq.supabase.co",
    anonKey: "sb_publishable_t4A1BIrpsmAcdHFA40e1Kw_QA1hzEu_"
  },
  // Community links. Paste your invite links here and the buttons appear on the forum.
  community: {
    discord: "",   // for example "https://discord.gg/yourcode"
    reddit: ""     // for example "https://www.reddit.com/r/yourcommunity"
  },
  // One-click sign-in. Turn a provider on in Supabase (Authentication > Providers), then list it here.
  // For example: ["github", "google"]. See README.
  oauth: ["github", "google"],
  // Where Supabase hosts your data, for the Privacy page. Leave empty to show a general sentence instead.
  // Find it in Supabase: Project Settings > General > Region. For example "US East (N. Virginia)".
  dataRegion: "Canada (Central)",
  // Optional human check on sign-up and sign-in (Cloudflare Turnstile). Paste the PUBLIC "Site key" here.
  // The "Secret key" goes only into Supabase (Authentication > Attack Protection), never into this file.
  turnstileSiteKey: "0x4AAAAAAGj7FvTQCVJ0G0dp"
};
