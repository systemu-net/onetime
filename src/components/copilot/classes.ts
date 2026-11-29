// Class-name helpers for the campaign surfaces. Kept apart from ui.tsx so that
// file exports only components (React Fast Refresh needs that).

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

export type Variant = "primary" | "brand" | "soft" | "ghost" | "danger" | "onDark";
export type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-ink text-canvas-2 hover:bg-ink-2 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white",
  brand:
    "bg-gradient-to-br from-violetBrand to-violetBrand-2 text-white shadow-[0_4px_16px_rgba(124,58,237,0.25)] hover:shadow-[0_8px_24px_rgba(124,58,237,0.35)]",
  soft: "border border-dashline bg-canvas-2 text-ink hover:border-ink/40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-500",
  ghost: "text-ink-2 hover:bg-ink/[0.06] dark:text-zinc-300 dark:hover:bg-white/10",
  danger: "border border-coral bg-transparent text-coral-d hover:bg-coral-2 dark:text-coral dark:hover:bg-coral-d/20",
  onDark: "bg-white/10 text-white hover:bg-white/20",
};

const SIZES: Record<Size, string> = {
  sm: "px-3 py-1.5 text-[12.5px]",
  md: "px-4 py-2 text-[13.5px]",
  lg: "px-6 py-3 text-[15px]",
};

const BTN_BASE =
  "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium transition " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violetBrand " +
  "disabled:cursor-not-allowed disabled:opacity-55 motion-safe:enabled:hover:-translate-y-px";

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra = ""): string {
  return cx(BTN_BASE, VARIANTS[variant], SIZES[size], extra);
}

export const inputClass =
  "w-full rounded-xl border border-dashline bg-canvas-2 px-3.5 py-2.5 text-[14px] text-ink outline-none transition " +
  "placeholder:text-ink-4 focus:border-ink focus:shadow-[0_0_0_3px_rgba(0,0,0,0.05)] " +
  "dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-300";
