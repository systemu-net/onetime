// Storing a fan's session the same way the sign-in page does: the `token`
// cookie the whole app reads, kept six months (the server issues a six-month
// token for code sign-ins), plus the cached user the app shows instantly.
import { useCookies } from "react-cookie";
import type { User } from "@/types";
import { getCachedUser, setCachedUser } from "@/utils/userCache";
import type { FanUser } from "@/apis/fans";

const SIX_MONTHS_SECONDS = 60 * 60 * 24 * 30 * 6;

export function useFanSession() {
  const [cookies, setCookie] = useCookies(["token"]);
  const token: string | undefined = cookies.token || undefined;

  const save = (jwt: string, user: FanUser) => {
    setCookie("token", jwt, { path: "/", sameSite: "lax", maxAge: SIX_MONTHS_SECONDS });
    const previous = getCachedUser();
    setCachedUser({ ...(previous ?? {}), ...user } as User);
  };

  return { token, save, user: token ? getCachedUser() : null };
}
