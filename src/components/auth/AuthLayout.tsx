// The frame of the account pages (sign up, sign in, forgot and new password,
// the sign-in link): the public site's header and footer around one card,
// with a picture beside it on wide screens when there is one. Same look as
// the home page.
import { cx } from "@/components/copilot/classes";
import Footer from "@/components/Footer";
import LandingNav from "@/components/landing/LandingNav";
import type { ReactNode } from "react";

export default function AuthLayout({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="tly-ui flex min-h-svh flex-col bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
      <LandingNav />
      <main className="relative flex-1 overflow-hidden px-5 py-10 sm:py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[-240px] h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(124,58,237,0.14),transparent)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[-160px] right-[-140px] h-[360px] w-[360px] rounded-full bg-[radial-gradient(closest-side,rgba(183,230,208,0.5),transparent)] dark:opacity-20"
        />
        <div
          className={cx(
            "relative mx-auto grid items-center gap-14",
            aside ? "max-w-[1060px] lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]" : "max-w-[440px]",
          )}
        >
          <section className="rounded-[28px] bg-canvas-2 p-6 shadow-bento sm:p-9 dark:bg-zinc-900">{children}</section>
          {aside && <div className="hidden lg:block">{aside}</div>}
        </div>
      </main>
      <Footer />
    </div>
  );
}
