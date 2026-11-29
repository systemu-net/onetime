// The "…" on a creator's page: report it, or block it (CREATOR_PAGES.md §11).
// Blocking needs an account, so a visitor signs in first, in one step.
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { Ban, Flag, MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { block, FanApiError, listBlocks, unblock } from "@/apis/fans";
import { Btn, Modal } from "@/components/copilot/ui";
import FanSignInSheet from "./FanSignInSheet";
import ReportDialog from "./ReportDialog";
import { useFanSession } from "./useFanSession";

export default function ProfileMoreMenu({ handle }: { handle: string }) {
  const { token } = useFanSession();
  const [reporting, setReporting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [blockId, setBlockId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The token from a sign-in that just happened, before the cookie re-renders us.
  const [latestToken, setLatestToken] = useState<string | undefined>(undefined);

  const askToBlock = async (sessionToken = token ?? latestToken) => {
    if (!sessionToken) return setSigningIn(true);
    setLatestToken(sessionToken);
    setMessage(null);
    try {
      const existing = (await listBlocks(sessionToken)).find((row) => row.handle?.toLowerCase() === handle.toLowerCase());
      setBlockId(existing?.id ?? null);
    } catch {
      setBlockId(null);
    }
    setConfirming(true);
  };

  const toggleBlock = async () => {
    const sessionToken = token ?? latestToken;
    if (!sessionToken) return;
    setBusy(true);
    try {
      if (blockId) {
        await unblock(sessionToken, blockId);
        setBlockId(null);
        setMessage(`You unblocked @${handle}.`);
      } else {
        const row = await block(sessionToken, { handle });
        setBlockId(row.id);
        setMessage(`You blocked @${handle}. Neither of you can support, follow, like or comment on the other now.`);
      }
    } catch (err) {
      setMessage(err instanceof FanApiError ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Menu as="div" className="relative">
        <MenuButton className="tlp-btn tlp-btn--ghost" aria-label="More">
          <MoreHorizontal size={16} />
        </MenuButton>
        <MenuItems
          anchor="bottom end"
          className="tly-ui z-[60] mt-2 w-56 rounded-2xl border border-dashline bg-canvas-2 p-1.5 font-sans text-[14px] text-ink shadow-xl focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <MenuItem>
            <button
              type="button"
              onClick={() => setReporting(true)}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left data-[focus]:bg-ink/[0.05] dark:data-[focus]:bg-white/10"
            >
              <Flag size={15} /> Report this page
            </button>
          </MenuItem>
          <MenuItem>
            <button
              type="button"
              onClick={() => void askToBlock()}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-coral-d data-[focus]:bg-ink/[0.05] dark:text-coral-2 dark:data-[focus]:bg-white/10"
            >
              <Ban size={15} /> Block @{handle}
            </button>
          </MenuItem>
        </MenuItems>
      </Menu>

      <ReportDialog open={reporting} onClose={() => setReporting(false)} handle={handle} token={token} />
      <FanSignInSheet
        open={signingIn}
        onClose={() => setSigningIn(false)}
        why={`to block @${handle}`}
        handle={handle}
        onSignedIn={(_user, jwt) => void askToBlock(jwt)}
      />
      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        title={message ? (blockId ? "Blocked" : "Done") : blockId ? `Unblock @${handle}?` : `Block @${handle}?`}
        footer={
          message ? (
            <Btn variant="primary" onClick={() => setConfirming(false)}>
              Done
            </Btn>
          ) : (
            <>
              <Btn variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Btn>
              <Btn variant={blockId ? "primary" : "danger"} loading={busy} onClick={() => void toggleBlock()}>
                {blockId ? "Unblock" : "Block"}
              </Btn>
            </>
          )
        }
      >
        <p className="text-[14px] text-ink-2 dark:text-zinc-300">
          {message ??
            (blockId
              ? "You'll be able to support, follow, like and comment on each other's posts again. What was removed when you blocked them doesn't come back."
              : "Neither of you will be able to support, follow, like or comment on the other. Follows, likes and comments between you are removed. They aren't told.")}
        </p>
      </Modal>
    </>
  );
}
