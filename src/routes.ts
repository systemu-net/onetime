import { claimSearch } from "./utils/handles";

export const FEATURES_ROUTE = "/features";
export const RESOURCES_ROUTE = "/resources";
export const ABOUT_ROUTE = "/about";
// "/contact" would be 7 alphanumeric chars and collide with the short-code
// lookup route in Rails (constraint: { lookup_code: /[a-zA-Z0-9]{7}/ }).
// Renamed to /contact_us so it doesn't trip the resolver.
export const CONTACT_ROUTE = "/contact_us";
export const REGISTER_ROUTE = "/register";
export const LOGIN_ROUTE = "/login";
// Home, where signing in lands: the creator's own page (MyPageRedirect sends
// them to /@handle). What Home used to show is STATISTICS_ROUTE.
export const DASHBOARD_ROUTE = "/";
export const LOGOUT_ROUTE = "/logout";
export const LANDING_ROUTE = "/branding";
export const HOME_ROUTE = "/home";
export const CREATE_PAGES_ROUTE = "/pages/create";
export const PROFILE_ROUTE = "/settings/profile";
export const BRAND_CLAIMS_ROUTE = "/settings/brand-claims";
export const brandClaimsPath = (handle: string | null) => BRAND_CLAIMS_ROUTE + (handle ? claimSearch(handle) : "");
export const brandAuthPath = (route: typeof LOGIN_ROUTE | typeof REGISTER_ROUTE, handle: string | null) =>
  `${route}?${handle ? `handle=${encodeURIComponent(handle)}&` : ""}brand_claim=1`;

// Public @handle profile (serves both the public view and, for the owner,
// the editor — see PublicProfilePage). React Router v6 can't put a static
// prefix ("@") in the same segment as a param, so we match the whole segment
// and the page itself checks for the leading "@". This dynamic segment ranks
// below all the static routes and above the "*" fallback.
export const PROFILE_HANDLE_PATTERN = "/:handle";
export const profilePath = (handle: string) => `/@${handle.replace(/^@/, "")}`;
// A post on a creator's page (CREATOR_PAGES.md, phase 2): the page with the
// post open over it.
export const PROFILE_POST_PATTERN = "/:handle/p/:code";
export const postPath = (handle: string, code: string) => `${profilePath(handle)}/p/${code}`;

// The creator's own posts: the manager and the composer.
export const POSTS_ROUTE = "/posts";
export const POST_NEW_ROUTE = "/posts/new";
export const postEditPath = (id: number) => `/posts/${id}/edit`;
// Phase 6: everything posted and scheduled, a month or a week at a time.
export const POSTS_CALENDAR_ROUTE = "/posts/calendar";
/** The calendar at a day ("2026-11-30"). */
export const calendarPath = (day?: string) => (day ? `${POSTS_CALENDAR_ROUTE}?date=${day}` : POSTS_CALENDAR_ROUTE);

export const PAGES_ROUTE = "/pages";
export const ANALYTICS_ROUTE = "/analytics";
export const PLANS_ROUTE = "/plans";
export const SETTINGS_ROUTE = "/settings";
export const STATS_ROUTE = "/stats";
// What used to be Home: the setup steps, today's plan, the numbers and the best
// links. Home is now the creator's own page, and this is one click from it.
export const STATISTICS_ROUTE = "/statistics";

// Every short link, with its controls (pause, schedule, routing, history).
export const LINKS_ROUTE = "/links";
// Link groups: campaigns as plain named groups of links, with no goal or budget.
export const LINK_GROUPS_ROUTE = "/links/groups";
// The addresses these pages used to have. Kept as redirects so bookmarks and
// links already shared keep working.
export const LEGACY_LINKS_ROUTE = "/governance";
export const LEGACY_LINK_GROUPS_ROUTE = "/governance/campaigns";

// Guided campaigns: a goal, a budget, a plan and a live scoreboard.
//
// Mind the short-code route when naming a top-level page: Rails treats any
// path of exactly 7 letters/digits as a short link ("/pricing", "/contact",
// "/support" would all be swallowed). These are safe: 9, 6, 10 and 8 characters.
export const CAMPAIGNS_HUB_ROUTE = "/campaigns";
export const CAMPAIGN_NEW_ROUTE = "/campaigns/new";
export const campaignPath = (id: number | string) => `/campaigns/${id}`;
export const PIXELS_ROUTE = "/pixels";
export const DEVELOPERS_ROUTE = "/developers";
export const EARNINGS_ROUTE = "/earnings";
// Creator pages, phase 3: tiers and the people who pay every month or year.
export const MEMBERS_ROUTE = "/earnings/members";
// The sales cockpit: thin.ly's own revenue, customers to save, leads to call.
export const SALES_ROUTE = "/sales";
// The customer's plan, payments and invoices.
export const BILLING_ROUTE = "/settings/billing";
// Own domain for short links (go.yourbrand.com); the "live" email links here.
export const CUSTOM_DOMAIN_ROUTE = "/settings/domain";
// Setting a new password from the emailed link.
export const FORGOT_PASSWORD_ROUTE = "/forgot-password";
export const RESET_PASSWORD_ROUTE = "/reset-password";

// Creator pages, phase 1 (CREATOR_PAGES.md).
// A fan's own corner: the creators they support (the following feed in phase 4).
export const FAN_HOME_ROUTE = "/following";
// The link in the emailed sign-in code.
export const SIGN_IN_LINK_ROUTE = "/sign-in/link";
// thin.ly staff: reports about pages.
export const ADMIN_REPORTS_ROUTE = "/admin/reports";
export const ADMIN_BRAND_CLAIMS_ROUTE = "/admin/brand-claims";
// Page speed from real visits to creator pages (CREATOR_PAGES.md §12).
export const ADMIN_PAGE_SPEED_ROUTE = "/admin/page-speed";

// Finding things (CREATOR_PAGES.md, Phase 6): search for creators and #tags, and a
// tag's page of every post with it (tagPath in components/discovery).
// "/search" is 6 characters, clear of the 7-character short-code route.
export const SEARCH_ROUTE = "/search";
export const TAG_PATTERN = "/tags/:name";
// A post opened over its #tag's page (/tags/animation/@maria/p/<code>), so
// ←/→ step through the tag's posts. `:handle` is "@maria" (see above).
export const TAG_POST_PATTERN = "/tags/:name/:handle/p/:code";

// Legal routes
export const TERMS_ROUTE = "/terms";
export const PRIVACY_ROUTE = "/privacy_policy";
// "/cookies" would be 7 alphanumeric chars and collide with the short-code
// lookup route in Rails. Renamed to /cookie_policy to match the existing
// /privacy_policy and /user_policy pattern.
export const COOKIES_ROUTE = "/cookie_policy";
export const USER_POLICY_ROUTE = "/user_policy";
