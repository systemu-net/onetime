// Where the thin.ly API lives.
//
// Production: https://thin.ly, except on a developer's address (localhost, an
// ngrok tunnel): a local Rails serves the production build too, and there it
// calls that Rails (see apiOrigin.ts). Development: the ngrok tunnel to a local
// Rails, unless VITE_API_URL says otherwise — set it to "" to use same-origin
// relative URLs (the Vite dev server proxies /api and /users to VITE_BACKEND),
// or to a full origin such as http://localhost:3000.
import { productionApiOrigin } from "./apiOrigin.ts";

const DEV_DEFAULT = "https://thinly.ngrok.app";
const override = import.meta.env.VITE_API_URL;
const dev = typeof override === "string" ? override : DEV_DEFAULT;
const built = productionApiOrigin(typeof window !== "undefined" ? window.location : undefined);

export const API_URL = import.meta.env.DEV ? dev : built;
// Short links must be absolute even when the API is same-origin.
export const SHORT_URL = import.meta.env.DEV
  ? dev || (typeof window !== "undefined" ? window.location.origin : DEV_DEFAULT)
  : built;
