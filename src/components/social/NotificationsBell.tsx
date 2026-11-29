// The bell (CREATOR_PAGES.md §3, phase 4): new followers, likes, comments and
// replies, as well as supports and members. Its dot counts what's unread,
// checked every minute while the tab is in view and whenever it comes back.
// Opening the list marks everything read; each notice opens where it happened.
import { fetchNotifications, fetchUnread, markNotificationsRead } from "@/apis/social";
import { cx } from "@/components/copilot/classes";
import { LetterAvatar } from "@/components/support/comments";
import type { NotificationItem } from "@/types/social";
import { fullDate, timeAgo } from "@/utils/timeAgo";
import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { Bell, EyeOff, Heart, MessageCircle, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";

const CHECK_EVERY = 60_000;

/** The unread count, kept fresh. */
function useUnread(token: string | undefined) {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!token) return;
    let active = true;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      fetchUnread(token)
        .then((result) => active && setUnread(result.unread))
        .catch(() => {});
    };
    check();
    const timer = window.setInterval(check, CHECK_EVERY);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [token]);
  return [unread, setUnread] as const;
}

function KindIcon({ kind }: { kind: string }) {
  const Icon =
    kind === "follow.new"
      ? UserPlus
      : kind === "post.liked"
        ? Heart
        : kind === "comment.held"
          ? EyeOff
          : kind.startsWith("comment")
            ? MessageCircle
            : Bell;
  return <Icon size={16} aria-hidden />;
}

export default function NotificationsBell({
  token,
  tone = "auto",
  buttonClassName,
  label = false,
}: {
  token: string | undefined;
  /** "light" on the creator page (always light); "auto" in the app. */
  tone?: "light" | "auto";
  buttonClassName?: string;
  /** Say "Notifications" beside the bell. */
  label?: boolean;
}) {
  const [unread, setUnread] = useUnread(token);
  if (!token) return null;
  const dark = tone === "auto";

  return (
    <Popover className="relative">
      <PopoverButton
        className={
          buttonClassName ??
          cx(
            "relative inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-2 transition hover:bg-ink/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-violetBrand",
            dark && "dark:text-zinc-300 dark:hover:bg-white/10",
          )
        }
        aria-label={unread > 0 ? `Notifications, ${unread} new` : "Notifications"}
      >
        <span className="relative inline-flex">
          <Bell size={18} aria-hidden />
          {unread > 0 && (
            <span className="absolute -right-2 -top-1.5 min-w-[17px] rounded-full bg-[#e0245e] px-1 text-center text-[10.5px] font-bold leading-[17px] text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </span>
        {label && <span className="sr-only sm:not-sr-only sm:ml-2">Notifications</span>}
      </PopoverButton>
      <PopoverPanel
        anchor="bottom end"
        className={cx(
          "z-[75] w-[min(380px,calc(100vw-24px))] rounded-2xl bg-white p-1.5 font-sans shadow-[0_18px_48px_-14px_rgba(15,15,23,0.4)] ring-1 ring-black/5 [--anchor-gap:8px]",
          dark && "dark:bg-zinc-900 dark:ring-white/10",
        )}
      >
        {({ close }) => <BellList token={token} dark={dark} onRead={() => setUnread(0)} onClose={close} />}
      </PopoverPanel>
    </Popover>
  );
}

function BellList({ token, dark, onRead, onClose }: { token: string; dark: boolean; onRead: () => void; onClose: () => void }) {
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetchNotifications(token)
      .then((page) => {
        if (!active) return;
        setItems(page.notifications);
        setNext(page.next_cursor);
        if (page.unread > 0) markNotificationsRead(token).then(onRead, () => {});
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const more = async () => {
    if (!next || loading) return;
    setLoading(true);
    try {
      const page = await fetchNotifications(token, next);
      setItems((list) => [...(list ?? []), ...page.notifications]);
      setNext(page.next_cursor);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const muted = cx("text-ink-3", dark && "dark:text-zinc-400");
  return (
    <div className="max-h-[min(70vh,520px)] overflow-y-auto overscroll-contain">
      <p className={cx("px-3 pb-1 pt-2.5 text-[13px] font-semibold text-ink", dark && "dark:text-zinc-100")}>Notifications</p>
      {items === null && !failed && <p className={cx("px-3 py-4 text-[13.5px]", muted)}>Loading…</p>}
      {failed && <p className={cx("px-3 py-4 text-[13.5px]", muted)}>Your notifications didn't load. Try again in a moment.</p>}
      {items && items.length === 0 && (
        <p className={cx("px-3 py-4 text-[13.5px]", muted)}>Nothing yet. New followers, likes, comments and replies show up here.</p>
      )}
      {items && items.length > 0 && (
        <ul className="grid gap-0.5">
          {items.map((item) => {
            const body = (
              <>
                <span className="relative shrink-0">
                  {item.actor ? (
                    <LetterAvatar name={item.actor.name} src={item.actor.avatar_url} size={36} />
                  ) : (
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-lilac-2 text-violetBrand">
                      <KindIcon kind={item.kind} />
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cx("line-clamp-3 break-words text-[13.5px] leading-[1.35] text-ink", dark && "dark:text-zinc-100")}>{item.text}</span>
                  <time dateTime={item.created_at} title={fullDate(item.created_at)} className={cx("mt-0.5 block text-[12px]", muted)}>
                    {timeAgo(item.created_at)}
                  </time>
                </span>
                {!item.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-violetBrand" aria-label="New" />}
              </>
            );
            const row = cx(
              "flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition",
              item.read ? "" : "bg-lilac-2/50",
              "hover:bg-ink/[0.05]",
              dark && "dark:hover:bg-white/5",
              dark && !item.read && "dark:bg-violetBrand/10",
            );
            return (
              <li key={item.id}>
                {item.href ? (
                  <RouterLink to={item.href} className={row} onClick={onClose}>
                    {body}
                  </RouterLink>
                ) : (
                  <div className={row}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {next && (
        <button
          type="button"
          onClick={() => void more()}
          disabled={loading}
          className={cx("w-full rounded-xl px-3 py-2.5 text-[13px] font-semibold text-ink-2 hover:bg-ink/[0.05]", dark && "dark:text-zinc-300 dark:hover:bg-white/5")}
        >
          {loading ? "Loading…" : "Earlier"}
        </button>
      )}
    </div>
  );
}
