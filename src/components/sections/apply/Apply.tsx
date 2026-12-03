import { ApplyButton } from "@/components/apply/ApplyButton";
import { LedCountdown } from "@/components/dots/LedCountdown";
import { ScrollLines } from "@/components/motion/ScrollLines";
import type { Dictionary } from "@/i18n/dictionaries";

/** Benefits start on 1 January 2027, 00:00 in Baku (UTC+4). */
const START = Date.UTC(2026, 11, 31, 20, 0, 0);

/**
 * 09 — Apply (Figma 185:28257): headline, LED countdown to the start date and one button that opens
 * the residency path finder (ApplyFlow). The form itself lives in that full-screen flow.
 */
export function Apply({ t }: { t: Dictionary["apply"] }) {
  return (
    <section id="apply" className="text-primary">
      {/* Headline, countdown and the button, centred in one screen. */}
      <div className="container-page flex py-24 md:py-32 xl:min-h-svh xl:items-center xl:py-28">
        <div className="mx-auto flex w-full max-w-[795px] flex-col items-center gap-10 xl:gap-12">
          {/* Countdown first, small, as the kicker; then the headline and what the date means. */}
          {/* Countdown as a small kicker: noticeably smaller than the headline below it. */}
          <div className="w-[210px] md:w-[300px]">
            <p className="sr-only">{t.countdownLabel}</p>
            <LedCountdown target={START} grid={false} className="block aspect-[795/105] w-full" />
          </div>
          <div className="flex flex-col items-center gap-4 md:gap-5">
            <ScrollLines as="h2" className="max-w-[14ch] text-center text-heading-xl md:text-display-l">
              {t.title}
            </ScrollLines>
            <p className="max-w-[46ch] text-center text-body-s text-secondary md:text-body-l">{t.description}</p>
          </div>
          <ApplyButton variant="ink" className="min-w-[200px]">
            {t.start}
          </ApplyButton>
        </div>
      </div>
    </section>
  );
}
