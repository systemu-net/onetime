import { confirmMembership } from "@/apis/memberships";
import { Btn, Modal } from "@/components/copilot/ui";
import { useCheckoutConfirmation } from "@/components/support/useCheckoutConfirmation";
import { useCallback } from "react";

type Props = {
  handle: string;
  token?: string;
  sessionId: string | null;
  onSignIn: () => void;
  onConfirmed: () => void;
  onClose: () => void;
};

// Don't mount the viewer (or offer another purchase) while Stripe settles.
// Once confirmed, the regular authenticated post request decides access.
export default function PostMembershipReturn({ handle, token, sessionId, onSignIn, onConfirmed, onClose }: Props) {
  const confirm = useCallback(
    (id: string, signal: AbortSignal) => confirmMembership(token ?? "", handle, id, signal),
    [handle, token],
  );
  const { result, unavailable } = useCheckoutConfirmation(token ? sessionId : null, confirm, onConfirmed);

  return (
    <Modal open onClose={onClose} title={`Membership with @${handle}`}>
      {!token ? (
        <Btn onClick={onSignIn}>Sign in to view your post</Btn>
      ) : !sessionId || result?.status === "failed" ? (
        <p role="alert">We couldn’t confirm this membership. Check your membership status before trying again.</p>
      ) : unavailable ? (
        <div className="space-y-4">
          <p role="status">Your payment hasn’t been confirmed yet. Check again without paying twice.</p>
          <Btn onClick={() => window.location.reload()}>Check payment status</Btn>
        </div>
      ) : (
        <p role="status">Confirming your membership…</p>
      )}
    </Modal>
  );
}
