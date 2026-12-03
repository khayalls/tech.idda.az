"use client";

import { useEffect, useState } from "react";

const pad = (n: number) => String(n).padStart(2, "0");

function parts(target: number) {
  const s = Math.max(0, Math.floor((target - Date.now()) / 1000));
  return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
}

/**
 * Plain-text DD:HH:MM:SS countdown in tabular figures. The server renders a placeholder
 * (the time is only known on the client), so hydration never mismatches.
 */
export function TextCountdown({
  target,
  separator = ":",
  className,
}: {
  target: number;
  separator?: string;
  className?: string;
}) {
  const [t, setT] = useState<number[] | null>(null);

  useEffect(() => {
    const tick = () => setT(parts(target));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [target]);

  return (
    <span aria-hidden="true" className={`tabular-nums ${className ?? ""}`}>
      {(t ? t.map(pad) : ["--", "--", "--", "--"]).join(separator)}
    </span>
  );
}
