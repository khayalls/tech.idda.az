"use client";

import { useEffect, useRef, useState } from "react";

// 7 × 7 dot check mark.
const CHECK = [
  ".......",
  "......#",
  ".....#.",
  "#...#..",
  ".#.#...",
  "..#....",
  ".......",
];
const DOTS = CHECK.flatMap((row, j) =>
  [...row].flatMap((ch, i) => (ch === "#" ? [{ cx: i * 3 + 1.5, cy: j * 3 + 1.5, d: i + j }] : [])),
);

/**
 * Dot-matrix check for the "Who can apply" lists (7 × 7 cells, no unlit board behind it); the
 * check's dots light up along the stroke when the row scrolls into view (CSS .dot-reveal).
 */
export function CheckDots({ className }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <svg ref={ref} viewBox="0 0 21 21" className={className} aria-hidden="true" data-active={on || undefined}>
      <g className="dot-reveal" fill="#8DB1EE">
        {DOTS.map((p, k) => (
          <circle key={k} cx={p.cx} cy={p.cy} r={1.2} style={{ ["--d" as string]: p.d }} />
        ))}
      </g>
    </svg>
  );
}
