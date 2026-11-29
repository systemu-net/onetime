// Captions' and comments' words with their #tags and @mentions picked out
// (CREATOR_PAGES.md §1). @mentions open that page; #tags open the tag's page,
// every post with it (Phase 6). Web links stay plain text: nothing someone writes
// becomes a link to elsewhere.
import { Fragment } from "react";
import { Link } from "react-router-dom";
import { tagPath } from "@/components/discovery/searchQuery";

const TOKEN = /(^|[^\p{L}\p{N}_&#@])([#@])([\p{L}][\p{L}\p{N}_.-]{0,49})/gu;

/** The text, with its @mentions and #tags linked. */
export default function RichText({ text }: { text: string }) {
  return <>{parts(text)}</>;
}

function parts(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    const [whole, lead, sign, word] = match;
    const start = (match.index ?? 0) + lead.length;
    parts.push(text.slice(last, start));
    if (sign === "@") {
      const handle = word.replace(/[.-]+$/, "");
      parts.push(
        <Link key={start} to={`/@${handle.toLowerCase()}`}>
          @{handle}
        </Link>,
      );
      parts.push(word.slice(handle.length));
    } else {
      // Tags are letters, digits and _ (Post::TAG_PATTERN); handles may also
      // have . and - inside them.
      const tag = word.match(/^[\p{L}\p{N}_]+/u)?.[0] ?? word;
      parts.push(
        <Link key={start} to={tagPath(tag)} className="tlp-tag">
          #{tag}
        </Link>,
      );
      parts.push(word.slice(tag.length));
    }
    last = start + whole.length - lead.length;
  }
  parts.push(text.slice(last));
  return parts.map((part, i) => <Fragment key={i}>{part}</Fragment>);
}
