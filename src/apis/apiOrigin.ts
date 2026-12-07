// Where a production build sends its API calls, and the address it shows short links on.
//
// The thin.ly site is a production build: the update-ui workflow builds it and copies it into the
// Rails app (app/views/static/ui.html and app/assets/interface). A developer's Rails serves that
// same build, on localhost or through an ngrok tunnel. If the build always called https://thin.ly,
// a local page would read and change the real site's data, as whoever signed in there. Served from
// a developer's address, the build calls the server it came from instead.
//
// This module imports nothing, so `node --test` can load it as it is (see apiOrigin.test.ts).

export const PRODUCTION_ORIGIN = "https://thin.ly";

// Only a developer's machine serves the app from these addresses: the machine itself, the
// *.localhost and *.test names local tools hand out, and ngrok's tunnel domains. thin.ly,
// www.thin.ly, a page's subdomain and a page's own domain never match.
const DEVELOPER_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])$|\.(?:localhost|test)$|\.ngrok(?:-free)?\.(?:app|dev|io)$/i;

/** The origin a production build calls, given the address the page was served from. */
export function productionApiOrigin(page?: { hostname: string; origin: string }): string {
  return page && DEVELOPER_HOST.test(page.hostname) ? page.origin : PRODUCTION_ORIGIN;
}
