// The Links section of a creator's page: the links they chose to show,
// pinned ones first with a crown. Every link goes through its thin.ly short
// address, so each click is counted. (So on iPhone a row opens the site in
// the browser even when it's a LinkedIn or Instagram address: iPhone only
// hands an address to its app when nothing redirects first. The social
// icons link straight to the app's address.)
import { SHORT_URL } from "@/apis/config";
import type { Accent, ProfileLinkRow } from "@/types";
import { ArrowUpRight, Crown, Link2 } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { formatCount, toneFor, twoDigits } from "./format";
import OutboundLink from "./OutboundLink";

function Sparkline({ data, accent }: { data: number[]; accent: Accent }) {
  // No recent clicks: empty bars would only be noise.
  if (!data?.length || data.every((value) => value === 0)) return null;
  const peak = Math.max(1, ...data);
  return (
    <div className="tlp-spark" aria-hidden>
      {data.map((value, i) => (
        <span key={i} style={{ height: `${Math.max(6, (value / peak) * 100)}%`, background: `var(--${accent}-d)` }} />
      ))}
    </div>
  );
}

export function LinkRow({ link, index }: { link: ProfileLinkRow; index: number }) {
  const tone = toneFor(link.slug || link.title);
  return (
    <OutboundLink
      className={`tlp-row${link.pinned ? " tlp-row--pinned" : ""}`}
      href={`${SHORT_URL}/${link.slug}`}
      style={{ "--row-accent": `var(--${tone}-d)` } as CSSProperties}
    >
      <span className="tlp-row-index">{twoDigits(index)}</span>
      <span className="tlp-row-body">
        <span className="tlp-row-title">
          {link.pinned && <Crown className="tlp-row-crown" size={16} fill="currentColor" aria-label="Pinned" />}
          {link.title}
        </span>
        <span className="tlp-row-slug">
          thin.ly/<b>{link.slug}</b>
          {link.tag && <em className="tlp-row-tag">{link.tag}</em>}
        </span>
      </span>
      <Sparkline data={link.spark} accent={tone} />
      <span className="tlp-row-clicks">
        <b>{formatCount(link.clicks)}</b>
        <i>clicks</i>
      </span>
      <span className="tlp-row-go">
        <ArrowUpRight size={18} strokeWidth={2} />
      </span>
    </OutboundLink>
  );
}

export default function LinksSection({
  links,
  headerExtras,
  children,
}: {
  /** The page's links as visitors see them (see `visibleLinks`). */
  links: ProfileLinkRow[];
  headerExtras?: ReactNode;
  /** Replaces the list (the owner's editable rows). */
  children?: ReactNode;
}) {
  return (
    <section className="tlp-links-section" id="links">
      <div className="tlp-section-head">
        <h2 className="tlp-section-title">Links</h2>
        {headerExtras ?? (
          <span className="tlp-eyebrow">
            {links.length} {links.length === 1 ? "link" : "links"}
          </span>
        )}
      </div>

      {children ??
        (links.length === 0 ? (
          <div className="tlp-empty-editorial">
            <Link2 size={22} />
            <p>This page is just getting started — links are on the way.</p>
          </div>
        ) : (
          <ol className="tlp-link-list">
            {links.map((link, i) => (
              <li key={link.id}>
                <LinkRow link={link} index={i + 1} />
              </li>
            ))}
          </ol>
        ))}
    </section>
  );
}
