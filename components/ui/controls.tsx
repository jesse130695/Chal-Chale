"use client";

import { Mic } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "./bits";

/** The purple microphone: 76 px circle with a translucent halo about 20 px wider (70 px on Screen 7). */
export function MicButton({ size = 76, onClick, label = "Tap to speak", active = false, level = 0 }: { size?: number; onClick: () => void; label?: string; active?: boolean; level?: number }) {
  const halo = size + 20;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: halo, height: halo }}>
      <span
        aria-hidden
        className="absolute inset-0 rounded-full"
        style={{ background: "rgba(108,92,231,.16)", transform: `scale(${1 + Math.min(level, 1) * 0.12})`, transition: "transform 80ms linear", animation: active ? "orb-pulse 1.4s ease-in-out infinite" : undefined }}
      />
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className="press relative flex items-center justify-center rounded-full text-white"
        style={{ width: size, height: size, background: "var(--purple)", boxShadow: "0 12px 28px rgba(83,65,205,.36)" }}
      >
        <Mic size={Math.round(size * 0.4)} strokeWidth={2.1} aria-hidden />
      </button>
    </span>
  );
}

/** Side controls: 50 px white circles (Screen 2), 48 px lavender circles (Screen 3). */
export function RoundButton({ size = 50, tone = "white", onClick, label, children, pressed }: { size?: number; tone?: "white" | "lav" | "lav2"; onClick: () => void; label: string; children: ReactNode; pressed?: boolean }) {
  const bg = tone === "white" ? "#fff" : tone === "lav" ? "var(--lav-100)" : "var(--lav-200)";
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cx("press flex shrink-0 items-center justify-center rounded-full text-ink")}
      style={{ width: Math.max(size, 44), height: Math.max(size, 44), background: bg, boxShadow: tone === "white" ? "0 8px 22px rgba(83,65,205,.08)" : undefined }}
    >
      {children}
    </button>
  );
}
