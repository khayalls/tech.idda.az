/**
 * Stable viewport height for scroll-linked effects: the CSS `100svh` in px.
 *
 * Mobile browsers change `window.innerHeight` while their toolbars collapse and expand during
 * a scroll, and fire `resize` mid-gesture. Pinned sections are laid out in `svh` (which does not
 * change), so scroll maths based on `innerHeight` jumped whenever the toolbar moved. Everything
 * scroll-linked reads this instead; it is re-measured only when the width changes (rotation).
 */
let probe: HTMLDivElement | null = null;
let height = 0;
let width = -1;

export function stableVh(): number {
  if (typeof window === "undefined") return 0;
  const w = window.innerWidth;
  if (w !== width || !height) {
    if (!probe) {
      probe = document.createElement("div");
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText =
        "position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none;";
      document.body.appendChild(probe);
    }
    height = probe.offsetHeight || window.innerHeight;
    width = w;
  }
  return height;
}
