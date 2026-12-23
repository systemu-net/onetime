/**
 * PublicProfile: a creator's page at thin.ly/@handle.
 *
 * The creator and their work sit beside Support and Membership. On phones
 * the creator's goal stays on the page and a bottom bar opens checkout.
 * The caller decides what each slot holds (see pageSections.ts), including
 * its owner's edit controls; this file only lays the page out. Sizes follow
 * container queries.
 */
import { API_URL, SHORT_URL } from "@/apis/config";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useStickyColumn } from "@/hooks/useStickyColumn";
import FundingGoal from "@/components/support/FundingGoal";
import type { PublicSupport } from "@/types/support";
import { money } from "@/utils/money";
import { PLANS_ROUTE } from "@/routes";
import type { Accent, ProfileLinkRow, ProfileSocials } from "@/types";
import type { PageCoverPhoto } from "@/types/posts";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Crown,
  Globe,
  Grid3X3,
  Heart,
  Link2,
  MapPin,
  Share2,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { FaGlobe } from "react-icons/fa6";
import { Link as RouterLink } from "react-router-dom";

import { formatCount, initials, visibleLinks, yearFrom } from "./format";
import { accentStyle, onCloseSupportSheet, onRevealSection, type PageSection, TWO_COLUMNS } from "./layout";
import LinksSection from "./LinksSection";
import IdentityBadge from "./IdentityBadge";
import OutboundLink from "./OutboundLink";
import type { PageTab } from "./pageSections";
import ProfileCover from "./ProfileCover";
import ProfilePhotoViewer from "./ProfilePhotoViewer";
import ProfileDivider from "./ProfileDivider";
import { SOCIAL_PLATFORM_MAP, SOCIAL_PLATFORMS, socialHref } from "./socialPlatforms";
import SupportBar from "./SupportBar";
import { availablePicks } from "@/components/support/amounts";
import SupportSheet from "./SupportSheet";
import "./profile.css";

export type ProfileView = {
  handle: string;
  display_name?: string | null;
  bio?: string | null;
  location?: string | null;
  website?: string | null;
  accent: Accent;
  verified?: boolean;
  official_organization?: string | null;
  socials?: ProfileSocials;
  social_order?: string[];
  avatar_url?: string | null;
  cover_photo?: PageCoverPhoto | null;
  created_at?: string;
  links?: ProfileLinkRow[];
  support?: PublicSupport | null;
  public_url: string;
};

/** The owner's editors, in their places in the hero. `cover` stands in for
 * the whole cover, with its own controls (and the page's colour) on it. */
export type HeroEdit = Partial<Record<"name" | "handle" | "bio" | "details" | "socials" | "avatar" | "cover", ReactNode>>;

const TAB_INFO = {
  posts: { title: "Posts", Icon: Grid3X3 },
  links: { title: "Links", Icon: Link2 },
  supporters: { title: "Supporters", Icon: Heart },
  shop: { title: "Shop", Icon: ShoppingBag },
  exclusives: { title: "Exclusives", Icon: Crown },
};

const SECTIONS: PageSection[] = ["support", "members", "links", "shop", "exclusives", "posts"];

function hashSection(): PageSection | null {
  if (typeof window === "undefined") return null;
  const section = window.location.hash.replace("#", "") as PageSection;
  return SECTIONS.includes(section) ? section : null;
}

export default function PublicProfile({
  profile,
  token,
  preview = false,
  promptVerify = false,
  posts,
  shop,
  exclusives,
  highlights,
  postsCount,
  tabs,
  defaultTab,
  links,
  support,
  members,
  wall,
  supportLabel,
  joinLabel,
  showBar,
  openOnLoad = null,
  extraActions,
  edit,
  follow,
  followersCount,
  onFollowersClick,
}: {
  profile: ProfileView;
  token?: string;
  preview?: boolean;
  /** "Get verified" beside the name, for the owner. */
  promptVerify?: boolean;
  /** The Posts tab: the grid. */
  posts?: ReactNode;
  shop?: ReactNode;
  exclusives?: ReactNode;
  /** The creator’s highlights, above the tabs. */
  highlights?: ReactNode;
  postsCount?: number;
  /** Which tabs show, in order (pageSections.ts). Without, Posts when given, then Links. */
  tabs?: PageTab[];
  defaultTab?: PageTab;
  /** Replaces the Links tab's content (the owner's editable list). */
  links?: ReactNode;
  /** The right column (a sheet on phones): Support, then Membership. */
  support?: ReactNode;
  members?: ReactNode;
  /** Public contributions in their own tab. */
  wall?: ReactNode;
  supportLabel?: string | null;
  joinLabel?: string | null;
  showBar?: boolean;
  /** Bring this section into view on arrival (back from checkout, say). */
  openOnLoad?: PageSection | null;
  /** More buttons after the hero's actions: the "…" menu with Report and Block. */
  extraActions?: ReactNode;
  /** The owner's editors, each in its place in the hero (owner/HeroEdits.tsx). */
  edit?: HeroEdit;
  /** Phase 4: Follow, the visitor's main button (Share steps back beside it). */
  follow?: ReactNode;
  /** null or absent when the page hides it. */
  followersCount?: number | null;
  /** The owner's list of who follows them. */
  onFollowersClick?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [qrOk, setQrOk] = useState(true);
  const [viewPhotos, setViewPhotos] = useState(false);
  const sideRef = useRef<HTMLElement>(null);
  const desktop = useMediaQuery(TWO_COLUMNS);
  // On profiles with a gallery the header opens support in a sheet. Other
  // profiles keep the full support column on desktop.
  const gallery = Boolean(posts);
  const wide = desktop && !gallery;

  const tabList: PageTab[] = tabs ?? (posts !== undefined ? ["posts", "links"] : ["links"]);
  const [tab, setTab] = useState<PageTab>(() => {
    const section = openOnLoad ?? hashSection();
    if (section === "shop" || section === "exclusives" || section === "links" || section === "posts") return section;
    return defaultTab ?? tabList[0] ?? "links";
  });
  const active: PageTab = tabList.includes(tab) ? tab : (tabList[0] ?? "links");

  const hasSheet = Boolean(support || members);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetSection, setSheetSection] = useState<"support" | "members">("support");
  const pending = useRef<{ section: PageSection; focusId?: string } | null>(null);
  useStickyColumn(sideRef, wide && hasSheet);

  /** Scroll to a section (wide screens) or open the sheet at it (phones). */
  const reveal = useCallback(
    (section: PageSection, focusId?: string) => {
      if (section === "links" || section === "shop" || section === "exclusives" || section === "posts") {
        setTab(section);
        requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({ behavior: "smooth", block: "start" }));
        return;
      }
      if (wide || !hasSheet) {
        // The wall's "Add a message" can switch the card from monthly to one-time.
        requestAnimationFrame(() => {
          const field = focusId ? document.getElementById(focusId) : null;
          const target = field ?? document.getElementById(section) ?? document.getElementById("support");
          target?.scrollIntoView({ behavior: "smooth", block: field ? "center" : "start" });
          field?.focus({ preventScroll: true });
        });
        return;
      }
      pending.current = { section, focusId };
      setSheetSection(section);
      setSheetOpen(true);
    },
    [wide, hasSheet],
  );

  // Inside the opened sheet: go to what was asked for.
  const onSheetOpened = () => {
    const want = pending.current;
    pending.current = null;
    if (!want) return;
    if (edit && want.section === "members") document.getElementById("members")?.scrollIntoView({ block: "start" });
    if (want.focusId) {
      const field = document.getElementById(want.focusId);
      if (want.focusId === "monthly-support") field?.click();
      field?.focus();
    }
  };

  // Cards and links ask for sections by name (#support, #members, #links,
  // or a signal from a card such as the wall's "Add a message").
  useEffect(() => onRevealSection(reveal), [reveal]);
  useEffect(() => onCloseSupportSheet(() => setSheetOpen(false)), []);
  useEffect(() => {
    const onHash = () => {
      const section = hashSection();
      if (section) reveal(section);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [reveal]);

  // On arrival: a section asked for in the address, or by the page (back from checkout).
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current) return;
    const section = openOnLoad ?? hashSection();
    if (!section) return;
    const frame = requestAnimationFrame(() => {
      arrived.current = true;
      reveal(section);
    });
    return () => cancelAnimationFrame(frame);
  }, [openOnLoad, reveal]);

  const qrSrc = `${API_URL}/api/v1/profiles/${encodeURIComponent(profile.handle)}/qr`;
  const name = profile.display_name?.trim() || profile.handle;

  const joined = yearFrom(profile.created_at);
  const website = profile.website?.replace(/^https?:\/\//, "") || null;

  const live = visibleLinks(profile.links);
  const funding = profile.support;
  const contributionCount = funding?.supporters_count ?? 0;
  const mobileBar = !desktop && showBar && hasSheet;
  const supportAction = mobileBar && supportLabel && funding
    ? `${supportLabel} · ${money(availablePicks(funding)[0] * funding.unit_price_cents, funding.currency)}`
    : null;
  const showTiers = Boolean(members && (sheetSection === "members" || !support));
  const showStats = Boolean(postsCount || followersCount || onFollowersClick || contributionCount || live.length);

  // Socials in the owner's order, any others after in the usual order.
  const socialKeyOrder = [
    ...(profile.social_order ?? []),
    ...SOCIAL_PLATFORMS.map((p) => p.key).filter((k) => !(profile.social_order ?? []).includes(k)),
  ];
  const socials = socialKeyOrder
    .map((key) => [key, profile.socials?.[key]] as const)
    .filter(([, v]) => typeof v === "string" && v.trim().length > 0) as [string, string][];

  const shareUrl = profile.public_url || `${SHORT_URL}/@${profile.handle}`;
  const onShare = () => {
    if (navigator.share) {
      navigator.share({ title: name, url: shareUrl }).catch(() => {});
      return;
    }
    navigator.clipboard
      ?.writeText(shareUrl)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  };

  const main = tabList.length > 0 && (
    <div className="tlp-main">
      {highlights ? <div className="tlp-highlights-band">{highlights}</div> : <ProfileDivider />}
      {tabList.length > 1 && (
        <nav className="tlp-tabs" aria-label="Page sections">
          {tabList.map((key) => {
            const { title, Icon } = TAB_INFO[key];
            return (
              <button key={key} type="button" className="tlp-tab" aria-pressed={active === key} onClick={() => setTab(key)}>
                <Icon size={16} aria-hidden /> {title}
              </button>
            );
          })}
        </nav>
      )}
      {active === "posts" && posts}
      {active === "shop" && shop}
      {active === "exclusives" && exclusives}
      {active === "supporters" && wall}
      {active === "links" && (links ?? <LinksSection links={live} />)}
    </div>
  );

  const hero = (
    <header className="tlp-hero">
      {edit?.cover ?? <ProfileCover photo={profile.cover_photo} />}

      <div className="tlp-hero-body">
        <div className="tlp-avatar-ring tlp-hero-avatar">
          {profile.avatar_url ? (
            <button type="button" className="tlp-avatar-gap" aria-label="View profile photos" aria-haspopup="dialog" onClick={() => setViewPhotos(true)}>
              <img className="tlp-avatar-img" src={profile.avatar_url} alt={name} />
            </button>
          ) : (
            <div className="tlp-avatar-gap">
              <span className="tlp-avatar-mono">{initials(name)}</span>
            </div>
          )}
          {edit?.avatar}
          {viewPhotos && profile.avatar_url && (
            <ProfilePhotoViewer
              name={name}
              handle={profile.handle}
              avatar={profile.avatar_url}
              token={token}
              owner={Boolean(edit)}
              preview={preview}
              onClose={() => setViewPhotos(false)}
            />
          )}
        </div>

        <div className="tlp-actions">
          {follow}
          {!wide && edit && support && (
            <button type="button" className="tlp-btn tlp-btn--accent" onClick={() => reveal("support")}>
              <Heart size={16} aria-hidden /> {funding ? "Edit support" : "Set up support"}
            </button>
          )}
          {desktop && gallery && !edit && support && (
            <button type="button" className="tlp-btn tlp-btn--accent" aria-haspopup="dialog" onClick={() => reveal("support")}>
              <Heart size={16} aria-hidden /> Support
            </button>
          )}
          {desktop && gallery && members && !joinLabel && (
            <button type="button" className="tlp-btn tlp-btn--ghost" aria-haspopup="dialog" onClick={() => reveal("members")}>
              <Crown size={16} aria-hidden /> Membership
            </button>
          )}
          {desktop && joinLabel && (
            <button type="button" className="tlp-btn tlp-btn--ghost" onClick={() => reveal("members")}>
              <Crown size={16} aria-hidden /> {joinLabel}
            </button>
          )}
          <button
            type="button"
            className="tlp-btn tlp-btn--ghost tlp-share"
            title={copied ? "Copied" : "Share"}
            aria-label={copied ? "Copied" : "Share"}
            onClick={onShare}
          >
            {copied ? <Check size={16} /> : <Share2 size={16} />}
            <span>{copied ? "Copied" : "Share"}</span>
          </button>
          {extraActions}
        </div>
        <div className="tlp-hero-grid">
          <div className="tlp-hero-text">
            <div className="tlp-name-row">
              <h1 className="tlp-name">{edit?.name ?? name}</h1>
              {profile.verified || profile.official_organization ? (
                <IdentityBadge className="tlp-verified" verified={profile.verified} officialOrganization={profile.official_organization} />
              ) : promptVerify ? (
                <RouterLink to={PLANS_ROUTE} className="tlp-getverified" title="See plans with the Premium badge">
                  <IdentityBadge verified size={16} decorative /> Get Premium
                </RouterLink>
              ) : null}
            </div>
            {edit?.handle ?? (
              <a className="tlp-handle" href={shareUrl} target="_blank" rel="noopener noreferrer">
                thin.ly/<b>@{profile.handle}</b>
              </a>
            )}
            {edit?.bio ?? (profile.bio && <p className="tlp-lead">{profile.bio}</p>)}

            {edit?.details ??
              ((website || profile.location || joined) && (
                <div className="tlp-meta">
                  {website && (
                    <OutboundLink className="tlp-meta-item" href={`https://${website}`}>
                      <Globe size={14} /> {website}
                    </OutboundLink>
                  )}
                  {profile.location && (
                    <span className="tlp-meta-item">
                      <MapPin size={14} /> {profile.location}
                    </span>
                  )}
                  {joined && (
                    <span className="tlp-meta-item tlp-joined">
                      <CalendarDays size={14} /> Joined {joined}
                    </span>
                  )}
                </div>
              ))}

            {(socials.length > 0 || edit?.socials) && (
              <div className="tlp-socials">
                <div className="tlp-socials-row">
                  {socials.map(([key, value]) => {
                    const platform = SOCIAL_PLATFORM_MAP[key];
                    const Icon = platform?.Icon ?? FaGlobe;
                    return (
                      <OutboundLink key={key} className="tlp-social-chip" href={socialHref(key, value)} title={platform?.label ?? key}>
                        <Icon size={17} />
                      </OutboundLink>
                    );
                  })}
                  {edit?.socials}
                </div>
              </div>
            )}

            {showStats && (
              <div className="tlp-stats">
                {!!postsCount && (
                  <span className="tlp-stat">
                    <b>{formatCount(postsCount)}</b> {postsCount === 1 ? "post" : "posts"}
                  </span>
                )}
                {typeof followersCount === "number" &&
                  (onFollowersClick ? (
                    <button
                      type="button"
                      className="tlp-stat tlp-stat--button"
                      onClick={onFollowersClick}
                      aria-label={`${followersCount} ${followersCount === 1 ? "follower" : "followers"}: see who`}
                    >
                      <b>{formatCount(followersCount)}</b>
                      <i>{followersCount === 1 ? "Follower" : "Followers"}</i>
                    </button>
                  ) : (
                    <span className="tlp-stat">
                      <b>{formatCount(followersCount)}</b>
                      <i>{followersCount === 1 ? "Follower" : "Followers"}</i>
                    </span>
                  ))}
                {contributionCount > 0 && (
                  <span className="tlp-stat">
                    <b>{formatCount(contributionCount)}</b> {contributionCount === 1 ? "contribution" : "contributions"}
                  </span>
                )}
                {live.length > 0 && (
                  <button type="button" className="tlp-stat tlp-stat--button" onClick={() => reveal("links")}>
                    <b>{live.length}</b> {live.length === 1 ? "link" : "links"}
                  </button>
                )}
              </div>
            )}
          </div>

          {qrOk && (
            <div className="tlp-hero-aside">
              <div className="tlp-qr">
                <img src={qrSrc} alt={`QR code for thin.ly/@${profile.handle}`} loading="lazy" onError={() => setQrOk(false)} />
                <span className="tlp-eyebrow">Scan to connect</span>
              </div>
            </div>
          )}
        </div>
        {!wide && funding && (funding.goal || funding.headline || funding.support_message || !tabList.length) && (
          <button type="button" className="tlp-funding" onClick={() => reveal("support")} aria-haspopup="dialog">
            <span className="tlp-funding-head">
              <Heart size={16} aria-hidden /> {funding.headline || "Support my work"} <ArrowUpRight size={16} aria-hidden />
            </span>
            {!funding.goal && !funding.support_message && (
              <span className="tlp-funding-message">
                {money(funding.unit_price_cents, funding.currency)} per {funding.unit_name}
              </span>
            )}
            {funding.support_message && <span className="tlp-funding-message">{funding.support_message}</span>}
            {funding.goal && <FundingGoal goal={funding.goal} currency={funding.currency} />}
          </button>
        )}
      </div>
    </header>
  );

  return (
    <div className={`tlp tlp-profile${gallery ? " tlp-profile--gallery" : ""}${mobileBar ? " tlp-profile--bar" : ""}`} style={accentStyle(profile.accent)}>
      <div className={wide && hasSheet ? "tlp-layout" : undefined}>
        <div className="tlp-content">
          {hero}
          {main}
        </div>
        {wide && hasSheet && (
          <aside className="tlp-side" ref={sideRef} aria-label="Support this creator">
            {support}
            {members}
          </aside>
        )}
      </div>

      {!wide && hasSheet && (
        <>
          {mobileBar && (
            <SupportBar
              label={supportAction ?? "Membership"}
              accent={profile.accent}
              onOpen={() => reveal(supportAction ? "support" : "members")}
              onJoin={supportAction && joinLabel ? () => reveal("members") : undefined}
            />
          )}
          <SupportSheet
            open={sheetOpen}
            onClose={() => setSheetOpen(false)}
            accent={profile.accent}
            title={showTiers ? `Membership · ${name}` : `Support ${name}`}
            onOpened={onSheetOpened}
          >
            {(edit || !showTiers) && support}
            {(edit || showTiers || !joinLabel) && members}
          </SupportSheet>
        </>
      )}
    </div>
  );
}

// Private-profile placeholder (the public endpoint returns a minimal payload).
export function PrivateProfileCard({ name }: { name?: string | null }) {
  return (
    <div className="tlp tlp-profile tlp-private-wrap">
      <div className="tlp-private">
        <span className="tlp-private-icon">
          <ShieldCheck size={26} />
        </span>
        <div className="tlp-private-title">{name || "This presence"} is private</div>
        <p>The owner hasn’t opened this profile to the public yet.</p>
      </div>
    </div>
  );
}
