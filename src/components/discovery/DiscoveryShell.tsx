// The public frame around search and a #tag's page (CREATOR_PAGES.md, Phase 6):
// the same top bar, body and footer as a creator's page, for visitors with or
// without an account.
import MadeWithThinly from "@/components/brand/MadeWithThinly";
import ThinlyLogo from "@/components/brand/ThinlyLogo";
import ThinlyMark from "@/components/brand/ThinlyMark";
import { type SignInGate, useSignInGate } from "@/components/fans/useSignInGate";
import NotificationsBell from "@/components/social/NotificationsBell";
import { DASHBOARD_ROUTE, FAN_HOME_ROUTE, HOME_ROUTE, REGISTER_ROUTE } from "@/routes";
import { getCachedUser } from "@/utils/userCache";
import { type ReactNode, useEffect } from "react";
import { useCookies } from "react-cookie";
import { Link } from "react-router-dom";
import BackButton from "./BackButton";
import SearchButton from "./SearchButton";
import "@/components/profile/profile.css";
import "@/components/posts/posts.css";
import "@/components/social/social.css";
import "./discovery.css";

export default function DiscoveryShell({
  title,
  search = true,
  gate,
  children,
}: {
  /** The browser tab's title, before "· thin.ly". */
  title: string;
  /** The magnifier in the top bar; not on the search page itself. */
  search?: boolean;
  /** The page's own sign-in step, when it has things to sign in for. */
  gate?: SignInGate;
  children: ReactNode;
}) {
  const [cookies] = useCookies(["token"]);
  const token: string | undefined = cookies.token;
  const own = useSignInGate(token);
  const account = gate ?? own;
  const isFan = Boolean(token) && getCachedUser()?.onboarding === "fan";
  const home = !token ? HOME_ROUTE : isFan ? FAN_HOME_ROUTE : DASHBOARD_ROUTE;

  useEffect(() => {
    const before = document.title;
    document.title = `${title} · thin.ly`;
    return () => {
      document.title = before;
    };
  }, [title]);

  return (
    <div className="tlp tlp-page tlp-discovery">
      <header className="tlp-topbar">
        <div className="flex items-center gap-1 sm:gap-3">
          <BackButton fallback={home} />
          <Link to={home} className="tlp-wordmark" aria-label="thin.ly home">
            <ThinlyLogo height={30} />
            <ThinlyMark size={30} />
          </Link>
        </div>
        <div className="tlp-topbar-actions">
          {search && <SearchButton tone="light" />}
          {token ? (
            <>
              <NotificationsBell token={token} tone="light" />
              <Link to={home} className="tlp-link-muted">
                {isFan ? "Following" : "Your page"}
              </Link>
            </>
          ) : (
            <>
              <button type="button" className="tlp-link-muted" onClick={account.signIn}>
                Sign in
              </button>
              <Link to={REGISTER_ROUTE} className="tlp-btn tlp-btn--accent tlp-topbar-join">
                <span className="tlp-join-long">Create your thin.ly</span>
                <span className="tlp-join-short">Sign up</span>
              </Link>
            </>
          )}
        </div>
      </header>
      {account.sheet}

      <main className="tlp-body">{children}</main>

      <footer className="tlp-footer">
        <div className="tlp-footer-min">
          <MadeWithThinly to={REGISTER_ROUTE} />
        </div>
      </footer>
    </div>
  );
}
