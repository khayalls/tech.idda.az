"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Hero texture exploration (?texture=grain|halftone|glass|led|sheen). One overlay layer that sits
 * above the background, stars and dot art but below the headline, so the type stays crisp.
 * Decorative; motion stops with prefers-reduced-motion.
 */
export const TEXTURES = ["none", "grain", "halftone", "glass", "led", "sheen"] as const;
export type Texture = (typeof TEXTURES)[number];
export const TEXTURE_LABELS: Record<Texture, string> = {
  none: "0 · Yox",
  grain: "1 · Dənə",
  halftone: "2 · Halftone",
  glass: "3 · Şüşə",
  led: "4 · LED",
  sheen: "5 · Parıltı",
};

export function readTexture(): { texture: Texture; asked: boolean } {
  const v = new URLSearchParams(window.location.search).get("texture");
  const ok = (TEXTURES as readonly string[]).includes(v ?? "");
  return { texture: ok ? (v as Texture) : "none", asked: v !== null };
}

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ─── 1 · Dənə: animated film grain (a few noise tiles, stepped like a projector) ───
function Grain() {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const im = g.createImageData(256, 256);
    for (let i = 0; i < im.data.length; i += 4) {
      const v = Math.random() * 255;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
      im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const u = c.toDataURL("image/png");
    const id = requestAnimationFrame(() => setUrl(u));
    return () => cancelAnimationFrame(id);
  }, []);
  if (!url) return null;
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div
        className="absolute -inset-[50%] animate-[hero-grain_0.6s_steps(6)_infinite] opacity-[0.16] mix-blend-soft-light motion-reduce:animate-none"
        style={{ backgroundImage: `url(${url})`, backgroundSize: "256px 256px" }}
      />
      {/* Soft vignette: the grain reads as film, not as dirt on the screen. */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_60%_40%,transparent_55%,rgb(3_10_38/0.35))]" />
    </div>
  );
}

// ─── 2 · Halftone: a fine print screen whose dots swell and shrink with a slow noise field ───
function Halftone() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = reduced();
    const PITCH = 8;
    let w = 0, h = 0, raf = 0, last = 0;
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
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(0);
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const path = new Path2D();
      const rMax = PITCH * 0.42;
      for (let y = PITCH / 2, row = 0; y < h; y += PITCH, row++) {
        // Offset rows: a classic 45° screen.
        const ox = row % 2 ? PITCH / 2 : 0;
        for (let x = PITCH / 2 + ox; x < w; x += PITCH) {
          const n = noise(x * 0.004 + t * 0.05, y * 0.005 - t * 0.03) * 0.7 + noise(x * 0.011 - t * 0.04, y * 0.011) * 0.3;
          const r = rMax * Math.max(0, n * 1.6 - 0.45);
          if (r < 0.3) continue;
          path.moveTo(x + r, y);
          path.arc(x, y, r, 0, Math.PI * 2);
        }
      }
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.fill(path);
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 50) return; // ~20 fps is plenty for a slow drift
      last = now;
      draw(now / 1000);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    if (!still) raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);
  return <canvas ref={ref} className="absolute inset-0 size-full mix-blend-overlay" />;
}

// ─── 3 · Şüşə: reeded (fluted) glass — the art behind refracts into vertical ribs ───
function Glass() {
  const FLUTE = 34;
  // A glass panel over the art side; it fades in from the middle so the headline side stays clear.
  const panel = "linear-gradient(90deg, transparent 38%, #000 58%)";
  return (
    <div className="absolute inset-0" style={{ maskImage: panel, WebkitMaskImage: panel }}>
      {/* Blur that is strongest at each rib's edges and clear in its middle. */}
      <div
        className="absolute inset-0 backdrop-blur-[4px]"
        style={{
          maskImage: `repeating-linear-gradient(90deg, #000 0px, transparent ${FLUTE * 0.3}px, transparent ${FLUTE * 0.55}px, #000 ${FLUTE}px)`,
          WebkitMaskImage: `repeating-linear-gradient(90deg, #000 0px, transparent ${FLUTE * 0.3}px, transparent ${FLUTE * 0.55}px, #000 ${FLUTE}px)`,
        }}
      />
      {/* Light and shade across every rib. */}
      <div
        className="absolute inset-0 mix-blend-overlay"
        style={{
          backgroundImage: `repeating-linear-gradient(90deg, rgb(255 255 255 / 0.1) 0px, rgb(255 255 255 / 0.02) ${FLUTE * 0.35}px, rgb(3 10 38 / 0.02) ${FLUTE * 0.7}px, rgb(3 10 38 / 0.14) ${FLUTE}px)`,
        }}
      />
      {/* Thin specular line on each ridge. */}
      <div
        className="absolute inset-0 opacity-25"
        style={{
          backgroundImage: `repeating-linear-gradient(90deg, rgb(255 255 255 / 0.22) 0px, transparent 1px, transparent ${FLUTE}px)`,
        }}
      />
    </div>
  );
}

// ─── 4 · LED: the hero as a large LED wall — screen-door mesh, a rolling refresh band ───
function Led() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: "radial-gradient(circle at 50% 50%, transparent 0 1.1px, rgb(3 10 38 / 0.28) 1.7px)",
          backgroundSize: "4px 4px",
        }}
      />
      <div
        className="absolute inset-x-0 top-0 h-[30%] animate-[hero-scan_7s_linear_infinite] bg-[linear-gradient(to_bottom,transparent,rgb(255_255_255/0.06)_60%,rgb(255_255_255/0.1)_70%,transparent)] mix-blend-screen motion-reduce:hidden"
      />
      <div className="absolute inset-0 animate-[hero-flicker_4s_steps(1)_infinite] bg-white mix-blend-overlay motion-reduce:hidden" />
    </div>
  );
}

// ─── 5 · Parıltı: a holographic foil sheen that follows the pointer (and drifts when idle) ───
function Sheen() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const still = reduced();
    const p = { x: 0.7, y: 0.35, tx: 0.7, ty: 0.35, idle: 0 };
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      p.tx = e.clientX / window.innerWidth;
      p.ty = e.clientY / window.innerHeight;
      p.idle = performance.now();
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - p.idle > 2500) {
        // Idle: a slow figure-eight so the foil keeps catching the light.
        const t = now / 1000;
        p.tx = 0.6 + 0.25 * Math.sin(t * 0.21);
        p.ty = 0.4 + 0.18 * Math.sin(t * 0.42);
      }
      p.x += (p.tx - p.x) * 0.06;
      p.y += (p.ty - p.y) * 0.06;
      el.style.setProperty("--sx", `${(p.x * 100).toFixed(2)}%`);
      el.style.setProperty("--sy", `${(p.y * 100).toFixed(2)}%`);
      el.style.setProperty("--sa", `${(p.x * 160 + 100).toFixed(1)}deg`);
    };
    el.style.setProperty("--sx", "70%");
    el.style.setProperty("--sy", "35%");
    el.style.setProperty("--sa", "212deg");
    if (!still) {
      window.addEventListener("pointermove", onMove, { passive: true });
      raf = requestAnimationFrame(tick);
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);
  return (
    <div ref={ref} className="absolute inset-0">
      {/* Iridescent bands, turned by the pointer. */}
      <div
        className="absolute inset-0 opacity-[0.22] mix-blend-soft-light"
        style={{
          backgroundImage:
            "repeating-linear-gradient(var(--sa), #66ADC9 0%, #ffffff 9%, #8DB1EE 18%, #B5E9FF 27%, #3A6DC5 36%, #66ADC9 45%)",
        }}
      />
      {/* Specular hotspot under the light. */}
      <div
        className="absolute inset-0 mix-blend-overlay"
        style={{
          backgroundImage:
            "radial-gradient(38% 46% at var(--sx) var(--sy), rgb(255 255 255 / 0.32), rgb(255 255 255 / 0.08) 45%, transparent 70%)",
        }}
      />
    </div>
  );
}

export function HeroTexture({ texture, className = "" }: { texture: Texture; className?: string }) {
  if (texture === "none") return null;
  return (
    <div aria-hidden="true" className={`pointer-events-none ${className}`}>
      {texture === "grain" && <Grain />}
      {texture === "halftone" && <Halftone />}
      {texture === "glass" && <Glass />}
      {texture === "led" && <Led />}
      {texture === "sheen" && <Sheen />}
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
