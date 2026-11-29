import icon from "@/assets/brand/thinly-icon.svg";
import iconSmall from "@/assets/brand/thinly-icon-small.svg";
import "./brand.css";

/**
 * thin.ly's icon: the "./" of every thin.ly address in the retro style, a
 * striped sunset sun for the dot and a sunset slash, outlined in black on a
 * night tile with a neon horizon. Under 48 px it uses the small cut (no
 * stripes, gloss or grid, bolder outlines), which stays clear in a tab.
 * Sources and every export: docs/brand/retro in the thin.ly repo.
 *
 * Decorative: whatever it sits beside names thin.ly in words.
 */
export default function ThinlyMark({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <img
      className={className ? `thinly-mark ${className}` : "thinly-mark"}
      src={size >= 48 ? icon : iconSmall}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}
