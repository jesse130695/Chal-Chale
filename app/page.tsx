"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Mic, Sparkles, Ticket, Zap } from "lucide-react";
import { LogoTile } from "@/components/ui/Logo";
import { IconCircle, PrimaryButton } from "@/components/ui/bits";
import { fit } from "@/lib/fit";
import { initSession } from "@/lib/engine";
import { logEvent } from "@/lib/events";

const REF_H = 1018; // reference render height for Screen 1

const FEATURES = [
  { tone: "lav" as const, icon: <Mic size={18} strokeWidth={2} className="text-purple" aria-hidden />, title: "Natural Voice Discovery", sub: "Speak in Hindi, Hinglish or English" },
  { tone: "pink" as const, icon: <Zap size={17} strokeWidth={2} className="text-ink-2" aria-hidden />, title: "Instant Vande Bharat & Express", sub: "Sample availability, quotas & seat status" },
  { tone: "blue" as const, icon: <Ticket size={18} strokeWidth={2} className="text-ink-2" aria-hidden />, title: "Frictionless 1-Tap Booking", sub: "Simulated checkout, no real ticket" },
];

export default function Welcome() {
  const router = useRouter();
  const g = (min: number, max: number) => fit(min, max, REF_H);
  return (
    <main
      className="absolute inset-0 flex flex-col items-center overflow-y-auto px-4 no-scrollbar"
      style={{ background: "linear-gradient(180deg, var(--grad-pink) 0%, var(--grad-lavender) 52%, var(--grad-blue) 100%)", paddingTop: `calc(var(--safe-top) + ${g(16, 32)})`, paddingBottom: `calc(var(--safe-bottom) + ${g(18, 38)})` }}
    >
      <LogoTile size={56} radius={16} shadow />
      <h1 className="font-display text-center text-[26px] font-medium uppercase leading-[34px] tracking-[0.06em] text-ink" style={{ marginTop: g(10, 16.5) }}>
        Chal Chale
      </h1>
      <p className="font-display text-center text-[18px] font-semibold leading-[26px] tracking-[-0.02em] text-purple" style={{ marginTop: g(2, 5) }}>
        Bolo. Samjho. Book Karo.
      </p>
      <span className="mt-0 inline-flex h-8 items-center gap-1.5 rounded-full bg-white/85 px-[14px] text-[12.4px] text-ink-2" style={{ marginTop: g(10, 12), boxShadow: "0 6px 18px rgba(83,65,205,.06)" }}>
        <Sparkles size={16} strokeWidth={2} className="text-purple" aria-hidden />
        AI-Powered Voice Train Booking
      </span>

      <div className="relative shrink-0 bg-white" style={{ width: g(240, 320), height: g(240, 320), marginTop: g(10, 16), boxShadow: "0 22px 40px -12px rgba(83,65,205,.28)" }}>
        <Image src="/images/train-vande-bharat.png" alt="Vande Bharat train illustration" fill sizes="320px" priority className="object-cover" />
      </div>

      <span className="inline-flex h-[26px] items-center gap-1.5 rounded-full bg-white/90 px-[11px] text-[11.8px] italic text-ink-2" style={{ marginTop: g(14, 31), boxShadow: "0 6px 18px rgba(83,65,205,.06)" }}>
        <span className="size-2 rounded-full bg-purple" aria-hidden />
        “Kal subah Varanasi ke liye Vande Bharat”
      </span>

      <ul className="w-full space-y-[10px]" style={{ marginTop: g(12, 25) }}>
        {FEATURES.map((f) => (
          <li key={f.title} className="flex h-16 items-center gap-3 rounded-[20px] bg-[#F8F8FE]/80 px-3" style={{ boxShadow: "0 8px 24px rgba(83,65,205,.06)", border: "1px solid rgba(255,255,255,.7)" }}>
            <IconCircle size={36} tone={f.tone}>{f.icon}</IconCircle>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold leading-5 text-ink">{f.title}</p>
              <p className="truncate text-[14px] leading-5 text-ink-2">{f.sub}</p>
            </div>
          </li>
        ))}
      </ul>

      <PrimaryButton
        className="h-[60px] shrink-0 text-[18px] font-medium"
        style={{ marginTop: g(12, 18) }}
        onClick={() => {
          void initSession();
          logEvent("voice_entry_shown", {});
          router.push("/assistant");
        }}
      >
        <span className="font-display tracking-[-0.01em]">Get Started</span>
      </PrimaryButton>

      <div className="flex items-center gap-1.5" style={{ marginTop: g(12, 17) }} aria-hidden>
        <span className="h-2 w-6 rounded-full bg-purple" />
        <span className="size-2 rounded-full" style={{ background: "var(--dot-idle)" }} />
        <span className="size-2 rounded-full" style={{ background: "var(--dot-idle)" }} />
      </div>
      <p className="text-center text-[11.8px] leading-[18px] tracking-[0.01em] text-ink-2" style={{ marginTop: g(10, 15) }}>
        Simulated booking prototype for Indian travellers
      </p>
    </main>
  );
}
