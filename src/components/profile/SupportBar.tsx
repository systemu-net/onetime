// The phone's bottom bar: "☕ Support · Join", always in reach, opening the
// support sheet. Drawn into <body> because the page box contains its own
// layout (container queries), which would pin a fixed bar to the page.
import { createPortal } from "react-dom";
import { accentStyle } from "./layout";

export default function SupportBar({
  label,
  accent,
  onOpen,
}: {
  label: string;
  accent: string | null | undefined;
  onOpen: () => void;
}) {
  return createPortal(
    <div className="tlp tlp-supportbar" style={accentStyle(accent)}>
      <button type="button" className="tlp-supportbar-btn" aria-haspopup="dialog" onClick={onOpen}>
        {label}
      </button>
    </div>,
    document.body,
  );
}
