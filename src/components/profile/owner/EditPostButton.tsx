// "Edit post" in the viewer, for the post's creator.
import { lookupPosts } from "@/apis/posts";
import { postEditPath } from "@/routes";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useOwnerPage } from "./ownerContext";

export default function EditPostButton({ code }: { code: string }) {
  const { token, save } = useOwnerPage();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const open = async () => {
    setBusy(true);
    try {
      const id = await save("post", async () => {
        const { posts } = await lookupPosts(token, [code]);
        if (!posts[0]) throw new Error("That post couldn't be found. Try again.");
        return posts[0].id;
      });
      navigate(postEditPath(id));
    } catch {
      setBusy(false);
    }
  };

  return (
    <button type="button" className="tlp-chip" data-owner onClick={() => void open()} disabled={busy}>
      <Pencil size={15} aria-hidden="true" /> {busy ? "Opening…" : "Edit post"}
    </button>
  );
}
