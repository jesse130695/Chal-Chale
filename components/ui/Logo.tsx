import { useId } from "react";

/** Chal Chale mark: a speech bubble (voice) holding a train front. Real vector, never alt text. */
export function LogoMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} role="img" aria-label="Chal Chale">
      <defs>
        <linearGradient id={`g${id}`} x1="4" y1="3" x2="36" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7A6BF0" />
          <stop offset="1" stopColor="#5341CD" />
        </linearGradient>
      </defs>
      {/* bubble */}
      <path
        d="M10 3h20a7 7 0 0 1 7 7v15a7 7 0 0 1-7 7h-9.2l-6.3 5.1c-.8.6-1.9.1-1.9-.9V32H10a7 7 0 0 1-7-7V10a7 7 0 0 1 7-7Z"
        fill={`url(#g${id})`}
      />
      {/* train front */}
      <rect x="12.5" y="8.5" width="15" height="17" rx="4.6" fill="#fff" />
      <rect x="14.8" y="11" width="10.4" height="6.2" rx="1.8" fill="#5341CD" />
      <circle cx="16.2" cy="21" r="1.35" fill="#5341CD" />
      <circle cx="23.8" cy="21" r="1.35" fill="#5341CD" />
      <path d="M15.2 25.6 13.4 28.4M24.8 25.6l1.8 2.8" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      {/* voice waves */}
      <path d="M31 13.6c1.1 1.1 1.7 2.5 1.7 4s-.6 2.9-1.7 4" stroke="#fff" strokeOpacity=".9" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** White logo tile used in headers (32 px) and on Welcome (56 px). */
export function LogoTile({ size = 32, radius, shadow = false }: { size?: number; radius?: number; shadow?: boolean }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center bg-white"
      style={{
        width: size,
        height: size,
        borderRadius: radius ?? Math.round(size * 0.28),
        boxShadow: shadow ? "0 14px 30px rgba(83,65,205,.22), 0 2px 6px rgba(83,65,205,.08)" : "0 2px 8px rgba(83,65,205,.10)",
      }}
    >
      <LogoMark size={Math.round(size * 0.74)} />
    </span>
  );
}
