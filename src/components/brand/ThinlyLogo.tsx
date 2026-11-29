import logo from "@/assets/brand/thinly-logo.svg";
import logoSmall from "@/assets/brand/thinly-logo-small.svg";
import "./brand.css";

/** Width over height of the logo's drawing. */
const RATIO = 811 / 264;

/**
 * thin.ly's logo, "thin●ly/", in the retro style: heavy white letters with
 * black outlines, the dot a striped sunset sun, ending in the sunset slash.
 * `height` is in px. Under 60 px it uses the small cut (a lighter outline, no
 * stripes), made for headers. White letters with black outlines read on light
 * and dark alike. Put it inside a link labelled "thin.ly home".
 * Sources and every export: docs/brand/retro in the thin.ly repo.
 */
export default function ThinlyLogo({ height = 34, className }: { height?: number; className?: string }) {
  return (
    <img
      className={className ? `thinly-logo ${className}` : "thinly-logo"}
      src={height >= 60 ? logo : logoSmall}
      width={Math.round(height * RATIO)}
      height={height}
      alt=""
      draggable={false}
    />
  );
}
