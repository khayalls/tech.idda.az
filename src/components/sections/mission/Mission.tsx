"use client";

import { useEffect, useRef } from "react";
import { DotGlobe, type DotGlobeControl } from "@/components/dots/DotGlobe";
import type { Dictionary } from "@/i18n/dictionaries";
import { paintGradient, watchLines, type SplitLines } from "@/lib/split-lines";
import { stableVh } from "@/lib/viewport";

const AZ = { lon: 47.7, lat: 40.25 };
const START = { lon: 18, lat: 14 }; // Europe / Africa facing, as in the Figma globe
/** Azerbaijan's apparent width on the sphere (rad) — used to size the final close-up. */
const AZ_WIDTH = 0.075;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Shortest signed angle from a to b (degrees). */
const angleTo = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;

/**
 * 02 — Mission. A light sheet that slides over the pinned hero. Pinned inside:
 *  1. the headline drifts up and dissolves line by line,
 *  2. the dot globe rises, turns and zooms towards Azerbaijan,
 *  3. the rest of the map softens while Azerbaijan turns brand blue and grows slightly,
 *  4. a halftone wipe dissolves the map upwards into the page, so the next section follows on
 *     an empty sheet instead of the globe being cut off.
 */
export function Mission({ t }: { t: Dictionary["mission"] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const dateRef = useRef<HTMLParagraphElement>(null);
  const globeRef = useRef<DotGlobeControl | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const title = titleRef.current;
    if (!section || !title) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lines: SplitLines | null = null;
    let raf = 0;
    let visible = false;
    let spin = 0;
    let lastT = performance.now();

    const frame = (now: number) => {
      raf = 0;
      const rect = section.getBoundingClientRect();
      const vh = stableVh();
      const qAll = clamp01(-rect.top / Math.max(1, rect.height - vh));
      // Story runs over the first ~78% of the pin; the rest is the exit.
      const q = clamp01(qAll / 0.78);
      const exit = ss(0.8, 1, qAll);

      // Idle spin while the globe is small; it hands over to scroll-driven rotation.
      const dt = Math.min(64, now - lastT);
      lastT = now;
      const idle = 1 - ss(0, 0.25, q);
      if (!reduce) spin += (dt / 1000) * 5 * idle;

      // Rounded top corners flatten as the sheet lands.
      const radiusPx = Math.round(32 * clamp01(rect.top / (vh * 0.25)));
      if (stageRef.current) {
        stageRef.current.style.borderRadius = `${radiusPx}px ${radiusPx}px 0 0`;
        // The shadow only matters while the sheet slides over the hero; once landed it would leave
        // a faint line at the stage's bottom edge as the next section takes over.
        stageRef.current.style.boxShadow = rect.top > 0 ? "" : "none";
      }

      // Headline: drifts up and dissolves line by line (opacity + blur), before the globe arrives.
      title.style.transform = `translate3d(0, ${-ss(0, 0.3, q) * vh * 0.18}px, 0)`;
      if (lines) {
        lines.moves.forEach((m, i) => {
          const k = ss(0.03 + i * 0.045, 0.2 + i * 0.045, q);
          m.style.opacity = k ? String(1 - k) : "";
          m.style.filter = k ? `blur(${(k * 8).toFixed(2)}px)` : "";
        });
        // The start date leaves with the headline, just after its last line.
        const date = dateRef.current;
        if (date) {
          const n = lines.moves.length;
          const k = ss(0.03 + n * 0.045, 0.2 + n * 0.045, q);
          date.style.transform = `translate3d(0, ${-ss(0, 0.3, q) * vh * 0.18}px, 0)`;
          date.style.opacity = k ? String(1 - k) : "";
          date.style.filter = k ? `blur(${(k * 8).toFixed(2)}px)` : "";
        }
      }

      const g = globeRef.current;
      if (g) {
        const { w, h } = g.size();
        const mobile = w < 768;
        const turn = ss(0.1, 0.55, q);
        const zoom = ss(0.18, 0.86, q);
        const startLon = START.lon + spin;
        const cy0 = h * (mobile ? 0.74 : 0.76);
        // Start size leaves a clear gap under the headline (layout box, ignoring its drift).
        const head = dateRef.current ?? title;
        const titleBottom = head.offsetTop + head.offsetHeight;
        const gap = mobile ? 32 : 56;
        const R0 = Math.max(
          120,
          Math.min(w * (mobile ? 0.46 : 0.36), h * 0.38, cy0 - titleBottom - gap),
        );
        // Close-up: Azerbaijan about a quarter of the width (half on phones), map still around it.
        const R1 = (w * (mobile ? 0.5 : 0.24)) / AZ_WIDTH;
        g.setView({
          lon: startLon + angleTo(startLon, AZ.lon) * turn,
          lat: lerp(START.lat, AZ.lat, turn),
          radius: R0 * Math.pow(R1 / R0, zoom),
          cx: w / 2,
          // Drifts up a little during the exit so the dissolve reads as continued scrolling.
          cy: lerp(cy0, h * 0.52, ss(0.12, 0.5, q)) - exit * h * 0.12,
          highlight: ss(0.5, 0.8, q),
          ink: lerp(1, 0.45, ss(0.4, 0.85, q)),
          exit,
        });
      }

      if (visible && !reduce && idle > 0.001) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const stop = watchLines(title, (s) => {
      lines = s;
      paintGradient(title, s.inners);
      if (title.dataset.reveal !== "in") title.dataset.reveal = reduce ? "in" : "out";
      kick();
    });
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible) {
          if (title.dataset.reveal !== "in")
            requestAnimationFrame(() =>
              requestAnimationFrame(() => {
                title.dataset.reveal = "in";
                if (dateRef.current) dateRef.current.dataset.on = "";
              }),
            );
          lastT = performance.now();
          kick();
        }
      },
      { rootMargin: "0px 0px -20% 0px" },
    );
    io.observe(section);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    return () => {
      stop();
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="why-azerbaijan"
      data-header="light"
      className="relative z-10 -mt-[100svh] h-[360svh] text-primary"
    >
      <div
        ref={stageRef}
        className="sticky top-0 h-svh overflow-hidden rounded-t-lg bg-page shadow-[0_-40px_60px_-20px_rgb(3_10_38/0.4)]"
      >
        <DotGlobe controlRef={globeRef} className="absolute inset-0 size-full" />
        <div className="container-page relative flex flex-col items-center pt-28 md:pt-36 xl:pt-40">
          <h2 ref={titleRef} className="text-gradient max-w-[22ch] text-center text-heading-xl will-change-transform">
            {t.title}
          </h2>
          {/* When it all starts: a quiet pill under the headline, with a live dot. */}
          <p
            ref={dateRef}
            className="mt-4 inline-flex translate-y-2 items-center gap-2 rounded-full bg-surface py-1.5 pr-3.5 pl-3 text-caption text-primary md:gap-2.5 md:py-2 md:pr-4 md:pl-3.5 md:text-label-m opacity-0 shadow-[0_1px_0_rgb(18_18_18/0.04),0_6px_20px_-8px_rgb(10_26_77/0.18)] ring-1 ring-[rgb(18_18_18/0.06)] transition-[opacity,translate] delay-300 duration-700 ease-out data-on:translate-y-0 data-on:opacity-100 md:mt-6"
          >
            <span aria-hidden="true" className="relative flex size-2">
              <span className="absolute inset-0 rounded-full bg-cyan-400 opacity-60 motion-safe:animate-ping" />
              <span className="relative size-2 rounded-full bg-blue-700" />
            </span>
            {t.effective}
          </p>
        </div>
      </div>
    </section>
  );
}
