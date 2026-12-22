import { getCurrentUserApi } from "@/apis/authentication";
import type { User } from "@/types";
import { getCachedUser, setCachedUser, USER_CACHE_VERSION_KEY_EXPORT } from "@/utils/userCache";
import { useCallback, useEffect, useState } from "react";

// Whether this page load has asked the server for the account yet (see fetchUser).
let userCheckedThisLoad = false;

/** The signed-in account, for the navigation (the app's sidebar, and the menu
 * on a creator's own page): the saved copy at once, checked again in the
 * background once per page load, and fetched again when another tab changes
 * the account. */
export function useNavUser(token: string | undefined) {
  const [user, setUser] = useState<User | null>(null);
  const [userLoading, setUserLoading] = useState(true);

  const fetchUser = useCallback(async () => {
    if (!token) {
      setUserLoading(false);
      return;
    }

    // The saved copy draws the nav at once. Once per page load it's
    // checked again in the background, so something switched on for
    // this account since (posts, members) appears without signing out.
    const cachedUser = getCachedUser();
    if (cachedUser) {
      setUser(cachedUser);
      setUserLoading(false);
      if (userCheckedThisLoad) return;
    } else {
      setUserLoading(true);
    }
    userCheckedThisLoad = true;

    const [response, error] = await getCurrentUserApi(token);
    if (!error && response && typeof response !== "string") {
      const data = await response.json();
      setUser(data.user);
      setCachedUser(data.user);
    }
    setUserLoading(false);
  }, [token]);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  // Another tab changed the account (new avatar, new handle): fetch it again.
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key !== USER_CACHE_VERSION_KEY_EXPORT || !token) return;
      (async () => {
        setUserLoading(true);
        const [response, error] = await getCurrentUserApi(token);
        if (!error && response && typeof response !== "string") {
          const data = await response.json();
          setUser(data.user);
          setCachedUser(data.user);
        }
        setUserLoading(false);
      })();
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [token]);

  return { user, userLoading };
}
