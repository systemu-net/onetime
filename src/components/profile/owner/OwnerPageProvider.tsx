// The owner's tools for their page (see ownerContext.ts). Mounted whenever
// the signed-in person owns the page, previewing or not, so switching
// Preview on and off loads nothing again.
import { getPublicProfile, isPrivateProfile } from "@/apis/profile";
import type { Profile } from "@/types";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { type OwnerPage, OwnerPageContext, plainError, type SaveStatus } from "./ownerContext";

export default function OwnerPageProvider({
  token,
  payload,
  updatePayload,
  children,
}: {
  token: string;
  payload: Profile;
  updatePayload: (change: (page: Profile) => Profile) => void;
  children: ReactNode;
}) {
  const [params, setParams] = useSearchParams();
  const preview = params.get("view") === "public";
  const setPreview = useCallback(
    (on: boolean) => {
      const next = new URLSearchParams(params);
      if (on) next.set("view", "public");
      else next.delete("view");
      setParams(next, { replace: true });
    },
    [params, setParams],
  );

  const [status, setStatus] = useState<SaveStatus>({ pending: 0, savedAt: null, error: null });
  const save = useCallback(async <T,>(what: string, task: () => Promise<T>, retry?: () => void): Promise<T> => {
    setStatus((s) => ({ ...s, pending: s.pending + 1, error: null }));
    try {
      const value = await task();
      setStatus((s) => ({ pending: Math.max(0, s.pending - 1), savedAt: Date.now(), error: null }));
      return value;
    } catch (err) {
      const message = plainError(err, `Your ${what} didn't save. Try again.`);
      setStatus((s) => ({ pending: Math.max(0, s.pending - 1), savedAt: s.savedAt, error: { what, message, retry } }));
      throw err;
    }
  }, []);
  const dismissError = useCallback(() => setStatus((s) => ({ ...s, error: null })), []);

  // Re-reading the page: only the latest answer counts.
  const ticket = useRef(0);
  const handle = payload.handle;
  const refreshPublic = useCallback(
    async (keys?: (keyof Profile)[]) => {
      const mine = ++ticket.current;
      const fresh = await getPublicProfile(handle, token);
      if (mine !== ticket.current || isPrivateProfile(fresh)) return;
      updatePayload((current) => {
        if (!keys) return fresh;
        const next = { ...current } as Record<string, unknown>;
        for (const key of keys) next[key] = (fresh as Record<string, unknown>)[key];
        return next as Profile;
      });
    },
    [handle, token, updatePayload],
  );

  // Leaving with a save still on its way: ask first.
  const saving = status.pending > 0;
  useEffect(() => {
    if (!saving) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving]);

  const value = useMemo<OwnerPage>(
    () => ({ token, payload, preview, setPreview, status, save, dismissError, patchPayload: updatePayload, refreshPublic }),
    [token, payload, preview, setPreview, status, save, dismissError, updatePayload, refreshPublic],
  );
  return <OwnerPageContext.Provider value={value}>{children}</OwnerPageContext.Provider>;
}
