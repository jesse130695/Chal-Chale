"use client";

import { useEffect, useLayoutEffect } from "react";
import { VolumeX } from "lucide-react";
import { setState, useApp } from "@/lib/store";

const BANNER_H = 44; // plus the top safe area; the app frame below gets shorter by this much, so nothing is covered

/** "Couldn't play sound" banner, docked above the app for 6 s (tap to close). The flow carries on underneath. */
export function SoundBanner() {
  const text = useApp((s) => s.soundBanner);
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(() => setState({ soundBanner: null }), 6000);
    return () => clearTimeout(t);
  }, [text]);
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (text) {
      root.style.setProperty("--banner-h", `calc(${BANNER_H}px + env(safe-area-inset-top, 0px))`);
      root.setAttribute("data-banner", "");
    } else {
      root.style.removeProperty("--banner-h");
      root.removeAttribute("data-banner");
    }
    return () => { root.style.removeProperty("--banner-h"); root.removeAttribute("data-banner"); };
  }, [text]);
  if (!text) return null;
  return (
    <button
      type="button"
      data-sound="banner"
      onClick={() => setState({ soundBanner: null })}
      aria-label={`${text} Tap to close.`}
      className="fixed inset-x-0 top-0 z-[65] mx-auto flex w-full max-w-[430px] items-end gap-2.5 bg-white px-4 pb-[10px] text-left"
      style={{ height: `calc(${BANNER_H}px + env(safe-area-inset-top, 0px))`, boxShadow: "0 8px 22px rgba(83,65,205,.10)", animation: "fade-in 160ms ease-out" }}
      role="alert"
    >
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-pink-100 text-purple" aria-hidden>
        <VolumeX size={14} strokeWidth={2.2} />
      </span>
      <span className="min-w-0 flex-1 text-[12.5px] font-medium leading-[16px] text-ink">{text}</span>
    </button>
  );
}
