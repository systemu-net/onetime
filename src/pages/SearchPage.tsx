/**
 * SearchPage: thin.ly/search. Creators by name or @handle, and #tags by what
 * they start with (CREATOR_PAGES.md, Phase 6): "#…" looks only for tags and "@…"
 * only for people. Before anything is typed it offers the tags used most
 * lately. The address keeps what's typed (?q=), so Back comes back to it, and
 * Enter goes straight to the best match.
 */
import { searchAll } from "@/apis/discovery";
import DiscoveryShell from "@/components/discovery/DiscoveryShell";
import { cleanQuery, enterTarget, tagPath } from "@/components/discovery/searchQuery";
import { formatCount } from "@/components/profile/format";
import { LetterAvatar } from "@/components/support/comments";
import type { SearchPerson, SearchResult, SearchTag } from "@/types/discovery";
import { BadgeCheck, Search, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useCookies } from "react-cookie";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

const plural = (n: number, one: string, many: string) => `${formatCount(n)} ${n === 1 ? one : many}`;

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const [cookies] = useCookies(["token"]);
  const token: string | undefined = cookies.token;
  const navigate = useNavigate();
  const field = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(() => params.get("q") ?? "");
  const [result, setResult] = useState<{ for: string; data: SearchResult } | null>(null);
  const [popular, setPopular] = useState<SearchTag[] | null>(null);
  const [failed, setFailed] = useState(false);
  const cleaned = cleanQuery(query);
  const bare = cleaned.replace(/^[#@]/, "");

  // As they type: a moment's pause, and only the latest answer counts.
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(
      () => {
        searchAll(cleaned, token, { signal: controller.signal })
          .then((data) => {
            setResult({ for: cleaned, data });
            if (data.popular_tags) setPopular(data.popular_tags);
            setFailed(false);
          })
          .catch(() => {
            if (!controller.signal.aborted) setFailed(true);
          });
      },
      bare ? 180 : 0,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [cleaned, bare, token]);

  // The address follows what's typed, without a history entry per letter.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if ((params.get("q") ?? "") !== cleaned) setParams(cleaned ? { q: cleaned } : {}, { replace: true });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [cleaned, params, setParams]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    let data = result?.for === cleaned ? result.data : null;
    if (!data && bare) data = await searchAll(cleaned, token).catch(() => null);
    const target = enterTarget(cleaned, data);
    if (target) navigate(target);
  };

  const clear = () => {
    setQuery("");
    field.current?.focus();
  };

  const answer = result?.for === cleaned ? result.data : null;
  const tagsFirst = cleaned.startsWith("#");

  const people = answer && answer.people.length > 0 && (
    <section key="people" className="tlp-search-section" aria-labelledby="search-people">
      <h2 id="search-people" className="tlp-search-h">
        Creators
      </h2>
      <ul className="tlp-search-list">
        {answer.people.map((person) => (
          <PersonRow key={person.handle} person={person} />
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
            <Link to={tagPath(tag.name)} className="tlp-search-row">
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
    <DiscoveryShell title={cleaned ? `Search: ${cleaned}` : "Search"} search={false}>
      <div className="tlp-search">
        <form role="search" onSubmit={submit} className="tlp-search-field">
          <Search className="tlp-search-icon" size={18} aria-hidden />
          <input
            ref={field}
            type="search"
            className="tlp-search-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && query) {
                event.preventDefault();
                clear();
              }
            }}
            placeholder="Search creators and #tags"
            aria-label="Search creators and tags"
            autoFocus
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
        <p className="tlp-search-hint">A name or @handle finds creators; #tag finds posts.</p>

        {failed && (
          <p className="tlp-search-none" role="alert">
            Couldn’t search just now. Check your connection and try again.
          </p>
        )}

        {!failed && bare && !answer && (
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

        {!failed && !bare && cleaned !== "@" && popular && popular.length > 0 && (
          <section className="tlp-search-section" aria-labelledby="search-popular">
            <h2 id="search-popular" className="tlp-search-h">
              Popular tags
            </h2>
            <div className="tlp-search-chips">
              {popular.map((tag) => (
                <Link key={tag.name} to={tagPath(tag.name)} className="tlp-search-chip">
                  #{tag.name} <span>{formatCount(tag.posts_count)}</span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </DiscoveryShell>
  );
}

function PersonRow({ person }: { person: SearchPerson }) {
  const name = person.display_name?.trim() || `@${person.handle}`;
  return (
    <li>
      <Link to={`/@${person.handle}`} className="tlp-search-row">
        <LetterAvatar name={name} src={person.avatar_url} size={44} />
        <span className="tlp-person-who">
          <b>
            {name}
            {person.verified && <BadgeCheck size={14} className="tlp-search-verified" aria-label="Verified" />}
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
