// What the owner's controls on their page share: who they are, whether
// they're previewing, how saving is going, and the page's own data, which
// edits change on screen at once and then confirm from the server.
import type { Profile } from "@/types";
import { createContext, useContext } from "react";

export type SaveError = { what: string; message: string; retry?: () => void };
export type SaveStatus = { pending: number; savedAt: number | null; error: SaveError | null };

export type OwnerPage = {
  token: string;
  /** The page as visitors get it (the owner's copy: is_owner, is_public). */
  payload: Profile;
  /** Previewing: the page exactly as visitors see it, no owner controls. */
  preview: boolean;
  setPreview: (on: boolean) => void;
  openComposer: (membersOnly?: boolean) => void;
  postsRevision: number;
  status: SaveStatus;
  /** Every write goes through here: it shows "Saving…", "Saved" or the
   * error in the owner bar, and rethrows so the field can stay open. */
  save: <T>(what: string, task: () => Promise<T>, retry?: () => void) => Promise<T>;
  dismissError: () => void;
  /** Change the page on screen at once. */
  patchPayload: (change: (page: Profile) => Profile) => void;
  /** Read the page again and take these parts of it (all when none given). */
  refreshPublic: (keys?: (keyof Profile)[]) => Promise<void>;
};

export const OwnerPageContext = createContext<OwnerPage | null>(null);

/** The owner's page tools; only inside OwnerPageProvider. */
export function useOwnerPage(): OwnerPage {
  const value = useContext(OwnerPageContext);
  if (!value) throw new Error("useOwnerPage() is only for the owner's page");
  return value;
}

/** The owner's tools when the viewer owns the page, otherwise null. */
export function useOptionalOwnerPage(): OwnerPage | null {
  return useContext(OwnerPageContext);
}

/** A message a person can act on, whatever the failure looked like. */
export function plainError(err: unknown, fallback: string): string {
  if (err instanceof TypeError) return "We couldn't reach thin.ly. Check your connection and try again.";
  if (err instanceof Error && err.message && !/^(Failed|HTTP|\d{3}|Server down)/i.test(err.message)) return err.message;
  return fallback;
}
