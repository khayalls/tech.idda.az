"use client";

import { useEffect, useMemo, useState, type RefObject } from "react";
import { preload } from "react-dom";
import { DotCanvas, type DotCanvasControl } from "@/components/dots/DotCanvas";
import { startHeroIntro } from "./intro-clock";
import { createHeroFx, type HeroVariant } from "./hero-fx";

// Regions of the 1440×900 hero design space.
// Headroom above the towers so the art can drift up without clipping; the ground continues below
// y = 906 (see hill.json) so nothing opens up underneath.
const DESKTOP_VIEW: [number, number, number, number] = [0, 220, 1440, 690]; // towers + hill, ground to the left edge
const MOBILE_VIEW: [number, number, number, number] = [660, 260, 780, 650]; // towers + right of hill

const SOURCES = [
  { src: "/dots/hill.json", color: "#ffffff" },
  // Flame Towers morph into the Maiden Tower as the hero scrolls.
  { src: "/dots/flame-towers.json", morphTo: "/dots/maiden-tower.json", color: "#ffffff" },
];

/**
 * Intro: the reverse of the globe's exit — a soft halftone edge travels down the screen and the
 * dots grow in behind it. Shared with the starfield so sky and art arrive together.
 */
export const HERO_INTRO = { mode: "wipe", from: "top", duration: 1600, delay: 0 } as const;

type Props = {
  className?: string;
  controlRef?: RefObject<DotCanvasControl | null>;
  variant?: HeroVariant;
};

/** Flame Towers ↔ Maiden Tower as halftone dots on a dotted hill. */
export function HeroArt({ className = "", controlRef, variant = "base" }: Props) {
  const [wide, setWide] = useState<boolean | null>(null);
  const fx = useMemo(() => createHeroFx(variant), [variant]);
  // Start downloading the dot data with the HTML (a <link rel=preload> in the head) instead of
  // after hydration; DotCanvas' fetch() then reuses the response.
  for (const s of SOURCES) for (const f of [s.src, s.morphTo]) if (f) preload(f, { as: "fetch", crossOrigin: "anonymous" });

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const view = wide ? DESKTOP_VIEW : MOBILE_VIEW;

  return (
    <div className={className} style={{ aspectRatio: `${view[2]} / ${view[3]}` }}>
      {wide !== null && (
        <DotCanvas
          sources={SOURCES}
          viewBox={view}
          fit="contain"
          align={[1, 1]}
          interactive
          lens
          ripple={false}
          pointerRadius={110}
          controlRef={controlRef}
          fx={fx}
          reveal={HERO_INTRO}
          onRevealStart={startHeroIntro}
          className="block size-full"
        />
      )}
    </div>
  );
}
