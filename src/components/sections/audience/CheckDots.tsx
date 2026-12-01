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
  [...row].flatMap((ch, i) => (ch === "#" ? [{ cx: i * 3 + 1.5, cy: j * 3 + 1.5 }] : [])),
);

/** Dot-matrix check for the "Who can apply" lists (7 × 7 cells, no unlit board, no entry animation). */
export function CheckDots({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 21 21" className={className} aria-hidden="true">
      <g fill="#8DB1EE">
        {DOTS.map((p, k) => (
          <circle key={k} cx={p.cx} cy={p.cy} r={1.2} />
        ))}
      </g>
    </svg>
  );
}
