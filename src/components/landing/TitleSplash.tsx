// The landing page's title screen: thin.ly's game-title logo over an '80s
// night (a banded sun rising, a neon grid rolling in), for a moment on the
// first visit of a browser session. Any key, click, tap or scroll ends it,
// and it leaves on its own after a few seconds.
//
// Decoration only: hidden from screen readers, and never shown to anyone who
// asks for less motion or who arrives at a section of the page (#how). The
// page is already rendered underneath, so nothing waits for it.

import gameTitle from "@/assets/brand/thinly-game-title.svg";
import { useEffect, useId, useState } from "react";
import "./titleSplash.css";

const SEEN_KEY = "thinly:title-splash";
const STAY_MS = 3200;
const LEAVE_MS = 450;

function shouldShow(): boolean {
  if (typeof window === "undefined" || window.location.hash) return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  try {
    return window.sessionStorage.getItem(SEEN_KEY) !== "1";
  } catch {
    // No storage (a private window, say): better never than on every visit.
    return false;
  }
}

function markSeen() {
  try {
    window.sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Nothing to remember it in; shouldShow() already said no in that case.
  }
}

// The sun's bands: gaps that widen toward the horizon, in the lower half.
const BANDS = [
  { y: 0, h: 112 },
  { y: 116, h: 14 },
  { y: 134, h: 12 },
  { y: 152, h: 10 },
  { y: 169, h: 9 },
  { y: 186, h: 14 },
];

export default function TitleSplash() {
  const [phase, setPhase] = useState<"on" | "leaving" | "off">(() => (shouldShow() ? "on" : "off"));
  const id = `tsplash-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  useEffect(() => {
    if (phase !== "on") return;
    markSeen();
    const leave = () => setPhase("leaving");
    const timer = window.setTimeout(leave, STAY_MS);
    window.addEventListener("keydown", leave);
    window.addEventListener("wheel", leave, { passive: true });
    window.addEventListener("touchmove", leave, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", leave);
      window.removeEventListener("wheel", leave);
      window.removeEventListener("touchmove", leave);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== "leaving") return;
    const timer = window.setTimeout(() => setPhase("off"), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (phase === "off") return null;
  return (
    // A tap ends it. It stays in place while it fades, so that tap never
    // lands on whatever is underneath.
    <div
      className={phase === "leaving" ? "tsplash tsplash--leaving" : "tsplash"}
      aria-hidden="true"
      onPointerDown={() => setPhase("leaving")}
    >
      <div className="tsplash-sky">
        <div className="tsplash-stars" />
        <div className="tsplash-glow" />
        <svg className="tsplash-sun" viewBox="0 0 200 200" focusable="false">
          <defs>
            <linearGradient id={`${id}-sun`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe05a" />
              <stop offset="0.55" stopColor="#ff7a3d" />
              <stop offset="1" stopColor="#ff2e88" />
            </linearGradient>
            <clipPath id={`${id}-bands`}>
              {BANDS.map((band) => (
                <rect key={band.y} x="0" y={band.y} width="200" height={band.h} />
              ))}
            </clipPath>
          </defs>
          <circle cx="100" cy="100" r="100" fill={`url(#${id}-sun)`} clipPath={`url(#${id}-bands)`} />
        </svg>
      </div>
      <div className="tsplash-floor">
        <div className="tsplash-grid" />
      </div>
      <img className="tsplash-logo" src={gameTitle} alt="" draggable={false} />
      <p className="tsplash-prompt">
        <span className="tsplash-prompt-key">Press any key</span>
        <span className="tsplash-prompt-tap">Tap to start</span>
      </p>
    </div>
  );
}
