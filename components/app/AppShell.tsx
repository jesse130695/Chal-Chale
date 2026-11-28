"use client";

import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { bindNavigation, initSession, preloadFirstLine } from "@/lib/engine";
import { getState, setState } from "@/lib/store";
import * as engine from "@/lib/engine";
import { onOutputLevel, onSoundProblem, stopSpeaking, unlockAudio } from "@/lib/voice/player";
import { showSoundBanner } from "@/lib/sound-help";
import { SoundBanner } from "./SoundBanner";
import { Sheets } from "./Sheets";
import { Toast } from "./Toast";
import { DebugPanel } from "./DebugPanel";

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    bindNavigation((p) => router.push(p), pathname);
  }, [router, pathname]);

  useEffect(() => {
    void initSession();
    // Visual-QA hooks: only compiled in when NEXT_PUBLIC_QA_HOOKS=1 (never in the deployed build)
    if (process.env.NEXT_PUBLIC_QA_HOOKS === "1") (window as unknown as { __cc: unknown }).__cc = { getState, setState, engine };
    onOutputLevel((outLevel) => setState({ outLevel }));
    onSoundProblem(() => showSoundBanner());
    // iPhone counts only a completed tap (click / touchend) as permission for sound, never pointerdown/touchstart
    const firstTap = () => {
      unlockAudio();
      window.removeEventListener("click", firstTap, true);
      window.removeEventListener("touchend", firstTap, true);
    };
    window.addEventListener("click", firstTap, true);
    window.addEventListener("touchend", firstTap, true);
    preloadFirstLine();
    const onHide = () => document.visibilityState === "hidden" && stopSpeaking("navigate");
    document.addEventListener("visibilitychange", onHide);
    return () => {
      onOutputLevel(null);
      onSoundProblem(null);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  return (
    <div className="phone">
      {children}
      <Sheets />
      <Toast />
      <SoundBanner />
      <Suspense fallback={null}><DebugPanel /></Suspense>
    </div>
  );
}
