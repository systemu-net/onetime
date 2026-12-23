/**
 * Shared by /search and the profile's search panel. Creators by name or @handle, and #tags by what
 * they start with (CREATOR_PAGES.md, Phase 6): "#…" looks only for tags and "@…"
 * only for people. Before anything is typed it offers the tags used most
 * lately. Enter goes straight to the best match.
 */
import { searchAll } from "@/apis/discovery";
import { cleanQuery, enterTarget, tagPath } from "@/components/discovery/searchQuery";
import { formatCount } from "@/components/profile/format";
import IdentityBadge from "@/components/profile/IdentityBadge";
import { LetterAvatar } from "@/components/support/comments";
import type { SearchPerson, SearchResult } from "@/types/discovery";
import { Search, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useCookies } from "react-cookie";
import { Link, useNavigate } from "react-router-dom";
import "./discovery.css";

const plural = (n: number, one: string, many: string) => `${formatCount(n)} ${n === 1 ? one : many}`;

export default function CreatorSearch({
  query,
  onChange,
  onSelect,
}: {
  query: string;
  onChange: (query: string) => void;
  onSelect?: () => void;
}) {
  const [cookies] = useCookies(["token"]);
  const token: string | undefined = cookies.token;
  const navigate = useNavigate();
  const field = useRef<HTMLInputElement>(null);
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [result, setResult] = useState<{ for: string; data: SearchResult } | null>(null);
  const [failedQuery, setFailedQuery] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const cleaned = cleanQuery(query);
  const bare = cleaned.replace(/^[#@]/, "");
  const failed = failedQuery === cleaned;
  const answer = result?.for === cleaned ? result.data : null;
  const popular = answer?.popular_tags;

  // As they type: a moment's pause, and only the latest answer counts.
  useEffect(() => {
    const controller = new AbortController();
    setFailedQuery(null);
    const timer = window.setTimeout(
      () => {
        searchAll(cleaned, token, { signal: controller.signal })
          .then((data) => {
            if (controller.signal.aborted) return;
            setResult({ for: cleaned, data });
          })
          .catch(() => {
            if (!controller.signal.aborted) {
              setFailedQuery(cleaned);
              setSubmitted(null);
            }
          });
      },
      bare ? 180 : 0,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [cleaned, bare, token, retry]);

  // Enter can beat the debounced request. Use its result, never a second
  // request that could navigate after the search panel has closed.
  useEffect(() => {
    if (submitted !== cleaned || !answer) return;
    setSubmitted(null);
    const target = enterTarget(cleaned, answer);
    if (target) {
      onSelect?.();
      navigate(target);
    }
  }, [submitted, cleaned, answer, navigate, onSelect]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!bare) return;
    if (failed) setRetry((value) => value + 1);
    setSubmitted(cleaned);
  };

  const change = (value: string) => {
    setSubmitted(null);
    onChange(value);
  };
  const clear = () => {
    change("");
    field.current?.focus();
  };

  const tagsFirst = cleaned.startsWith("#");

  const people = answer && answer.people.length > 0 && (
    <section key="people" className="tlp-search-section" aria-labelledby="search-people">
      <h2 id="search-people" className="tlp-search-h">
        Creators
      </h2>
      <ul className="tlp-search-list">
        {answer.people.map((person) => (
          <PersonRow key={person.handle} person={person} onSelect={onSelect} />
        ))}
      </ul>
    </section>
  );
  const tags = answer && answer.tags.length > 0 && (
    <section key="tags" className="tlp-search-section" aria-labelledby="search-tags">
      <h2 id="search-tags" className="tlp-search-h">
        Tags
      </h2>
      <ul className="tlp-search-list">
        {answer.tags.map((tag) => (
          <li key={tag.name}>
            <Link to={tagPath(tag.name)} onClick={onSelect} className="tlp-search-row">
              <span className="tlp-search-hash" aria-hidden>
                #
              </span>
              <span className="tlp-person-who">
                <b>#{tag.name}</b>
                <span>{plural(tag.posts_count, "post", "posts")}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className="tlp-search">
      <form role="search" onSubmit={submit} className="tlp-search-field">
        <Search className="tlp-search-icon" size={18} aria-hidden />
        <input
          ref={field}
          type="search"
          className="tlp-search-input"
          value={query}
          onChange={(event) => change(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && query) {
              event.preventDefault();
              event.stopPropagation();
              clear();
            }
          }}
          placeholder="Search creators and #tags"
          aria-label="Search creators and tags"
          autoFocus={!onSelect}
          data-autofocus
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          maxLength={60}
        />
        {query && (
          <button type="button" className="tlp-search-clear" onClick={clear} aria-label="Clear search">
            <X size={16} />
          </button>
        )}
      </form>

      {failed && (
        <p className="tlp-search-none" role="alert">
          Couldn’t search just now.{" "}
          <button type="button" className="tlp-inline-link" onClick={() => setRetry((value) => value + 1)}>Try again</button>
        </p>
      )}

      {!failed && !answer && (
        <div className="tlp-search-section" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="tlp-search-row tlp-search-row--skel" aria-hidden>
              <span className="tlp-skel" />
              <span className="tlp-skel" />
            </div>
          ))}
        </div>
      )}

      {!failed && bare && answer && answer.people.length === 0 && answer.tags.length === 0 && (
        <p className="tlp-search-none" role="status">
          {tagsFirst ? `No tags start with “${bare}”.` : cleaned.startsWith("@") ? `No creators match “${bare}”.` : `No creators or tags match “${cleaned}”.`}
        </p>
      )}

      {!failed && bare && answer && (tagsFirst ? [tags, people] : [people, tags])}

      {!failed && !bare && answer && (cleaned === "@" || !popular?.length) && (
        <p className="tlp-search-none" role="status">
          {cleaned === "@" ? "Search by name or @handle" : "No trending tags yet."}
        </p>
      )}

      {!failed && !bare && answer && cleaned !== "@" && popular && popular.length > 0 && (
        <section className="tlp-search-section" aria-labelledby="search-popular">
          <h2 id="search-popular" className="tlp-search-h">
            Popular tags
          </h2>
          <div className="tlp-search-chips">
            {popular.map((tag) => (
              <Link key={tag.name} to={tagPath(tag.name)} onClick={onSelect} className="tlp-search-chip">
                #{tag.name} <span>{formatCount(tag.posts_count)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function PersonRow({ person, onSelect }: { person: SearchPerson; onSelect?: () => void }) {
  const name = person.display_name?.trim() || `@${person.handle}`;
  return (
    <li>
      <Link to={`/@${person.handle}`} onClick={onSelect} className="tlp-search-row">
        <LetterAvatar name={name} src={person.avatar_url} size={44} />
        <span className="tlp-person-who">
          <b>
            {name}
            <IdentityBadge
              verified={person.verified}
              officialOrganization={person.official_organization}
              size={14}
              className="tlp-search-verified"
            />
          </b>
          <span>
            @{person.handle}
            {person.followers_count !== null && ` · ${plural(person.followers_count, "follower", "followers")}`}
          </span>
        </span>
      </Link>
    </li>
  );
}
