"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import {
  FLOW,
  OPTION_DURATION,
  nextAfter,
  remainingDepth,
  type Answers,
  type QuestionId,
  type ResultId,
} from "@/lib/residency";
import { APPLY_FLOW_EVENT } from "./ApplyButton";
import { FlowResult } from "./FlowResult";

type FlowText = Dictionary["flow"];
type Screen = { kind: "question"; id: QuestionId } | { kind: "result"; id: ResultId };

const FIRST: Screen = { kind: "question", id: "voen" };
const LETTERS = "ABCDEFGH";
/** How long the picked option flashes before the next screen comes in. */
const PICK_MS = 240;
/** Open / close fade. */
const FADE_MS = 400;

/**
 * Residency path finder (Figma 1094:99) as a full-screen, one-question-at-a-time dialog.
 * Opened by any ApplyButton (window event). Each answer moves straight on, as in the Figma flow;
 * Back steps through the history. Progress survives closing, so reopening continues where the
 * visitor left off; closing on a result starts the next visit afresh.
 *
 * Keyboard: A/B/C pick an option, Esc closes, Tab stays inside the dialog.
 */
export function ApplyFlow({ t, locale }: { t: FlowText; locale: Locale }) {
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const [screen, setScreen] = useState<Screen>(FIRST);
  const [history, setHistory] = useState<QuestionId[]>([]);
  const [answers, setAnswers] = useState<Answers>({});
  const [dir, setDir] = useState<1 | -1>(1);
  const [picked, setPicked] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const timers = useRef<number[]>([]);
  const onResult = useRef(false);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  /* ─── Open / close ─── */

  const open = useCallback(() => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    setMounted(true);
    // Next frame: start from the hidden state so the fade runs.
    requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
  }, []);

  const close = useCallback(() => {
    setShown(false);
    const finished = onResult.current;
    later(() => {
      setMounted(false);
      // Closed on a result: the next visit starts from the first question.
      if (finished) {
        setHistory([]);
        setAnswers({});
        setScreen(FIRST);
      }
      returnFocus.current?.focus({ preventScroll: true });
    }, FADE_MS);
  }, []);

  useEffect(() => {
    window.addEventListener(APPLY_FLOW_EVENT, open);
    const t = timers.current;
    return () => {
      window.removeEventListener(APPLY_FLOW_EVENT, open);
      t.forEach(clearTimeout);
    };
  }, [open]);

  // Lock the page underneath (Lenis pauses itself while <html> has overflow:hidden).
  useEffect(() => {
    if (!mounted) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, [mounted]);

  /* ─── Navigation ─── */

  const go = (next: Screen, direction: 1 | -1) => {
    setDir(direction);
    setPicked(null);
    setScreen(next);
    scrollRef.current?.scrollTo({ top: 0 });
  };

  const choose = (q: QuestionId, choice: string) => {
    if (picked) return;
    setPicked(choice);
    const nextAnswers = { ...answers, [q]: choice };
    later(() => {
      setAnswers(nextAnswers);
      setHistory((h) => [...h, q]);
      const n = nextAfter(q, choice, nextAnswers);
      go("question" in n ? { kind: "question", id: n.question } : { kind: "result", id: n.result }, 1);
    }, PICK_MS);
  };

  const back = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setAnswers((a) => {
      const rest = { ...a };
      delete rest[prev];
      return rest;
    });
    go({ kind: "question", id: prev }, -1);
  };

  useEffect(() => {
    onResult.current = screen.kind === "result";
  }, [screen]);

  // Move focus to the new screen's heading (announced by screen readers, no scroll jump).
  useEffect(() => {
    if (shown) headingRef.current?.focus({ preventScroll: true });
  }, [screen, shown]);

  /* ─── Keyboard ─── */

  useEffect(() => {
    if (!mounted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key === "Tab") {
        // Keep focus inside the dialog.
        const items = dialogRef.current?.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled]), input:not([disabled]), [tabindex='0']",
        );
        if (!items?.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
        return;
      }
      if (screen.kind !== "question" || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement)?.closest("input, textarea")) return;
      const i = LETTERS.indexOf(e.key.toUpperCase());
      const option = i >= 0 ? FLOW[screen.id][i] : undefined;
      if (option && e.key.length === 1) {
        e.preventDefault();
        choose(screen.id, option.id);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  if (!mounted) return null;

  /* ─── Render ─── */

  const answered = history.length;
  const progress =
    screen.kind === "result" ? 1 : answered / (answered + remainingDepth(screen.id, answers));
  const canBack = answered > 0;
  const branch = answers.voen === "yes" ? "has" : "none";

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t.dialogLabel}
      className={`fixed inset-0 z-[70] flex flex-col bg-page text-primary transition-[opacity,transform] duration-400 ease-emphasized ${
        shown ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
      }`}
    >
      {/* Progress along the longest path still ahead. */}
      <div className="absolute inset-x-0 top-0 h-1.5 bg-[rgb(18_18_18/0.06)]" aria-hidden="true">
        <div
          className="h-full origin-left bg-neutral-950 transition-transform duration-700 ease-emphasized"
          style={{ transform: `scaleX(${Math.max(0.04, progress)})` }}
        />
      </div>

      <div className="container-page grid h-20 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-4 xl:h-24">
        <div className="flex justify-start">
          {canBack ? (
            <button
              type="button"
              onClick={back}
              aria-label={t.back}
              className="-ml-1 flex size-12 cursor-pointer items-center justify-center rounded-full bg-surface transition-colors duration-200 hover:bg-white/60"
            >
              <svg viewBox="0 0 20 20" className="size-5" fill="none" aria-hidden="true">
                <path d="M16 10H4m0 0 5-5m-5 5 5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ) : (
            <>
              {/* Phones: emblem only, so the centred step label has room. */}
              <Logo emblemOnly className="h-10 w-auto md:hidden" />
              <Logo className="hidden h-10 w-auto md:block xl:h-12" />
            </>
          )}
        </div>
        <p className="text-label-m text-secondary" aria-live="polite">
          {screen.kind === "result"
            ? t.result.eyebrow
            : screen.id === "options"
              ? t.optionsEyebrow
              : t.question.replace("{n}", String(answered + 1))}
        </p>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={close}
            aria-label={t.close}
            className="-mr-1 flex size-12 cursor-pointer items-center justify-center rounded-full bg-surface transition-colors duration-200 hover:bg-white/60"
          >
            <svg viewBox="0 0 20 20" className="size-5" fill="none" aria-hidden="true">
              <path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      <div ref={scrollRef} data-lenis-prevent className="flex-1 overflow-y-auto overscroll-contain">
        <div
          key={screen.id}
          className={`container-page flex min-h-full flex-col ${
            dir > 0 ? "animate-step-in" : "animate-step-back"
          } ${screen.kind === "question" ? "justify-center pt-8 pb-[18vh] md:pt-12 md:pb-[22vh]" : "py-8 md:py-12"}`}
        >
          {screen.kind === "question" ? (
            <Question
              t={t}
              id={screen.id}
              first={answered === 0}
              branch={branch}
              picked={picked}
              headingRef={headingRef}
              onChoose={(c) => choose(screen.id, c)}
            />
          ) : (
            <FlowResult
              t={t}
              id={screen.id}
              answers={answers}
              locale={locale}
              headingRef={headingRef}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── One question ─── */

function Question({
  t,
  id,
  first,
  branch,
  picked,
  headingRef,
  onChoose,
}: {
  t: FlowText;
  id: QuestionId;
  first: boolean;
  branch: "has" | "none";
  picked: string | null;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onChoose: (choice: string) => void;
}) {
  const q = t.questions[id] as { title: string; hint?: string; options: Record<string, string> };
  const isOptions = id === "options";
  const tags = t.optionTags as Record<string, string>;

  return (
    <div className="mx-auto w-full max-w-[640px]">
      {first && <p className="mb-10 max-w-[44ch] text-body-m text-tertiary md:mb-12">{t.intro}</p>}
      <h2 ref={headingRef} tabIndex={-1} className="text-heading-m outline-none md:text-heading-l">
        {q.title}
      </h2>
      {q.hint && <p className="mt-3 text-body-m text-tertiary">{q.hint}</p>}

      <ul className="mt-8 flex flex-col gap-3 md:mt-10">
        {FLOW[id].map((o, i) => {
          const on = picked === o.id;
          const dim = picked !== null && !on;
          const duration = isOptions ? (t.durations as Record<string, string>)[OPTION_DURATION[branch][o.id]] : null;
          return (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => onChoose(o.id)}
                aria-keyshortcuts={LETTERS[i]}
                className={`group flex w-full cursor-pointer items-center gap-4 rounded-2xl border px-4 py-4 text-left transition-[background-color,border-color,color,opacity,transform] duration-200 ease-out active:scale-[0.99] md:px-5 md:py-5 ${
                  on
                    ? "border-neutral-950 bg-neutral-950 text-white"
                    : "border-transparent bg-surface hover:border-[rgb(18_18_18/0.16)]"
                } ${dim ? "opacity-40" : ""}`}
              >
                <span
                  aria-hidden="true"
                  className={`hidden size-7 shrink-0 items-center justify-center rounded-lg border text-micro md:flex ${
                    on ? "border-white/30 text-white" : "border-[rgb(18_18_18/0.12)] text-tertiary"
                  }`}
                >
                  {LETTERS[i]}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-body-m md:text-body-l md:leading-7">{q.options[o.id]}</span>
                  {isOptions && (
                    <span className={`flex flex-wrap gap-x-3 gap-y-1 text-caption ${on ? "text-white/70" : "text-tertiary"}`}>
                      <span>{duration}</span>
                      {tags[o.id] && <span aria-hidden="true">·</span>}
                      {tags[o.id] && (
                        <span className={o.id === "freelancer" && !on ? "text-[var(--text-error)]" : ""}>{tags[o.id]}</span>
                      )}
                    </span>
                  )}
                </span>
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  aria-hidden="true"
                  className={`size-5 shrink-0 transition-transform duration-200 ease-out group-hover:translate-x-0.5 ${
                    on ? "text-white" : "text-tertiary"
                  }`}
                >
                  <path d="M4 10h12m0 0-5-5m5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
