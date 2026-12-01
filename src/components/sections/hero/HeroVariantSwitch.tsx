"use client";

import { HERO_VARIANTS, HERO_VARIANT_LABELS, type HeroVariant } from "./hero-fx";

/** Variant from `?hero=`; "base" when absent or unknown. */
export function readHeroVariant(): HeroVariant {
  const v = new URLSearchParams(window.location.search).get("hero");
  return (HERO_VARIANTS as readonly string[]).includes(v ?? "") ? (v as HeroVariant) : "base";
}

/** Floating picker for comparing hero art variants (only rendered while one is chosen via URL). */
export function HeroVariantSwitch({ value }: { value: HeroVariant }) {
  return (
    <nav
      aria-label="Hero variant"
      className="absolute top-24 left-1/2 z-30 flex -translate-x-1/2 gap-1 rounded-full bg-white/10 p-1 text-sm backdrop-blur-md"
    >
      {HERO_VARIANTS.map((v) => (
        <a
          key={v}
          href={`?hero=${v}`}
          className={`rounded-full px-3 py-1.5 whitespace-nowrap ${v === value ? "bg-white text-neutral-950" : "text-white/80 hover:text-white"}`}
        >
          {HERO_VARIANT_LABELS[v]}
        </a>
      ))}
    </nav>
  );
}
