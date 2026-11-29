import { Link } from "react-router-dom";
import ThinlyMark from "./ThinlyMark";

/**
 * "Made with thin.ly", with thin.ly's icon, at the foot of creator pages and
 * discovery pages. Styles: .tlp-made in posts.css. `to` is where it leads:
 * sign-up, carrying the creator's invite code on their page.
 */
export default function MadeWithThinly({ to }: { to: string }) {
  return (
    <Link to={to} className="tlp-made" aria-label="Made with thin.ly">
      <ThinlyMark className="tlp-made-mark" size={22} />
      {/* The space after "Made with" sits outside its span: a global rule
          makes spans inline-blocks, whose last space collapses. */}
      <span className="tlp-made-name">
        <span className="tlp-made-lead">Made with</span>{" "}
        <b>
          thin<span className="tlp-made-dot">.</span>ly
        </b>
      </span>
    </Link>
  );
}
