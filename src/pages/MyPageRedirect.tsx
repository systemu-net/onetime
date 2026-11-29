// /posts, the old "Your page" screen: posts are managed on the page itself
// now. Sends the creator to thin.ly/@them, opening a list if one was asked
// for (?status=draft|scheduled|archived).
import { getMyProfile } from "@/apis/profile";
import ThinlyLogo from "@/components/brand/ThinlyLogo";
import { DASHBOARD_ROUTE, profilePath } from "@/routes";
import { getCachedUser } from "@/utils/userCache";
import { useEffect, useState } from "react";
import { useCookies } from "react-cookie";
import { Navigate, useSearchParams } from "react-router-dom";

const LISTS = ["draft", "scheduled", "archived"];

export default function MyPageRedirect() {
  const [cookies] = useCookies(["token"]);
  const [params] = useSearchParams();
  const [handle, setHandle] = useState<string | null>(() => getCachedUser()?.handle ?? null);

  useEffect(() => {
    if (handle !== null || !cookies.token) return;
    getMyProfile(cookies.token)
      .then((profile) => setHandle(profile.handle))
      .catch(() => setHandle(""));
  }, [handle, cookies.token]);

  if (handle === null) {
    return (
      <div className="tlp tlp-splash">
        <div className="tlp-splash-mark">
          <ThinlyLogo height={64} />
        </div>
      </div>
    );
  }
  if (!handle) return <Navigate to={DASHBOARD_ROUTE} replace />;
  const status = params.get("status");
  return <Navigate to={`${profilePath(handle)}${status && LISTS.includes(status) ? `?status=${status}` : ""}`} replace />;
}
