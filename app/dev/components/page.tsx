"use client";

import { notFound } from "next/navigation";
import { Check, Keyboard, Mic, Pause, TrainFront, Volume2 } from "lucide-react";
import { HeaderA, HeaderB } from "@/components/ui/Header";
import { BottomNav } from "@/components/ui/BottomNav";
import { Orb } from "@/components/ui/Orb";
import { MicButton, RoundButton } from "@/components/ui/controls";
import { DemoNotice, IconCircle, InfoChip, LoadingDots, PrimaryButton, SecondaryButton, StatusPill } from "@/components/ui/bits";
import { AssistantBubble, AssistantRow, UserBubble } from "@/components/chat/Bubbles";
import { LogoTile } from "@/components/ui/Logo";

/** Phase 1 gate: every shared component on one page (development only). */
export default function ComponentSheet() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_QA_HOOKS !== "1") notFound();
  const noop = () => undefined;
  return (
    <main className="no-scrollbar absolute inset-0 overflow-y-auto bg-page pb-10">
      <HeaderA title="Voice Idle" />
      <div className="mt-2"><HeaderB title="Booking Summary" onBack={noop} /></div>
      <div className="space-y-5 px-4 pt-4">
        <div className="flex items-end justify-around">
          <LogoTile size={56} radius={16} shadow />
          <LogoTile size={32} />
        </div>
        <div className="flex justify-around">
          <Orb state="idle" size={150} />
          <Orb state="listening" size={150} level={0.3} />
        </div>
        <div className="flex items-center justify-center gap-[11px]">
          <RoundButton label="Speaker" onClick={noop}><Volume2 size={22} aria-hidden /></RoundButton>
          <MicButton onClick={noop} />
          <RoundButton label="Keyboard" onClick={noop}><Keyboard size={22} aria-hidden /></RoundButton>
        </div>
        <div className="flex items-center justify-center gap-6">
          <RoundButton size={48} tone="lav" label="Pause" onClick={noop}><Pause size={24} aria-hidden /></RoundButton>
          <MicButton size={70} onClick={noop} />
          <RoundButton size={48} tone="lav2" label="Done" onClick={noop}><Check size={24} className="text-purple" aria-hidden /></RoundButton>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusPill className="h-7 px-3 text-[15px] font-medium">Listening…</StatusPill>
          <InfoChip className="h-7 px-3 text-[13px] font-medium" icon={<TrainFront size={15} className="text-purple" aria-hidden />}>NDLS → BSB</InfoChip>
          <IconCircle size={28} tone="lav"><Mic size={15} className="text-purple" aria-hidden /></IconCircle>
          <IconCircle size={28} tone="pink"><Mic size={15} aria-hidden /></IconCircle>
          <IconCircle size={28} tone="blue"><Mic size={15} aria-hidden /></IconCircle>
          <LoadingDots />
        </div>
        <PrimaryButton className="h-[60px] text-[18px] font-medium">Get Started</PrimaryButton>
        <PrimaryButton square className="h-[52px] text-[16px] font-semibold">Confirm Demo Booking</PrimaryButton>
        <SecondaryButton className="h-11 text-[16px]">Select Kashi Express</SecondaryButton>
        <DemoNotice heading="Prototype demonstration mode" square>This is a simulated booking interface for demonstration purposes.</DemoNotice>
      </div>
      <div className="mt-5 space-y-4">
        <AssistantRow><AssistantBubble time={new Date().toISOString()}>Namaste! 🙏 How can I help you plan your journey today?</AssistantBubble></AssistantRow>
        <UserBubble text="Delhi se Varanasi, 20 December ko." time={new Date().toISOString()} />
      </div>
      <div className="relative mt-6"><BottomNav active="assistant" onCentre={noop} /></div>
    </main>
  );
}
