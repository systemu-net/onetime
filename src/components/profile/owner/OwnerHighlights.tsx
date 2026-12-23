// The owner's highlights row on their page: "+ New highlight" first, and a pencil on
// each highlight to change it (HighlightEditor). It sits above the page's
// tabs, in the place of the calm divider (PublicProfile's `highlights`).
import { listCollections } from "@/apis/posts";
import HighlightEditor from "@/components/posts/HighlightEditor";
import { HighlightsRow } from "@/components/posts/PostsSection";
import type { Highlight, StudioCollection } from "@/types/posts";
import { Pencil, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useOwnerPage } from "./ownerContext";

export default function OwnerHighlights({
  handle,
  highlights,
  onOpenHighlight,
}: {
  handle: string;
  highlights: Highlight[];
  onOpenHighlight: (codes: string[], title: string) => void;
}) {
  const { token, refreshPublic } = useOwnerPage();
  const [collections, setCollections] = useState<StudioCollection[]>([]);
  const [editing, setEditing] = useState<StudioCollection | "new" | null>(null);

  const loadCollections = useCallback(() => listCollections(token).then(setCollections).catch(() => {}), [token]);
  // Read again whenever the page's highlights change (a post archived in the
  // grid can empty one), so the editor always opens on what's there now.
  useEffect(() => {
    void loadCollections();
  }, [loadCollections, highlights]);

  return (
    <>
      {highlights.length === 0 ? (
        <button
          type="button"
          className="tly-ui mx-auto flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-neutral-600 hover:bg-black/5 hover:text-neutral-950"
          data-owner
          aria-haspopup="dialog"
          onClick={() => setEditing("new")}
        >
          <Plus size={16} aria-hidden="true" /> New highlight
        </button>
      ) : (
        <HighlightsRow
          handle={handle}
          highlights={highlights}
          token={token}
          onOpenHighlight={onOpenHighlight}
          owner={{
            addHighlight: (
              <div role="listitem" className="shrink-0" data-owner>
                <button type="button" className="tlp-highlight tlp-highlight--add" aria-haspopup="dialog" onClick={() => setEditing("new")}>
                  <span className="tlp-highlight-ring">
                    <span>
                      <Plus size={22} aria-hidden="true" />
                    </span>
                  </span>
                  <span className="text-xs font-medium leading-tight">New highlight</span>
                </button>
              </div>
            ),
            highlightActions: (highlight) => {
              const collection = collections.find((c) => c.id === highlight.id);
              if (!collection) return null;
              return (
                <button
                  type="button"
                  className="tlp-highlight-edit"
                  data-owner
                  aria-label={`Edit the ${highlight.title} highlight`}
                  onClick={() => setEditing(collection)}
                >
                  <Pencil size={12} aria-hidden="true" />
                </button>
              );
            },
          }}
        />
      )}

      {editing && (
        <HighlightEditor
          token={token}
          collection={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void Promise.all([refreshPublic(["highlights"]).catch(() => {}), loadCollections()]);
          }}
        />
      )}
    </>
  );
}
