// The way into search (CREATOR_PAGES.md, Phase 6): a magnifier beside the bell.
import { cx } from "@/components/copilot/classes";
import { SEARCH_ROUTE } from "@/routes";
import { Search } from "lucide-react";
import { Link } from "react-router-dom";

export default function SearchButton({
  tone = "auto",
  showLabel = false,
  className,
  onClick,
}: {
  /** "light" on the public pages (always light); "auto" in the app. */
  tone?: "light" | "auto";
  showLabel?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <Link
      to={SEARCH_ROUTE}
      onClick={onClick}
      aria-label="Search"
      title="Search"
      className={
        className ??
        cx(
          "inline-flex h-9 shrink-0 items-center justify-center rounded-full text-ink-2 transition hover:bg-ink/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-violetBrand",
          showLabel ? "w-9 gap-2 bg-white text-sm font-semibold ring-1 ring-black/10 sm:w-auto sm:px-3.5" : "w-9",
          tone === "auto" && "dark:text-zinc-300 dark:hover:bg-white/10",
        )
      }
    >
      <Search size={18} aria-hidden />
      {showLabel && <span className="hidden sm:inline">Search</span>}
    </Link>
  );
}
