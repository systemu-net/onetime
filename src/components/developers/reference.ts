// The developer reference shared by the in-app Developers page and the public
// Resources page: the MCP tools, the REST endpoints and the worked examples.
// Change them here and both pages follow. Each one matches a real route in
// thin.ly's config/routes.rb or a tool in app/services/mcp_server.rb.

export const MCP_TOOLS: [string, string][] = [
  ["shorten_url", "Create a tracked short link, optionally inside a campaign"],
  ["list_links", "List links with click counts"],
  ["get_link_stats", "Real visitors, bots, QR scans, countries and referrers for one link"],
  ["plan_campaign", "Turn a goal and a budget into a channel plan — nothing saved"],
  ["launch_campaign", "Create the campaign with a tracked link per channel"],
  ["list_campaigns", "Campaigns with budget, spend and visitors"],
  ["get_campaign_report", "Pacing, cost per visitor, a verdict per channel and next actions"],
  ["log_spend", "Record what a channel has actually cost"],
  ["set_channel_status", "Mark a channel live, paused, finished or skipped"],
  ["record_conversion", "Credit a signup or sale to the click that produced it"],
  ["get_support_summary", "Supporter earnings and where they came from"],
  ["create_post", "Draft or schedule a text post with optional photo links"],
  ["reschedule_post", "Move a scheduled post to a new time, or schedule a draft"],
  ["unschedule_post", "Move a post that hasn't gone out back to drafts"],
  ["list_posts", "Your posts by status: scheduled, drafts, published or archived"],
  ["get_calendar", "What went out and what's coming, day by day"],
];

export const API_ENDPOINTS: [string, string, string][] = [
  ["POST", "/links", "Create a short link"],
  ["GET", "/links", "List links (search, sort, paginate)"],
  ["GET", "/links/:code/analytics", "Clicks, devices, countries, referrers"],
  ["POST", "/campaigns/plan", "Brief → plan (not saved)"],
  ["POST", "/campaigns/launch", "Brief → live campaign + tracked links"],
  ["GET", "/campaigns", "List campaigns"],
  ["GET", "/campaigns/:id/report", "The full campaign report"],
  ["PATCH", "/campaigns/:id/channels/:channel_id", "Status, budget, copy, checklist"],
  ["POST", "/campaigns/:id/spends", "Log spend for a channel"],
  ["POST", "/conversions", "Record a conversion for a click id"],
  ["GET", "/pixels", "Saved retargeting pixels"],
  ["POST", "/media", "Start a photo or MP4 upload (up to 90 seconds and 100 MB). URL imports are photo-only."],
  ["POST", "/media/:id/complete", "After PUT to the upload URL, queue processing and review"],
  ["GET", "/media/:id", "Check processing: held awaits review, ready can publish"],
  ["POST", "/posts", "Create a draft, scheduled or published post. Use photo_ids for photos or one video ID."],
  ["GET", "/posts", "Posts by status (scheduled, draft, published, archived)"],
  ["PATCH", "/posts/:id", "Reschedule a post, or move it back to drafts"],
  ["GET", "/posts/calendar", "What went out and what's scheduled, up to 45 days"],
];

/** Things to ask an agent once thin.ly is connected. */
export const MCP_PROMPTS = [
  "Plan a $500 campaign to get signups for example.com from developers. If it looks right, launch it and give me the tracked link for each channel.",
  "Post these three photos on my page on Monday, Wednesday and Friday at 9am New York time, with a short caption for each.",
];

const KEY = '  -H "Authorization: Bearer $THINLY_API_KEY"';

export const examples = {
  createLink: (api: string) =>
    `curl -X POST ${api}/links \\\n${KEY} \\\n  -H "Content-Type: application/json" \\\n  -d '{"link": {"original_url": "https://example.com/launch", "title": "Launch post"}}'`,

  launchCampaign: (api: string) =>
    `curl -X POST ${api}/campaigns/launch \\\n${KEY} \\\n  -H "Content-Type: application/json" \\\n  -d '{"brief": {"goal": "signups", "budget": 500, "destination_url": "https://example.com",\n                 "audience": "developers", "days": 14}}'`,

  campaignReport: (api: string) => `curl ${api}/campaigns/42/report \\\n${KEY}`,

  // Three calls: bring the photo in, wait until it's ready, schedule the post.
  schedulePost: (api: string) =>
    [
      "# 1. Hand over a link to the photo. thin.ly fetches it (https only, public addresses only).",
      `curl -X POST ${api}/media \\`,
      `${KEY} \\`,
      '  -H "Content-Type: application/json" \\',
      '  -H "Idempotency-Key: photo-cup-1" \\',
      `  -d '{"url": "https://example.com/photos/cup.jpg", "alt_text": "A blue cup on a sunny sill"}'`,
      '# → {"media": {"id": 812, "status": "uploaded", …}}',
      "",
      '# 2. Ask until "status" is "ready" (usually a few seconds).',
      `curl ${api}/media/812 \\`,
      KEY,
      "",
      "# 3. Schedule it. Leave out status and scheduled_at to keep it as a draft.",
      `curl -X POST ${api}/posts \\`,
      `${KEY} \\`,
      '  -H "Content-Type: application/json" \\',
      '  -H "Idempotency-Key: post-cup-1" \\',
      `  -d '{"caption": "Morning light #coffee", "photo_ids": [812],`,
      `       "status": "scheduled", "scheduled_at": "2026-12-03T09:00:00-05:00"}'`,
    ].join("\n"),

  claudeCode: (mcp: string) => `claude mcp add --transport http thinly ${mcp} \\\n  --header "Authorization: Bearer $THINLY_API_KEY"`,

  mcpJson: (mcp: string) =>
    JSON.stringify({ mcpServers: { thinly: { type: "http", url: mcp, headers: { Authorization: "Bearer tly_…" } } } }, null, 2),

  // The conversion snippet, as the campaign page hands it out (TrackingPanel.tsx).
  conversionStub: (scriptUrl: string) =>
    `<script async src="${scriptUrl}"></script>\n<script>\n  window.thinly = window.thinly || function () { (thinly.q = thinly.q || []).push(arguments) };\n</script>`,

  conversionEvent: () =>
    `thinly("conversion", { event: "signup" });\n\n// with a value, counted once per id:\nthinly("conversion", { event: "purchase", value: 49, currency: "USD", id: "order-1042" });`,
};
