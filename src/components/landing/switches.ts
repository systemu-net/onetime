// What this server has switched on for every new creator — payments, posts
// and memberships (catalog.features) — so public pages promise only those.
// Until the catalog answers, assume they're on (the normal case); a server
// that says otherwise, or can't be asked (an older backend has no catalog),
// gets the shorter version.

import { fetchCatalog } from "@/apis/copilot";
import type { Catalog } from "@/types/copilot";
import { useEffect, useState } from "react";

export type Switches = { support: boolean; posts: boolean; members: boolean };

export const ALL_ON: Switches = { support: true, posts: true, members: true };
export const ALL_OFF: Switches = { support: false, posts: false, members: false };

export function useSwitches(): Switches {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [unreachable, setUnreachable] = useState(false);

  useEffect(() => {
    fetchCatalog()
      .then(setCatalog)
      .catch(() => setUnreachable(true));
  }, []);

  const features = catalog?.features;
  if (catalog) {
    return { support: features?.support === true, posts: features?.posts === true, members: features?.members === true };
  }
  return unreachable ? ALL_OFF : ALL_ON;
}
