// "Sign in first, then carry on", for pages outside a creator's own (search
// and a #tag's page, CREATOR_PAGES.md Phase 6): the one-step sign-in sheet,
// and whatever the visitor was doing (a like, a follow, a comment) once
// they're in. Closing the sheet drops it. The creator's page has its own,
// which also makes way for its support sheet.
import type { RequireAccount } from "@/components/social/comments/CommentsList";
import { useCallback, useRef, useState } from "react";
import FanSignInSheet from "./FanSignInSheet";

export function useSignInGate(token: string | undefined) {
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState<string | undefined>(undefined);
  const after = useRef<{ run: (jwt: string) => void; cancel: () => void } | null>(null);

  const requireAccount: RequireAccount = useCallback(
    (reason, action) => {
      if (token) return action(token);
      return new Promise<boolean>((resolve, reject) => {
        after.current?.cancel();
        after.current = { run: (jwt) => void action(jwt).then(resolve, reject), cancel: () => resolve(false) };
        setWhy(reason);
        setOpen(true);
      });
    },
    [token],
  );

  const signIn = useCallback(() => {
    setWhy(undefined);
    setOpen(true);
  }, []);

  const close = () => {
    setOpen(false);
    const pending = after.current;
    after.current = null;
    pending?.cancel();
  };

  const sheet = (
    <FanSignInSheet
      open={open}
      onClose={close}
      why={why}
      onSignedIn={(_user, jwt) => {
        const pending = after.current;
        after.current = null;
        pending?.run(jwt);
      }}
    />
  );

  return { requireAccount, signIn, sheet };
}

export type SignInGate = ReturnType<typeof useSignInGate>;
