"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { debugState, debugSubscribe, type MarkKey } from "@/lib/debug";

const ROWS: [MarkKey, string][] = [
  ["speechEnd", "speech end"],
  ["submit", "submitted"],
  ["understandStart", "understand →"],
  ["understandEnd", "understand ←"],
  ["trainsStart", "train search →"],
  ["trainsEnd", "train search ←"],
  ["resultsShown", "results shown"],
  ["questionShown", "question shown"],
  ["recoveryShown", "recovery shown"],
  ["spoke", "voice started"],
];

const PANEL_H = 108; // expanded panel height: the app above shrinks by this much, so nothing is covered
const OPEN_KEY = "cc.debug.open";

// Debug mode exists only for a visit opened with ?debug=1 in the address. A normal URL never shows it.
// In-app navigation keeps ?debug=1 in the address while the visit lasts.
let debugVisit: boolean | null = null;

/** Hidden timing panel: only when the address has ?debug=1. Collapsed pill by default; state kept for the session. */
export function DebugPanel() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const inUrl = params.get("debug") === "1";
  if (debugVisit === null && typeof window !== "undefined") debugVisit = inUrl;
  const on = Boolean(debugVisit);

  // keep ?debug=1 in the address after in-app navigation (links and the assistant's own navigation drop it)
  useEffect(() => {
    if (on && !inUrl) router.replace(`${pathname}?debug=1`, { scroll: false });
  }, [on, inUrl, pathname, router]);

  if (!on || !inUrl) return null;
  return <Panel pathname={pathname} />;
}

function Panel({ pathname }: { pathname: string }) {
  const s = useSyncExternalStore(debugSubscribe, debugState, debugState);
  const [open, setOpen] = useState(false);
  const pill = useRef<HTMLButtonElement>(null);
  const [bottom, setBottom] = useState<number | null>(null);

  useEffect(() => {
    try { setOpen(sessionStorage.getItem(OPEN_KEY) === "1"); } catch { /* ignore */ }
  }, []);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try { sessionStorage.setItem(OPEN_KEY, next ? "1" : "0"); } catch { /* ignore */ }
  };

  // expanded: the app frame gets shorter by the panel's height, so the panel never covers the app
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (open) { root.style.setProperty("--app-h", `calc(100dvh - ${PANEL_H}px)`); root.setAttribute("data-debug-open", ""); }
    else { root.style.removeProperty("--app-h"); root.removeAttribute("data-debug-open"); }
    return () => { root.style.removeProperty("--app-h"); root.removeAttribute("data-debug-open"); };
  }, [open]);

  // collapsed: bottom-left, above the bottom navigation, moved up until its whole tap area is clear of every control
  const place = useCallback(() => {
    const el = pill.current;
    if (!el || open) return;
    const H = window.innerHeight;
    const nav = document.querySelector(".phone nav") as HTMLElement | null;
    const header = document.querySelector(".phone header")?.getBoundingClientRect();
    let y = nav ? nav.getBoundingClientRect().top - 2 : H - 4; // bottom edge of the pill
    const phone = document.querySelector(".phone")?.getBoundingClientRect();
    const left = (phone?.left ?? 0) + 6;
    const W = 60, TAP = 44;
    const blockers = [...document.querySelectorAll(".phone nav, .phone header, .phone [aria-live], .phone button, .phone a[href], .phone input, .phone textarea, .phone [role=button], .phone [data-orb], .phone footer")]
      .filter((b) => b !== el && !el.contains(b))
      .map((b) => b.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0);
    const PILL = 26;
    const hits = (bottomY: number) => {
      const mid = bottomY - PILL / 2; // the 44 px tap area is centred on the 26 px pill
      const box = { l: left + W / 2 - Math.max(W, TAP) / 2, r: left + W / 2 + Math.max(W, TAP) / 2, t: mid - TAP / 2, b: mid + TAP / 2 };
      return blockers.some((r) => r.left < box.r && r.right > box.l && r.top < box.b && r.bottom > box.t);
    };
    let guard = 0;
    const top = (header?.bottom ?? 0) + 40;
    while (hits(y) && y > top && guard++ < 400) y -= 2;
    setBottom(Math.max(0, H - y));
  }, [open]);

  useEffect(() => {
    place();
    const t = setInterval(place, 500);
    window.addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    return () => {
      clearInterval(t);
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
    };
  }, [place, pathname]);

  const t0 = s.marks.speechEnd ?? s.marks.submit;
  if (!open) {
    return (
      <button
        ref={pill}
        type="button"
        onClick={toggle}
        aria-label="Open debug panel"
        data-debug="pill"
        className="fixed z-[70] flex h-[26px] w-[60px] items-center justify-center rounded-full bg-black/75 font-mono text-[11px] font-bold text-white"
        style={{ left: "max(6px, calc(50vw - 215px + 6px))", bottom: bottom ?? 96, visibility: bottom === null ? "hidden" : "visible" }}
      >
        ⏱ debug
      </button>
    );
  }
  return (
    <div
      role="status"
      data-debug="panel"
      className="fixed inset-x-0 bottom-0 z-[70] mx-auto w-full max-w-[430px] overflow-y-auto bg-[#111] px-3 pb-[max(6px,var(--safe-bottom))] pt-1.5 font-mono text-[10px] leading-[14px] text-white"
      style={{ height: PANEL_H }}
    >
      <button type="button" onClick={toggle} aria-label="Collapse debug panel" className="mb-0.5 flex h-[22px] items-center rounded-full bg-white/15 px-3 font-bold">
        ⏱ debug ▾ (tap to collapse)
      </button>
      <div className="grid grid-cols-2 gap-x-3 text-[9.5px] leading-[12px]">
        {ROWS.map(([k, label]) => (
          <div key={k} className="flex justify-between">
            <span className="text-white/70">{label}</span>
            <span>{s.marks[k] && t0 ? `${s.marks[k]! - t0 >= 0 ? "+" : ""}${s.marks[k]! - t0} ms` : "—"}</span>
          </div>
        ))}
      </div>
      <div className="mt-0.5 border-t border-white/20 pt-0.5 text-[9.5px] leading-[12px]">
        <div>audio unlocked: {s.audioUnlocked}</div>
        <div>last voice: {s.lastVoice}</div>
        <div>mic lang: {s.recognizer || "—"}</div>
        {s.notes.slice().reverse().map((n, i) => (
          <div key={i} className="break-words text-white/75">{n}</div>
        ))}
      </div>
    </div>
  );
}
