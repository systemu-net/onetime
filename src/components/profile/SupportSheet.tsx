// On phones, Support and Membership open in a sheet from the bottom bar
// (CREATOR_PAGES.md §1). Drawn outside the page, so it carries the page's
// colour itself.
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { accentStyle } from "./layout";

export default function SupportSheet({
  open,
  onClose,
  accent,
  title,
  onOpened,
  children,
}: {
  open: boolean;
  onClose: () => void;
  accent: string | null | undefined;
  title: string;
  /** Called once the sheet is on screen, to scroll or focus inside it. */
  onOpened?: () => void;
  children: ReactNode;
}) {
  // Once per opening, after the sheet's content is in the page.
  const opened = useRef(onOpened);
  opened.current = onOpened;
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => opened.current?.()));
    return () => cancelAnimationFrame(frame);
  }, [open]);

  return (
    <Dialog open={open} onClose={onClose} className="relative z-[90]">
      <DialogBackdrop transition className="tlp-ssheet-backdrop" />
      <div className="tlp-ssheet-wrap">
        <DialogPanel transition className="tlp tlp-ssheet" style={accentStyle(accent)}>
          <div className="tlp-ssheet-head">
            <span className="tlp-ssheet-grab" aria-hidden />
            <DialogTitle className="tlp-ssheet-title">{title}</DialogTitle>
            <button type="button" className="tlp-ssheet-close" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          </div>
          {children}
        </DialogPanel>
      </div>
    </Dialog>
  );
}
