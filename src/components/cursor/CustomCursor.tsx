"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Custom cursor exploration (?cursor=ring|magnet|trail|cross). Only on devices with a fine,
 * hovering pointer; the native cursor stays for text fields and touch screens. Colour follows
 * the section under the pointer (`data-header="dark"` → white, otherwise ink).
 */
export const CURSOR_VARIANTS = ["off", "ring", "magnet", "trail", "cross"] as const;
export type CursorVariant = (typeof CURSOR_VARIANTS)[number];
export const CURSOR_LABELS: Record<CursorVariant, string> = {
  off: "Sistem",
  ring: "1 · Halqa",
  magnet: "2 · Maqnit",
  trail: "3 · Nöqtə izi",
  cross: "4 · Nişangah",
};

const INTERACTIVE = "a, button, [role=button], summary, label, select, [data-cursor]";
const TEXT = "input:not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]), textarea, [contenteditable=true]";
const INK = "10 26 77"; // --color-blue-950
const WHITE = "255 255 255";
const TRAIL = 14;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** True for an opaque, light background colour such as "rgb(255, 255, 255)". */
function isLight(color: string) {
  const n = color.match(/[\d.]+/g)?.map(Number);
  if (!n || n.length < 3 || (n.length > 3 && n[3] < 0.5)) return false;
  return (0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2]) / 255 > 0.6;
}

function readVariant(): { v: CursorVariant; asked: boolean } {
  const v = new URLSearchParams(window.location.search).get("cursor");
  const ok = (CURSOR_VARIANTS as readonly string[]).includes(v ?? "");
  return { v: ok ? (v as CursorVariant) : "off", asked: v !== null };
}

export function CustomCursor() {
  const [variant, setVariant] = useState<CursorVariant>("off");
  const [asked, setAsked] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => {
      const r = readVariant();
      setVariant(r.v);
      setAsked(r.asked);
      setEnabled(window.matchMedia("(hover: hover) and (pointer: fine)").matches);
    };
    sync();
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el || !enabled || variant === "off") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.documentElement.classList.add("has-custom-cursor");

    const parts = {
      dot: el.querySelector<HTMLElement>("[data-c=dot]"),
      ring: el.querySelector<HTMLElement>("[data-c=ring]"),
      blob: el.querySelector<HTMLElement>("[data-c=blob]"),
      trail: Array.from(el.querySelectorAll<HTMLElement>("[data-c=trail]")),
      cross: el.querySelector<HTMLElement>("[data-c=cross]"),
      label: el.querySelector<HTMLElement>("[data-c=label]"),
      corners: Array.from(el.querySelectorAll<HTMLElement>("[data-c=corner]")),
    };

    const m = { x: -100, y: -100, seen: false, down: false };
    const ring = { x: -100, y: -100, s: 1 };
    const blob = { x: -100, y: -100, w: 18, h: 18, r: 9 };
    const trail = Array.from({ length: TRAIL }, () => ({ x: -100, y: -100 }));
    const box = { x: 0, y: 0, w: 0, h: 0, k: 0 };
    let target: HTMLElement | null = null;
    let onText = false;
    let lightTarget = false;
    let dark = true;
    let hoverK = 0;
    let vis = 0;
    let raf = 0;
    let probe = true;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      m.x = e.clientX;
      m.y = e.clientY;
      if (!m.seen) {
        m.seen = true;
        ring.x = blob.x = m.x;
        ring.y = blob.y = m.y;
        for (const p of trail) {
          p.x = m.x;
          p.y = m.y;
        }
      }
      probe = true;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onDown = () => {
      m.down = true;
    };
    const onUp = () => {
      m.down = false;
    };
    const onLeave = () => {
      m.seen = false;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onScroll = () => {
      probe = true;
    };

    // What is under the pointer: interactive target, text field, light/dark section.
    const inspect = () => {
      probe = false;
      const under = document.elementFromPoint(m.x, m.y) as HTMLElement | null;
      onText = !!under?.closest(TEXT);
      target = onText ? null : (under?.closest<HTMLElement>(INTERACTIVE) ?? null);
      dark = under?.closest<HTMLElement>("[data-header]")?.dataset.header === "dark";
      // A light element (e.g. the white hero button) on a dark section still needs dark ink
      // (not for the crosshair: its brackets sit outside the element, on the section).
      lightTarget = !!target && dark && isLight(getComputedStyle(target).backgroundColor);
      if (variant !== "cross" && variant !== "trail" && lightTarget) dark = false;
    };

    const tick = () => {
      raf = 0;
      if (probe) inspect();
      const show = m.seen && !onText ? 1 : 0;
      vis = lerp(vis, show, 0.25);
      hoverK = lerp(hoverK, target ? 1 : 0, reduce ? 1 : 0.18);
      el.style.opacity = vis.toFixed(3);
      el.style.setProperty("--c", dark ? WHITE : INK);
      // Opposite colour for the halo, so the dots stay visible over same-coloured art or buttons.
      el.style.setProperty("--o", dark ? INK : WHITE);
      const f = reduce ? 1 : 0.2;
      let busy = Math.abs(vis - show) > 0.01 || Math.abs(hoverK - (target ? 1 : 0)) > 0.01;

      if (variant === "ring") {
        ring.x = lerp(ring.x, m.x, f);
        ring.y = lerp(ring.y, m.y, f);
        ring.s = lerp(ring.s, m.down ? 0.8 : 1, 0.3);
        const size = 34 + 30 * hoverK;
        parts.dot!.style.transform = `translate3d(${m.x}px, ${m.y}px, 0) translate(-50%, -50%) scale(${1 - hoverK})`;
        const r = parts.ring!;
        r.style.width = r.style.height = `${size}px`;
        r.style.transform = `translate3d(${ring.x}px, ${ring.y}px, 0) translate(-50%, -50%) scale(${ring.s})`;
        r.style.backgroundColor = `rgb(var(--c) / ${(0.14 * hoverK).toFixed(3)})`;
        busy ||= Math.hypot(ring.x - m.x, ring.y - m.y) > 0.3 || Math.abs(ring.s - (m.down ? 0.8 : 1)) > 0.01;
      }

      if (variant === "magnet") {
        // Hugs the hovered element (its box and corner radius), leaning a little toward the pointer.
        let tx = m.x, ty = m.y, tw = 14, th = 14, tr = 7;
        if (target) {
          const b = target.getBoundingClientRect();
          const cs = getComputedStyle(target);
          const pad = 8;
          tw = b.width + pad * 2;
          th = b.height + pad * 2;
          tr = Math.min(th / 2, (parseFloat(cs.borderTopLeftRadius) || 8) + pad);
          tx = b.left + b.width / 2 + (m.x - (b.left + b.width / 2)) * 0.12;
          ty = b.top + b.height / 2 + (m.y - (b.top + b.height / 2)) * 0.12;
        }
        const g = reduce ? 1 : 0.22;
        blob.x = lerp(blob.x, tx, g);
        blob.y = lerp(blob.y, ty, g);
        blob.w = lerp(blob.w, tw * (m.down ? 0.94 : 1), g);
        blob.h = lerp(blob.h, th * (m.down ? 0.94 : 1), g);
        blob.r = lerp(blob.r, tr, g);
        const s = parts.blob!;
        s.style.width = `${blob.w}px`;
        s.style.height = `${blob.h}px`;
        s.style.borderRadius = `${blob.r}px`;
        s.style.transform = `translate3d(${blob.x - blob.w / 2}px, ${blob.y - blob.h / 2}px, 0)`;
        s.style.backgroundColor = `rgb(var(--c) / ${(0.9 - 0.78 * hoverK).toFixed(3)})`;
        s.style.borderColor = `rgb(var(--c) / ${(0.5 * hoverK).toFixed(3)})`;
        busy ||= Math.hypot(blob.x - tx, blob.y - ty) > 0.3 || Math.abs(blob.w - tw) > 0.3 || !!target;
      }

      if (variant === "trail") {
        // A chain of halftone dots: each follows the one before it.
        let px = m.x, py = m.y;
        // Dots over a light element (the white button) switch to dark ink; the rest stay as is.
        const lb = lightTarget && target ? target.getBoundingClientRect() : null;
        trail.forEach((p, i) => {
          const k = reduce ? 1 : i === 0 ? 0.55 : 0.42;
          p.x = lerp(p.x, px, k);
          p.y = lerp(p.y, py, k);
          px = p.x;
          py = p.y;
          const t = i / (TRAIL - 1);
          const head = i === 0;
          // Over links and buttons the whole chain just grows a little; no other deformation.
          const d = (head ? 8 : 7 - 5 * t) * (1 + 0.6 * hoverK);
          const n = parts.trail[i];
          n.style.width = n.style.height = `${d}px`;
          n.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -50%) scale(${head && m.down ? 0.8 : 1})`;
          n.style.opacity = head ? "1" : (0.85 * (1 - t)).toFixed(3);
          const inv = !!lb && p.x > lb.left && p.x < lb.right && p.y > lb.top && p.y < lb.bottom;
          n.style.setProperty("--c", inv ? INK : "inherit");
          n.style.setProperty("--o", inv ? WHITE : "inherit");
        });
        const tail = trail[TRAIL - 1];
        busy ||= Math.hypot(tail.x - m.x, tail.y - m.y) > 0.3;
      }

      if (variant === "cross") {
        // Precision crosshair with a coordinate readout; brackets lock onto interactive elements.
        parts.cross!.style.transform = `translate3d(${m.x}px, ${m.y}px, 0) rotate(${45 * hoverK}deg) scale(${(1 - 0.35 * hoverK) * (m.down ? 0.8 : 1)})`;
        const lbl = parts.label!;
        lbl.style.transform = `translate3d(${m.x + 16}px, ${m.y + 14}px, 0)`;
        lbl.textContent = target
          ? (target.getAttribute("aria-label") || target.textContent || "").trim().slice(0, 24).toUpperCase() || "→"
          : `X ${String(Math.round(m.x)).padStart(4, "0")} · Y ${String(Math.round(m.y)).padStart(4, "0")}`;
        const g = reduce ? 1 : 0.25;
        if (target) {
          const b = target.getBoundingClientRect();
          box.x = lerp(box.x, b.left - 6, g);
          box.y = lerp(box.y, b.top - 6, g);
          box.w = lerp(box.w, b.width + 12, g);
          box.h = lerp(box.h, b.height + 12, g);
        } else {
          box.x = lerp(box.x, m.x - 14, g);
          box.y = lerp(box.y, m.y - 14, g);
          box.w = lerp(box.w, 28, g);
          box.h = lerp(box.h, 28, g);
        }
        box.k = lerp(box.k, target ? 1 : 0, g);
        const pts = [
          [box.x, box.y, 0],
          [box.x + box.w, box.y, 90],
          [box.x + box.w, box.y + box.h, 180],
          [box.x, box.y + box.h, 270],
        ];
        parts.corners.forEach((c, i) => {
          c.style.transform = `translate3d(${pts[i][0]}px, ${pts[i][1]}px, 0) rotate(${pts[i][2]}deg)`;
          c.style.opacity = box.k.toFixed(3);
        });
        busy ||= Math.abs(box.k - (target ? 1 : 0)) > 0.01 || !!target;
      }

      if (busy || m.seen) raf = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      document.documentElement.classList.remove("has-custom-cursor");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("scroll", onScroll);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [variant, enabled]);

  if (!enabled || !asked) return null;

  return (
    <>
      {variant !== "off" && (
        <div
          ref={root}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[9999] opacity-0 [--c:255_255_255] [--o:10_26_77]"
        >
          {variant === "ring" && (
            <>
              <span data-c="dot" className="absolute top-0 left-0 size-1.5 rounded-full bg-[rgb(var(--c))]" />
              <span
                data-c="ring"
                className="absolute top-0 left-0 rounded-full border-[1.5px] border-[rgb(var(--c)/0.7)] transition-[border-color] duration-300"
              />
            </>
          )}
          {variant === "magnet" && (
            <span data-c="blob" className="absolute top-0 left-0 border-[1.5px] border-transparent" />
          )}
          {variant === "trail" &&
            Array.from({ length: TRAIL }, (_, i) => (
              <span
                key={i}
                data-c="trail"
                className={`absolute top-0 left-0 rounded-full bg-[rgb(var(--c))] ${
                  i === 0
                    ? "shadow-[0_0_0_2px_rgb(var(--o)/0.75),0_0_12px_rgb(var(--o)/0.45)]"
                    : "shadow-[0_0_0_1px_rgb(var(--o)/0.55)]"
                }`}
              />
            ))}
          {variant === "cross" && (
            <>
              <span data-c="cross" className="absolute top-0 left-0 block size-0">
                <span className="absolute -top-[11px] left-[-0.5px] h-[7px] w-px bg-[rgb(var(--c))]" />
                <span className="absolute top-[4px] left-[-0.5px] h-[7px] w-px bg-[rgb(var(--c))]" />
                <span className="absolute top-[-0.5px] -left-[11px] h-px w-[7px] bg-[rgb(var(--c))]" />
                <span className="absolute top-[-0.5px] left-[4px] h-px w-[7px] bg-[rgb(var(--c))]" />
                <span className="absolute -top-px -left-px size-0.5 rounded-full bg-[rgb(var(--c))]" />
              </span>
              <span
                data-c="label"
                className="absolute top-0 left-0 font-mono text-[10px] tracking-[0.08em] whitespace-nowrap text-[rgb(var(--c)/0.7)]"
              />
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  data-c="corner"
                  className="absolute top-0 left-0 block size-2.5 origin-top-left border-t-[1.5px] border-l-[1.5px] border-[rgb(var(--c))]"
                />
              ))}
            </>
          )}
        </div>
      )}
      <CursorSwitch value={variant} />
    </>
  );
}

/** Floating picker for comparing cursor variants (design exploration). */
function CursorSwitch({ value }: { value: CursorVariant }) {
  const go = (v: CursorVariant) => {
    const u = new URL(window.location.href);
    u.searchParams.set("cursor", v); // "off" keeps the picker visible
    window.location.assign(u.toString());
  };
  return (
    <nav
      aria-label="Cursor variant"
      className="fixed right-4 bottom-4 z-[9998] flex gap-1 rounded-full bg-neutral-950/70 p-1 text-xs text-white backdrop-blur-md"
    >
      {CURSOR_VARIANTS.map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => go(v)}
          className={`rounded-full px-3 py-1.5 whitespace-nowrap ${v === value ? "bg-white text-neutral-950" : "text-white/75 hover:text-white"}`}
        >
          {CURSOR_LABELS[v]}
        </button>
      ))}
    </nav>
  );
}
