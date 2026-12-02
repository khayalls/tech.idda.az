import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "light" | "glass" | "primary" | "outline" | "ink";

const sizes = {
  md: "px-6 py-4", // 56px tall
  sm: "px-4 py-2", // 40px tall
  bar: "h-10 px-4 text-[15px] md:h-[55px] md:px-8 md:text-label-m", // header CTA (Figma 143 × 55 on desktop)
} as const;

const base =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-full text-label-m whitespace-nowrap " +
  "transition-[background-color,color,transform,box-shadow] duration-200 ease-out " +
  "active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4";

const variants: Record<Variant, string> = {
  light: "bg-btn-light text-btn-light-fg hover:bg-blue-50",
  glass: "bg-btn-glass text-on-dark backdrop-blur-md hover:bg-white/24",
  primary: "bg-btn-primary text-btn-primary-fg hover:bg-blue-900",
  outline: "bg-btn-light text-btn-light-fg ring-1 ring-inset ring-line hover:ring-neutral-300",
  ink: "bg-neutral-950 text-white hover:bg-neutral-800",
};

export type ButtonStyle = { variant?: Variant; size?: keyof typeof sizes; className?: string };

/** Pill button classes, shared by links and buttons. */
export const buttonClasses = ({ variant = "light", size = "md", className = "" }: ButtonStyle) =>
  `${base} ${sizes[size]} ${variants[variant]} ${className}`;

type ButtonLinkProps = Omit<ComponentProps<typeof Link>, "className"> & ButtonStyle;

export function ButtonLink({ variant, size, className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses({ variant, size, className })} {...props} />;
}
