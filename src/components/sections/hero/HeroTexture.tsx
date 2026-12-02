"use client";

import { useEffect, useRef } from "react";

/**
 * Hero atmosphere exploration (?texture=haze|rays|grid|caustics|bokeh). Soft layers that live
 * *behind* the dot art (between the background and the towers), so the Flame Towers, the ground
 * and the headline always stay crisp; only the sky and the air around them change.
 * Decorative; motion stops with prefers-reduced-motion.
 */
export const TEXTURES = ["none", "haze", "rays", "grid", "caustics", "bokeh"] as const;
export type Texture = (typeof TEXTURES)[number];
export const TEXTURE_LABELS: Record<Texture, string> = {
  none: "0 · Yox",
  haze: "1 · Sis",
  rays: "2 · Şüalar",
  grid: "3 · Nöqtə toru",
  caustics: "4 · Xəzər işığı",
  bokeh: "5 · Bokeh",
};

export function readTexture(): { texture: Texture; asked: boolean } {
  const v = new URLSearchParams(window.location.search).get("texture");
  const ok = (TEXTURES as readonly string[]).includes(v ?? "");
  return { texture: ok ? (v as Texture) : "none", asked: v !== null };
}

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ─── 1 · Sis: low mist drifting along the ground, behind the towers' feet ───
function Haze() {
  const banks = [
    { left: "-15%", bottom: "4%", w: "70%", h: "30%", o: 0.38, dur: 48, delay: 0 },
    { left: "30%", bottom: "10%", w: "75%", h: "24%", o: 0.34, dur: 62, delay: -20 },
    { left: "58%", bottom: "0%", w: "60%", h: "34%", o: 0.4, dur: 54, delay: -35 },
    { left: "40%", bottom: "26%", w: "55%", h: "16%", o: 0.18, dur: 70, delay: -10 },
  ];
  return (
    <div className="absolute inset-0 overflow-hidden mix-blend-screen">
      {banks.map((b, i) => (
        <div
          key={i}
          className="absolute animate-[hero-haze_var(--d)_ease-in-out_infinite_alternate] rounded-[50%] blur-[60px] motion-reduce:animate-none"
          style={
            {
              left: b.left,
              bottom: b.bottom,
              width: b.w,
              height: b.h,
              opacity: b.o,
              background: "radial-gradient(closest-side, #CCDFFF, rgb(204 223 255 / 0))",
              "--d": `${b.dur}s`,
              animationDelay: `${b.delay}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

// ─── 2 · Şüalar: faint light shafts falling from the cyan glow, slowly swaying ───
function Rays() {
  const fade = "radial-gradient(85% 95% at 88% 0%, #000 20%, transparent 75%)";
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ maskImage: fade, WebkitMaskImage: fade }}>
      <div
        className="absolute -top-1/2 -right-1/4 size-[200%] origin-[75%_25%] animate-[hero-rays_26s_ease-in-out_infinite_alternate] opacity-[0.16] blur-[14px] mix-blend-screen motion-reduce:animate-none"
        style={{
          background:
            "repeating-conic-gradient(from 200deg at 75% 25%, rgb(255 255 255 / 0) 0deg, rgb(255 255 255 / 0.9) 2deg, rgb(255 255 255 / 0) 5deg, rgb(255 255 255 / 0) 9deg, rgb(181 233 255 / 0.6) 10.5deg, rgb(255 255 255 / 0) 13deg)",
        }}
      />
    </div>
  );
}

// ─── 3 · Nöqtə toru: the brand's dot grid, barely there, lit where the glow falls ───
function Grid() {
  const light = "radial-gradient(70% 75% at 78% 25%, #000 0%, rgb(0 0 0 / 0.5) 50%, rgb(0 0 0 / 0.12) 85%)";
  return (
    <div className="absolute inset-0">
      <div
        className="absolute inset-0 animate-[hero-grid-light_30s_ease-in-out_infinite_alternate] motion-reduce:animate-none"
        style={{
          backgroundImage: "radial-gradient(circle, rgb(255 255 255 / 0.55) 0 1px, transparent 1.5px)",
          backgroundSize: "18px 18px",
          maskImage: light,
          WebkitMaskImage: light,
          maskSize: "140% 140%",
          WebkitMaskSize: "140% 140%",
        }}
      />
    </div>
  );
}

// ─── 4 · Xəzər işığı: soft water caustics, like light bouncing off the sea onto the sky ───
function Caustics() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    // Tiny buffer, scaled up by CSS: the blur of the upscale is part of the softness.
    const W = 160, H = 100;
    canvas.width = W;
    canvas.height = H;
    const img = ctx.createImageData(W, H);
    const hash = (x: number, y: number) => {
      const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    const noise = (x: number, y: number) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
    let raf = 0, last = 0;
    const draw = (t: number) => {
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          // Two warped ridged-noise fields multiplied: a caustic net.
          const wx = x * 0.06 + noise(x * 0.03 + t * 0.07, y * 0.03) * 1.6;
          const wy = y * 0.06 + noise(x * 0.03, y * 0.03 - t * 0.05) * 1.6;
          const r1 = 1 - Math.abs(noise(wx + t * 0.12, wy) * 2 - 1);
          const r2 = 1 - Math.abs(noise(wx * 1.3 - t * 0.09, wy * 1.3 + 7) * 2 - 1);
          const v = Math.pow(r1 * r2, 5);
          const k = (y * W + x) * 4;
          img.data[k] = 210;
          img.data[k + 1] = 240;
          img.data[k + 2] = 255;
          img.data[k + 3] = Math.min(255, v * 255);
        }
      ctx.putImageData(img, 0, 0);
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 50) return;
      last = now;
      draw(now / 1000);
    };
    draw(0);
    if (!reduced()) raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const fade = "linear-gradient(to bottom, transparent 5%, #000 40%, #000 70%, transparent 95%)";
  return (
    <canvas
      ref={ref}
      className="absolute inset-0 size-full opacity-[0.18] blur-[5px] mix-blend-screen"
      style={{ maskImage: fade, WebkitMaskImage: fade }}
    />
  );
}

// ─── 5 · Bokeh: out-of-focus city lights floating slowly in the air behind the towers ───
function Bokeh() {
  const lights = Array.from({ length: 22 }, (_, i) => {
    const r = (n: number) => {
      const s = Math.sin((i + 1) * 12.9898 * n + 78.233) * 43758.5453;
      return s - Math.floor(s);
    };
    // Weighted toward the right half, where the towers and the glow are.
    const x = 25 + r(1) * 80;
    const y = 10 + r(2) * 75;
    const size = 40 + r(3) ** 2 * 150;
    return {
      x, y, size,
      o: 0.05 + r(4) * 0.1,
      blur: 2 + r(5) * 6,
      cyan: r(6) < 0.45,
      dur: 30 + r(7) * 40,
      delay: -r(8) * 40,
    };
  });
  return (
    <div className="absolute inset-0 overflow-hidden mix-blend-screen">
      {lights.map((l, i) => (
        <span
          key={i}
          className="absolute animate-[hero-bokeh_var(--d)_ease-in-out_infinite_alternate] rounded-full motion-reduce:animate-none"
          style={
            {
              left: `${l.x}%`,
              top: `${l.y}%`,
              width: l.size,
              height: l.size,
              opacity: l.o,
              filter: `blur(${l.blur}px)`,
              // Bokeh discs: a slightly brighter rim, as with a real lens.
              background: `radial-gradient(closest-side, ${l.cyan ? "rgb(181 233 255 / 0.7)" : "rgb(255 255 255 / 0.6)"} 70%, ${l.cyan ? "rgb(181 233 255 / 1)" : "rgb(255 255 255 / 0.95)"} 92%, transparent)`,
              "--d": `${l.dur}s`,
              animationDelay: `${l.delay}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function HeroTexture({ texture, className = "" }: { texture: Texture; className?: string }) {
  if (texture === "none") return null;
  return (
    <div aria-hidden="true" className={`pointer-events-none ${className}`}>
      {texture === "haze" && <Haze />}
      {texture === "rays" && <Rays />}
      {texture === "grid" && <Grid />}
      {texture === "caustics" && <Caustics />}
      {texture === "bokeh" && <Bokeh />}
    </div>
  );
}

/** Floating picker for comparing textures (only while the URL has ?texture=). */
export function HeroTextureSwitch({ value }: { value: Texture }) {
  return (
    <nav
      aria-label="Hero texture"
      className="absolute top-24 left-1/2 z-30 flex -translate-x-1/2 gap-1 rounded-full bg-neutral-950/40 p-1 text-sm backdrop-blur-md max-md:top-auto max-md:bottom-4 max-md:max-w-[calc(100%-32px)] max-md:overflow-x-auto"
    >
      {TEXTURES.map((v) => (
        <a
          key={v}
          href={`?texture=${v}`}
          className={`rounded-full px-3 py-1.5 whitespace-nowrap ${v === value ? "bg-white text-neutral-950" : "text-white/80 hover:text-white"}`}
        >
          {TEXTURE_LABELS[v]}
        </a>
      ))}
    </nav>
  );
}
