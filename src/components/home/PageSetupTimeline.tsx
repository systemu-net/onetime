// The first thing on Home: the steps from an empty page to the first
// supporter, as a timeline (a marker on a line; per step its label, title and
// what it's for, and where it stands or what to press on the right). What's
// done comes from the account (PageSetup on the server), never from a click
// here. Once every step is done it folds down to one line.
//
// Step 1 sends the creator to their page, which is its own editor. Step 2 to
// Earnings, where Stripe is connected. Step 3 copies the page's address and
// makes it a QR code with the QR code tool, which counts scans (the page's
// own QR at /profiles/:handle/qr doesn't).

import type { PageSetup } from "@/apis/today";
import { createQrCode } from "@/apis/qr_codes";
import { cx } from "@/components/copilot/classes";
import { Btn, BtnLink, CopyButton, Pill, Skeleton } from "@/components/copilot/ui";
import { EARNINGS_ROUTE, LINKS_ROUTE, profilePath } from "@/routes";
import { money } from "@/utils/money";
import { ArrowUpRight, Check, ChevronDown, QrCode } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { pageAddress, setupHeading, setupSteps, type SetupStep } from "./pageSetup";

const qrPath = (code: string) => `${LINKS_ROUTE}?lookup=${encodeURIComponent(code)}&focus=qr`;

export function PageSetupTimeline({ setup, failed, token }: { setup: PageSetup | null; failed: boolean; token: string }) {
  const [unfolded, setUnfolded] = useState(false);

  if (!setup) {
    return (
      <section aria-label="Your page's setup" className="rounded-bento bg-canvas-2 p-5 shadow-bento-sm dark:bg-zinc-900 sm:p-6">
        {failed ? (
          <p className="text-[14px] text-ink-3 dark:text-zinc-400">Couldn't load your page's steps. Reload the page to try again.</p>
        ) : (
          <div className="space-y-3" aria-hidden="true">
            <Skeleton className="h-6 w-1/2" />
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        )}
      </section>
    );
  }

  const heading = setupHeading(setup, money);
  const steps = setupSteps(setup, money);
  const complete = setup.total > 0 && setup.done === setup.total;
  const showSteps = !complete || unfolded;
  const handle = setup.page.handle;

  return (
    <section aria-labelledby="setup-heading" className="rounded-bento bg-canvas-2 shadow-bento-sm dark:bg-zinc-900">
      <div
        className={cx(
          "flex flex-wrap items-end justify-between gap-x-4 gap-y-2 px-5 py-4 sm:px-6",
          showSteps && "border-b border-dashline dark:border-zinc-800",
        )}
      >
        <div className="min-w-0">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-violetBrand">Your page</div>
          <h2 id="setup-heading" className="mt-0.5 font-display text-[21px] font-bold leading-tight tracking-[-0.02em]">
            {heading.title}
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-3 dark:text-zinc-400">{heading.sub}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {handle && (
            <BtnLink to={`${profilePath(handle)}?view=public`} variant="ghost" size="sm" className="-mx-3 font-mono">
              {pageAddress(setup)} <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </BtnLink>
          )}
          {complete && (
            <button
              type="button"
              onClick={() => setUnfolded((open) => !open)}
              aria-expanded={unfolded}
              aria-controls="setup-steps"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-3 hover:text-ink dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              {unfolded ? "Hide the steps" : "Show the steps"}
              <ChevronDown className={cx("size-4 transition-transform", unfolded && "rotate-180")} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {showSteps && (
        <ol id="setup-steps" className="px-5 py-1 sm:px-6">
          {steps.map((step, index) => (
            <StepRow
              key={step.key}
              step={step}
              number={index + 1}
              first={index === 0}
              last={index === steps.length - 1}
              setup={setup}
              token={token}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

function StepRow({
  step,
  number,
  first,
  last,
  setup,
  token,
}: {
  step: SetupStep;
  number: number;
  first: boolean;
  last: boolean;
  setup: PageSetup;
  token: string;
}) {
  return (
    <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 sm:gap-x-4">
      {/* The line runs through every marker, from the first to the last. */}
      <div className="relative flex justify-center" aria-hidden="true">
        <span
          className={cx(
            "absolute w-px bg-ink/15 dark:bg-white/15",
            first ? "top-7" : "top-0",
            last ? "h-7" : "bottom-0",
            first && last && "hidden",
          )}
        />
        <span
          className={cx(
            "relative mt-4 flex size-7 items-center justify-center rounded-full text-[12px] font-bold",
            step.done && "bg-mint-d text-white",
            !step.done && step.current && "bg-violetBrand text-white ring-4 ring-violetBrand/15",
            !step.done &&
              !step.current &&
              "border-2 border-ink/20 bg-canvas-2 text-ink-3 dark:border-white/25 dark:bg-zinc-900 dark:text-zinc-400",
          )}
        >
          {step.done ? <Check className="size-4" strokeWidth={3} /> : number}
        </span>
      </div>

      <div className={cx("min-w-0 py-4", !last && "border-b border-dashline dark:border-zinc-800")}>
        {/* On a phone what to press goes under the words, so they keep the full width. */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          <div className="min-w-0 flex-1">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3 dark:text-zinc-400">{step.label}</div>
            <h3 className={cx("mt-0.5 text-[15.5px] font-semibold", step.done && "text-ink-2 dark:text-zinc-300")}>
              <span className="sr-only">{step.done ? "Done: " : step.current ? "Next: " : ""}</span>
              {step.title}
            </h3>
            <p className="mt-0.5 max-w-[60ch] text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{step.body}</p>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-2 sm:max-w-[45%] sm:items-end">
            <StepSide step={step} setup={setup} token={token} />
          </div>
        </div>
      </div>
    </li>
  );
}

function Done() {
  return (
    <Pill tone="good">
      <Check className="size-3" strokeWidth={3} aria-hidden="true" /> Done
    </Pill>
  );
}

function Status({ text }: { text: string | null }) {
  if (!text) return null;
  return <p className="text-[12.5px] leading-snug text-ink-3 dark:text-zinc-400 sm:text-right">{text}</p>;
}

/** Where the step stands, and what to press. */
function StepSide({ step, setup, token }: { step: SetupStep; setup: PageSetup; token: string }) {
  const handle = setup.page.handle;
  const variant = step.current ? "brand" : "soft";

  switch (step.key) {
    case "page":
      if (step.done) return <Done />;
      return (
        <>
          <Status text={step.status} />
          {handle && (
            <BtnLink to={profilePath(handle)} size="sm" variant={variant}>
              Edit your page
            </BtnLink>
          )}
        </>
      );

    case "support":
      if (step.done) return <Done />;
      return (
        <>
          <Status text={step.status} />
          {setup.stripe.ready && handle ? (
            <BtnLink to={`${profilePath(handle)}#support`} size="sm" variant={variant}>
              Switch it on
            </BtnLink>
          ) : (
            <BtnLink to={EARNINGS_ROUTE} size="sm" variant={variant}>
              {setup.stripe.connected ? "Finish Stripe setup" : "Connect Stripe"}
            </BtnLink>
          )}
        </>
      );

    case "share":
      return (
        <>
          {step.done && <Done />}
          <Status text={step.status} />
          <ShareButtons setup={setup} token={token} brand={step.current} />
        </>
      );

    case "first_support":
      if (step.done) {
        return (
          <>
            <Done />
            <BtnLink to={EARNINGS_ROUTE} size="sm" variant="ghost" className="-mx-3">
              See earnings <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </BtnLink>
          </>
        );
      }
      return (
        <>
          <Pill>{step.status}</Pill>
          {step.current && setup.page.url && <CopyButton text={setup.page.url} label="Copy your link" variant="soft" />}
        </>
      );
  }
}

/** Copy the page's address; make it a QR code with the QR code tool, or open the one there is. */
function ShareButtons({ setup, token, brand }: { setup: PageSetup; token: string; brand: boolean }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { link, qr } = setup.share;

  // The QR code tool makes the short link too when the page has none yet.
  const makeQr = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const made = await createQrCode(token, { qr_code: link ? { lookup_code: link } : { original_url: setup.page.url } });
      const code: string | undefined = made?.qr_code?.link?.lookup_code ?? link ?? undefined;
      if (!code) throw new Error("Your QR code was made. Find it in Links.");
      navigate(qrPath(code));
    } catch (err) {
      setError((err as Error).message.replace(/^(Error:\s*)+/, "") || "Couldn't make the QR code. Try again.");
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {setup.page.url && <CopyButton text={setup.page.url} label="Copy link" variant={brand ? "brand" : "soft"} />}
        {qr && link ? (
          <BtnLink to={qrPath(link)} size="sm" variant="soft">
            <QrCode className="size-3.5" aria-hidden="true" /> Your QR code
          </BtnLink>
        ) : (
          setup.page.url && (
            <Btn size="sm" variant="soft" onClick={() => void makeQr()} loading={busy}>
              {!busy && <QrCode className="size-3.5" aria-hidden="true" />} Make a QR code
            </Btn>
          )
        )}
      </div>
      {error && (
        <p role="alert" className="text-[12.5px] text-coral-d dark:text-coral sm:text-right">
          {error}
        </p>
      )}
    </>
  );
}
