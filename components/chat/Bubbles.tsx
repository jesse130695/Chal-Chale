"use client";

import { CheckCheck, Volume2 } from "lucide-react";
import type { ReactNode } from "react";
import { clockTime } from "@/lib/format";
import { cx } from "@/components/ui/bits";

export function BotAvatar() {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-purple text-white" aria-hidden>
      {/* train front, filled, as in the reference avatar */}
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2c-4 0-8 .5-8 4v9.5A3.5 3.5 0 0 0 7.5 19L6 20.5v.5h2.2l2-2h3.6l2 2H18v-.5L16.5 19a3.5 3.5 0 0 0 3.5-3.5V6c0-3.5-4-4-8-4ZM7.5 17a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3.5-6H6V6h5v5Zm2 0V6h5v5h-5Zm3.5 6a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
      </svg>
    </span>
  );
}

/** White assistant bubble (radius ≈20) with the purple train avatar in the left column. */
export function AssistantRow({ children, time, avatar = true, className = "" }: { children: ReactNode; time?: string; avatar?: boolean; className?: string }) {
  return (
    <div className={cx("anim-bubble flex gap-[7px] pl-4 pr-4", className)}>
      <div className="w-8 shrink-0 pt-[5px]">{avatar && <BotAvatar />}</div>
      <div className="min-w-0 flex-1">
        {children}
        {time && <span className="sr-only">{time}</span>}
      </div>
    </div>
  );
}

export function AssistantBubble({ children, time, wide = false, spoken }: { children: ReactNode; time?: string; wide?: boolean; spoken?: string }) {
  return (
    <div className={cx("rounded-[20px] bg-white px-[17px] pb-3 pt-[18px] text-[16px] leading-6 text-ink", wide ? "w-full" : "w-fit max-w-[266px]")} style={{ boxShadow: "0 10px 30px rgba(83,65,205,.06)" }}>
      {children}
      {spoken && (
        <p className="mt-2 flex items-start gap-1.5 text-[13px] leading-[18px] text-ink-2">
          <Volume2 size={14} className="mt-0.5 shrink-0 text-purple" aria-label="Spoken" />
          {spoken}
        </p>
      )}
      {time && <p className="mt-1 text-[12px] leading-4 text-muted">{clockTime(time)}</p>}
    </div>
  );
}

/** Lavender user bubble, right aligned, timestamp and purple double tick under it. */
export function UserBubble({ text, time }: { text: string; time: string }) {
  return (
    <div className="anim-bubble flex flex-col items-end pl-20 pr-4">
      <div className="max-w-[294px] rounded-[14px] bg-lav-200 px-[17px] py-[16px] text-[16px] leading-6 text-[#252463]">{text}</div>
      <p className="mt-1.5 flex items-center gap-1.5 text-[12px] leading-4 text-muted">
        {clockTime(time)}
        <CheckCheck size={16} strokeWidth={2} className="text-purple" aria-label="Sent" />
      </p>
    </div>
  );
}
