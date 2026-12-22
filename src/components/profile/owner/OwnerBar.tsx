// The bar across the top of a creator's own page, in place of the visitor's
// top bar. The page is Home (2026-12-21), so the bar is the way to the rest:
// the menu (the app's navigation), the page's address (and "Private"), how
// saving is going, Statistics, Preview, Share, the page's settings, the bell,
// "$" (support and membership, on screens without the side column) and New
// post.
import { NavDrawer } from "@/components/layouts/MainLayout";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useNavUser } from "@/hooks/useNavUser";
import { POST_NEW_ROUTE, STATISTICS_ROUTE } from "@/routes";
import { BarChart3, Check, DollarSign, Eye, EyeOff, Menu as MenuIcon, Plus, Settings2, Share2 } from "lucide-react";
import { useState } from "react";
import { useCookies } from "react-cookie";
import { Link } from "react-router-dom";
import NotificationsBell from "@/components/social/NotificationsBell";
import { revealSection, TWO_COLUMNS } from "../layout";
import { useOwnerPage } from "./ownerContext";
import SaveStatus from "./SaveStatus";

// No padding here: icon-only buttons get less (`pad`), so phones fit them all.
const BUTTON =
  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full text-[13px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violetBrand";
const GHOST = `${BUTTON} text-ink-2 hover:bg-black/[0.05]`;
const SOFT = `${BUTTON} bg-white text-ink ring-1 ring-black/10 hover:ring-black/25`;
const SOLID = `${BUTTON} bg-ink text-white hover:bg-ink-2`;

export default function OwnerBar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { payload, preview, setPreview, token } = useOwnerPage();
  const phone = useMediaQuery("(max-width: 640px)");
  // Below two columns the support card sits in a sheet, opened by "$", and
  // the buttons lose their words so they all fit.
  const wide = useMediaQuery(TWO_COLUMNS);
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cookies] = useCookies(["email"]);
  const { user, userLoading } = useNavUser(token);
  const address = `thin.ly/@${payload.handle}`;
  const pad = wide ? "px-3" : "px-2.5";
  const supportLive = Boolean(payload.support);

  const share = () => {
    const url = `https://${address}`;
    if (navigator.share) {
      navigator.share({ title: payload.display_name?.trim() || address, url }).catch(() => {});
      return;
    }
    navigator.clipboard
      ?.writeText(url)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  };

  const label = (text: string) => (wide ? text : <span className="sr-only">{text}</span>);

  return (
    <header className="tlp-topbar tlp-ownerbar" data-owner-bar>
      <div className="tly-ui flex w-full min-w-0 items-center gap-1.5 font-sans text-ink sm:gap-2">
        <button type="button" className={`${GHOST} ${pad}`} onClick={() => setMenuOpen(true)} aria-haspopup="dialog">
          <MenuIcon className="h-4 w-4" aria-hidden="true" />
          {label("Menu")}
        </button>
        <NavDrawer
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          user={user}
          userLoading={userLoading}
          email={cookies.email}
          className="relative z-[90]"
        />
        <span className="hidden min-w-0 items-center gap-2 sm:inline-flex">
          <span className="truncate font-mono text-[12.5px] text-ink-3">{address}</span>
          {payload.is_public === false && (
            <span className="rounded-full bg-sun-2 px-2 py-0.5 text-[11px] font-semibold text-sun-d">Private</span>
          )}
        </span>

        <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
          {preview ? (
            <span className="hidden text-[12.5px] font-medium text-ink-3 sm:inline">Previewing as a visitor</span>
          ) : (
            <SaveStatus compact={phone} />
          )}
          {!preview && (
            <Link to={STATISTICS_ROUTE} className={`${GHOST} ${pad}`}>
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              {label("Statistics")}
            </Link>
          )}
          <button type="button" className={`${SOFT} ${pad}`} aria-pressed={preview} onClick={() => setPreview(!preview)}>
            {preview ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            {label(preview ? "Exit preview" : "Preview")}
          </button>
          {!preview && (
            <>
              {/* Phones have the page's own Share button right under this bar. */}
              {!phone && (
                <button type="button" className={`${GHOST} ${pad}`} onClick={share}>
                  {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />}
                  {label(copied ? "Link copied" : "Share")}
                </button>
              )}
              <button type="button" className={`${GHOST} ${pad}`} onClick={onOpenSettings} aria-haspopup="dialog">
                <Settings2 className="h-4 w-4" aria-hidden="true" />
                {label("Page settings")}
              </button>
              {/* Phase 4: new followers, likes and comments. */}
              <NotificationsBell token={token} tone="light" buttonClassName={`${GHOST} relative ${wide ? "px-2.5" : "px-2"}`} />
              {/* Support and membership, set up or as visitors see them: the
                  sheet a bar at the bottom used to open (2026-12-21). */}
              {!wide && (
                <button
                  type="button"
                  className={`${SOFT} ${pad} relative`}
                  onClick={() => revealSection("support")}
                  aria-haspopup="dialog"
                >
                  <DollarSign className="h-4 w-4" aria-hidden="true" />
                  {label(supportLive ? "Support" : "Set up support")}
                  {!supportLive && (
                    <span className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full bg-violetBrand ring-2 ring-white" aria-hidden="true" />
                  )}
                </button>
              )}
              {payload.posts_enabled && (
                <Link to={POST_NEW_ROUTE} className={`${SOLID} ${pad}`}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {label("New post")}
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
