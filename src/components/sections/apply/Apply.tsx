import { ApplyButton } from "@/components/apply/ApplyButton";
import { TextCountdown } from "@/components/apply/TextCountdown";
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
      {/* Headline, description, then the button with the countdown under it, centred in one screen. */}
      <div className="container-page flex py-24 md:py-32 xl:min-h-svh xl:items-center xl:py-28">
        <div className="mx-auto flex w-full max-w-[795px] flex-col items-center xl:max-w-none gap-10 xl:gap-12">
          <div className="flex flex-col items-center gap-4 md:gap-5">
            <ScrollLines as="h2" className="max-w-[22ch] text-center xl:max-w-none xl:whitespace-nowrap text-heading-xl md:text-display-l">
              {t.title}
            </ScrollLines>
            <p className="max-w-[46ch] text-center text-pretty xl:max-w-[60ch] text-body-s text-secondary md:text-body-l">{t.description}</p>
          </div>
          {/* The button, with a quiet countdown right under it. */}
          <div className="flex flex-col items-center gap-4">
            <ApplyButton variant="ink" className="min-w-[200px]">
              {t.start}
            </ApplyButton>
            <p className="text-caption text-tertiary">
              <span className="sr-only">{t.countdownLabel}</span>
              <TextCountdown target={START} separator=" : " />
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
