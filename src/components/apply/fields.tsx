"use client";

import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";

/*
 * Form controls for the call-back form at the end of the residency path finder. Shared language:
 *  · 60px tall, 16px corners, white surface with a hairline border on the page grey;
 *  · the label sits inside as a placeholder and lifts to a small caption on focus / when filled;
 *  · focus: accent border + soft accent ring; error: error border, the label turns error colour,
 *    the message unfolds underneath; a shake (restartable) when a submit finds the field wrong;
 *  Kept minimal: grey fields on the white sheet, a light ink border on focus, errors only after
 *  a submit attempt.
 */

// Figma 09: #f5f5f5 field, #f1f1f1 hairline, 16px corners, 60px tall. "surface": white field, hairline.
const box = (tone: "page" | "surface") =>
  `relative h-15 w-full rounded-2xl border ${tone === "surface" ? "bg-surface" : "bg-page"} transition-[border-color] duration-200 ease-out`;
const boxState = (error: boolean, focused: boolean, tone: "page" | "surface" = "page") =>
  error
    ? "border-[var(--text-error)]"
    : focused
      ? "border-[rgb(18_18_18/0.4)]"
      : tone === "surface"
        ? "border-[rgb(18_18_18/0.12)] hover:border-[rgb(18_18_18/0.24)]" // white field on white: visible hairline
        : "border-[#f1f1f1] hover:border-[rgb(18_18_18/0.14)]";

/** Restartable shake: the parent bumps `shake` to replay it. */
const shakeStyle = (shake: number) =>
  shake ? { animation: `field-shake-${shake % 2 ? "a" : "b"} 380ms var(--ease-out)` } : undefined;

function FloatingLabel({
  htmlFor,
  id,
  up,
  error,
  children,
}: {
  htmlFor?: string;
  id?: string;
  up: boolean;
  error: boolean;
  children: ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      id={id}
      className={`pointer-events-none absolute top-0 left-4 origin-left text-label-m transition-[transform,color] duration-300 ease-emphasized ${
        up ? "translate-y-[9px] scale-[0.75]" : "translate-y-[18px] scale-100"
      } ${error ? "text-[var(--text-error)]" : "text-tertiary"}`}
    >
      {children}
    </label>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  // Keeps the last message while folding away, so the text doesn't vanish before the height.
  const [last, setLast] = useState(message);
  if (message && message !== last) setLast(message);
  return (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-emphasized ${
        message ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
      }`}
    >
      <p id={id} role={message ? "alert" : undefined} className="overflow-hidden">
        <span
          className={`flex items-center gap-2 px-4 pt-2 text-body-s text-[var(--text-error)] transition-transform duration-300 ease-emphasized ${
            message ? "translate-y-0" : "-translate-y-1"
          }`}
        >
          {message ?? last}
        </span>
      </p>
    </div>
  );
}

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & {
  name: string;
  label: ReactNode;
  value: string;
  onChange: (v: string) => void;
  onBlurValidate?: () => void;
  error?: string;
  shake?: number;
  /** Field fill: page grey (default) or white, for use on a grey card. */
  tone?: "page" | "surface";
  /** Extra room on the right, e.g. for a button inside the field. */
  trailing?: ReactNode;
};

export function TextField({
  name,
  label,
  value,
  onChange,
  onBlurValidate,
  error,
  shake = 0,
  tone = "page",
  trailing,
  ...rest
}: TextFieldProps) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const up = focused || value.length > 0;
  const errId = `${id}-error`;
  return (
    <div>
      <div className={`${box(tone)} ${boxState(!!error, focused, tone)}`} style={shakeStyle(shake)}>
        <input
          {...rest}
          id={id}
          name={name}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            onBlurValidate?.();
          }}
          aria-invalid={!!error}
          aria-describedby={error ? errId : undefined}
          className={`size-full rounded-2xl bg-transparent px-4 pt-[22px] pb-[6px] ${trailing ? "pr-16" : "pr-11"} text-label-m font-normal text-primary caret-current outline-none`}
        />
        <FloatingLabel htmlFor={id} up={up} error={!!error}>
          {label}
        </FloatingLabel>
        {trailing}
      </div>
      <FieldError id={errId} message={error} />
    </div>
  );
}

export function SubmitButton({ busy, label, busyLabel }: { busy: boolean; label: string; busyLabel: string }) {
  return (
    <button
      type="submit"
      disabled={busy}
      aria-busy={busy}
      className="relative h-[55px] w-full cursor-pointer overflow-hidden rounded-full bg-neutral-950 text-label-m text-white transition-[background-color,transform] duration-200 ease-out hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent active:scale-[0.985] disabled:cursor-default disabled:hover:bg-neutral-950"
    >
      <span
        className={`absolute inset-0 flex items-center justify-center transition-[transform,opacity] duration-300 ease-emphasized ${
          busy ? "-translate-y-full opacity-0" : "translate-y-0 opacity-100"
        }`}
      >
        {label}
      </span>
      <span
        aria-hidden={!busy}
        className={`absolute inset-0 flex items-center justify-center gap-2 transition-[transform,opacity] duration-300 ease-emphasized ${
          busy ? "translate-y-0 opacity-100" : "translate-y-full opacity-0"
        }`}
      >
        <span className="sr-only">{busyLabel}</span>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="size-1.5 rounded-full bg-white"
            style={busy ? { animation: `dot-wave 900ms ${i * 120}ms infinite var(--ease-out)` } : undefined}
          />
        ))}
      </span>
    </button>
  );
}
