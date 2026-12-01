"use client";

import { useEffect, useRef } from "react";
import { heroIntroStart, startHeroIntro, WIPE_FROM, WIPE_TO, wipeEase } from "./intro-clock";

/** One star per this many CSS px² of hero area (≈ 520 stars at 1440×900). */
const DENSITY = 2500;

type Star = {
  x: number;
  y: number;
  r: number;
  a: number;
  /** Twinkle speed (rad/s) and phase. */
  tw: number;
  ph: number;
  /** Drift speed (px/s) and the seed of its slowly turning heading. */
  v: number;
  seed: number;
  cool: boolean;
};

const rand = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

type Props = {
  className?: string;
  /** Intro: the hero art's wipe (soft edge travelling down, dots growing in), in ms. */
  wipe?: { duration: number; delay?: number };
};

/** Same edge as DotCanvas' "wipe" reveal, so the sky and the art come in as one. */
const WIPE_BAND = 0.4;
/** If the art has not started the intro by then (ms after mount), the sky starts on its own. */
const WIPE_FALLBACK = 2500;

/**
 * Night sky behind the hero: small, clean stars spread over the whole viewport. Each one
 * drifts slowly on its own wandering heading and breathes gently. Decorative (aria-hidden);
 * stops on prefers-reduced-motion and while off-screen.
 */
export function HeroStars({ className = "", wipe }: Props) {
  const wipeMs = wipe?.duration ?? 0;
  const wipeDelay = wipe?.delay ?? 0;
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let stars: Star[] = [];
    let raf = 0;
    let last = 0;
    let visible = true;
    let top = 0;
    const born = performance.now();

    const seed = () => {
      const n = Math.round((w * h) / DENSITY);
      stars = Array.from({ length: n }, (_, i) => {
        const big = rand(i * 7 + 3);
        return {
          x: rand(i * 3 + 1) * w,
          y: rand(i * 3 + 2) * h,
          // Mostly fine points, a few brighter ones.
          r: 0.45 + big ** 3 * 1.1,
          a: 0.25 + 0.6 * rand(i * 13 + 1),
          tw: 0.3 + rand(i * 17 + 5) * 0.9,
          ph: rand(i * 19 + 7) * Math.PI * 2,
          v: 2 + rand(i * 23 + 9) * 5,
          seed: rand(i * 29 + 11) * 100,
          cool: rand(i * 31 + 13) < 0.3,
        };
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      top = rect.top;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const changed = Math.abs(rect.width - w) > 1 || Math.abs(rect.height - h) > 1;
      w = rect.width;
      h = rect.height;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (changed || !stars.length) seed();
      draw(performance.now(), 0);
    };

    const draw = (now: number, dt: number) => {
      const t = now / 1000;
      ctx.clearRect(0, 0, w, h);
      // Intro wipe (skipped with reduced motion): stars below the edge are not in yet.
      let edge = Infinity;
      let band = 1;
      if (wipeMs && !reduce) {
        if (now - born > WIPE_FALLBACK) startHeroIntro(now);
        const t0 = heroIntroStart();
        const p = t0 === undefined ? 0 : Math.min(1, Math.max(0, (now - t0 - wipeDelay) / wipeMs));
        if (p < 1) {
          const vh = window.innerHeight;
          edge = vh * (WIPE_FROM + (WIPE_TO - WIPE_FROM) * wipeEase(p));
          band = 1 / (vh * WIPE_BAND);
        }
      }
      for (const s of stars) {
        if (dt) {
          // Heading turns slowly and differently for every star: a calm random walk.
          const ang = s.seed + Math.sin(t * 0.05 + s.seed) * 2.4 + Math.sin(t * 0.017 + s.seed * 1.7) * 3;
          s.x += Math.cos(ang) * s.v * dt;
          s.y += Math.sin(ang) * s.v * dt;
          if (s.x < -4) s.x += w + 8;
          else if (s.x > w + 4) s.x -= w + 8;
          if (s.y < -4) s.y += h + 8;
          else if (s.y > h + 4) s.y -= h + 8;
        }
        let grow = 1;
        if (edge !== Infinity) {
          const d = (top + s.y - edge) * band + (s.seed % 1 - 0.5) * 0.35;
          if (d >= 1) continue;
          if (d > 0) grow = 1 - d * d * (3 - 2 * d);
        }
        const k = reduce ? 1 : 0.6 + 0.4 * Math.sin(t * s.tw + s.ph);
        ctx.globalAlpha = s.a * k;
        ctx.fillStyle = s.cool ? "#cfeeff" : "#ffffff";
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * grow, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      draw(now, dt);
      if (visible) raf = requestAnimationFrame(tick);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !reduce && !raf) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    });
    if (!reduce) io.observe(canvas);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [wipeMs, wipeDelay]);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
