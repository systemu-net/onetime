// Editing stays in the top bar. The owner's social navigation sits beside
// the page, or below it on phones, and steps aside in visitor preview.
import ThinlyLogo from "@/components/brand/ThinlyLogo";
import SearchButton from "@/components/discovery/SearchButton";
import SearchPanel from "@/components/discovery/SearchPanel";
import { NavDrawer } from "@/components/layouts/MainLayout";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useNavUser } from "@/hooks/useNavUser";
import { LetterAvatar } from "@/components/support/comments";
import { Check, DollarSign, Eye, EyeOff, Menu as MenuIcon, Settings2, Share2 } from "lucide-react";
import { useState } from "react";
import { useCookies } from "react-cookie";
import { revealSection, TWO_COLUMNS } from "../layout";
import { ThemeEdit } from "./HeroEdits";
import { useOwnerPage } from "./ownerContext";
import OwnerNav from "./OwnerNav";
import SaveStatus from "./SaveStatus";

// No padding here: icon-only buttons get less (`pad`), so phones fit them all.
const BUTTON =
  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full text-[13px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violetBrand";
const GHOST = `${BUTTON} text-ink-2 hover:bg-black/[0.05]`;
const SOFT = `${BUTTON} bg-white text-ink ring-1 ring-black/10 hover:ring-black/25`;

export default function OwnerBar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { payload, preview, setPreview, token } = useOwnerPage();
  const phone = useMediaQuery("(max-width: 767px)");
  // Below two columns the support card sits in a sheet, opened by "$", and
  // the buttons lose their words so they all fit.
  const wide = useMediaQuery(TWO_COLUMNS);
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searching, setSearching] = useState(false);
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
    <>
      {!preview && <OwnerNav onMenu={() => setMenuOpen(true)} onSearch={() => setSearching(true)} searching={searching} />}
      {searching && <SearchPanel onClose={() => setSearching(false)} />}
      <NavDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        user={user}
        userLoading={userLoading}
        email={cookies.email}
        className="relative z-[90]"
      />
      <header className="tlp-topbar tlp-ownerbar" data-owner-bar>
        <div className="tly-ui flex w-full min-w-0 items-center gap-1.5 font-sans text-ink sm:gap-2">
          {(phone || preview) && (
            <button type="button" className={`${GHOST} ${pad}`} onClick={() => setMenuOpen(true)} aria-haspopup="dialog" title="Menu">
              <MenuIcon size={20} aria-hidden />
              {label("Menu")}
            </button>
          )}
          {phone ? <ThinlyLogo height={24} /> : (
            <span className="inline-flex min-w-0 items-center gap-2">
              <LetterAvatar name={payload.display_name || payload.handle} src={payload.avatar_url} size={28} />
              <span className="truncate font-mono text-[12.5px] text-ink-3">{address}</span>
              {payload.is_public === false && (
                <span className="rounded-full bg-sun-2 px-2 py-0.5 text-[11px] font-semibold text-sun-d">Private</span>
              )}
            </span>
          )}

          <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
            {preview ? (
              <>
                <span className="hidden text-[12.5px] font-medium text-ink-3 md:inline">Previewing as a visitor</span>
                <SearchButton tone="light" />
              </>
            ) : (
              <>
                <SaveStatus compact={!wide} />
                {payload.posts_enabled && <ThemeEdit />}
              </>
            )}
            <button type="button" className={`${SOFT} ${pad}`} title={preview ? "Exit preview" : "Preview"} aria-pressed={preview} onClick={() => setPreview(!preview)}>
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
                <button type="button" className={`${GHOST} ${pad}`} title="Page settings" onClick={onOpenSettings} aria-haspopup="dialog">
                  <Settings2 className="h-4 w-4" aria-hidden="true" />
                  {label("Page settings")}
                </button>
                {/* Support and membership, set up or as visitors see them: the
                    sheet a bar at the bottom used to open (2026-12-21). */}
                {!wide && (
                  <button
                    type="button"
                    className={`${SOFT} ${pad} relative`}
                    onClick={() => revealSection("support")}
                    title={supportLive ? "Support" : "Set up support"}
                    aria-haspopup="dialog"
                  >
                    <DollarSign className="h-4 w-4" aria-hidden="true" />
                    {label(supportLive ? "Support" : "Set up support")}
                    {!supportLive && (
                      <span className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full bg-violetBrand ring-2 ring-white" aria-hidden="true" />
                    )}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
