"use client";

import { useEffect } from "react";
import { setState, useApp } from "@/lib/store";

export function toast(text: string) {
  setState({ toast: text });
}

export function Toast() {
  const text = useApp((s) => s.toast);
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(() => setState({ toast: null }), 2200);
    return () => clearTimeout(t);
  }, [text]);
  if (!text) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-28 z-[60] flex justify-center px-6" role="status" aria-live="polite">
      <span className="rounded-full bg-dark-card px-4 py-2.5 text-[13px] font-medium text-white shadow-lg" style={{ animation: "fade-in 160ms ease-out" }}>
        {text}
      </span>
    </div>
  );
}
