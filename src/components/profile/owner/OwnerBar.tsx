// The bar across the top of a creator's own page, in place of the visitor's
// top bar: back to the Dashboard, the page's address (and "Private"), how
// saving is going, Preview, Share, New post and the page's settings.
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { DASHBOARD_ROUTE, POST_NEW_ROUTE } from "@/routes";
import { ArrowLeft, Check, Eye, EyeOff, Plus, Settings2, Share2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import NotificationsBell from "@/components/social/NotificationsBell";
import { useOwnerPage } from "./ownerContext";
import SaveStatus from "./SaveStatus";

const BUTTON =
  "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violetBrand";
const GHOST = `${BUTTON} text-ink-2 hover:bg-black/[0.05]`;
const SOFT = `${BUTTON} bg-white text-ink ring-1 ring-black/10 hover:ring-black/25`;
const SOLID = `${BUTTON} bg-ink text-white hover:bg-ink-2`;

export default function OwnerBar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { payload, preview, setPreview, token } = useOwnerPage();
  const phone = useMediaQuery("(max-width: 640px)");
  const [copied, setCopied] = useState(false);
  const address = `thin.ly/@${payload.handle}`;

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

  const label = (text: string) => (phone ? <span className="sr-only">{text}</span> : text);

  return (
    <header className="tlp-topbar tlp-ownerbar" data-owner-bar>
      <div className="tly-ui flex w-full min-w-0 items-center gap-1.5 font-sans text-ink sm:gap-2">
        <Link to={DASHBOARD_ROUTE} className={GHOST}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {label("Dashboard")}
        </Link>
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
          <button type="button" className={SOFT} aria-pressed={preview} onClick={() => setPreview(!preview)}>
            {preview ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            {label(preview ? "Exit preview" : "Preview")}
          </button>
          {!preview && (
            <>
              <button type="button" className={GHOST} onClick={share}>
                {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />}
                {label(copied ? "Link copied" : "Share")}
              </button>
              <button type="button" className={GHOST} onClick={onOpenSettings} aria-haspopup="dialog">
                <Settings2 className="h-4 w-4" aria-hidden="true" />
                {label("Page settings")}
              </button>
              {/* Phase 4: new followers, likes and comments. */}
              <NotificationsBell token={token} tone="light" buttonClassName={`${GHOST} relative ${phone ? "px-2" : "px-2.5"}`} />
              {payload.posts_enabled && (
                <Link to={POST_NEW_ROUTE} className={SOLID}>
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
