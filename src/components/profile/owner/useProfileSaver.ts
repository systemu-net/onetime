// Saving a change to the page's profile (name, bio, details, socials,
// colour): it shows on the page at once, then the server's answer is kept,
// or the page goes back to what it was if the save fails.
import { type ProfileUpdate, updateProfile } from "@/apis/profile";
import type { Profile } from "@/types";
import { useCallback, useRef } from "react";
import { useOwnerPage } from "./ownerContext";
import { createQueue } from "./saveQueue";

const KEPT = ["display_name", "bio", "location", "website", "accent", "socials", "social_order"] as const;

function applyPatch(page: Profile, patch: ProfileUpdate): Profile {
  const next: Profile = { ...page };
  if (patch.display_name !== undefined) next.display_name = patch.display_name;
  if (patch.bio !== undefined) next.bio = patch.bio;
  if (patch.location !== undefined) next.location = patch.location;
  if (patch.website !== undefined) next.website = patch.website;
  if (patch.accent !== undefined) next.accent = patch.accent;
  if (patch.socials !== undefined) next.socials = { ...page.socials, ...patch.socials };
  if (patch.social_order !== undefined) next.social_order = patch.social_order;
  if (patch.privacy?.is_public !== undefined) next.is_public = patch.privacy.is_public;
  return next;
}

export function useProfileSaver() {
  const { token, save, patchPayload } = useOwnerPage();
  const queue = useRef(createQueue()).current;

  const saveProfile = useCallback(
    async (what: string, patch: ProfileUpdate): Promise<void> => {
      let before: Profile | null = null;
      patchPayload((page) => {
        before = page;
        return applyPatch(page, patch);
      });
      try {
        const updated = await queue.run(() => save(what, () => updateProfile(token, patch), () => void saveProfile(what, patch)));
        patchPayload((page) => {
          const next = { ...page } as Record<string, unknown>;
          for (const key of KEPT) if (key in updated) next[key] = (updated as Record<string, unknown>)[key];
          return next as Profile;
        });
      } catch (err) {
        const previous = before as Profile | null;
        if (previous) {
          patchPayload((page) => {
            const next = { ...page } as Record<string, unknown>;
            for (const key of KEPT) next[key] = (previous as Record<string, unknown>)[key];
            next.is_public = previous.is_public;
            return next as Profile;
          });
        }
        throw err;
      }
    },
    [token, save, patchPayload, queue],
  );
  return saveProfile;
}
