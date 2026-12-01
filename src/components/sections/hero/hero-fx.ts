import type { DotFx, DotFxLayer } from "@/components/dots/DotCanvas";
import type { DotLayer } from "@/components/dots/dot-data";

/**
 * Hero art variants (design exploration). Layer 0 = hill, layer 1 = towers (Flame → Maiden),
 * layer 2+ = generated extras. Coordinates are the 1440×900 hero design space.
 */
export const HERO_VARIANTS = ["base", "flame", "light", "lake", "pulse"] as const;
export type HeroVariant = (typeof HERO_VARIANTS)[number];

export const HERO_VARIANT_LABELS: Record<HeroVariant, string> = {
  base: "0 · Hazırkı",
  flame: "A · Alov",
  light: "B · İşıq",
  lake: "C · Xəzər",
  pulse: "D · Puls",
};

const HILL = 0;
const TOWERS = 1;

/** Horizon: where the towers stand on the hill. */
const HORIZON = 810;
const TOWER_TOP = 332;
const TOWER_H = HORIZON - TOWER_TOP;

const CYAN_400 = "#66ADC9";
const CYAN_200 = "#95D6F0";

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const hash2 = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** 2D value noise in [0, 1]. */
function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x: number, y: number) => noise(x, y) * 0.65 + noise(x * 2.1 + 17, y * 2.1 + 9) * 0.35;

function makeLayer(pts: number[][]): DotLayer {
  const n = pts.length;
  const l: DotLayer = {
    x: new Float32Array(n), y: new Float32Array(n), d: new Float32Array(n), a: new Float32Array(n),
    count: n, space: [1440, 900],
  };
  pts.forEach(([x, y, d, a], i) => {
    l.x[i] = x;
    l.y[i] = y;
    l.d[i] = d;
    l.a[i] = a;
  });
  return l;
}

/** True where a point would sit on the towers' silhouette band (keeps generated sky dots off them). */
const nearTowers = (x: number, y: number) => x > 740 && x < 1440 && y > TOWER_TOP - 20;

// ─── A · Alov: the towers' LED facade burns, blue-white flames rising through the dots ───
function flameFx(): DotFx {
  let fade = 1;
  return {
    animated: true,
    tint: CYAN_400,
    frame: (_t, _l, morph) => {
      fade = 1 - ss(0.1, 0.55, morph);
    },
    dot: (layer, _i, x, y, t, out) => {
      if (layer === TOWERS) {
        const h = clamp01((HORIZON - y) / TOWER_H);
        // Noise scrolls upwards; flames are tallest at the base and thin out to the tips.
        const n = fbm(x * 0.02, (y + t * 70) * 0.014);
        const flick = 0.5 + 0.5 * Math.sin(t * 2.3 + x * 0.01);
        const flame = clamp01(n * 1.5 - h * 0.75 + 0.05 + flick * 0.12);
        const f = flame * flame;
        out.a = 1 + (0.25 + 1.1 * f - 1) * fade;
        out.s = 1 + (0.6 + 0.6 * f - 1) * fade;
        out.tint = (1 - flame) * 0.9 * fade;
      } else if (layer === HILL) {
        // Glow spills onto the ground at the towers' feet.
        const depth = clamp01((y - HORIZON + 4) / 90);
        const under = x > 740 && x < 1440 ? 1 - depth : 0;
        const glow = under * (0.5 + 0.5 * noise(x * 0.03, t * 1.5)) * fade;
        out.a = 0.55 + 0.35 * depth + 0.6 * glow;
        out.tint = 0.6 * (1 - glow);
      }
    },
  };
}

// ─── B · İşıq: light from the cyan glow (top right), depth on the ground, night sky ───
function lightFx(): DotFx {
  const LX = 1320, LY = 140;
  const phase: number[] = [];
  return {
    animated: true,
    tint: CYAN_400,
    extra: () => {
      const pts: number[][] = [];
      let k = 0;
      for (let i = 0; pts.length < 320 && i < 4000; i++) {
        const x = hash(i * 3 + 1) * 1440;
        const y = 225 + Math.pow(hash(i * 3 + 2), 1.4) * 520;
        if (nearTowers(x, y)) continue;
        // Fewer stars behind the headline (left) and low near the horizon.
        const keep = 0.25 + 0.75 * ss(300, 1100, x);
        if (hash(i * 7 + 5) > keep * (1 - ss(620, 760, y))) continue;
        const big = hash(i * 11 + 3);
        pts.push([x, y, 1.2 + big * big * 2.4, 0.25 + 0.5 * hash(i * 13 + 1)]);
        phase.push(hash(k++ * 17 + 4));
      }
      return [{ layer: makeLayer(pts), behind: true }];
    },
    dot: (layer, i, x, y, t, out) => {
      if (layer === TOWERS) {
        const dist = Math.hypot(x - LX, (y - LY) * 0.8);
        const lit = clamp01(1 - dist / 760);
        // Lit side brighter and white, shadow side recedes into blue.
        out.a = 0.35 + 0.9 * lit;
        out.s = 0.85 + 0.3 * lit;
        out.tint = (1 - lit) * 0.85;
        // A few windows switch on and off.
        if (hash(i * 5 + 2) < 0.03) {
          const w = 0.5 + 0.5 * Math.sin(t * (0.6 + hash(i) * 1.4) + hash(i * 9) * 40);
          const on = w ** 6;
          out.a += 1.4 * on;
          out.s += 0.6 * on;
          out.tint *= 1 - on;
        }
      } else if (layer === HILL) {
        const depth = clamp01((y - HORIZON + 6) / 95);
        const lit = clamp01(1 - Math.abs(x - LX) / 900);
        out.a = 0.3 + 0.7 * depth + 0.25 * lit;
        out.s = 0.6 + 0.5 * depth;
        out.tint = (1 - depth) * 0.8;
      } else {
        const p = phase[i] ?? 0;
        const tw = 0.5 + 0.5 * Math.sin(t * (0.5 + p * 1.6) + p * 50);
        out.a = 0.3 + 0.9 * tw * tw;
        out.tint = 0.5 * (1 - tw);
      }
    },
  };
}

// ─── C · Xəzər: the ground turns into water and mirrors the towers in rippling dots ───
function lakeFx(): DotFx {
  const CELL = 7;
  const X0 = 700, Y0 = TOWER_TOP - 20;
  const GW = Math.ceil((1480 - X0) / CELL);
  const GH = Math.ceil((HORIZON + 10 - Y0) / CELL);
  const grid = new Float32Array(GW * GH);
  let norm = 1;
  let drift = 0;
  const K = 2.6; // mirror stretch: 1 unit below the horizon shows K units of tower
  const sample = (x: number, y: number) => {
    const gx = Math.floor((x - X0) / CELL), gy = Math.floor((y - Y0) / CELL);
    if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) return 0;
    return grid[gy * GW + gx];
  };
  return {
    animated: true,
    tint: CYAN_400,
    frame: (_t, layers: DotFxLayer[]) => {
      const l = layers[TOWERS];
      if (!l) return;
      grid.fill(0);
      drift = l.oy;
      for (let i = 0; i < l.count; i++) {
        const gx = Math.floor((l.x[i] - X0) / CELL), gy = Math.floor((l.y[i] - Y0) / CELL);
        if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) continue;
        grid[gy * GW + gx] += l.a[i] * l.d[i];
      }
      // Normalise by the typical filled cell, not the densest one.
      let sum = 0, n = 0;
      for (const v of grid) if (v > 0) (sum += v), n++;
      norm = n ? 1 / ((sum / n) * 0.9) : 1;
    },
    dot: (layer, i, x, y, t, out) => {
      if (layer !== HILL) return;
      const depth = y - drift - HORIZON;
      if (depth < -2) return;
      const wave = Math.sin(y * 0.45 - t * 1.8) * 5 + Math.sin(y * 0.13 + x * 0.01 + t * 0.9) * 4;
      const my = HORIZON - Math.max(0, depth) * K;
      const refl = clamp01(sample(x + wave, my) * norm) * (1 - 0.55 * ss(0, 110, depth));
      const swell = 0.5 + 0.5 * Math.sin(x * 0.045 + y * 0.5 - t * 2.2);
      const glint = hash(i * 3 + Math.floor(t * 3)) > 0.985 ? 1 : 0;
      out.a = 0.18 + 0.12 * swell + 1.3 * refl + 0.8 * glint;
      out.s = 0.6 + 0.6 * refl + 0.3 * glint;
      out.tint = clamp01(1 - refl * 1.4 - glint);
    },
  };
}

// ─── D · Puls: a signal ring leaves the towers every few seconds; data climbs the facades ───
function pulseFx(): DotFx {
  const OX = 1090, OY = HORIZON;
  const PERIOD = 4.2;
  let R = 0;
  let life = 0;
  const ring = (x: number, y: number) => {
    const dist = Math.hypot(x - OX, (y - OY) * 1.15);
    const band = 1 - Math.abs(dist - R) / 70;
    return band > 0 ? band * band * life : 0;
  };
  return {
    animated: true,
    tint: CYAN_200,
    extra: () => {
      const pts: number[][] = [];
      const P = 22;
      for (let y = 230; y < 800; y += P)
        for (let x = P / 2; x < 1440; x += P) {
          if (nearTowers(x, y)) continue;
          pts.push([x, y, 1.6, 0.12 + 0.1 * ss(200, 1300, x)]);
        }
      return [{ layer: makeLayer(pts), behind: true }];
    },
    frame: (t) => {
      const ph = (t % PERIOD) / PERIOD;
      R = ss(0, 1, ph) * 1250;
      life = 1 - ph;
    },
    dot: (layer, _i, x, y, t, out) => {
      let k = ring(x, y);
      if (layer === TOWERS) {
        // Some columns carry a bright packet travelling up the facade.
        const col = Math.round(x / 6.6);
        if (hash(col * 7 + 1) < 0.22) {
          const head = HORIZON - ((hash(col) + t * (0.12 + 0.18 * hash(col * 3))) % 1) * (TOWER_H + 80);
          const tail = y - head;
          if (tail > 0 && tail < 70) k = Math.max(k, (1 - tail / 70) ** 2);
        }
        out.a = 0.7 + 1.2 * k;
        out.s = 1 + 0.5 * k;
      } else if (layer === HILL) {
        out.a = 0.55 + 1.4 * k;
        out.s = 0.9 + 0.6 * k;
      } else {
        out.a = 1 + 5 * k;
        out.s = 1 + 0.8 * k;
      }
      out.tint = clamp01(k * 1.6);
    },
  };
}

export function createHeroFx(v: HeroVariant): DotFx | undefined {
  switch (v) {
    case "flame":
      return flameFx();
    case "light":
      return lightFx();
    case "lake":
      return lakeFx();
    case "pulse":
      return pulseFx();
    default:
      return undefined;
  }
}
