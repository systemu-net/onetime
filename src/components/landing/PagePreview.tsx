// A sample thin.ly page, drawn: a bakery with its photo, bio, follow button,
// tip jar and posts, a "new supporter" note and a QR card beside it. Shown on
// the home page's hero and beside the sign-up form. Each part appears only
// when the server has it on (switches.ts).

import { cx } from "@/components/copilot/classes";
import IdentityBadge from "@/components/profile/IdentityBadge";
import { HandCoins, MessageCircle } from "lucide-react";
import type { Switches } from "./switches";

const TILE_TONES = ["bg-peach", "bg-sky", "bg-mint", "bg-sun", "bg-lilac", "bg-coral-2"];

export default function PagePreview({ on }: { on: Switches }) {
  return (
    <figure className="relative mx-auto w-full max-w-[330px] pb-6 lg:justify-self-center">
      <div aria-hidden="true" className="rounded-[40px] bg-ink p-2.5 shadow-bento-lift">
        <div className="overflow-hidden rounded-[32px] bg-canvas-2 text-ink dark:bg-zinc-900 dark:text-zinc-100">
          <div className="h-20 bg-gradient-to-br from-peach via-coral-2 to-lilac" />
          <div className="px-5 pb-5">
            <div className="-mt-9 flex h-[72px] w-[72px] items-center justify-center rounded-full border-4 border-canvas-2 bg-mint font-display text-[28px] font-bold text-ink dark:border-zinc-900">
              M
            </div>
            <div className="mt-2 flex items-center gap-1.5">
              <span className="font-display text-[19px] font-bold tracking-[-0.02em]">Mira's Bakery</span>
              <IdentityBadge verified />
            </div>
            <div className="font-mono text-[11px] text-ink-3 dark:text-zinc-400">@mirasbakery · 1,284 followers</div>
            <p className="mt-2 text-[12.5px] leading-snug text-ink-2 dark:text-zinc-300">
              Sourdough at dawn, pastry classes on Sundays.
            </p>
            <div className="mt-3 flex gap-2">
              <span className="flex-1 rounded-full border border-ink/15 py-1.5 text-center text-[12px] font-semibold dark:border-white/20">
                Follow
              </span>
              {on.support && (
                <span className="flex-1 rounded-full bg-gradient-to-br from-violetBrand to-violetBrand-2 py-1.5 text-center text-[12px] font-semibold text-white">
                  ☕ Support
                </span>
              )}
            </div>
            {on.support && (
              <div className="mt-3 rounded-2xl bg-peach-2 p-3 text-ink">
                <div className="text-[12px] font-semibold">Buy Mira a coffee</div>
                <div className="mt-2 flex gap-1.5">
                  {["☕ 1", "☕ 3", "☕ 5"].map((label, index) => (
                    <span
                      key={label}
                      className={cx(
                        "flex-1 rounded-full py-1 text-center text-[11.5px] font-semibold",
                        index === 1 ? "bg-ink text-white" : "bg-white/80",
                      )}
                    >
                      {label}
                    </span>
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-between text-[10.5px] text-ink-2">
                  <span>Goal: a new oven</span>
                  <span className="font-semibold">68%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/70">
                  <div className="h-full w-[68%] rounded-full bg-mint-d" />
                </div>
              </div>
            )}
            {on.posts ? (
              <div className="mt-3 grid grid-cols-3 gap-1">
                {TILE_TONES.map((tone) => (
                  <div key={tone} className={cx("aspect-square rounded-lg", tone)} />
                ))}
              </div>
            ) : (
              <div className="mt-3 space-y-1.5">
                {["Class schedule", "Order for pickup", "Find us"].map((label) => (
                  <div key={label} className="rounded-full bg-ink/[0.06] py-2 text-center text-[12px] font-semibold dark:bg-white/10">
                    {label}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {on.support && (
        <div
          aria-hidden="true"
          className="absolute -right-2 top-3 w-[200px] rounded-2xl bg-canvas-2 p-3 text-ink shadow-bento sm:-right-12 dark:bg-zinc-800 dark:text-zinc-100"
        >
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-mint-d dark:text-mint">
            <HandCoins className="h-3.5 w-3.5" /> New supporter
          </div>
          <div className="mt-1 text-[12.5px] font-semibold">Anna bought 3 coffees · $15</div>
          <div className="mt-0.5 flex items-start gap-1 text-[11.5px] text-ink-3 dark:text-zinc-400">
            <MessageCircle className="mt-0.5 h-3 w-3 shrink-0" /> “For the cardamom buns!”
          </div>
        </div>
      )}

      <div
        aria-hidden="true"
        className="absolute -left-3 bottom-0 flex items-center gap-2.5 rounded-2xl bg-ink p-2.5 pr-4 text-white shadow-bento sm:-left-12"
      >
        <SampleQr />
        <div>
          <div className="text-[12px] font-semibold">{on.support ? "Scan to support" : "Scan to visit"}</div>
          <div className="font-mono text-[10.5px] text-white/60">142 scans this week</div>
        </div>
      </div>

      <figcaption className="sr-only">
        A sample thin.ly page for a bakery: its photo, bio and follow button
        {on.support ? ", a tip jar with a goal" : ""}
        {on.posts ? " and its posts." : " and its links."}
      </figcaption>
    </figure>
  );
}

/** A drawn QR-like mark: three finder squares and a fixed scatter. Not scannable. */
function SampleQr() {
  const cells = "1011010110100110101101001101011010010110101100101".split("");
  return (
    <svg viewBox="0 0 21 21" className="h-11 w-11 rounded-md bg-white p-1" aria-hidden="true">
      {[
        [0, 0],
        [14, 0],
        [0, 14],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width="7" height="7" fill="#14111f" />
          <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
          <rect x={x + 2} y={y + 2} width="3" height="3" fill="#14111f" />
        </g>
      ))}
      {cells.map((cell, index) =>
        cell === "1" ? (
          <rect key={index} x={8 + (index % 7) * 1.85} y={8 + Math.floor(index / 7) * 1.85} width="1.6" height="1.6" fill="#14111f" />
        ) : null,
      )}
    </svg>
  );
}
