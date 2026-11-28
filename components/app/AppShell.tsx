"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { bindNavigation, initSession } from "@/lib/engine";
import { getState, setState } from "@/lib/store";
import * as engine from "@/lib/engine";
import { onOutputLevel, stopSpeaking, unlockAudio } from "@/lib/voice/player";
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
    const firstTap = () => unlockAudio();
    window.addEventListener("pointerdown", firstTap, { once: true, capture: true });
    const onHide = () => document.visibilityState === "hidden" && stopSpeaking("navigate");
    document.addEventListener("visibilitychange", onHide);
    return () => {
      onOutputLevel(null);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  return (
    <div className="phone">
      {children}
      <Sheets />
      <Toast />
      <DebugPanel />
    </div>
  );
}
