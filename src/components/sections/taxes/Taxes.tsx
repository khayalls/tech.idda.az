import { DotWordmark } from "@/components/dots/DotWordmark";
import { ScrollLines } from "@/components/motion/ScrollLines";
import { StickyFade } from "@/components/motion/StickyFade";
import type { Dictionary } from "@/i18n/dictionaries";

/**
 * 03 — 0% for 20 years. A large flat dot-matrix "0%" (same language as the footer wordmark:
 * pointer lens, click ripple, idle glint) stays pinned; the five taxes scroll past line by line. On phones nothing pins: the figure sits on
 * top and the list follows in normal flow.
 *
 * It overlaps the end of the Mission pin (no own background, above it): while the map wipes away
 * upwards, this content is already rising in from below, so no empty sheet sits in between.
 * The anchor lands after the overlap.
 */
export function Taxes({ t }: { t: Dictionary["taxes"] }) {
  return (
    <section
      id="benefits"
      data-header="light"
      className="relative z-20 -mt-[50svh] -scroll-mt-[50svh] text-primary"
    >
      <div className="container-page section-y grid-page gap-y-16 md:gap-y-24">
        {/* Phones: one column, figure then list. md+: `contents` → two grid columns. */}
        <div className="col-span-full md:contents">
          <div className="contents md:block md:col-span-4 xl:col-span-5">
            <StickyFade className="md:sticky md:top-[max(128px,calc(50svh-200px))]">
              <h2 className="sr-only">{t.label}</h2>
              {/* Figure and caption share one width. Phones: both left-aligned; md+: both centred, so
                  "for 20 years" sits under 0%. */}
              <div className="w-[64%] max-w-[560px] md:w-full">
                <DotWordmark
                  text="0%"
                  pitch={8}
                  align={0}
                  alignMd={0.5}
                  grid={false}
                  className="block aspect-[5/3] w-full cursor-crosshair touch-pan-y"
                />
                <p aria-hidden="true" className="mt-4 text-heading-m text-primary md:mt-6 md:text-center md:text-heading-l">
                  {t.sub}
                </p>
              </div>
            </StickyFade>
          </div>

          <ul className="mt-12 flex flex-col gap-10 md:col-span-4 md:mt-0 md:gap-32 md:pt-24 md:pb-24 xl:pb-32 xl:col-span-6 xl:col-start-7 xl:gap-40">
            {t.items.map((item) => (
              <li key={item.title} className="flex flex-col gap-2 md:gap-4">
                {/* Phones: 24/32 title over 16/24 text, so a benefit reads as one compact block. */}
                <ScrollLines as="h3" className="text-[24px]/8 md:text-heading-xl">
                  {item.title}
                </ScrollLines>
                <ScrollLines className="text-body-s text-secondary md:px-[3px] md:text-heading-m">
                  {item.body}
                </ScrollLines>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
