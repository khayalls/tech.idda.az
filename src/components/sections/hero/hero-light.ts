import type { DotFx } from "@/components/dots/DotCanvas";

/**
 * Hero "light" shading: the towers are lit from the cyan glow at the top right, a few windows
 * blink, and the ground gains depth with a soft curved edge on the left.
 * Layer 0 = hill, layer 1 = towers (Flame → Maiden). Coordinates are the 1440×900 hero frame.
 */
const HILL = 0;
const TOWERS = 1;

/** Horizon: where the towers stand on the hill. */
const HORIZON = 810;
/** Light source: the cyan glow, top right. */
const LX = 1320;
const LY = 140;

/** --color-cyan-400 */
const CYAN_400 = "#66ADC9";

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Top edge of the ground on the left, as a soft S-curve instead of the exported straight steps:
 * flat on the left, rising between x = 350 and 1000 and settling flat under the first tower.
 * It always stays on or below the exported edge, so it only trims dots, never needs new ones.
 */
const groundEdge = (x: number) => 873 - 66 * ss(350, 1000, x);

/** About 3% of the tower dots are windows that switch on and off; nothing else depends on time. */
const isWindow = (i: number) => hash(i * 5 + 2) < 0.03;

export function createHeroLightFx(): DotFx {
  // Scroll drift of the hill, so the curved edge follows the art.
  let drift = 0;
  return {
    animated: true,
    tint: CYAN_400,
    // Only the windows change over time: the rest is cached and redrawn only when the art moves.
    live: (layer, i) => layer === TOWERS && isWindow(i),
    frame: (_t, layers) => {
      drift = layers[HILL]?.oy ?? 0;
    },
    dot: (layer, i, x, y, t, out) => {
      if (layer === TOWERS) {
        const lit = clamp01(1 - Math.hypot(x - LX, (y - LY) * 0.8) / 760);
        // Lit side brighter and white, shadow side recedes into blue.
        out.a = 0.35 + 0.9 * lit;
        out.s = 0.85 + 0.3 * lit;
        out.tint = (1 - lit) * 0.85;
        // A few windows switch on and off.
        if (isWindow(i)) {
          const w = 0.5 + 0.5 * Math.sin(t * (0.6 + hash(i) * 1.4) + hash(i * 9) * 40);
          const on = w ** 6;
          out.a += 1.4 * on;
          out.s += 0.6 * on;
          out.tint *= 1 - on;
        }
      } else if (layer === HILL) {
        // Curved ground edge: drop dots above it, soften the first rows below it.
        const below = y - drift - groundEdge(x);
        if (below < -3) {
          out.a = 0;
          return;
        }
        const edge = 0.2 + 0.8 * ss(-3, 20, below);
        // Measured on the art itself (drift removed): the ground's look never changes as it moves,
        // which lets DotCanvas draw it once and only slide the bitmap (HeroArt: rigid hill).
        const depth = clamp01((y - drift - HORIZON + 6) / 95);
        const lit = clamp01(1 - Math.abs(x - LX) / 900);
        out.a = (0.3 + 0.7 * depth + 0.25 * lit) * edge;
        out.s = (0.6 + 0.5 * depth) * (0.7 + 0.3 * edge);
        out.tint = (1 - depth) * 0.8;
      }
    },
  };
}
