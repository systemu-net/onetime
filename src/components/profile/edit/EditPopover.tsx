// A small editor that opens from a button on the owner's page: a pop-over
// beside it on wide screens, a sheet from the bottom on phones. Drawn outside
// the page, so it carries the page's colour itself.
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle, Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { type ReactNode, useState } from "react";
import { accentStyle } from "../layout";

export default function EditPopover({
  title,
  label,
  trigger,
  accent,
  className = "",
  doneLabel = "Done",
  children,
}: {
  title: string;
  /** The button's name for screen readers. */
  label: string;
  trigger: ReactNode;
  accent: string | null | undefined;
  className?: string;
  /** The closing button: "Done" where edits save as you go. */
  doneLabel?: string;
  /** The editor; `close` hands back to the page. */
  children: (close: () => void) => ReactNode;
}) {
  const phone = useMediaQuery("(max-width: 640px)");
  const [open, setOpen] = useState(false);

  if (phone) {
    return (
      <>
        <button type="button" data-owner className={className} aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
          {trigger}
        </button>
        <Dialog open={open} onClose={() => setOpen(false)} className="relative z-[95]">
          <DialogBackdrop transition className="tlp-ssheet-backdrop" />
          <div className="tlp-ssheet-wrap">
            <DialogPanel transition className="tlp tlp-ssheet tly-ui font-sans" style={accentStyle(accent)}>
              <div className="tlp-ssheet-head">
                <span className="tlp-ssheet-grab" aria-hidden />
                <DialogTitle className="tlp-ssheet-title">{title}</DialogTitle>
              </div>
              <div className="tlp-popover-body">{children(() => setOpen(false))}</div>
              <button type="button" className="tlp-popover-done" onClick={() => setOpen(false)}>
                {doneLabel}
              </button>
            </DialogPanel>
          </div>
        </Dialog>
      </>
    );
  }

  return (
    <Popover className="tlp-popover-root">
      <PopoverButton data-owner className={className} aria-label={label}>
        {trigger}
      </PopoverButton>
      <PopoverPanel
        anchor={{ to: "bottom start", gap: 10, padding: 16 }}
        focus
        className="tlp tly-ui tlp-popover font-sans"
        style={accentStyle(accent)}
      >
        {({ close }) => (
          <>
            <div className="tlp-popover-title">{title}</div>
            <div className="tlp-popover-body">{children(close)}</div>
            <button type="button" className="tlp-popover-done" onClick={() => close()}>
              {doneLabel}
            </button>
          </>
        )}
      </PopoverPanel>
    </Popover>
  );
}
