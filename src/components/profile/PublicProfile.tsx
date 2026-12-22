/**
 * PublicProfile: a creator's page at thin.ly/@handle.
 *
 * The hero card (a wide cover photo with the profile photo on its lower edge,
 * LinkedIn-style, then who they are) and a calm divider; then the page's sections. On
 * wide screens posts and links sit in the main column, with Support,
 * Membership and recent supporters in a column on the right that stays in
 * view (CREATOR_PAGES.md §1). On phones it's one column, and a bar at the
 * bottom opens Support and Membership in a sheet.
 *
 * The caller decides what each slot holds (see pageSections.ts), including
 * its owner's edit controls; this file only lays the page out. Sizes follow
 * container queries.
 */
import { API_URL, SHORT_URL } from "@/apis/config";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useStickyColumn } from "@/hooks/useStickyColumn";
import { PLANS_ROUTE } from "@/routes";
import type { Accent, ProfileLinkRow, ProfileSocials } from "@/types";
import type { PageCoverPhoto } from "@/types/posts";
import { ArrowDownRight, BadgeCheck, CalendarDays, Check, Crown, Globe, MapPin, Share2, ShieldCheck } from "lucide-react";
import { type MouseEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { FaGlobe } from "react-icons/fa6";
import { Link as RouterLink } from "react-router-dom";

import { formatCount, initials, visibleLinks, yearFrom } from "./format";
import { accentStyle, onCloseSupportSheet, onRevealSection, type PageSection, TWO_COLUMNS } from "./layout";
import LinksSection from "./LinksSection";
import type { PageTab } from "./pageSections";
import ProfileCover from "./ProfileCover";
import { SOCIAL_PLATFORM_MAP, SOCIAL_PLATFORMS, socialHref } from "./socialPlatforms";
import SupportBar from "./SupportBar";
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
  socials?: ProfileSocials;
  social_order?: string[];
  avatar_url?: string | null;
  cover_photo?: PageCoverPhoto | null;
  created_at?: string;
  links?: ProfileLinkRow[];
};

/** The owner's editors, in their places in the hero. `cover` stands in for
 * the whole cover, with its own controls (and the page's colour) on it. */
export type HeroEdit = Partial<Record<"name" | "handle" | "bio" | "details" | "socials" | "avatar" | "cover", ReactNode>>;

const SECTIONS: PageSection[] = ["support", "members", "links"];

function hashSection(): PageSection | null {
  if (typeof window === "undefined") return null;
  const section = window.location.hash.replace("#", "") as PageSection;
  return SECTIONS.includes(section) ? section : null;
}

export default function PublicProfile({
  profile,
  promptVerify = false,
  posts,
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
  barLabel,
  openOnLoad = null,
  extraActions,
  edit,
  follow,
  followersCount,
  onFollowersClick,
}: {
  profile: ProfileView;
  /** "Get verified" beside the name, for the owner. */
  promptVerify?: boolean;
  /** The Posts tab: the grid. */
  posts?: ReactNode;
  /** The highlights row, above the tabs in the calm divider's place. None: the divider. */
  highlights?: ReactNode;
  postsCount?: number;
  /** Which tabs show, in order (pageSections.ts). Without, Posts when given, then Links. */
  tabs?: PageTab[];
  defaultTab?: PageTab;
  /** Replaces the Links tab's content (the owner's editable list). */
  links?: ReactNode;
  /** The right column (a sheet on phones): Support, then Membership… */
  support?: ReactNode;
  members?: ReactNode;
  /** …then recent supporters (under Links on phones). */
  wall?: ReactNode;
  supportLabel?: string | null;
  joinLabel?: string | null;
  /** The phone's bottom bar; none without it. */
  barLabel?: string | null;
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
  const heroRef = useRef<HTMLElement>(null);
  const sideRef = useRef<HTMLElement>(null);
  const wide = useMediaQuery(TWO_COLUMNS);

  const tabList: PageTab[] = tabs ?? (posts !== undefined ? ["posts", "links"] : ["links"]);
  const [tab, setTab] = useState<PageTab>(() =>
    hashSection() === "links" ? "links" : defaultTab && tabList.includes(defaultTab) ? defaultTab : (tabList[0] ?? "links"),
  );
  const active: PageTab = tabList.includes(tab) ? tab : (tabList[0] ?? "links");

  const hasSide = Boolean(support || members || wall);
  const hasSheet = Boolean(support || members);
  const [sheetOpen, setSheetOpen] = useState(false);
  const pending = useRef<{ section: PageSection; focusId?: string } | null>(null);
  useStickyColumn(sideRef, wide && hasSide);

  /** Scroll to a section (wide screens) or open the sheet at it (phones). */
  const reveal = useCallback(
    (section: PageSection, focusId?: string) => {
      if (section === "links") {
        setTab("links");
        requestAnimationFrame(() => document.getElementById("links")?.scrollIntoView({ behavior: "smooth", block: "start" }));
        return;
      }
      if (wide || !hasSheet) {
        const target = document.getElementById(focusId ?? section) ?? document.getElementById("support");
        target?.scrollIntoView({ behavior: "smooth", block: focusId ? "center" : "start" });
        if (focusId) (document.getElementById(focusId) as HTMLElement | null)?.focus({ preventScroll: true });
        return;
      }
      pending.current = { section, focusId };
      setSheetOpen(true);
    },
    [wide, hasSheet],
  );

  // Inside the opened sheet: go to what was asked for.
  const onSheetOpened = () => {
    const want = pending.current;
    pending.current = null;
    if (!want) return;
    if (want.section === "members") document.getElementById("members")?.scrollIntoView({ block: "start" });
    if (want.focusId) (document.getElementById(want.focusId) as HTMLElement | null)?.focus();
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
    arrived.current = true;
    const section = openOnLoad ?? hashSection();
    if (section) window.setTimeout(() => reveal(section), 250);
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cursor-follow spotlight on the hero (desktop hover), set on the node
  // directly so pointer moves don't re-render.
  const onHeroMove = (e: MouseEvent<HTMLElement>) => {
    const el = heroRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - r.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - r.top}px`);
  };

  const qrSrc = `${API_URL}/api/v1/profiles/${encodeURIComponent(profile.handle)}/qr`;
  const name = profile.display_name?.trim() || profile.handle;
  // Long names step down in size so they don't overflow or break mid-word.
  const nameSize =
    name.length <= 8
      ? "clamp(40px, 12cqi, 82px)"
      : name.length <= 13
        ? "clamp(34px, 9.5cqi, 60px)"
        : name.length <= 20
          ? "clamp(28px, 7cqi, 46px)"
          : "clamp(24px, 5.5cqi, 38px)";
  const joined = yearFrom(profile.created_at);
  const website = profile.website?.replace(/^https?:\/\//, "") || null;

  const live = visibleLinks(profile.links);
  const totalClicks = live.reduce((sum, l) => sum + (l.clicks || 0), 0);

  // Socials in the owner's order, any others after in the usual order.
  const socialKeyOrder = [
    ...(profile.social_order ?? []),
    ...SOCIAL_PLATFORMS.map((p) => p.key).filter((k) => !(profile.social_order ?? []).includes(k)),
  ];
  const socials = socialKeyOrder
    .map((key) => [key, profile.socials?.[key]] as const)
    .filter(([, v]) => typeof v === "string" && v.trim().length > 0) as [string, string][];

  const shareUrl = `${SHORT_URL}/@${profile.handle}`;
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

  const linksPanel = (
    <>
      {links ?? <LinksSection links={live} />}
      {!wide && wall}
    </>
  );
  const main = (
    <div className="tlp-main">
      {tabList.length > 1 && (
        <div className="tlp-tabs" role="tablist" aria-label="Page sections">
          {tabList.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`tlp-tab-${key}`}
              aria-controls={`tlp-panel-${key}`}
              className="tlp-tab"
              aria-selected={active === key}
              onClick={() => setTab(key)}
            >
              {key === "posts" ? (
                <>
                  Posts {postsCount ? <b>{formatCount(postsCount)}</b> : null}
                </>
              ) : (
                "Links"
              )}
            </button>
          ))}
        </div>
      )}
      <div
        role={tabList.length > 1 ? "tabpanel" : undefined}
        id={`tlp-panel-${active}`}
        aria-labelledby={tabList.length > 1 ? `tlp-tab-${active}` : undefined}
      >
        {active === "posts" ? (
          <>
            {posts}
            {/* No Links tab on this page: the wall follows the posts on phones. */}
            {!wide && !tabList.includes("links") && wall}
          </>
        ) : (
          linksPanel
        )}
      </div>
    </div>
  );

  return (
    <div
      className={`tlp tlp-profile${!wide && barLabel && hasSheet ? " tlp-profile--bar" : ""}`}
      style={accentStyle(profile.accent)}
    >
      <div className="tlp-grain" aria-hidden />

      {/* ── Hero: the cover with the profile photo on its lower edge, then who they are ── */}
      <header className="tlp-hero" ref={heroRef} onMouseMove={onHeroMove}>
        <div className="tlp-hero-spot" aria-hidden />
        {edit?.cover ?? <ProfileCover photo={profile.cover_photo} />}

        <div className="tlp-hero-body">
          <div className="tlp-avatar-ring tlp-hero-avatar">
            <div className="tlp-avatar-gap">
              {profile.avatar_url ? (
                <img className="tlp-avatar-img" src={profile.avatar_url} alt={name} />
              ) : (
                <span className="tlp-avatar-mono">{initials(name)}</span>
              )}
            </div>
            {edit?.avatar}
          </div>

          <div className="tlp-hero-grid">
            <div className="tlp-hero-text">
              <div className="tlp-name-row">
                <h1 className="tlp-name" style={{ fontSize: nameSize }}>
                  {edit?.name ?? name}
                </h1>
                {profile.verified ? (
                  <BadgeCheck className="tlp-verified" aria-label="Verified" />
                ) : promptVerify ? (
                  <RouterLink to={PLANS_ROUTE} className="tlp-getverified" title="Get the blue verified badge">
                    <BadgeCheck size={15} /> Get verified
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
                      <a className="tlp-meta-item" href={`https://${website}`} target="_blank" rel="noopener noreferrer">
                        <Globe size={14} /> {website}
                      </a>
                    )}
                    {profile.location && (
                      <span className="tlp-meta-item">
                        <MapPin size={14} /> {profile.location}
                      </span>
                    )}
                    {joined && (
                      <span className="tlp-meta-item">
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
                        <a
                          key={key}
                          className="tlp-social-chip"
                          href={socialHref(key, value)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={platform?.label ?? key}
                        >
                          <Icon size={17} />
                        </a>
                      );
                    })}
                    {edit?.socials}
                  </div>
                </div>
              )}

              <div className="tlp-actions">
                {follow}
                <button type="button" className={follow ? "tlp-btn tlp-btn--ghost" : "tlp-btn tlp-btn--accent"} onClick={onShare}>
                  {copied ? <Check size={16} /> : <Share2 size={16} />}
                  {copied ? "Copied" : "Share"}
                </button>
                {supportLabel && (
                  <button type="button" className="tlp-btn tlp-btn--ghost" onClick={() => reveal("support")}>
                    {supportLabel}
                  </button>
                )}
                {joinLabel && (
                  <button type="button" className="tlp-btn tlp-btn--ghost" onClick={() => reveal("members")}>
                    <Crown size={16} /> {joinLabel}
                  </button>
                )}
                {active === "posts" && live.length > 0 && (
                  <button type="button" className="tlp-btn tlp-btn--ghost" onClick={() => reveal("links")}>
                    View links <ArrowDownRight size={16} />
                  </button>
                )}
                {extraActions}
              </div>

              <div className="tlp-stats">
                {postsCount !== undefined && (
                  <span className="tlp-stat">
                    <b>{formatCount(postsCount)}</b>
                    <i>Posts</i>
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
                <span className="tlp-stat">
                  <b>{live.length}</b>
                  <i>Links</i>
                </span>
                <span className="tlp-stat">
                  <b>{formatCount(totalClicks)}</b>
                  <i>Clicks</i>
                </span>
              </div>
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
        </div>
      </header>

      {/* ── Highlights, above the tabs (owner, 2026-11-28) ── or, on a page
          without any, a calm divider. Decoration only: a thin line of light
          with a star at its heart, in the page's own colour. Now and then
          light drifts in, the star opens, and rings spread like a drop on
          still water (profile.css). */}
      {highlights ? (
        <div className="tlp-highlights-band">{highlights}</div>
      ) : (
        <div className="tlp-calm" aria-hidden>
          <span className="tlp-calm-line" />
          <span className="tlp-calm-heart">
            <span className="tlp-calm-ripple" />
            <span className="tlp-calm-ripple tlp-calm-ripple--late" />
            <span className="tlp-calm-halo" />
            <svg className="tlp-calm-star" viewBox="0 0 24 24" width="16" height="16">
              <path d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12 6.2-.6 11.4-5.8 12-12z" fill="currentColor" />
            </svg>
            <span className="tlp-calm-mote" />
            <span className="tlp-calm-mote tlp-calm-mote--2" />
            <span className="tlp-calm-mote tlp-calm-mote--3" />
          </span>
          <span className="tlp-calm-line tlp-calm-line--end" />
        </div>
      )}

      {wide && hasSide ? (
        <div className="tlp-layout">
          {main}
          <aside className="tlp-side" ref={sideRef} aria-label="Support this creator">
            {support}
            {members}
            {wall}
          </aside>
        </div>
      ) : (
        main
      )}

      {!wide && hasSheet && (
        <>
          {barLabel && <SupportBar label={barLabel} accent={profile.accent} onOpen={() => reveal("support")} />}
          <SupportSheet
            open={sheetOpen}
            onClose={() => setSheetOpen(false)}
            accent={profile.accent}
            title={`Support ${name}`}
            onOpened={onSheetOpened}
          >
            {support}
            {members}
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
