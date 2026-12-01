/**
 * Shared start time of the hero intro wipe, so the starfield and the dot art come in as one.
 * The art starts it once its dot data is ready; the sky waits for it (with a fallback so it
 * never stays empty if the art is slow).
 */
let startedAt: number | undefined;

export const startHeroIntro = (t: number) => {
  startedAt ??= t;
};

export const heroIntroStart = () => startedAt;

/** Wipe edge (in viewport heights) at progress 0–1: from above the screen to just below it. */
export const WIPE_FROM = -0.45;
export const WIPE_TO = 1.1;
export const wipeEase = (p: number) => 0.5 - 0.5 * Math.cos(Math.PI * p);
