// The phone's bottom bar: separate actions for Support and Join open the
// support sheet. Drawn into <body> because the page box contains its own
// layout (container queries), which would pin a fixed bar to the page.
import { createPortal } from "react-dom";
import { Crown } from "lucide-react";
import { accentStyle } from "./layout";

export default function SupportBar({
  label,
  accent,
  onOpen,
  onJoin,
}: {
  label: string;
  accent: string | null | undefined;
  onOpen: () => void;
  onJoin?: () => void;
}) {
  return createPortal(
    <div className="tlp tlp-supportbar" style={accentStyle(accent)}>
      <button type="button" className="tlp-supportbar-btn" aria-haspopup="dialog" onClick={onOpen}>
        {label}
      </button>
      {onJoin && (
        <button type="button" className="tlp-btn tlp-btn--ghost" aria-haspopup="dialog" onClick={onJoin}>
          <Crown size={17} aria-hidden /> Join
        </button>
      )}
    </div>,
    document.body,
  );
}
