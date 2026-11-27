"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ArrowRight, ChevronRight, Info } from "lucide-react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/** White status pill: dot + text */
export function StatusPill({ children, dot = "var(--purple)", className = "", style }: { children: ReactNode; dot?: string | false; className?: string; style?: React.CSSProperties }) {
  return (
    <span className={cx("inline-flex items-center gap-2 rounded-full bg-white", className)} style={{ boxShadow: "0 4px 14px rgba(83,65,205,.06)", ...style }}>
      {dot && <span className="inline-block size-2 shrink-0 rounded-full" style={{ background: dot }} />}
      {children}
    </span>
  );
}

/** Lavender info chip: icon + text */
export function InfoChip({ icon, children, className = "", onClick, tone = "lav", title }: { icon?: ReactNode; children: ReactNode; className?: string; onClick?: () => void; tone?: "lav" | "white" | "pink"; title?: string }) {
  const bg = tone === "white" ? "bg-white" : tone === "pink" ? "bg-pink-50" : "bg-lav-100";
  const Tag = onClick ? "button" : "span";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      title={title}
      className={cx("inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full", bg, onClick && "press cursor-pointer", className)}
    >
      {icon}
      {children}
    </Tag>
  );
}

export function PrimaryButton({
  children,
  arrow = true,
  square = false,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { arrow?: boolean; square?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        "press btn-gradient flex w-full items-center justify-center gap-2.5 text-white disabled:opacity-60",
        square ? "rounded-none" : "rounded-full",
        className,
      )}
      style={{ boxShadow: "var(--shadow-btn)", ...(rest.style ?? {}) }}
    >
      {children}
      {arrow && <ArrowRight size={20} strokeWidth={2.2} aria-hidden />}
    </button>
  );
}

export function SecondaryButton({ children, className = "", chevron = true, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { chevron?: boolean }) {
  return (
    <button type="button" {...rest} className={cx("press flex w-full items-center justify-center gap-2 rounded-full bg-lav-50 font-semibold text-purple", className)}>
      {children}
      {chevron && <ChevronRight size={18} strokeWidth={2.2} aria-hidden />}
    </button>
  );
}

/** Pink demo notice with caps heading */
export function DemoNotice({ heading, children, square = false, compact = false, className = "" }: { heading?: string; children: ReactNode; square?: boolean; compact?: boolean; className?: string }) {
  return (
    <div className={cx("flex bg-pink-50", compact ? "gap-3 px-4 pb-[15px] pt-[17px]" : "gap-3 px-5 py-4", square ? "rounded-none" : "rounded-2xl", className)}>
      <Info size={compact ? 17 : 20} strokeWidth={1.9} className="mt-0.5 shrink-0 text-ink-2" aria-hidden />
      <div>
        {heading && <p className={cx("font-bold uppercase tracking-[0.02em] text-ink", compact ? "text-[11px]" : "text-[12px]")}>{heading}</p>}
        <p className={cx("mt-0.5 text-ink-2", compact ? "text-[14px] leading-[19.5px]" : "text-[15px] leading-[1.5]")}>{children}</p>
      </div>
    </div>
  );
}

export function LoadingDots({ className = "" }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1", className)} aria-label="Loading">
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-1.5 rounded-full bg-purple" style={{ animation: `dot-bounce 1s ${i * 0.15}s infinite ease-in-out` }} />
      ))}
    </span>
  );
}

/** Coloured icon circle used by try-saying chips, feature cards and option rows */
export function IconCircle({ size, tone, children, className = "" }: { size: number; tone: "lav" | "pink" | "blue"; children: ReactNode; className?: string }) {
  const bg = tone === "lav" ? "var(--lav-200)" : tone === "pink" ? "var(--pink-100)" : "var(--blue-100)";
  return (
    <span className={cx("inline-flex shrink-0 items-center justify-center rounded-full", className)} style={{ width: size, height: size, background: bg }}>
      {children}
    </span>
  );
}
