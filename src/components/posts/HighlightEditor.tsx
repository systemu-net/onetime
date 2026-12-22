// Making or changing a highlight: its name, the posts in it in the order you
// pick them, and which photo is its round cover.
import { deleteCollection, listPosts, PostApiError, saveCollection } from "@/apis/posts";
import { cx, inputClass } from "@/components/copilot/classes";
import { Btn, ErrorNote, Modal, Skeleton } from "@/components/copilot/ui";
import type { StudioCollection, StudioPost } from "@/types/posts";
import { useEffect, useState } from "react";

export default function HighlightEditor({
  token,
  collection,
  onClose,
  onSaved,
}: {
  token: string;
  collection: StudioCollection | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(collection?.title ?? "");
  const [picked, setPicked] = useState<number[]>(collection?.post_ids ?? []);
  const [cover, setCover] = useState<number | null>(collection?.cover_photo_id ?? null);
  const [posts, setPosts] = useState<StudioPost[] | null>(null);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listPosts(token, "published")
      .then((data) => {
        setPosts(data.posts);
        setNextPage(data.next_page);
      })
      .catch(() => setPosts([]));
  }, [token]);

  const more = async () => {
    if (!nextPage) return;
    setLoadingMore(true);
    try {
      const data = await listPosts(token, "published", nextPage);
      setPosts((list) => [...(list ?? []), ...data.posts.filter((p) => !(list ?? []).some((x) => x.id === p.id))]);
      setNextPage(data.next_page);
    } catch {
      setError("Couldn't load more posts. Try again.");
    } finally {
      setLoadingMore(false);
    }
  };

  const toggle = (id: number) => setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await saveCollection(token, collection?.id ?? null, { title, post_ids: picked, cover_photo_id: cover });
      onSaved();
    } catch (err) {
      setError(err instanceof PostApiError ? err.message : "That highlight couldn't be saved.");
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!collection) return;
    setSaving(true);
    try {
      await deleteCollection(token, collection.id);
      onSaved();
    } catch (err) {
      setError(err instanceof PostApiError ? err.message : "That highlight couldn't be deleted.");
      setSaving(false);
    }
  };

  const coverChoices = (posts ?? []).filter((p) => picked.includes(p.id)).map((p) => p.photos[0]).filter(Boolean);

  return (
    <Modal
      open
      onClose={onClose}
      title={collection ? "Edit highlight" : "New highlight"}
      layer="z-[96]"
      footer={
        <>
          {collection &&
            (confirmDelete ? (
              <Btn variant="danger" onClick={remove} disabled={saving} className="mr-auto">
                Delete for good
              </Btn>
            ) : (
              <Btn variant="ghost" onClick={() => setConfirmDelete(true)} disabled={saving} className="mr-auto text-coral-d">
                Delete
              </Btn>
            ))}
          <Btn variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn variant="primary" onClick={save} loading={saving} disabled={!title.trim()}>
            Save
          </Btn>
        </>
      }
    >
      <label className="block">
        <span className="text-[13px] font-medium">Name</span>
        <input value={title} maxLength={30} onChange={(e) => setTitle(e.target.value)} placeholder="Commissions" className={`${inputClass} mt-1.5`} />
      </label>
      <div className="mt-4 text-[13px] font-medium">Posts in it, in the order you pick them</div>
      {posts === null ? (
        <Skeleton className="mt-2 h-32 rounded-xl" />
      ) : posts.length === 0 ? (
        <p className="mt-2 text-[13px] text-ink-3">Post something first.</p>
      ) : (
        <div className="mt-2 max-h-[40vh] overflow-y-auto">
          <div className="grid grid-cols-4 gap-1.5">
            {posts.map((post) => {
              const order = picked.indexOf(post.id);
              const thumb = post.photos[0]?.urls.grid || post.photos[0]?.urls.w320;
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => toggle(post.id)}
                  aria-pressed={order >= 0}
                  aria-label={post.caption?.slice(0, 60) || "A post"}
                  className={cx("relative aspect-[4/5] overflow-hidden rounded-lg ring-2 transition", order >= 0 ? "ring-ink dark:ring-zinc-100" : "ring-transparent")}
                >
                  {thumb && <img src={thumb} alt="" className="h-full w-full object-cover" />}
                  {!thumb && <span className="line-clamp-3 px-2 text-left text-xs [overflow-wrap:anywhere]">{post.caption}</span>}
                  {order >= 0 && (
                    <span className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-white">
                      {order + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {nextPage && (
            <Btn variant="ghost" size="sm" className="mt-2" onClick={more} loading={loadingMore}>
              Show older posts
            </Btn>
          )}
        </div>
      )}
      {coverChoices.length > 1 && (
        <>
          <div className="mt-4 text-[13px] font-medium">Cover</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {coverChoices.map((photo) => (
              <button
                key={photo!.id}
                type="button"
                onClick={() => setCover(photo!.id)}
                aria-pressed={cover === photo!.id}
                aria-label="Use as the cover"
                className={cx("h-12 w-12 overflow-hidden rounded-full ring-2 transition", cover === photo!.id ? "ring-ink" : "ring-transparent")}
              >
                <img src={photo!.urls.grid || photo!.urls.w320} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </>
      )}
      {error && (
        <div className="mt-3">
          <ErrorNote message={error} />
        </div>
      )}
    </Modal>
  );
}
