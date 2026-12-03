"use client";

import { useEffect, useRef, useState } from "react";
import { DotIcon, type IconName } from "@/components/dots/DotIcon";
import { IconMorph, type IconMorphControl } from "@/components/dots/IconMorph";
import type { Dictionary } from "@/i18n/dictionaries";
import { stableVh } from "@/lib/viewport";

/** Experiment: a card grid on every width instead of the pinned walkthrough on md+. */
const BENTO = true;
const STEP_SVH = 65; // scroll length per benefit (long enough to read each description)

/**
 * 05 — More than tax. Pinned: scrolling walks through six benefits. On the right, a large LED
 * icon transforms from one benefit's icon to the next with the scroll (mid-way exactly when the
 * step changes), and the description below it swaps word by word (blur → focus). On the left the
 * active row only changes colour and shifts 8px. Rows are buttons that scroll to their step. At the end the sheet slides up
 * off the next section, which waits pinned underneath. Phones: a static 2-column grid instead.
 */
export function MoreTax({ t }: { t: Dictionary["moreTax"] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  // Fast mode: when steps change in quick succession (fast scrolling), the description swaps as
  // a whole instead of word by word, so it never lags behind the list or gets skipped half-shown.
  const [fast, setFast] = useState(false);
  const lastChange = useRef(0);
  const activeRef = useRef(0);
  const n = t.items.length;
  const iconRef = useRef<IconMorphControl | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    let raf = 0;
    // Phones get a static grid instead of the pinned walkthrough.
    const phone = window.matchMedia("(max-width: 767px)");
    const update = () => {
      raf = 0;
      const rect = section.getBoundingClientRect();
      const sheet = phone.matches ? gridRef.current : stageRef.current;
      const other = phone.matches ? stageRef.current : gridRef.current;
      if (other) {
        other.style.borderRadius = "";
        other.style.boxShadow = "";
      }
      // Phones: static rounded bottom (classes), no per-frame radius / shadow repaint.
      if (phone.matches || BENTO) return;
      const travel = Math.max(1, rect.height - stableVh());
      const q = Math.min(0.9999, Math.max(0, -rect.top / travel));
      const next = Math.floor(q * n);
      // Icon: whole at the middle of each step, half-way through its transform at the boundary.
      const p = q * n - 0.5;
      const k = Math.floor(p);
      const u = p - k;
      const s3 = Math.min(1, Math.max(0, (u - 0.3) / 0.4));
      iconRef.current?.setPosition(Math.min(n - 1, Math.max(0, k + s3)));
      if (next !== activeRef.current) {
        const now = performance.now();
        setFast(now - lastChange.current < 700);
        lastChange.current = now;
        activeRef.current = next;
        setActive(next);
      }
      leave(sheet, rect);
    };
    // Leaving: the sheet slides up off "Who can apply" (pinned behind it); its bottom corners
    // round off and it casts a soft shadow onto the layer it uncovers.
    const leave = (el: HTMLElement | null, rect: DOMRect) => {
      if (!el) return;
      const k = Math.min(1, Math.max(0, (stableVh() - rect.bottom) / (stableVh() * 0.25)));
      const r = Math.round(32 * k);
      el.style.borderRadius = r ? `0 0 ${r}px ${r}px` : "";
      el.style.boxShadow = k ? `0 40px 60px -20px rgb(3 10 38 / ${(0.4 * k).toFixed(3)})` : "";
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [n]);

  const go = (i: number) => {
    const section = sectionRef.current;
    if (!section) return;
    const top = section.getBoundingClientRect().top + window.scrollY;
    const travel = section.offsetHeight - stableVh();
    const y = top + ((i + 0.5) / n) * travel;
    const lenis = (window as unknown as { lenis?: { scrollTo: (y: number, o?: object) => void } }).lenis;
    if (lenis) lenis.scrollTo(y, { duration: 1 });
    else window.scrollTo({ top: y, behavior: "smooth" });
  };

  return (
    <section
      ref={sectionRef}
      data-header="light"
      className={`relative z-10 text-primary ${BENTO ? "" : "md:h-(--pin)"}`}
      style={{ ["--pin" as string]: `${100 + n * STEP_SVH}svh` }}
    >

      {/* Phones: a plain 2-column grid, three benefits per column. Subgrid rows keep icons,
          titles and descriptions on shared lines across both columns. */}
      {/* White cards on the page grey: each card spans three subgrid rows (icon, title, text),
          so both cards in a row share the same line positions and the same height. */}
      <div
        ref={gridRef}
        data-sheet="more"
        className={`min-h-svh rounded-b-[32px] bg-page shadow-[0_40px_60px_-20px_rgb(3_10_38/0.4)] ${BENTO ? "" : "md:hidden"}`}
      >
        <h2 className="sr-only">
          {t.title}
        </h2>
        {/* Bottom padding = the side margin, so the last cards sit as far from the sheet's edge
            as from the screen's sides. */}
        <ul className="container-page grid grid-cols-2 gap-3 pt-16 pb-(--page-margin) md:hidden">
          {t.items.map((item, i) => (
            <li key={item.title} className="row-span-3 grid grid-rows-subgrid gap-y-2 rounded-2xl bg-surface p-4">
              <DotIcon name={item.icon as IconName} id={`more-${i}`} className="mb-2 size-8" />
              <h3 className="text-[17px]/6 text-primary">{item.title}</h3>
              <p className="text-caption text-secondary">{item.body}</p>
            </li>
          ))}
        </ul>

        {/* md+: an even grid of white cards on the page grey (2 columns on md, 3 on xl). Each card
            spans three subgrid rows (icon, title, text), so cards in a row line up exactly. */}
        <ul className="container-page hidden gap-4 pt-28 pb-24 md:grid md:grid-cols-2 xl:grid-cols-3 xl:gap-5 xl:pt-36 xl:pb-32">
          {t.items.map((item, i) => (
            <li
              key={item.title}
              className="row-span-3 grid grid-rows-subgrid gap-y-0 rounded-3xl bg-surface p-8 xl:p-10"
            >
              <DotIcon name={item.icon as IconName} id={`bento-${i}`} className="mb-10 size-12" />
              <h3 className="text-heading-s">{item.title}</h3>
              <p className="mt-3 max-w-[40ch] text-body-m text-secondary">{item.body}</p>
            </li>
          ))}
        </ul>
      </div>

      <div ref={stageRef} className={`sticky top-0 hidden h-svh items-center bg-page ${BENTO ? "" : "md:flex"}`}>
        <div className="container-page flex flex-col gap-8 pt-16 md:flex-row md:items-center md:justify-center md:gap-6 md:pt-0 xl:gap-8">

          {/* Left: titles, right-aligned towards the visual. */}
          <ol className="flex flex-col gap-2 md:items-end md:gap-3">
            {t.items.map((item, i) => {
              const on = i === active;
              return (
                <li key={item.title}>
                  <button
                    type="button"
                    onClick={() => go(i)}
                    aria-current={on ? "step" : undefined}
                    className={`cursor-pointer text-left text-heading-s transition-[color,transform] duration-500 ease-emphasized md:text-right xl:whitespace-nowrap ${
                      on ? "translate-x-2 text-primary md:-translate-x-2" : "translate-x-0 text-muted hover:text-tertiary"
                    }`}
                  >
                    {item.title}
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Centre: the visual. Right: the description stays in place and swaps word by word. */}
          <div className="flex items-center gap-6 md:contents">
            <div className="shrink-0">
              <IconMorph
                names={t.items.map((item) => item.icon as IconName)}
                controlRef={iconRef}
                cells={40}
                grid={false}
                className="block aspect-square w-32 touch-pan-y md:w-[clamp(220px,22vw,340px)]"
              />
            </div>
            <div
              className="grid flex-1 items-center md:w-[min(30vw,420px)] md:flex-none md:self-stretch"
              aria-live="polite"
              data-fast={fast || undefined}
            >
              {t.items.map((item, i) => (
                <p
                  key={item.title}
                  data-active={i === active}
                  aria-hidden={i !== active}
                  className="word-swap col-start-1 row-start-1 self-center text-body-m text-primary md:text-body-l"
                >
                  {item.body.split(" ").map((w, k, arr) => (
                    <span key={k}>
                      <span className="swap-word" style={{ ["--i" as string]: k }}>
                        {w}
                      </span>
                      {k < arr.length - 1 ? " " : ""}
                    </span>
                  ))}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
