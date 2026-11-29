// The public site header: the home page, the account pages (AuthLayout) and
// the older public pages (features, pricing, about, contact, legal). It
// carries its own `tly-ui font-sans`, so it looks the same on pages that
// don't use the new styles themselves.

import ThemeToggle from "@/components/ThemeToggle";
import ThinlyLogo from "@/components/brand/ThinlyLogo";
import { buttonClass } from "@/components/copilot/classes";
import { DASHBOARD_ROUTE, FEATURES_ROUTE, LOGIN_ROUTE, PLANS_ROUTE, POSTS_ROUTE, REGISTER_ROUTE } from "@/routes";
import { Menu, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useCookies } from "react-cookie";
import { Link, useLocation } from "react-router-dom";

// Sections of the home page that are always there (HomePage.tsx).
const LINKS = [
  { label: "How it works", href: "#how" },
  { label: "Grow", href: "#grow" },
];
const HOME_PATHS = ["/home", "/landing"];

/** A home page section: a jump on the home page, a visit to it from anywhere else. */
function SectionLink({ href, onHome, className, onClick, children }: {
  href: string;
  onHome: boolean;
  className: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  return onHome ? (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  ) : (
    <Link to={`/home${href}`} className={className} onClick={onClick}>
      {children}
    </Link>
  );
}

export default function LandingNav() {
  const [cookies] = useCookies(["token"]);
  const signedIn = Boolean(cookies.token);
  const [open, setOpen] = useState(false);
  const onHome = HOME_PATHS.includes(useLocation().pathname);

  return (
    <header className="tly-ui sticky top-0 z-40 border-b border-dashline/70 bg-canvas/85 font-sans text-ink backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/85 dark:text-zinc-100">
      <div className="mx-auto flex h-16 w-full max-w-[1240px] items-center justify-between gap-4 px-5">
        <Link to={signedIn ? DASHBOARD_ROUTE : "/home"} className="shrink-0 text-ink dark:text-white" aria-label="thin.ly home">
          <ThinlyLogo height={34} />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-7 text-[14px] font-medium text-ink-2 md:flex dark:text-zinc-300">
          {LINKS.map((link) => (
            <SectionLink key={link.href} href={link.href} onHome={onHome} className="transition hover:text-ink dark:hover:text-white">
              {link.label}
            </SectionLink>
          ))}
          <Link to={FEATURES_ROUTE} className="transition hover:text-ink dark:hover:text-white">
            Features
          </Link>
          <Link to={PLANS_ROUTE} className="transition hover:text-ink dark:hover:text-white">
            Pricing
          </Link>
          <a href="/blog/" className="transition hover:text-ink dark:hover:text-white">
            Blog
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          {signedIn ? (
            // /posts opens your own page (MyPageRedirect).
            <Link to={POSTS_ROUTE} className={buttonClass("primary", "md")}>
              My page
            </Link>
          ) : (
            <>
              <Link to={LOGIN_ROUTE} className={buttonClass("ghost", "md", "hidden sm:inline-flex")}>
                Log in
              </Link>
              <Link to={REGISTER_ROUTE} className={buttonClass("primary", "md")}>
                Make my page
              </Link>
            </>
          )}
          <button
            type="button"
            className="rounded-full p-2 text-ink-2 md:hidden dark:text-zinc-300"
            aria-expanded={open}
            aria-controls="landing-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="landing-menu" aria-label="Mobile" className="border-t border-dashline bg-canvas px-5 py-3 md:hidden dark:border-zinc-800 dark:bg-zinc-950">
          <ul className="flex flex-col gap-1 text-[15px] font-medium text-ink dark:text-zinc-100">
            {LINKS.map((link) => (
              <li key={link.href}>
                <SectionLink href={link.href} onHome={onHome} className="block rounded-lg px-2 py-2" onClick={() => setOpen(false)}>
                  {link.label}
                </SectionLink>
              </li>
            ))}
            <li>
              <Link to={FEATURES_ROUTE} className="block rounded-lg px-2 py-2">
                Features
              </Link>
            </li>
            <li>
              <Link to={PLANS_ROUTE} className="block rounded-lg px-2 py-2">
                Pricing
              </Link>
            </li>
            {!signedIn && (
              <li>
                <Link to={LOGIN_ROUTE} className="block rounded-lg px-2 py-2">
                  Log in
                </Link>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
