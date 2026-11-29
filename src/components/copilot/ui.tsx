// Small building blocks shared by the campaign surfaces (wizard, command
// centre, pixels, developers, landing). They carry the dashboard's bento
// language — warm canvas, soft pastel cards, ink text, pill buttons — so a new
// screen looks like it belongs without restating forty class names.

import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { Check, Copy, X } from "lucide-react";
import {
  ButtonHTMLAttributes,
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import { buttonClass, cx, type Size, type Variant } from "./classes";

// ── Surfaces ────────────────────────────────────────────────────────────────

export type Tone = "plain" | "mint" | "peach" | "lilac" | "sun" | "sky" | "coral" | "ink" | "forest";

const TONES: Record<Tone, string> = {
  plain: "bg-canvas-2 text-ink dark:bg-zinc-900 dark:text-zinc-100",
  mint: "bg-mint text-ink",
  peach: "bg-peach text-ink",
  lilac: "bg-lilac text-ink",
  sun: "bg-sun text-ink",
  sky: "bg-sky text-ink",
  coral: "bg-coral-2 text-ink",
  ink: "bg-gradient-to-br from-ink to-[#1f1f28] text-canvas-2",
  forest: "bg-forest text-canvas-2",
};

export function Surface({
  tone = "plain",
  className = "",
  children,
  as: Tag = "div",
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
  as?: "div" | "section" | "article" | "li";
}) {
  return (
    <Tag className={cx("relative rounded-bento p-5 shadow-bento-sm", TONES[tone], className)}>{children}</Tag>
  );
}

/** Mono, uppercase, quiet: the label above a number or a section. */
export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx("font-mono text-[10.5px] uppercase tracking-[0.08em] opacity-70", className)}>
      {children}
    </div>
  );
}

export function SectionTitle({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-display text-[19px] font-bold tracking-[-0.02em] text-ink dark:text-zinc-100">{title}</h2>
        {hint && <p className="mt-0.5 text-[13px] text-ink-3 dark:text-zinc-400">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

// ── Pills ───────────────────────────────────────────────────────────────────

export type PillTone = "neutral" | "good" | "warn" | "bad" | "brand" | "info" | "onDark";

const PILL_TONES: Record<PillTone, string> = {
  neutral: "bg-ink/[0.06] text-ink-2 dark:bg-white/10 dark:text-zinc-300",
  good: "bg-mint-2 text-mint-d dark:bg-mint-d/25 dark:text-mint",
  warn: "bg-sun-2 text-sun-d dark:bg-sun-d/30 dark:text-sun",
  bad: "bg-coral-2 text-coral-d dark:bg-coral-d/30 dark:text-coral-2",
  brand: "bg-lilac-2 text-lilac-d dark:bg-violetBrand/25 dark:text-lilac",
  info: "bg-sky-2 text-sky-d dark:bg-sky-d/30 dark:text-sky",
  onDark: "bg-white/10 text-white/80",
};

export function Pill({
  tone = "neutral",
  children,
  className = "",
  dot = false,
}: {
  tone?: PillTone;
  children: ReactNode;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-medium",
        PILL_TONES[tone],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

// ── Buttons ─────────────────────────────────────────────────────────────────

export function Btn({
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, className)}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function BtnLink({
  to,
  variant = "primary",
  size = "md",
  className = "",
  children,
  external = false,
}: {
  to: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
  external?: boolean;
}) {
  if (external) {
    return (
      <a href={to} target="_blank" rel="noreferrer" className={buttonClass(variant, size, className)}>
        {children}
      </a>
    );
  }
  return (
    <Link to={to} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}

export function Spinner({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cx("animate-spin", className)} aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** Copies `text`; confirms in place for a moment, and to screen readers. */
export function CopyButton({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  variant = "soft",
  size = "sm",
  className = "",
  iconOnly = false,
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  iconOnly?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>();

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard API unavailable (http, old browser): fall back to a selection.
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1800);
  }, [text]);

  return (
    <button
      type="button"
      onClick={copy}
      className={buttonClass(variant, size, className)}
      aria-label={iconOnly ? (copied ? copiedLabel : label) : undefined}
    >
      {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
      {!iconOnly && <span aria-live="polite">{copied ? copiedLabel : label}</span>}
    </button>
  );
}

// ── Meters ──────────────────────────────────────────────────────────────────

/** A progress bar. `marker` (0..1) draws a tick — "where you should be by now". */
export function Meter({
  value,
  marker,
  tone = "brand",
  track = "bg-ink/10 dark:bg-white/10",
  className = "",
  label,
}: {
  value: number;
  marker?: number;
  tone?: "brand" | "mint" | "sun" | "coral" | "ink" | "light";
  track?: string;
  className?: string;
  label: string;
}) {
  const fill = {
    brand: "bg-gradient-to-r from-violetBrand to-violetBrand-2",
    mint: "bg-mint-d",
    sun: "bg-sun-d",
    coral: "bg-coral-d",
    ink: "bg-ink dark:bg-zinc-100",
    light: "bg-gradient-to-r from-mint to-sky",
  }[tone];
  const pct = Math.max(0, Math.min(value, 1)) * 100;

  return (
    <div
      className={cx("relative h-2 rounded-full", track, className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <div
        className={cx("h-full rounded-full transition-[width] duration-700 ease-out", fill)}
        style={{ width: `${pct}%` }}
      />
      {marker !== undefined && (
        <div
          className="absolute -top-1 h-4 w-0.5 rounded bg-current opacity-60"
          style={{ left: `${Math.max(0, Math.min(marker, 1)) * 100}%` }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-lg bg-ink/[0.07] dark:bg-white/10", className)} aria-hidden="true" />;
}

// ── Forms ───────────────────────────────────────────────────────────────────

export function Field({
  label,
  hint,
  htmlFor,
  children,
  optional = false,
}: {
  label: string;
  hint?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
  optional?: boolean;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline gap-2 text-[13px] font-medium text-ink dark:text-zinc-100">
        {label}
        {optional && <span className="font-mono text-[10.5px] uppercase tracking-wider text-ink-4">optional</span>}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{hint}</p>}
    </div>
  );
}

/** A choice rendered as a tappable chip; used as a radio group. */
export function ChoiceChip({
  selected,
  onSelect,
  children,
  hint,
  badge,
}: {
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
  hint?: string;
  badge?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      title={hint}
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13.5px] font-medium transition",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violetBrand",
        selected
          ? "border-ink bg-ink text-canvas-2 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
          : "border-dashline bg-canvas-2 text-ink-2 hover:border-ink/40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300",
      )}
    >
      {children}
      {badge && (
        <span
          className={cx(
            "rounded-full px-1.5 py-px font-mono text-[9.5px] uppercase tracking-wider",
            selected ? "bg-white/20 dark:bg-black/10" : "bg-mint-2 text-mint-d",
          )}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

// ── Overlays ────────────────────────────────────────────────────────────────

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  return (
    <Dialog open={open} onClose={onClose} className="relative z-[60]">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-ink/40 backdrop-blur-[2px] transition-opacity duration-200 data-[closed]:opacity-0"
      />
      <div className="fixed inset-0 flex justify-end">
        <DialogPanel
          transition
          className={cx(
            "tly-ui flex h-full w-full flex-col bg-canvas font-sans text-ink shadow-2xl transition duration-300 ease-out data-[closed]:translate-x-full",
            "dark:bg-zinc-950 dark:text-zinc-100",
            width,
          )}
        >
          <header className="flex items-start justify-between gap-4 border-b border-dashline px-6 py-5 dark:border-zinc-800">
            <div className="min-w-0">
              <DialogTitle className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em]">{title}</DialogTitle>
              {subtitle && <div className="mt-1 text-[13px] text-ink-3 dark:text-zinc-400">{subtitle}</div>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="-mr-2 rounded-full p-2 text-ink-3 transition hover:bg-ink/[0.06] hover:text-ink dark:hover:bg-white/10 dark:hover:text-white"
            >
              <span className="sr-only">Close</span>
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </header>
          <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer && <footer className="border-t border-dashline px-6 py-4 dark:border-zinc-800">{footer}</footer>}
        </DialogPanel>
      </div>
    </Dialog>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  layer = "z-[70]",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** Stacking: raise it to open over another layer, such as the post viewer. */
  layer?: string;
}) {
  return (
    <Dialog open={open} onClose={onClose} className={`relative ${layer}`}>
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-ink/40 backdrop-blur-[2px] transition-opacity duration-200 data-[closed]:opacity-0"
      />
      <div className="fixed inset-0 flex items-end justify-center p-4 sm:items-center">
        <DialogPanel
          transition
          className="tly-ui w-full max-w-md rounded-bento bg-canvas-2 p-6 font-sans text-ink shadow-2xl transition duration-200 data-[closed]:translate-y-2 data-[closed]:opacity-0 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <DialogTitle className="font-display text-[20px] font-bold tracking-[-0.02em]">{title}</DialogTitle>
          <div className="mt-3">{children}</div>
          {footer && <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div>}
        </DialogPanel>
      </div>
    </Dialog>
  );
}

/** An inline message for a failed request, with the upgrade path when that is the fix. */
export function ErrorNote({ message, upgrade = false }: { message: string; upgrade?: boolean }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-coral-2 px-4 py-3 text-[13.5px] text-coral-d dark:bg-coral-d/25 dark:text-coral-2"
    >
      <span>{message}</span>
      {upgrade && (
        <Link to="/plans" className="rounded-full bg-ink px-3 py-1.5 text-[12.5px] font-medium text-canvas-2">
          See plans
        </Link>
      )}
    </div>
  );
}
