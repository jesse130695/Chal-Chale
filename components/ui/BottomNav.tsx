"use client";

import Link from "next/link";
import { AudioLines, Compass, MessageSquare, Mic, Ticket } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "./bits";

export type Tab = "assistant" | "chat" | "bookings" | "discover";

// Tab centres measured on the references at 390 px: 50, 125, (202 centre button), 273, 341
function TabLink({ href, label, active, icon, x }: { href: string; label: string; active: boolean; icon: ReactNode; x: number }) {
  return (
    <Link href={href} className={cx("press absolute bottom-[17px] flex min-h-11 w-[76px] -translate-x-1/2 flex-col items-center justify-end gap-1 pb-0.5", active ? "text-purple" : "text-ink-2")} style={{ left: `${(x / 390) * 100}%` }} aria-current={active ? "page" : undefined}>
      {icon}
      <span className="text-[12px] font-medium leading-4 tracking-[0.01em]">{label}</span>
    </Link>
  );
}

/** Bottom navigation: four tabs and a raised centre button that starts listening from any tab. */
export function BottomNav({ active, onCentre }: { active: Tab; onCentre: () => void }) {
  return (
    <nav className="relative z-20 shrink-0" style={{ paddingBottom: "var(--safe-bottom)" }}>
      <div className="relative h-20 bg-white/80 backdrop-blur-md" style={{ boxShadow: "0 -1px 0 rgba(83,65,205,.04), 0 -10px 28px rgba(83,65,205,.05)" }}>
        <TabLink x={50} href="/assistant" label="Assistant" active={active === "assistant"} icon={<Mic size={24} strokeWidth={1.9} aria-hidden />} />
        <TabLink x={125} href="/chat" label="Smart Chat" active={active === "chat"} icon={<MessageSquare size={24} strokeWidth={1.9} aria-hidden />} />
        <TabLink x={273} href="/bookings" label="Bookings" active={active === "bookings"} icon={<Ticket size={24} strokeWidth={1.9} aria-hidden />} />
        <TabLink x={341} href="/discover" label="Discover" active={active === "discover"} icon={<Compass size={24} strokeWidth={1.9} aria-hidden />} />
        <button
          type="button"
          aria-label="Start listening"
          onClick={onCentre}
          className="press absolute top-[-8px] flex size-14 -translate-x-1/2 items-center justify-center rounded-full text-white"
          style={{ left: `${(202 / 390) * 100}%`, background: "var(--purple-soft)", boxShadow: "0 10px 26px rgba(108,92,231,.38)" }}
        >
          <AudioLines size={25} strokeWidth={2.1} aria-hidden />
        </button>
      </div>
    </nav>
  );
}
