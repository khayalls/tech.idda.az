"use client";

import { useEffect, useRef, type RefObject } from "react";
import { loadDots, type DotLayer } from "./dot-data";
import { buildMorph, type MorphPair } from "./morph";
import { stableVh } from "@/lib/viewport";

export type DotSource = {
  src: string;
  /** Solid colour for this layer. Defaults to white. */
  color?: string;
  /** Morph this layer into another dot file; progress comes from `controlRef.setMorph`. */
  morphTo?: string;
  /**
   * The layer only ever moves as a whole (`setLayerOffset`): no morph, no time-based fx, and its
   * fx look does not depend on the offset. It is then rendered once and blitted, which takes its
   * dots out of every scroll frame. Rigid layers must come before the others.
   */
  rigid?: boolean;
};

/** Extra design units rendered above/below a rigid layer's cache, room for its offset. */
const RIGID_PAD = 96;
const ALL = -1;
const NON_RIGID = -2;

export type RevealOptions = {
  /** Where the wave starts. */
  from?: "bottom" | "top" | "left" | "right";
  /** Time for the wave to cross the view box (ms). */
  sweep?: number;
  /** Fade/grow time of a single dot (ms). */
  duration?: number;
  /** Random per-dot offset (ms) so the wave feels organic. */
  jitter?: number;
  delay?: number;
  /**
   * "wave" (default): dots fade and grow in one by one along `from`.
   * "wipe": the reverse of the globe's exit — a soft halftone edge crosses the viewport and
   * dots grow from nothing as it passes (size only; `duration` is the whole wipe, `from` is
   * "top" or "bottom", jitter/sweep are unused).
   */
  mode?: "wave" | "wipe";
};

/** Width of the wipe's soft edge as a share of the viewport height (same as the globe exit). */
const WIPE_BAND = 0.4;
/** Wipe edge start / end in viewport heights (a little beyond the screen on both sides). */
const WIPE_FROM = -0.45;
const WIPE_TO = 1.1;
/** Gentle in-out easing: the edge keeps a steady pace while it crosses the art. */
const easeSine = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);

/** Per-dot multipliers an effect writes each frame. */
export type DotFxOut = { a: number; s: number; tint: number };

/** Read-only view of a drawn layer, for effects that look at the art as a whole (e.g. reflections). */
export type DotFxLayer = {
  x: Float32Array;
  y: Float32Array;
  d: Float32Array;
  a: Float32Array;
  count: number;
  ox: number;
  oy: number;
};

/**
 * Optional shading pass over the art: brightness, size and a tint per dot.
 * Kept outside the JSON `sources` key, so pass a stable object.
 */
export type DotFx = {
  /** Keep drawing every frame while visible (time-based effect). */
  animated?: boolean;
  /** Colour mixed into a layer's colour by `out.tint` (0–1). */
  tint?: string;
  /** Once per frame before any dot (t in seconds). */
  frame?: (t: number, layers: DotFxLayer[], morph: number) => void;
  /** Per dot; x/y in design units including the layer offset. `out` starts at a=1, s=1, tint=0. */
  dot: (layer: number, i: number, x: number, y: number, t: number, out: DotFxOut) => void;
  /**
   * The few dots whose look depends on time (asked once per dot after load). With it, an animated
   * fx at rest redraws only these over a cached frame of the rest, at ~30 fps.
   */
  live?: (layer: number, i: number) => boolean;
};

const TAU = Math.PI * 2;
/** Alpha is quantised to this many steps so dots can be batched (invisible at these sizes). */
const ALPHA_STEPS = 16;
/** Frame budget for the ambient (fx-only) animation: ~30 fps is plenty for slow twinkles. */
const AMBIENT_MS = 32;

const TINT_STEPS = 12;
function hexRgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function tintRamp(from: string, to: string) {
  const a = hexRgb(from);
  const b = hexRgb(to);
  return Array.from({ length: TINT_STEPS + 1 }, (_, k) => {
    const t = k / TINT_STEPS;
    return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * t)).join(" ")})`;
  });
}

export type DotCanvasControl = {
  /** 0 = source shape, 1 = `morphTo` shape. */
  setMorph: (progress: number) => void;
  /** Shift one layer (index into `sources`) in design units, e.g. for parallax inside the art. */
  setLayerOffset: (index: number, dx: number, dy: number) => void;
};

export type DotCanvasProps = {
  sources: DotSource[];
  /** Region of the design space to show: [x, y, w, h]. Defaults to the full space. */
  viewBox?: [number, number, number, number];
  /** contain: whole view box visible · cover: fill the canvas, crop overflow. */
  fit?: "contain" | "cover";
  /** Alignment of the view box inside the canvas (0 = start, 0.5 = centre, 1 = end). */
  align?: [number, number];
  reveal?: RevealOptions | false;
  /** Dots near the pointer grow and brighten. */
  interactive?: boolean;
  /**
   * Lens mode (with `interactive`), the footer wordmark's language: dots near the pointer are
   * pushed aside on springs and swell; a click sends a ripple through the art.
   */
  lens?: boolean;
  /** Lens mode: a click sends a ripple through the art. Defaults to true. */
  ripple?: boolean;
  /** Radius of pointer influence in design units. */
  pointerRadius?: number;
  /** Per-dot shading, see `DotFx`. */
  fx?: DotFx;
  /** Called with the time (performance.now) the reveal starts, once the dot data is ready. */
  onRevealStart?: (t: number) => void;
  /** Imperative handle for scroll-driven effects (no React re-render per frame). */
  controlRef?: RefObject<DotCanvasControl | null>;
  className?: string;
  /** Accessible description. Omit for decorative art (aria-hidden). */
  label?: string;
};

type Layer = {
  color: string;
  rigid?: boolean;
  ramp?: string[];
  count: number;
  space: [number, number];
  // Current geometry (rewritten every frame for morph layers).
  x: Float32Array;
  y: Float32Array;
  d: Float32Array;
  a: Float32Array;
  revealDelay: Float32Array;
  morph?: MorphPair;
  ox: number;
  oy: number;
  // Bubble springs: per-dot offset and velocity (design units).
  sx: Float32Array;
  sy: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
};

const PUSH = 16; // design units, max lens displacement
const RIPPLE_MS = 1600;

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Deterministic pseudo-random in [0, 1) per index (stable between renders).
const hash = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/** Share of the morph timeline used to stagger dots; the rest is each dot's own travel. */
const MORPH_STAGGER = 0.45;

function applyMorph(l: Layer, p: number) {
  const m = l.morph!;
  const span = 1 - MORPH_STAGGER;
  for (let i = 0; i < m.count; i++) {
    let t = (p - m.delay[i] * MORPH_STAGGER) / span;
    t = t <= 0 ? 0 : t >= 1 ? 1 : easeInOut(t);
    const arc = Math.sin(Math.PI * t);
    l.x[i] = m.ax[i] + (m.bx[i] - m.ax[i]) * t + m.drift[i] * arc;
    l.y[i] = m.ay[i] + (m.by[i] - m.ay[i]) * t - 12 * arc;
    // Dots shrink a little mid-flight so the cloud reads as particles, not a smear.
    l.d[i] = (m.ad[i] + (m.bd[i] - m.ad[i]) * t) * (1 - 0.35 * arc);
    l.a[i] = m.aa[i] + (m.ba[i] - m.aa[i]) * t;
  }
}

export function DotCanvas({
  sources,
  viewBox,
  fit = "contain",
  align = [0.5, 0.5],
  reveal = { from: "bottom", sweep: 1400, duration: 700, jitter: 400 },
  interactive = false,
  lens = false,
  ripple = true,
  pointerRadius = 90,
  controlRef,
  onRevealStart,
  fx,
  className,
  label,
}: DotCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify(sources);
  const vbKey = viewBox?.join(",") ?? "";
  const revealKey = reveal ? JSON.stringify(reveal) : "off";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const srcs = JSON.parse(key) as DotSource[];
    const rv = revealKey === "off" ? null : (JSON.parse(revealKey) as RevealOptions);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fxStill = reduceMotion;

    let layers: Layer[] = [];
    let raf = 0;
    let disposed = false;
    let visible = true;
    let start = 0;
    let revealDone = !rv || reduceMotion;
    let revealEnd = 0;
    let morphP = 0;
    let morphDirty = true;
    // Batching scratch: one Path2D per (tint step, alpha step), reused across layers.
    const buckets: (Path2D | null)[] = new Array((TINT_STEPS + 1) * (ALPHA_STEPS + 1)).fill(null);
    const used: number[] = [];
    // Per layer: the fx's live dots (mask + index list), or undefined.
    let live: ({ mask: Uint8Array; list: Uint32Array } | undefined)[] = [];
    // Cached still frame (everything but the live dots) for animated fx at rest.
    let still: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;
    let stillDirty = true;
    let dpr = 1;
    let lastDraw = 0;
    // Rigid layers: indices and their cached bitmaps (see DotSource.rigid).
    let rigidIdx: number[] = [];
    const rigid: ({ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; dirty: boolean } | undefined)[] = [];
    const pendingOffsets: Record<number, [number, number]> = {};

    // Layout state (CSS pixels).
    let cssW = 0;
    let canvasTop = 0;
    let cssH = 0;
    let scale = 1;
    let offX = 0;
    let offY = 0;

    // Pointer in design units, smoothed.
    const pointer = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, strength: 0, target: 0 };
    const ripples: { x: number; y: number; t0: number }[] = [];
    let springsActive = false;

    const layout = () => {
      const rect = canvas.getBoundingClientRect();
      canvasTop = rect.top;
      cssW = rect.width;
      cssH = rect.height;
      // Phones: 1.5× backing store. Dots stay crisp and the per-frame upload is ~45% smaller.
      dpr = Math.min(window.devicePixelRatio || 1, cssW < 768 ? 1.5 : 2);
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (still) {
        still.canvas.width = canvas.width;
        still.canvas.height = canvas.height;
      }
      stillDirty = true;
      for (const c of rigid) if (c) c.dirty = true;
      const space = layers[0]?.space ?? [1, 1];
      const vb = vbKey ? (vbKey.split(",").map(Number) as [number, number, number, number]) : [0, 0, space[0], space[1]];
      const sx = cssW / vb[2];
      const sy = cssH / vb[3];
      scale = fit === "cover" ? Math.max(sx, sy) : Math.min(sx, sy);
      offX = (cssW - vb[2] * scale) * align[0] - vb[0] * scale;
      offY = (cssH - vb[3] * scale) * align[1] - vb[1] * scale;
    };

    const revealDelays = (l: Layer) => {
      const delays = new Float32Array(l.count);
      if (!rv) return delays;
      const { from = "bottom", sweep = 1400, jitter = 400, delay = 0 } = rv;
      const [sw, sh] = l.space;
      for (let i = 0; i < l.count; i++) {
        const t =
          from === "bottom" ? 1 - l.y[i] / sh
          : from === "top" ? l.y[i] / sh
          : from === "left" ? l.x[i] / sw
          : 1 - l.x[i] / sw;
        delays[i] = delay + t * sweep + hash(i) * jitter;
      }
      return delays;
    };

    /**
     * One pass over the dots into `g`. mode 0: every dot · 1: all but the fx's live dots (the
     * cached still frame) · 2: only the live dots (drawn over the cached frame every tick).
     * Dots are batched into one Path2D per (tint step, alpha step) and filled once per batch —
     * a fill() per dot was the main cost (12k+ dots per frame in the hero).
     */
    const pass = (g: CanvasRenderingContext2D, now: number, mode: 0 | 1 | 2, sel: number = ALL) => {
      const elapsed = now - start;
      const dur = rv?.duration ?? 700;
      const R = pointerRadius;
      const R2 = R * R;
      const ps = pointer.strength;

      for (let k = ripples.length - 1; k >= 0; k--) if (now - ripples[k].t0 > RIPPLE_MS) ripples.splice(k, 1);
      let moving = false;

      // Wipe edge in viewport px; dots below it (from "top") or above it (from "bottom") are not in yet.
      const wipe = !revealDone && rv?.mode === "wipe";
      let wipeEdge = 0;
      let wipeBand = 1;
      const wipeDown = rv?.from !== "bottom";
      if (wipe) {
        const vh = stableVh();
        const p = Math.min(1, Math.max(0, (elapsed - (rv?.delay ?? 0)) / (rv?.duration ?? 1400)));
        const e = WIPE_FROM + (WIPE_TO - WIPE_FROM) * easeSine(p);
        wipeEdge = vh * (wipeDown ? e : 1 - e);
        wipeBand = 1 / (vh * WIPE_BAND);
      }
      const tSec = fxStill ? 0 : now / 1000;
      if (fx?.frame) fx.frame(tSec, layers, morphP);
      const out: DotFxOut = { a: 1, s: 1, tint: 0 };

      for (let li = 0; li < layers.length; li++) {
        const l = layers[li];
        if (sel >= 0 ? li !== sel : sel === NON_RIGID && l.rigid) continue;
        let fill = 0;
        const ramp = l.ramp;
        const { d, a, count, revealDelay, ox, oy, sx, sy, vx, vy } = l;
        const x = l.x, y = l.y;
        const liveL = live[li];
        const idx = mode === 2 ? liveL?.list : undefined;
        if (mode === 2 && !idx) continue;
        const n = idx ? idx.length : count;
        used.length = 0;
        for (let j = 0; j < n; j++) {
          const i = idx ? idx[j] : j;
          if (mode === 1 && liveL && liveL.mask[i]) continue;
          let k = 1;
          let ka = 1;
          if (wipe) {
            const vy = canvasTop + offY + (y[i] + oy) * scale;
            const dd = (wipeDown ? vy - wipeEdge : wipeEdge - vy) * wipeBand + (hash(i * 7 + li * 131) - 0.5) * 0.35;
            if (dd >= 1) continue;
            if (dd > 0) {
              k = 1 - dd * dd * (3 - 2 * dd);
              if (k < 0.04) continue;
            }
          } else if (!revealDone) {
            const p = (elapsed - revealDelay[i]) / dur;
            if (p <= 0) continue;
            k = ka = p >= 1 ? 1 : easeOut(p);
          }
          let r = d[i] * 0.5 * k;
          let alpha = a[i] * ka;
          if (alpha < 0.01) continue;
          const hx = x[i] + ox, hy = y[i] + oy;
          if (fx) {
            out.a = 1;
            out.s = 1;
            out.tint = 0;
            fx.dot(li, i, hx, hy, tSec, out);
            alpha *= out.a;
            r *= out.s;
            if (alpha < 0.01) continue;
            if (ramp) fill = Math.round((out.tint < 0 ? 0 : out.tint > 1 ? 1 : out.tint) * TINT_STEPS);
          }
          let f = 0;
          let tx = 0, ty = 0;
          if (ps > 0.001) {
            const dx = hx - pointer.x;
            const dy = hy - pointer.y;
            const dist2 = dx * dx + dy * dy;
            if (dist2 < R2) {
              const dist = Math.sqrt(dist2);
              f = (1 - dist / R) ** 2 * ps;
              if (lens && dist > 0.001) {
                tx += (dx / dist) * PUSH * f;
                ty += (dy / dist) * PUSH * f;
              }
            }
          }
          if (lens) {
            // Ripples: a ring that pushes outward as it passes.
            for (const rp of ripples) {
              const age = now - rp.t0;
              const ex = hx - rp.x, ey = hy - rp.y;
              const dd = Math.hypot(ex, ey);
              const band = 1 - Math.abs(dd - age * 0.5) / 40;
              if (band > 0 && dd > 0.001) {
                const q = band * band * (1 - age / RIPPLE_MS);
                f = Math.max(f, q * 0.8);
                tx += (ex / dd) * 10 * q;
                ty += (ey / dd) * 10 * q;
              }
            }
            if (tx !== 0 || ty !== 0 || sx[i] !== 0 || sy[i] !== 0 || vx[i] !== 0 || vy[i] !== 0) {
              vx[i] += (tx - sx[i]) * 0.16;
              vy[i] += (ty - sy[i]) * 0.16;
              vx[i] *= 0.72;
              vy[i] *= 0.72;
              sx[i] += vx[i];
              sy[i] += vy[i];
              if (Math.abs(sx[i]) + Math.abs(sy[i]) + Math.abs(vx[i]) + Math.abs(vy[i]) < 0.02) {
                sx[i] = sy[i] = vx[i] = vy[i] = 0;
              } else moving = true;
            }
          }
          if (f > 0) {
            r *= 1 + (lens ? 0.9 : 0.55) * f;
            alpha = Math.min(1, alpha + 0.45 * f);
          }
          const pr = r * scale;
          if (pr < 0.15) continue;
          const al = Math.round((alpha > 1 ? 1 : alpha) * ALPHA_STEPS);
          if (al <= 0) continue;
          const bk = fill * (ALPHA_STEPS + 1) + al;
          let path = buckets[bk];
          if (!path) {
            path = buckets[bk] = new Path2D();
            used.push(bk);
          }
          const cx = offX + (hx + sx[i]) * scale, cy = offY + (hy + sy[i]) * scale;
          if (pr * dpr < 1.25) {
            // Under ~1 device pixel a circle and a square of the same area look the same, and a
            // rect is far cheaper to build and fill than an arc.
            const h = pr * 0.886;
            path.rect(cx - h, cy - h, h * 2, h * 2);
          } else {
            path.moveTo(cx + pr, cy);
            path.arc(cx, cy, pr, 0, TAU);
          }
        }
        for (const bk of used) {
          const t = Math.floor(bk / (ALPHA_STEPS + 1));
          g.fillStyle = ramp ? ramp[t] : l.color;
          g.globalAlpha = (bk % (ALPHA_STEPS + 1)) / ALPHA_STEPS;
          g.fill(buckets[bk]!);
          buckets[bk] = null;
        }
      }
      g.globalAlpha = 1;
      return moving;
    };

    const blitRigid = (li: number, now: number) => {
      const l = layers[li];
      const pad = RIGID_PAD * scale;
      let c = rigid[li];
      if (!c) {
        const canvasEl = document.createElement("canvas");
        const g = canvasEl.getContext("2d");
        if (!g) return;
        c = rigid[li] = { canvas: canvasEl, ctx: g, dirty: true };
      }
      if (c.dirty) {
        c.canvas.width = Math.max(1, Math.round(cssW * dpr));
        c.canvas.height = Math.max(1, Math.round((cssH + 2 * pad) * dpr));
        c.ctx.setTransform(dpr, 0, 0, dpr, 0, pad * dpr);
        // Render at offset 0; the blit below applies the live offset.
        const { ox, oy } = l;
        l.ox = l.oy = 0;
        pass(c.ctx, now, 0, li);
        l.ox = ox;
        l.oy = oy;
        c.dirty = false;
      }
      ctx.drawImage(c.canvas, l.ox * scale, l.oy * scale - pad, cssW, cssH + 2 * pad);
    };

    const draw = (now: number) => {
      // The art moved this frame (scroll morph / drift): while it keeps moving, caching a still
      // frame would only add a second pass and a blit, so draw straight and cache once it rests.
      const moved = morphDirty;
      if (morphDirty) {
        for (const l of layers) if (l.morph) applyMorph(l, morphP);
        morphDirty = false;
        stillDirty = true;
      }
      ctx.clearRect(0, 0, cssW, cssH);
      if (pointer.strength > 0.001 || springsActive || ripples.length > 0 || !revealDone) {
        // Pointer lens / ripple / intro: dots move individually everywhere — draw every dot.
        springsActive = pass(ctx, now, 0);
        stillDirty = true;
        return;
      }
      // Rigid layers: one cached bitmap each, moved by the layer offset.
      for (const li of rigidIdx) blitRigid(li, now);
      if (moved || !still || !live.some(Boolean)) {
        springsActive = pass(ctx, now, 0, NON_RIGID);
        stillDirty = true;
        return;
      }
      // At rest only the fx's live dots change: re-render the still frame when the art itself
      // changed (scroll morph / drift, resize), then just blit it and draw the live dots over it.
      if (stillDirty) {
        still.ctx.setTransform(1, 0, 0, 1, 0, 0);
        still.ctx.clearRect(0, 0, still.canvas.width, still.canvas.height);
        still.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        pass(still.ctx, now, 1, NON_RIGID);
        stillDirty = false;
      }
      ctx.drawImage(still.canvas, 0, 0, cssW, cssH);
      springsActive = pass(ctx, now, 2, NON_RIGID);
    };

    const tick = (now: number) => {
      raf = 0;
      if (disposed) return;
      if (!revealDone && now - start >= revealEnd) revealDone = true;
      pointer.x += (pointer.tx - pointer.x) * 0.18;
      pointer.y += (pointer.ty - pointer.y) * 0.18;
      pointer.strength += (pointer.target - pointer.strength) * 0.12;
      // Only the ambient fx is running (cached still frame, nothing else moving): ~30 fps.
      const ambient = revealDone && !stillDirty && !morphDirty && !springsActive && ripples.length === 0 &&
        Math.abs(pointer.target - pointer.strength) < 0.002 && pointer.strength < 0.001;
      if (ambient && now - lastDraw < AMBIENT_MS) {
        if (visible) raf = requestAnimationFrame(tick);
        return;
      }
      lastDraw = now;
      draw(now);
      const pointerSettled =
        Math.abs(pointer.target - pointer.strength) < 0.002 && Math.abs(pointer.tx - pointer.x) < 0.5;
      const busy = !pointerSettled || springsActive || ripples.length > 0 || (!!fx?.animated && !fxStill);
      if (visible && (!revealDone || busy)) raf = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (!raf && visible && !disposed && layers.length) raf = requestAnimationFrame(tick);
    };

    if (controlRef) {
      controlRef.current = {
        setMorph: (p: number) => {
          const v = Math.min(1, Math.max(0, p));
          if (Math.abs(v - morphP) < 1e-4) return;
          morphP = v;
          morphDirty = true;
          kick();
        },
        setLayerOffset: (index, dx, dy) => {
          pendingOffsets[index] = [dx, dy];
          const l = layers[index];
          if (!l || (l.ox === dx && l.oy === dy)) return;
          l.ox = dx;
          l.oy = dy;
          morphDirty = true;
          kick();
        },
      };
    }

    const ro = new ResizeObserver(() => {
      layout();
      if (layers.length) {
        draw(performance.now());
        kick();
      }
    });

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) kick();
    });

    const toDesign = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return [(e.clientX - rect.left - offX) / scale, (e.clientY - rect.top - offY) / scale] as const;
    };
    // Tracked on the window: content layered above the canvas (headlines) must not block it.
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const m = pointerRadius * scale;
      if (e.clientX < rect.left - m || e.clientX > rect.right + m || e.clientY < rect.top - m || e.clientY > rect.bottom + m) {
        if (pointer.target !== 0) onLeave();
        return;
      }
      const [dx, dy] = toDesign(e);
      if (pointer.target === 0) {
        pointer.x = dx;
        pointer.y = dy;
      }
      pointer.tx = dx;
      pointer.ty = dy;
      pointer.target = 1;
      kick();
    };
    const onLeave = () => {
      pointer.target = 0;
      kick();
    };
    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return;
      const [dx, dy] = toDesign(e);
      ripples.push({ x: dx, y: dy, t0: performance.now() });
      if (ripples.length > 4) ripples.shift();
      kick();
    };

    const files = srcs.flatMap((s) => (s.morphTo ? [s.src, s.morphTo] : [s.src]));
    Promise.all(files.map(loadDots))
      .then((loaded) => {
        if (disposed) return;
        const byIndex = new Map(files.map((f, i) => [f, loaded[i]] as const));
        layers = srcs.map((s) => {
          const base = byIndex.get(s.src) as DotLayer;
          const color = s.color ?? "#fff";
          if (!s.morphTo) {
            const c = base.count;
            const l: Layer = { color, rigid: !!s.rigid, count: c, space: base.space, x: base.x, y: base.y, d: base.d, a: base.a, revealDelay: new Float32Array(0), ox: 0, oy: 0, sx: new Float32Array(c), sy: new Float32Array(c), vx: new Float32Array(c), vy: new Float32Array(c) };
            l.revealDelay = revealDelays(l);
            return l;
          }
          const morph = buildMorph(base, byIndex.get(s.morphTo) as DotLayer);
          const n = morph.count;
          const l: Layer = {
            color, count: n, space: base.space, morph,
            x: new Float32Array(n), y: new Float32Array(n), d: new Float32Array(n), a: new Float32Array(n),
            revealDelay: new Float32Array(0),
            ox: 0,
            oy: 0,
            sx: new Float32Array(n),
            sy: new Float32Array(n),
            vx: new Float32Array(n),
            vy: new Float32Array(n),
          };
          applyMorph(l, morphP);
          l.revealDelay = revealDelays(l);
          return l;
        });
        if (fx?.tint) for (const l of layers) l.ramp = tintRamp(l.color, fx.tint);
        rigidIdx = layers.flatMap((l, i) => (l.rigid ? [i] : []));
        if (fx?.animated && fx.live && !fxStill) {
          const isLive = fx.live;
          live = layers.map((l, li) => {
            const mask = new Uint8Array(l.count);
            const list: number[] = [];
            for (let i = 0; i < l.count; i++) if (isLive(li, i)) {
              mask[i] = 1;
              list.push(i);
            }
            return list.length ? { mask, list: Uint32Array.from(list) } : undefined;
          });
          const c = document.createElement("canvas");
          const g = c.getContext("2d");
          if (g) still = { canvas: c, ctx: g };
        }
        for (const [i, [dx, dy]] of Object.entries(pendingOffsets)) {
          const l = layers[Number(i)];
          if (l) {
            l.ox = dx;
            l.oy = dy;
          }
        }
        let last = 0;
        for (const l of layers) for (const v of l.revealDelay) if (v > last) last = v;
        revealEnd = rv?.mode === "wipe" ? (rv.delay ?? 0) + (rv.duration ?? 1400) : last + (rv?.duration ?? 700);
        layout();
        start = performance.now();
        onRevealStart?.(start);
        ro.observe(canvas);
        io.observe(canvas);
        if (interactive && !reduceMotion && window.matchMedia("(hover: hover)").matches) {
          // Listen on the parent so content layered above the canvas still drives the effect.
          window.addEventListener("pointermove", onMove, { passive: true });
          document.documentElement.addEventListener("pointerleave", onLeave);
        }
        if (lens && ripple && interactive && !reduceMotion) window.addEventListener("pointerdown", onDown, { passive: true });
        if (revealDone) draw(start);
        else kick();
      })
      .catch((err) => console.error(err));

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      if (controlRef) controlRef.current = null;
    };
    // Primitive keys stand in for the array/object props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, vbKey, fit, align[0], align[1], revealKey, interactive, lens, ripple, pointerRadius, controlRef, fx]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
