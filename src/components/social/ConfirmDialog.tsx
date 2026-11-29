// "Block @anna?", "Delete your comment?": one question, two buttons. Opens
// over the post viewer.
import { Btn, ErrorNote, Modal } from "@/components/copilot/ui";
import type { ReactNode } from "react";

export default function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  danger = false,
  busy = false,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      layer="z-[100]"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn variant={danger ? "danger" : "primary"} loading={busy} onClick={onConfirm}>
            {confirmLabel}
          </Btn>
        </>
      }
    >
      <div className="space-y-3 text-[14px] text-ink-2 dark:text-zinc-300">
        {children}
        {error && <ErrorNote message={error} />}
      </div>
    </Modal>
  );
}
