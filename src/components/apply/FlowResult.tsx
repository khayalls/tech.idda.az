"use client";

import { useId, useState, type FormEvent, type RefObject } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { validateContact, type ContactErrors, type ContactField } from "@/lib/apply";
import {
  MYGOV_BIZNES_URL,
  OPTIONAL_STEPS,
  PATHS,
  pathSteps,
  type Answers,
  type Director,
  type PathLetter,
  type ResultId,
  type StepId,
} from "@/lib/residency";
import { buttonClasses } from "@/components/ui/Button";
import { SubmitButton, TextField } from "./fields";

type FlowText = Dictionary["flow"];
type StepText = {
  title: string;
  meta: string;
  details?: { agency?: string; documents?: string; note?: string };
  substeps?: string[];
};

/**
 * Result of the path finder: the path name, three figures (time · steps · state fee), an optional
 * callout, the steps (rows with details unfold; company paths switch steps by who the director
 * is) and the last step — mygov biznes for visitors with a VÖEN, a call-back form without one.
 * The Figma's separate "Technopark residency" panel is folded into the residency step itself.
 */
export function FlowResult({
  t,
  id,
  answers,
  locale,
  headingRef,
  onRestart,
}: {
  t: FlowText;
  id: ResultId;
  answers: Answers;
  locale: Locale;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onRestart: () => void;
}) {
  const spec = PATHS[id];
  const letter = id.split(".")[1] as PathLetter;
  const [director, setDirector] = useState<Director>("local");
  const steps = pathSteps(id, director);
  const counted = steps.filter((s) => !OPTIONAL_STEPS.has(s)).length;
  const durations = t.durations as Record<string, string>;
  const durationKey = spec.byDirector ? spec.byDirector[director].duration : spec.duration;
  const durationNote = spec.byDirector ? t.durationNotes.byDirector : (t.durationNotes as Record<string, string>)[spec.durationNote];

  return (
    <div className="mx-auto w-full max-w-[720px]">
      <p className="text-label-m text-accent">{t.result.eyebrow}</p>
      <h2 ref={headingRef} tabIndex={-1} className="mt-3 text-heading-l outline-none md:text-heading-xl">
        {(t.result.paths as Record<PathLetter, string>)[letter]}
      </h2>

      {/* Time · steps · fee. */}
      <dl className="mt-8 grid grid-cols-3 gap-4 border-y border-[rgb(18_18_18/0.1)] py-6 md:mt-10 md:py-8">
        <Figure value={durations[durationKey]} label={durationNote} />
        <Figure value={t.result.stepsCount.replace("{n}", String(counted))} label={t.result.stepsNote} />
        <Figure value={t.result.fee} label={t.result.feeNote} />
      </dl>

      {spec.note && (
        <p className="mt-6 flex gap-3 text-body-s text-secondary">
          <svg viewBox="0 0 20 20" className="mt-0.5 size-5 shrink-0 text-accent" fill="none" aria-hidden="true">
            <circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10 9v4.5M10 6.5v.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          {t.notes[spec.note]}
        </p>
      )}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 md:mt-12">
        <h3 className="text-heading-s">{t.result.stepsHeading}</h3>
        {spec.byDirector && <DirectorSwitch t={t} value={director} onChange={setDirector} />}
      </div>
      <Steps key={director} t={t} steps={steps} />

      <Finish t={t} id={id} answers={answers} locale={locale} />

      <div className="mt-8 flex justify-center">
        <button
          type="button"
          onClick={onRestart}
          className="cursor-pointer rounded-full px-4 py-2 text-label-m text-tertiary transition-colors duration-200 hover:text-primary"
        >
          {t.restart}
        </button>
      </div>
    </div>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex min-w-0 flex-col-reverse gap-1">
      <dt className="text-caption text-tertiary">{label}</dt>
      <dd className="text-body-m md:text-heading-s">{value}</dd>
    </div>
  );
}

/* ─── Director: Azerbaijani citizen / foreign national ─── */

function DirectorSwitch({ t, value, onChange }: { t: FlowText; value: Director; onChange: (d: Director) => void }) {
  const options: Director[] = ["local", "foreign"];
  return (
    <div role="radiogroup" aria-label={t.result.director} className="flex w-full items-center gap-3 md:w-auto">
      <span className="hidden text-caption text-tertiary md:inline">{t.result.director}</span>
      {/* Two equal columns, so the thumb (half the width) lines up with either option. */}
      <div className="relative grid flex-1 grid-cols-2 rounded-full border border-[rgb(18_18_18/0.12)] p-1 md:flex-none">
        {/* Sliding thumb under the active option. */}
        <span
          aria-hidden="true"
          className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-neutral-950 transition-transform duration-400 ease-emphasized"
          style={{ transform: value === "foreign" ? "translateX(100%)" : undefined }}
        />
        {options.map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={value === d}
            onClick={() => onChange(d)}
            className={`relative z-10 cursor-pointer rounded-full px-3 py-2 text-caption whitespace-nowrap transition-colors duration-300 md:min-w-[168px] md:px-4 ${
              value === d ? "text-white" : "text-secondary hover:text-primary"
            }`}
          >
            {t.result.directors[d]}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─── Steps ─── */

function Steps({ t, steps }: { t: FlowText; steps: StepId[] }) {
  const [open, setOpen] = useState<StepId | null>(null);
  const base = useId();
  const texts = t.steps as Record<StepId, StepText>;
  // Optional steps are marked "+" and don't take a number.
  const numbers = steps.reduce<number[]>((acc, s) => [...acc, (acc.at(-1) ?? 0) + (OPTIONAL_STEPS.has(s) ? 0 : 1)], []);

  return (
    <ol className="mt-4 border-b border-[rgb(18_18_18/0.1)]">
      {steps.map((s, i) => {
        const step = texts[s];
        const optional = OPTIONAL_STEPS.has(s);
        const expandable = !!(step.details || step.substeps);
        const on = open === s;
        const panelId = `${base}-${s}`;
        const head = (
          <>
            <span
              aria-hidden="true"
              className={`flex size-8 shrink-0 items-center justify-center rounded-full text-caption ${
                s === "residency" ? "bg-accent text-white" : "border border-[rgb(18_18_18/0.12)] text-secondary"
              }`}
            >
              {optional ? "+" : numbers[i]}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-body-m">
                {step.title}
                {optional && (
                  <span className="ml-2 inline-block rounded-full border border-[rgb(18_18_18/0.12)] px-2 py-0.5 align-middle text-micro text-tertiary">
                    {t.result.optional}
                  </span>
                )}
              </span>
              {step.meta && <span className="text-body-s text-tertiary">{step.meta}</span>}
            </span>
          </>
        );
        return (
          <li
            key={s}
            className="animate-step-in border-t border-[rgb(18_18_18/0.1)]"
            style={{ animationDelay: `${i * 40}ms` }}
          >
            {expandable ? (
              <>
                <button
                  type="button"
                  aria-expanded={on}
                  aria-controls={panelId}
                  onClick={() => setOpen(on ? null : s)}
                  className="group flex w-full cursor-pointer items-start gap-4 py-5 text-left"
                >
                  {head}
                  {/* Plus → minus, as in the FAQ. */}
                  <span aria-hidden="true" className="relative mt-2 size-4 shrink-0 text-accent">
                    <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-current" />
                    <span
                      className={`absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-current transition-transform duration-300 ease-emphasized ${
                        on ? "scale-y-0" : "scale-y-100"
                      }`}
                    />
                  </span>
                </button>
                <div
                  id={panelId}
                  inert={!on}
                  className={`grid transition-[grid-template-rows,opacity] duration-500 ease-emphasized ${
                    on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="pb-6 pl-12">
                      {step.details && <Details t={t} details={step.details} />}
                      {step.substeps && (
                        <ol className="flex flex-col gap-3">
                          {step.substeps.map((x, j) => (
                            <li key={x} className="flex gap-3 text-body-s text-secondary">
                              <span className="w-4 shrink-0 text-tertiary">{j + 1}.</span>
                              {x}
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex items-start gap-4 py-5 pr-8">{head}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Details({ t, details }: { t: FlowText; details: NonNullable<StepText["details"]> }) {
  const rows = (["agency", "documents", "note"] as const).filter((k) => details[k]);
  return (
    <dl className="flex flex-col gap-3">
      {rows.map((k) => (
        <div key={k} className="flex flex-col gap-0.5">
          <dt className="text-caption text-tertiary">{t.result.detailLabels[k]}</dt>
          <dd className="text-body-s text-secondary">{details[k]}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ─── Last step ─── */

type Status = "idle" | "sending" | "done";

function Finish({ t, id, answers, locale }: { t: FlowText; id: ResultId; answers: Answers; locale: Locale }) {
  const hasVoen = id.startsWith("has.");
  const f = t.finish;
  const copy = hasVoen ? f.has : f.none;
  const [values, setValues] = useState({ fullName: "", phone: "" });
  const [errors, setErrors] = useState<ContactErrors>({});
  const [tried, setTried] = useState(false);
  const [shake, setShake] = useState<Partial<Record<ContactField, number>>>({});
  const [status, setStatus] = useState<Status>("idle");
  const [formError, setFormError] = useState<string | null>(null);

  const set = (k: ContactField) => (v: string) => {
    const next = { ...values, [k]: v };
    setValues(next);
    setFormError(null);
    // Errors show after the first attempt; from then on a fixed field clears as you type.
    if (tried) setErrors(validateContact(next, !hasVoen));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (status !== "idle") return;
    setTried(true);
    const errs = validateContact(values, !hasVoen);
    setErrors(errs);
    const bad = (Object.keys(errs) as ContactField[]);
    if (bad.length) {
      setShake((s) => Object.fromEntries(bad.map((k) => [k, (s[k] ?? 0) + 1])));
      const form = e.currentTarget as HTMLFormElement;
      form.querySelector<HTMLInputElement>(`input[name="${bad[0]}"]`)?.focus();
      return;
    }
    setStatus("sending");
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: id,
          answers,
          fullName: hasVoen ? "" : values.fullName,
          phone: values.phone,
          locale,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!data?.success) throw new Error("failed");
      setStatus("done");
    } catch {
      setStatus("idle");
      setFormError(f.errors.generic);
    }
  };

  const err = (k: ContactField) => (errors[k] ? f.errors[errors[k]!] : undefined);

  return (
    <section className="mt-12 md:mt-16" aria-labelledby="flow-finish">
      <p className="text-label-m text-accent">{f.eyebrow}</p>
      <h3 id="flow-finish" className="mt-3 text-heading-m">
        {copy.title}
      </h3>
      <p className="mt-3 text-body-m text-tertiary">{copy.text}</p>

      {hasVoen && (
        <>
          <a
            href={MYGOV_BIZNES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: "ink", className: "mt-8 w-full" })}
          >
            {f.has.cta}
            <svg viewBox="0 0 20 20" className="size-4" fill="none" aria-hidden="true">
              <path d="M6 14 14 6m0 0H7m7 0v7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
          <div className="my-6 flex items-center gap-4 text-caption text-tertiary">
            <span className="h-px flex-1 bg-[rgb(18_18_18/0.1)]" />
            {f.has.or}
            <span className="h-px flex-1 bg-[rgb(18_18_18/0.1)]" />
          </div>
        </>
      )}

      {status === "done" ? (
        <div role="status" className={`flex animate-step-in items-start gap-4 ${hasVoen ? "" : "mt-8"}`}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-white">
            <svg viewBox="0 0 20 20" className="size-5" fill="none" aria-hidden="true">
              <path d="m5 10.5 3.2 3L15 6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span>
            <span className="block text-body-l">{f.success.title}</span>
            <span className="block text-body-s text-tertiary">{f.success.text}</span>
          </span>
        </div>
      ) : (
        <form noValidate onSubmit={onSubmit} className={`flex flex-col gap-4 ${hasVoen ? "" : "mt-8"}`}>
          {!hasVoen && (
            <TextField
              name="fullName"
              label={f.fullName}
              autoComplete="name"
              tone="surface"
              value={values.fullName}
              onChange={set("fullName")}
              error={err("fullName")}
              shake={shake.fullName}
            />
          )}
          <TextField
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            label={f.phone}
            tone="surface"
            value={values.phone}
            onChange={set("phone")}
            error={err("phone")}
            shake={shake.phone}
            trailing={
              hasVoen ? (
                <button
                  type="submit"
                  aria-label={f.send}
                  disabled={status === "sending"}
                  className="absolute top-1/2 right-2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-neutral-950 text-white transition-[background-color,transform] duration-200 hover:bg-neutral-800 active:scale-95 disabled:opacity-60"
                >
                  {status === "sending" ? (
                    <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  ) : (
                    <svg viewBox="0 0 20 20" className="size-5" fill="none" aria-hidden="true">
                      <path d="M4 10h12m0 0-5-5m5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
              ) : undefined
            }
          />
          {formError && (
            <p role="alert" className="text-body-s text-[var(--text-error)]">
              {formError}
            </p>
          )}
          {!hasVoen && <SubmitButton busy={status === "sending"} label={f.none.cta} busyLabel={f.sending} />}
        </form>
      )}
    </section>
  );
}
