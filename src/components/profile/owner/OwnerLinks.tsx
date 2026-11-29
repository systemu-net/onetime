// The owner's Links section: every link on their page as visitors see it,
// with pin, show or hide, rename, move and remove beside each one, and "Add
// a link" from their own thin.ly short links (up to 10). Hidden and paused
// links stay in the list, faded, so they can be brought back.
import { getProfileLinks, updateProfileLinks } from "@/apis/profile";
import { Btn, Modal } from "@/components/copilot/ui";
import { LINKS_ROUTE } from "@/routes";
import type { AvailableLink, ProfileLinkRow } from "@/types";
import { ArrowDown, ArrowUp, Crown, Eye, EyeOff, Pencil, Plus, Search, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { formatCount } from "../format";
import LinksSection, { LinkRow } from "../LinksSection";
import { canMove, moveLink, ordered, togglePin } from "./linkOrder";
import { useOwnerPage } from "./ownerContext";
import { createQueue } from "./saveQueue";

const MAX_LINKS = 10;

const asInput = (rows: ProfileLinkRow[]) =>
  rows.map((row) => ({
    link_id: row.link_id,
    position: row.position,
    pinned: Boolean(row.pinned),
    visible: row.visible !== false,
    title_override: row.title_override ?? null,
    tag: row.tag ?? null,
  }));

export default function OwnerLinks() {
  const { token, save, patchPayload, payload } = useOwnerPage();
  const [rows, setRows] = useState<ProfileLinkRow[] | null>(null);
  const [available, setAvailable] = useState<AvailableLink[]>([]);
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const queue = useRef(createQueue()).current;

  useEffect(() => {
    getProfileLinks(token)
      .then((data) => {
        setRows(ordered(data.links));
        setAvailable(data.available_links);
      })
      .catch(() => setRows(ordered(payload.links ?? [])));
    // Loaded once; saves keep it current.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const persist = async (next: ProfileLinkRow[], what: string) => {
    const before = rows;
    setRows(next);
    try {
      const data = await queue.run(() => save(what, () => updateProfileLinks(token, asInput(next))));
      setRows(ordered(data.links));
      setAvailable(data.available_links);
      patchPayload((page) => ({ ...page, links: data.links }));
    } catch {
      setRows(before);
    }
  };

  const list = rows ?? [];
  const shown = (row: ProfileLinkRow) => row.visible !== false && row.state === "active";
  const update = (linkId: number, change: Partial<ProfileLinkRow>) => list.map((row) => (row.link_id === linkId ? { ...row, ...change } : row));

  const move = (row: ProfileLinkRow, by: -1 | 1) => {
    const next = moveLink(list, row.link_id, by);
    const at = next.findIndex((r) => r.link_id === row.link_id) + 1;
    setSaid(`Moved ${row.title} to position ${at}.`);
    void persist(next, "links");
    // Keep the keyboard on the moved row's button.
    requestAnimationFrame(() => document.getElementById(`link-${row.link_id}-${by < 0 ? "up" : "down"}`)?.focus());
  };

  const add = (link: AvailableLink) => {
    const row: ProfileLinkRow = {
      id: -link.link_id,
      link_id: link.link_id,
      title: link.title,
      title_override: null,
      slug: link.slug,
      url: link.url,
      host: link.host,
      clicks: link.clicks,
      state: link.state,
      tag: null,
      pinned: false,
      visible: true,
      position: list.length + 1,
      spark: [],
    };
    setAvailable((items) => items.filter((item) => item.link_id !== link.link_id));
    void persist([...list, row], "links");
  };

  const full = list.length >= MAX_LINKS;

  return (
    <LinksSection
      links={list.filter(shown)}
      headerExtras={
        <span className="tlp-links-owner-head" data-owner>
          <span className="tlp-eyebrow">
            {list.filter(shown).length} shown · {list.length}/{MAX_LINKS}
          </span>
          <button type="button" className="tlp-chip tlp-chip--accent" onClick={() => setAdding(true)} disabled={full || rows === null}>
            <Plus size={15} aria-hidden="true" /> Add a link
          </button>
        </span>
      }
    >
      <span className="sr-only" aria-live="polite">
        {said}
      </span>
      {rows === null ? (
        <div className="tlp-empty-editorial">
          <p>Loading your links…</p>
        </div>
      ) : list.length === 0 ? (
        <div className="tlp-empty-editorial" data-owner>
          <p>No links on your page yet. Add the links you want people to find here.</p>
          <button type="button" className="tlp-chip tlp-chip--accent" onClick={() => setAdding(true)}>
            <Plus size={15} aria-hidden="true" /> Add a link
          </button>
        </div>
      ) : (
        <ol className="tlp-link-list">
          {ordered(list).map((row, index) => (
            <li key={row.link_id} className={`tlp-owner-link${shown(row) ? "" : " tlp-owner-link--hidden"}`}>
              {renaming === row.link_id ? (
                <RenameRow
                  row={row}
                  onCancel={() => setRenaming(null)}
                  onSave={(title) => {
                    setRenaming(null);
                    void persist(update(row.link_id, { title_override: title || null, title: title || row.title }), "link name");
                  }}
                />
              ) : (
                <LinkRow link={row} index={index + 1} />
              )}
              <div className="tlp-link-tools" data-owner>
                {!shown(row) && (
                  <span className="tlp-link-badge">{row.state !== "active" ? "Paused: not shown to visitors" : "Hidden from visitors"}</span>
                )}
                <button
                  type="button"
                  className="tlp-icon-btn"
                  aria-pressed={Boolean(row.pinned)}
                  aria-label={row.pinned ? `Unpin ${row.title}` : `Pin ${row.title} to the top`}
                  title={row.pinned ? "Unpin" : "Pin to the top"}
                  onClick={() => void persist(togglePin(list, row.link_id), "links")}
                >
                  <Crown size={15} fill={row.pinned ? "currentColor" : "none"} />
                </button>
                <button
                  type="button"
                  className="tlp-icon-btn"
                  aria-label={row.visible !== false ? `Hide ${row.title} from visitors` : `Show ${row.title} to visitors`}
                  title={row.visible !== false ? "Hide from visitors" : "Show to visitors"}
                  onClick={() => void persist(update(row.link_id, { visible: row.visible === false }), "links")}
                >
                  {row.visible !== false ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>
                <button type="button" className="tlp-icon-btn" aria-label={`Rename ${row.title}`} title="Rename" onClick={() => setRenaming(row.link_id)}>
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  id={`link-${row.link_id}-up`}
                  className="tlp-icon-btn"
                  aria-label={`Move ${row.title} up`}
                  disabled={!canMove(list, row.link_id, -1)}
                  onClick={() => move(row, -1)}
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  id={`link-${row.link_id}-down`}
                  className="tlp-icon-btn"
                  aria-label={`Move ${row.title} down`}
                  disabled={!canMove(list, row.link_id, 1)}
                  onClick={() => move(row, 1)}
                >
                  <ArrowDown size={15} />
                </button>
                <button
                  type="button"
                  className="tlp-icon-btn"
                  aria-label={`Take ${row.title} off your page`}
                  title="Take off your page (the short link stays)"
                  onClick={() => void persist(list.filter((r) => r.link_id !== row.link_id), "links")}
                >
                  <X size={15} />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      {adding && <AddLinkDialog available={available} full={full} onAdd={add} onClose={() => setAdding(false)} />}
    </LinksSection>
  );
}

function RenameRow({ row, onSave, onCancel }: { row: ProfileLinkRow; onSave: (title: string) => void; onCancel: () => void }) {
  const [title, setTitle] = useState(row.title_override ?? row.title);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave(title.trim());
  };
  return (
    <form className="tlp-row tlp-rename" onSubmit={submit} data-owner>
      <label className="sr-only" htmlFor={`rename-${row.link_id}`}>
        Name for thin.ly/{row.slug}
      </label>
      <input
        id={`rename-${row.link_id}`}
        autoFocus
        value={title}
        maxLength={80}
        onChange={(event) => setTitle(event.target.value)}
        onKeyDown={(event) => event.key === "Escape" && onCancel()}
        className="tlp-edit-input"
        placeholder="The link's own title"
      />
      <button type="submit" className="tlp-chip tlp-chip--accent">
        Save
      </button>
      <button type="button" className="tlp-chip" onClick={onCancel}>
        Cancel
      </button>
    </form>
  );
}

function AddLinkDialog({
  available,
  full,
  onAdd,
  onClose,
}: {
  available: AvailableLink[];
  full: boolean;
  onAdd: (link: AvailableLink) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const found = available.filter((link) => `${link.title} ${link.slug} ${link.host ?? ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  const shown = found.slice(0, 30);

  return (
    <Modal open onClose={onClose} title="Add a link to your page" layer="z-[96]">
      {full ? (
        <p className="text-[14px] text-ink-2">Your page shows up to {MAX_LINKS} links. Take one off to add another.</p>
      ) : available.length === 0 ? (
        <p className="text-[14px] text-ink-2">
          All your short links are on your page already. Make a new one in{" "}
          <Link to={LINKS_ROUTE} className="font-semibold underline">
            Links
          </Link>
          .
        </p>
      ) : (
        <>
          <label className="flex items-center gap-2 rounded-xl border border-dashline bg-canvas-2 px-3">
            <Search className="h-4 w-4 text-ink-3" aria-hidden="true" />
            <span className="sr-only">Search your links</span>
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search your links"
              className="w-full bg-transparent py-2.5 text-[14px] outline-none"
            />
          </label>
          <ul className="mt-3 max-h-[50vh] divide-y divide-dashline overflow-y-auto">
            {shown.map((link) => (
              <li key={link.link_id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium">{link.title || link.slug}</span>
                  <span className="block truncate font-mono text-[12px] text-ink-3">
                    thin.ly/{link.slug} · {formatCount(link.clicks)} clicks{link.state !== "active" ? " · paused" : ""}
                  </span>
                </span>
                <Btn variant="soft" size="sm" onClick={() => onAdd(link)}>
                  Add
                </Btn>
              </li>
            ))}
            {found.length === 0 && <li className="py-6 text-center text-[13.5px] text-ink-3">No link matches.</li>}
          </ul>
          {found.length > shown.length && <p className="mt-2 text-[12.5px] text-ink-3">Showing 30 of {found.length}. Search to narrow it down.</p>}
        </>
      )}
    </Modal>
  );
}
