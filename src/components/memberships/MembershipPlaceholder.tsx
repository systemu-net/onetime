// Where Membership goes on a creator's page before they offer a tier: only
// the owner sees it. Visitors see nothing here.
import { Crown } from "lucide-react";
import type { ReactNode } from "react";
import "../posts/posts.css";

export default function MembershipPlaceholder({ action }: { action: ReactNode }) {
  return (
    <section className="tlp-members tlp-members--empty" id="members" data-owner aria-labelledby="members-title">
      <div className="tlp-members-head">
        <h2 id="members-title" className="tlp-members-title">
          Membership
        </h2>
        <Crown size={18} aria-hidden style={{ color: "var(--accent-d)" }} />
      </div>
      <p className="tlp-member-note">
        Offer a tier: people pay you every month or year, and see the posts you keep for members.
      </p>
      {action}
      <p className="tlp-member-small">Only you see this until you add a tier.</p>
    </section>
  );
}
