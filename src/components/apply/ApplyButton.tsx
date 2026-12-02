"use client";

import type { ButtonHTMLAttributes } from "react";
import { buttonClasses, type ButtonStyle } from "@/components/ui/Button";

export const APPLY_FLOW_EVENT = "apply-flow:open";

/** Opens the full-screen residency path finder (ApplyFlow listens for this event). */
export function openApplyFlow() {
  window.dispatchEvent(new CustomEvent(APPLY_FLOW_EVENT));
}

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "type" | "onClick"> & ButtonStyle;

/** Every "Apply" call to action: opens the path finder instead of scrolling to a form. */
export function ApplyButton({ variant, size, className, ...rest }: Props) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={openApplyFlow}
      className={buttonClasses({ variant, size, className })}
      {...rest}
    />
  );
}
