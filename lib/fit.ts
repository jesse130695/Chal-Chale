/**
 * Height-adaptive length: `max` px on a phone as tall as the reference render (refH), shrinking linearly to `min` px
 * at the 390 × 844 design viewport. Pure CSS (no layout jump on load): clamp(min, min + (100dvh − 844px) × k, max).
 */
export function fit(min: number, max: number, refH: number, lo = 844): string {
  if (max === min) return `${max}px`;
  const k = ((max - min) / (refH - lo)).toFixed(5);
  return `clamp(${min}px, calc(${min}px + (100dvh - ${lo}px) * ${k}), ${max}px)`;
}
