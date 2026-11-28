/**
 * Height-adaptive length: `max` px on a phone as tall as the reference render (refH), shrinking linearly to `min` px
 * at the 390 × 844 design viewport. Pure CSS (no layout jump on load): clamp(min, min + (100dvh − 844px) × k, max).
 */
export function fit(min: number, max: number, refH: number, lo = 844): string {
  if (max === min) return `${max}px`;
  const k = ((max - min) / (refH - lo)).toFixed(5);
  return `clamp(${min}px, calc(${min}px + (var(--app-h, 100dvh) - ${lo}px) * ${k}), ${max}px)`;
}

/**
 * Like fit(), but keeps shrinking below the 844 px design height: `low` px at a 560 px tall frame (a small phone with
 * the debug panel open), `at844` px at 844, then fit(at844, max) above. Pure CSS.
 */
export function fitDown(low: number, at844: number, max: number, refH: number): string {
  const k = ((at844 - low) / (844 - 560)).toFixed(5);
  // anchored at 844 px, so the design height renders exactly as before
  return `calc(clamp(${low}px, calc(${at844}px - (844px - var(--app-h, 100dvh)) * ${k}), ${at844}px) + ${fit(at844, max, refH)} - ${at844}px)`;
}
