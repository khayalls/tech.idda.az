/**
 * Faint light shafts falling from the cyan glow (top right), swaying very slowly. Sits behind
 * the dot art, so the towers, ground and headline stay untouched; only the sky catches the
 * light. Decorative; the sway stops with prefers-reduced-motion.
 */
const FADE = "radial-gradient(85% 95% at 88% 0%, #000 20%, transparent 75%)";

export function HeroRays({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none overflow-hidden ${className}`}
      style={{ maskImage: FADE, WebkitMaskImage: FADE }}
    >
      <div
        className="absolute -top-1/2 -right-1/4 size-[200%] origin-[75%_25%] animate-[hero-rays_26s_ease-in-out_infinite_alternate] opacity-[0.16] blur-[14px] mix-blend-screen motion-reduce:animate-none"
        style={{
          background:
            "repeating-conic-gradient(from 200deg at 75% 25%, rgb(255 255 255 / 0) 0deg, rgb(255 255 255 / 0.9) 2deg, rgb(255 255 255 / 0) 5deg, rgb(255 255 255 / 0) 9deg, rgb(181 233 255 / 0.6) 10.5deg, rgb(255 255 255 / 0) 13deg)",
        }}
      />
    </div>
  );
}
