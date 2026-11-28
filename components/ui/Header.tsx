"use client";

import type { ReactNode } from "react";
import { Bell, ChevronLeft, EllipsisVertical, House, UserRound } from "lucide-react";
import { goHome } from "@/lib/voice/controller";
import { useRouter } from "next/navigation";
import { LogoTile } from "./Logo";
import { setState, useApp, type SheetKind } from "@/lib/store";
import { cx } from "./bits";

function openSheet(sheet: SheetKind) {
  setState({ sheet });
}

export function ProfileButton() {
  return (
    <button type="button" aria-label="Sample traveller profile" onClick={() => openSheet("profile")} className="press relative flex size-11 shrink-0 items-center justify-center rounded-full">
      <span className="flex size-8 items-center justify-center rounded-full bg-purple text-white">
        <UserRound size={17} strokeWidth={2.2} aria-hidden />
      </span>
    </button>
  );
}

export function BackCircle({ onClick, label = "Back", icon }: { onClick: () => void; label?: string; icon?: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="press flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-ink"
      style={{ boxShadow: "0 6px 18px rgba(83,65,205,.08)" }}
    >
      {icon ?? <ChevronLeft size={24} strokeWidth={2} aria-hidden />}
    </button>
  );
}

export function CircleButton({ onClick, label, children, className = "" }: { onClick: () => void; label: string; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cx("press flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-ink", className)}
      style={{ boxShadow: "0 6px 18px rgba(83,65,205,.08)" }}
    >
      {children}
    </button>
  );
}

/** Pattern A, row 1: logo, CHAL CHALE label, state title, bell, profile (Screens 2 and 4, Bookings, Discover). */
export function HeaderA({ title, children, menu = true }: { title: string; children?: ReactNode; menu?: boolean }) {
  const unread = useApp((s) => s.bookings.length);
  return (
    <header className="relative z-20 shrink-0" style={{ paddingTop: "var(--safe-top)" }}>
      <div className="flex h-16 items-center bg-white/75 pl-4 pr-[10px] backdrop-blur-md" style={{ boxShadow: "0 1px 0 rgba(83,65,205,.05), 0 6px 20px rgba(83,65,205,.04)" }}>
        <LogoTile size={32} />
        <div className="ml-2 -mt-[3px] min-w-0 flex-1">
          <p className="text-[11px] font-medium uppercase leading-[14px] tracking-[0.05em] text-[#6c6b79]">Chal Chale</p>
          <p className="font-display truncate text-[18.5px] font-semibold leading-[23px] tracking-[-0.02em] text-ink">{title}</p>
        </div>
        <HomeButton />
        {menu && (
          <button type="button" aria-label="Menu" onClick={() => openSheet("menu")} className="press flex h-11 w-9 shrink-0 items-center justify-center text-ink">
            <EllipsisVertical size={22} strokeWidth={2.2} aria-hidden />
          </button>
        )}
        <button type="button" aria-label="Demo booking updates" onClick={() => openSheet("bell")} className="press relative flex h-11 w-10 items-center justify-center text-ink">
          <Bell size={23} strokeWidth={1.8} aria-hidden />
          {unread > 0 && <span className="absolute right-[9px] top-[10px] size-2 rounded-full bg-[#E8577E] ring-2 ring-white" />}
        </button>
        <ProfileButton />
      </div>
      {children}
    </header>
  );
}

/** Pattern B: one row with back, logo, title, menu, profile (Screens 3, 5, 6, 7). */
export function HeaderB({ title, onBack, hideBack = false }: { title: string; onBack?: () => void; hideBack?: boolean }) {
  const router = useRouter();
  return (
    <header className="relative z-20 flex h-16 shrink-0 items-center gap-2 pl-4 pr-[10px]" style={{ paddingTop: "var(--safe-top)" }}>
      {!hideBack && <BackCircle onClick={onBack ?? (() => router.back())} />}
      <LogoTile size={32} />
      <h1 className="font-display min-w-0 flex-1 truncate text-[18.5px] font-semibold tracking-[-0.02em] text-ink">{title}</h1>
      <HomeButton />
      <button type="button" aria-label="Menu" onClick={() => openSheet("menu")} className="press flex h-11 w-9 shrink-0 items-center justify-center text-ink">
        <EllipsisVertical size={22} strokeWidth={2.2} aria-hidden />
      </button>
      <ProfileButton />
    </header>
  );
}

/** Home, visible on every screen: stops the microphone, speech and any search at once, then Voice Idle. */
export function HomeButton() {
  const router = useRouter();
  return (
    <button type="button" aria-label="Home" onClick={() => goHome((p) => router.push(p))} className="press flex h-11 w-9 shrink-0 items-center justify-center text-ink" data-home>
      <House size={21} strokeWidth={2.1} aria-hidden />
    </button>
  );
}
