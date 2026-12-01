"use client";

import { useEffect, useMemo, useState, type RefObject } from "react";
import { DotCanvas, type DotCanvasControl } from "@/components/dots/DotCanvas";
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

type Props = {
  className?: string;
  controlRef?: RefObject<DotCanvasControl | null>;
  variant?: HeroVariant;
};

/** Flame Towers ↔ Maiden Tower as halftone dots on a dotted hill. */
export function HeroArt({ className = "", controlRef, variant = "base" }: Props) {
  const [wide, setWide] = useState<boolean | null>(null);
  const fx = useMemo(() => createHeroFx(variant), [variant]);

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
          reveal={{ from: "bottom", sweep: 1600, duration: 900, jitter: 500, delay: 200 }}
          className="block size-full"
        />
      )}
    </div>
  );
}
