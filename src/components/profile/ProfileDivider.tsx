import { useEffect, useId, useRef } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";

const cycle = 6;
const samples = 24;

// Join quadratic curves at their midpoints, tapering the wave to fixed ends.
function wave(phase: number) {
  let path = "M0 22";
  let y = 22;
  for (let x = 15; x < 405; x += 30) {
    const offset = x + 30 - 210;
    const amplitude = 22 * Math.exp(-((offset / 96) ** 2));
    const next = 22 + amplitude * Math.sin(offset / 30 - phase);
    path += ` Q${x} ${y.toFixed(2)} ${x + 15} ${((y + next) / 2).toFixed(2)}`;
    y = next;
  }
  return `${path} Q405 ${y.toFixed(2)} 420 22`;
}

// Each strand follows the same seamless SVG loop, a quarter second apart.
const frames = Array.from({ length: samples }, (_, i) => wave((i * 2 * Math.PI) / samples));
const loop = [...frames, frames[0]].join(";");
const phases = [-4, -3, -2, -1, 0, 1, 2, 3, 4];

export default function ProfileDivider() {
  const id = useId();
  const ref = useRef<SVGSVGElement>(null);
  const moving = useMediaQuery("(prefers-reduced-motion: no-preference)");
  useEffect(() => {
    const svg = ref.current;
    if (!moving || !svg) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) svg.unpauseAnimations();
      else svg.pauseAnimations();
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, [moving]);

  return (
    <div className="tlp-divider" aria-hidden="true">
      <svg ref={ref} viewBox="0 0 420 44" fill="none" focusable="false">
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x2="280" spreadMethod="repeat">
            <stop stopColor="#416bff" />
            <stop offset="0.32" stopColor="currentColor" />
            <stop offset="0.63" stopColor="#a24cff" />
            <stop offset="1" stopColor="#416bff" />
            {moving && (
              <animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="280 0" dur={cycle} repeatCount="indefinite" />
            )}
          </linearGradient>
        </defs>
        <g stroke={`url(#${id})`} strokeWidth="1.15" opacity="0.9">
          {phases.map((phase, i) => {
            const start = (phase + samples) % samples;
            return (
              <path key={phase} id={`${id}-${i}`} d={frames[start]} pathLength="1">
                {moving && <animate attributeName="d" values={loop} begin={-start * cycle / samples} dur={cycle} repeatCount="indefinite" />}
              </path>
            );
          })}
        </g>
        {moving && (
          <g stroke="#c4bfff" strokeLinecap="round" strokeDasharray="0 0.22 0 0.43 0 0.35">
            <use href={`#${id}-1`} strokeWidth="3">
              <animate attributeName="stroke-dashoffset" from="0" to="-1" dur={cycle} repeatCount="indefinite" />
            </use>
            <use href={`#${id}-4`} strokeWidth="2.5" stroke="white">
              <animate attributeName="stroke-dashoffset" from="0" to="-2" begin="-1s" dur={cycle} repeatCount="indefinite" />
            </use>
            <use href={`#${id}-7`} strokeWidth="3.5">
              <animate attributeName="stroke-dashoffset" from="0" to="-1" begin="-3.4s" dur={cycle} repeatCount="indefinite" />
            </use>
          </g>
        )}
      </svg>
    </div>
  );
}
