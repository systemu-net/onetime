// After a post goes out (CREATOR_PAGES.md §2): its link to copy, its QR code,
// and a story-sized image to download, all in one place.
import { postQrUrl } from "@/apis/posts";
import { buttonClass } from "@/components/copilot/classes";
import { Btn, CopyButton, ErrorNote } from "@/components/copilot/ui";
import type { StudioPost } from "@/types/posts";
import { Download, ImageDown } from "lucide-react";
import { useState } from "react";
import { download, makeStoryImage } from "./storyImage";

export default function ShareSheet({
  post,
  handle,
  name,
}: {
  post: StudioPost;
  handle: string;
  name: string;
}) {
  const [making, setMaking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!post.code) return null;

  const address = post.short_url || post.url || "";
  const first = post.photos[0];

  const story = async () => {
    setMaking(true);
    setError(null);
    setNote(null);
    try {
      const { blob, withPhoto } = await makeStoryImage({
        photoUrl: first?.urls.w1080 || first?.urls.w640 || null,
        focalX: first?.focal_x ?? 0.5,
        focalY: first?.focal_y ?? 0.5,
        color: first?.dominant_color ?? null,
        name,
        handle,
        caption: post.caption,
        shortUrl: address,
      });
      download(blob, `thinly-${post.code}-story.png`);
      if (!withPhoto) setNote("The photo couldn't be added to the image, so it has your name and link only.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The image couldn't be made.");
    } finally {
      setMaking(false);
    }
  };

  const qr = postQrUrl(handle, post.code);
  return (
    <div className="grid gap-5 sm:grid-cols-[150px_1fr] sm:items-start">
      <a href={qr} download={`thinly-${post.code}-qr.svg`} className="block rounded-2xl bg-white p-2.5 ring-1 ring-black/5" title="Download the QR code">
        <img src={qr} alt={`QR code for ${address}`} className="h-auto w-full" width={130} height={130} />
      </a>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-canvas px-3.5 py-2.5 font-mono text-[13px] dark:bg-zinc-800/60">
          <span className="min-w-0 flex-1 truncate">{address.replace(/^https?:\/\//, "")}</span>
          <CopyButton text={address} label="Copy link" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn variant="soft" size="sm" onClick={story} loading={making}>
            <ImageDown className="h-4 w-4" aria-hidden="true" /> Story image
          </Btn>
          <a href={qr} download={`thinly-${post.code}-qr.svg`} className={buttonClass("soft", "sm")}>
            <Download className="h-4 w-4" aria-hidden="true" /> QR code
          </a>
        </div>
        {note && <p className="text-[12.5px] text-ink-3 dark:text-zinc-400">{note}</p>}
        {error && <ErrorNote message={error} />}
      </div>
    </div>
  );
}
