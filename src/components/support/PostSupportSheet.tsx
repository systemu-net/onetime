// "Support this post" in a sheet over whatever shows the post: the post
// viewer, or the following feed. The post says whom it pays (its own
// creator); on the creator's own post the card shows but doesn't pay.
import SupportCard from "@/components/support/SupportCard";
import type { FullPost } from "@/types/posts";
import type { SupportCardInfo } from "@/types/support";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";

export default function PostSupportSheet({
  post,
  support,
  ownerView = false,
  onClose,
}: {
  post: FullPost;
  /** The post's creator's card. */
  support: SupportCardInfo;
  /** Their own post: everything shows, nothing pays. */
  ownerView?: boolean;
  onClose: () => void;
}) {
  const close = useRef<HTMLButtonElement>(null);
  const closing = useRef(onClose);
  closing.current = onClose;

  // Focus starts on Close and goes back where it was; Esc closes.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    close.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closing.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label={`Support @${post.author.handle}`}>
      <div className="tlp-sheet" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className="tlp-sheet-inner">
          <SupportCard
            handle={post.author.handle}
            displayName={post.author.display_name}
            support={support}
            post={{ code: post.code, label: "this post" }}
            ownerView={ownerView}
          />
        </div>
      </div>
      {/* Outside the sheet's scrolling layer, which hid it on phones. */}
      <button type="button" ref={close} className="tlp-sheet-close" onClick={onClose} aria-label="Close support">
        <X size={18} />
      </button>
    </div>
  );
}
