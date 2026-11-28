"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { debugState, debugSubscribe, type MarkKey } from "@/lib/debug";

const ROWS: [MarkKey, string][] = [
  ["speechEnd", "speech end"],
  ["submit", "submitted"],
  ["processing", "processing shown"],
  ["understandStart", "understand →"],
  ["understandEnd", "understand ←"],
  ["trainsStart", "train search →"],
  ["trainsEnd", "train search ←"],
  ["resultsShown", "results shown"],
  ["questionShown", "question shown"],
  ["recoveryShown", "recovery shown"],
];

/** Hidden timing panel: open the app with ?debug=1 (kept for the visit). */
export function DebugPanel() {
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(true);
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search).get("debug");
      if (q === "1") sessionStorage.setItem("cc.debug", "1");
      if (q === "0") sessionStorage.removeItem("cc.debug");
      setOn(sessionStorage.getItem("cc.debug") === "1");
    } catch { /* ignore */ }
  }, []);
  const s = useSyncExternalStore(debugSubscribe, debugState, debugState);
  if (!on) return null;
  const t0 = s.marks.speechEnd ?? s.marks.submit;
  return (
    <div className="pointer-events-auto absolute right-1 top-[calc(var(--safe-top)+68px)] z-[70] w-[188px] rounded-xl bg-black/80 p-2 font-mono text-[10px] leading-[14px] text-white" role="status">
      <button type="button" onClick={() => setOpen(!open)} className="w-full text-left font-bold">⏱ debug {open ? "▾" : "▸"}</button>
      {open && (
        <>
          {ROWS.map(([k, label]) => (
            <div key={k} className="flex justify-between">
              <span>{label}</span>
              <span>{s.marks[k] && t0 ? `${s.marks[k]! - t0 >= 0 ? "+" : ""}${s.marks[k]! - t0} ms` : "—"}</span>
            </div>
          ))}
          <div className="mt-1 border-t border-white/20 pt-1">
            <div>audio unlocked: {s.audioUnlocked ? "yes" : "no"}</div>
            <div className="break-words">last voice: {s.lastVoice}</div>
            <div>mic lang: {s.recognizer || "—"}</div>
            {s.notes.map((n, i) => <div key={i} className="break-words text-white/70">{n}</div>)}
          </div>
        </>
      )}
    </div>
  );
}
