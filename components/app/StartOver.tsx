"use client";

import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { cx } from "@/components/ui/bits";
import { requestStartOver } from "@/lib/voice/controller";

/** Visible "Start over" on the recovery and "no trains" screens (asks first if a train is selected, not booked). */
export function StartOverButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => requestStartOver((p) => router.push(p))}
      className={cx("press inline-flex min-h-11 items-center gap-2 rounded-full bg-lav-50 px-4 text-[14px] font-semibold text-purple", className)}
    >
      <RotateCcw size={16} strokeWidth={2.2} aria-hidden />
      Start over
    </button>
  );
}
