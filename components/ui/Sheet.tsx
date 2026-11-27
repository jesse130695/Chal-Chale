"use client";

import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

/** Bottom sheet used by the bell, profile, sliders, ⋮ menu, seat picker and modify sheet. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="absolute inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-[#191B27]/30" style={{ animation: "fade-in 160ms ease-out" }} onClick={onClose} />
      <div className="relative max-h-[82%] overflow-y-auto rounded-t-[28px] bg-white px-5 pb-[calc(20px+var(--safe-bottom))] pt-3" style={{ animation: "sheet-up 220ms cubic-bezier(.2,.8,.2,1)", boxShadow: "0 -12px 40px rgba(83,65,205,.14)" }}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-lav-200" aria-hidden />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-[18px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="press flex size-11 items-center justify-center rounded-full bg-lav-50 text-ink">
            <X size={20} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function SheetRow({ icon, title, subtitle, onClick, right, active }: { icon?: ReactNode; title: string; subtitle?: string; onClick?: () => void; right?: ReactNode; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`press mb-2 flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left ${active ? "bg-lav-200" : "bg-lav-50"} disabled:cursor-default`}
    >
      {icon && <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-purple">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-ink">{title}</span>
        {subtitle && <span className="mt-0.5 block text-[13px] leading-[18px] text-ink-2">{subtitle}</span>}
      </span>
      {right}
    </button>
  );
}
