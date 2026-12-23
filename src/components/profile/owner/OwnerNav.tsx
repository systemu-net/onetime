import ThinlyLogo from "@/components/brand/ThinlyLogo";
import ThinlyMark from "@/components/brand/ThinlyMark";
import NotificationsBell from "@/components/social/NotificationsBell";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { FAN_HOME_ROUTE, profilePath, STATISTICS_ROUTE } from "@/routes";
import { BarChart3, Bookmark, House, Menu, Plus, Search, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { useOwnerPage } from "./ownerContext";
import "./ownerNav.css";

export default function OwnerNav({
  onMenu,
  onSearch,
  searching,
}: {
  onMenu: () => void;
  onSearch: () => void;
  searching: boolean;
}) {
  const { payload, token, openComposer } = useOwnerPage();
  const mobile = useMediaQuery("(max-width: 767px)");
  const home = profilePath(payload.handle);
  const top = () => window.scrollTo({ top: 0 });

  const newPost = payload.posts_enabled && (
    <button type="button" onClick={() => openComposer()} className="tlp-nav-item tlp-nav-create" aria-label="New post" title="New post" aria-haspopup="dialog">
      <Plus aria-hidden />
      <span>New post</span>
    </button>
  );

  return (
    <nav className="tlp-owner-nav" aria-label="Profile navigation" data-searching={searching || undefined}>
      {!mobile && (
        <Link className="tlp-nav-brand" to={home} onClick={top} aria-label="thin.ly home">
          <ThinlyLogo height={32} />
          <ThinlyMark size={32} />
        </Link>
      )}
      <Link to={home} onClick={top} className="tlp-nav-item" aria-current={searching ? undefined : "page"} aria-label="Home" title="Home">
        <House aria-hidden />
        <span>Home</span>
      </Link>
      <button type="button" className="tlp-nav-item" onClick={onSearch} aria-haspopup="dialog" aria-expanded={searching} aria-label="Search" title="Search">
        <Search aria-hidden />
        <span>Search</span>
      </button>
      {mobile && newPost}
      <Link to={FAN_HOME_ROUTE} className="tlp-nav-item" aria-label="Following" title="Following">
        <Users aria-hidden />
        <span>Following</span>
      </Link>
      {!mobile && (
        <Link to={`${FAN_HOME_ROUTE}?tab=saved`} className="tlp-nav-item" aria-label="Saved" title="Saved">
          <Bookmark aria-hidden />
          <span>Saved</span>
        </Link>
      )}
      <NotificationsBell
        token={token}
        tone="light"
        buttonClassName="tlp-nav-item"
        label={mobile ? "Alerts" : "Notifications"}
        anchor={mobile ? "top end" : "right start"}
      />
      {!mobile && (
        <>
          {newPost}
          <Link to={STATISTICS_ROUTE} className="tlp-nav-item tlp-nav-stats" aria-label="Statistics" title="Statistics">
            <BarChart3 aria-hidden />
            <span>Statistics</span>
          </Link>
          <button type="button" className="tlp-nav-item" onClick={onMenu} aria-label="Menu" title="Menu" aria-haspopup="dialog">
            <Menu aria-hidden />
            <span>Menu</span>
          </button>
        </>
      )}
    </nav>
  );
}
