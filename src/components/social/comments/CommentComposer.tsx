// "Add a comment…" (CREATOR_PAGES.md §1, phase 4). Replying starts with the
// name being answered. Signed out, it can still be written: Post opens the
// sign-in sheet and then posts it. When comments are shut, it says why.
import { X } from "lucide-react";
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { socialError } from "../toast";
import type { RequireAccount } from "./CommentsList";
import type { Comments } from "./useComments";

const LIMIT = 1000;
const coarse = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

export default function CommentComposer({
  comments,
  requireAccount,
  onSupport,
  supportLabel = "Support",
  focusKey,
}: {
  comments: Comments;
  requireAccount: RequireAccount;
  /** "Only supporters and members can comment": the way to become one. */
  onSupport?: () => void;
  supportLabel?: string;
  /** Changes when the box should take the focus (the comment button). */
  focusKey?: number;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { draft: text, setDraft: setText, replyTo, setReplyTo, rule } = comments;

  // A reply starts with the name it answers, and takes the focus.
  useEffect(() => {
    if (!replyTo) return;
    const handle = replyTo.author.handle;
    setText((current) => (current.trim() || !handle ? current : `@${handle} `));
    requestAnimationFrame(() => input.current?.focus());
  }, [replyTo, setText]);

  useEffect(() => {
    if (focusKey) input.current?.focus();
  }, [focusKey]);

  // Grows with what's written, up to five lines.
  useEffect(() => {
    const box = input.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, 120)}px`;
    // A scrollbar only once it's past five lines (some setups always draw one).
    box.style.overflowY = box.scrollHeight > 120 ? "auto" : "hidden";
  }, [text]);

  if (rule === null || rule === "locked") return null;
  if (rule === "off") return <p className="tlp-comments-rule">Comments are off for this post.</p>;
  if (rule === "closed") return <p className="tlp-comments-rule">You can't comment on this post.</p>;
  if (rule === "supporters") {
    return (
      <p className="tlp-comments-rule">
        Only supporters and members can comment on this post.
        {onSupport && (
          <button type="button" className="tlp-chip tlp-chip--accent" onClick={onSupport}>
            {supportLabel}
          </button>
        )}
      </p>
    );
  }

  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (comments.tokenRef.current && rule === "open") {
        await comments.submit(body);
      } else {
        await requireAccount("to comment", async (jwt) => {
          await comments.submit(body, jwt);
          return true;
        });
      }
    } catch (err) {
      setError(socialError(err, "Your comment didn't go through. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send();
  };
  // Enter posts on a computer; on a phone the button does, and Enter is a new line.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && !coarse()) {
      event.preventDefault();
      void send();
    } else if (event.key === "Escape" && replyTo) {
      event.stopPropagation();
      setReplyTo(null);
      setText("");
    }
  };

  const left = LIMIT - text.length;
  return (
    <form className="tlp-composer" onSubmit={onSubmit}>
      {replyTo && (
        <div className="tlp-replying">
          <span>
            Replying to <b>{replyTo.author.name}</b>
          </span>
          <button
            type="button"
            aria-label="Stop replying"
            onClick={() => {
              setReplyTo(null);
              setText("");
            }}
          >
            <X size={14} aria-hidden />
          </button>
        </div>
      )}
      <div className="tlp-composer-row">
        <textarea
          ref={input}
          rows={1}
          maxLength={LIMIT}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={replyTo ? "Write a reply…" : "Add a comment…"}
          aria-label={replyTo ? `Reply to ${replyTo.author.name}` : "Add a comment"}
        />
        <button type="submit" className="tlp-composer-send" disabled={!text.trim() || busy}>
          {busy ? "Posting…" : "Post"}
        </button>
      </div>
      {left <= 100 && <span className="tlp-composer-count">{left} left</span>}
      {error && (
        <p className="tlp-composer-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
