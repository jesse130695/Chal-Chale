"use client";

import Image from "next/image";
import type { VoiceState } from "@/lib/types";

export type OrbState = "idle" | "listening" | "processing" | "responding";

export function orbStateFor(v: VoiceState): OrbState {
  if (v === "listening") return "listening";
  if (v === "processing") return "processing";
  if (v === "responding") return "responding";
  return "idle";
}

/**
 * The one orb component. Idle look (Screen 2): calm pastel glass sphere in a white-ringed grey-lilac disc.
 * Listening look (Screen 3): vivid sphere in a white circle with a pink ring and lilac glow.
 * Processing and responding use the idle look with a pulse / motion that follows the real speech output level.
 * `size` is the outer frame: idle disc diameter, or the pink ring diameter when listening.
 */
export function Orb({ state, size, level = 0 }: { state: OrbState; size: number | string; level?: number }) {
  if (state === "listening") return <ListeningOrb size={size} level={level} />;
  return <IdleOrb size={size} state={state} level={level} />;
}

function IdleOrb({ size, state, level }: { size: number | string; state: OrbState; level: number }) {
  const lvl = state === "responding" ? level : 0;
  return (
    <div className="relative" style={{ width: size, height: size }} data-orb={state}>
      {/* soft purple glow below the frame */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2"
        style={{
          width: "105%",
          height: "42%",
          bottom: "-16%",
          background: "radial-gradient(50% 50% at 50% 50%, rgba(140,120,245,.55) 0%, rgba(160,140,250,.26) 45%, rgba(170,150,250,0) 75%)",
          filter: "blur(6px)",
          transform: `translateX(-50%) scale(${1 + lvl * 0.12})`,
          opacity: state === "processing" ? 1 : 0.9,
          animation: state === "processing" ? "orb-pulse 1.6s ease-in-out infinite" : undefined,
        }}
      />
      <div className="absolute inset-0" style={{ animation: "orb-float 6s ease-in-out infinite" }}>
        <Image src="/images/orb-idle-disc.png" alt="" aria-hidden width={708} height={708} priority className="absolute inset-0 size-full select-none" draggable={false} />
        <div
          className="absolute"
          style={{ width: "60.5%", height: "60.5%", left: "19.75%", top: "19.75%", transform: `scale(${1 + lvl * 0.07})`, transition: "transform 90ms linear" }}
        >
          <Image
            src="/images/orb-idle-sphere.png"
            alt=""
            aria-hidden
            width={428}
            height={428}
            priority
            className="size-full select-none rounded-full"
            draggable={false}
            style={{
              animation: state === "processing" ? "orb-spin 5s linear infinite" : "orb-turn 9s ease-in-out infinite",
            }}
          />
        </div>
      </div>
    </div>
  );
}

function ListeningOrb({ size, level }: { size: number | string; level: number }) {
  // white circle ≈217 of 255 (85.1 %), sphere ≈152 of 255 (59.6 %)
  const l = Math.min(1, level);
  return (
    <div className="relative" style={{ width: size, height: size }} data-orb="listening">
      {/* lilac glow beyond the ring */}
      <div aria-hidden className="pointer-events-none absolute rounded-full" style={{ inset: "-16%", background: "radial-gradient(closest-side, rgba(246,239,252,1) 62%, rgba(236,226,250,.55) 80%, rgba(246,239,252,0) 100%)", transform: `scale(${1 + l * 0.08})`, transition: "transform 80ms linear" }} />
      {/* pulsing ring that follows the microphone level */}
      <div aria-hidden className="pointer-events-none absolute inset-0 rounded-full" style={{ border: "3px solid rgba(239,216,239,.9)", animation: "ring-pulse 1.8s ease-out infinite", opacity: 0.4 + l * 0.6 }} />
      {/* pink ring */}
      <div aria-hidden className="absolute inset-0 rounded-full" style={{ background: "radial-gradient(closest-side, #F1DDF0 82%, #EFD8EF 90%, rgba(239,216,239,.55) 97%, rgba(239,216,239,0) 100%)", transform: `scale(${1 + l * 0.05})`, transition: "transform 80ms linear", boxShadow: "0 18px 40px rgba(170,140,240,.18)" }} />
      {/* white circle with the vivid sphere */}
      <div className="absolute" style={{ width: "85.1%", height: "85.1%", left: "7.45%", top: "7.45%" }}>
        <Image src="/images/orb-listening-disc.png" alt="" aria-hidden width={788} height={788} priority className="absolute inset-0 size-full select-none" draggable={false} />
        <div className="absolute" style={{ width: "70%", height: "70%", left: "15%", top: "15%", transform: `scale(${1 + l * 0.06})`, transition: "transform 80ms linear" }}>
          <Image src="/images/orb-listening-sphere.png" alt="" aria-hidden width={552} height={552} priority className="size-full select-none rounded-full" draggable={false} style={{ animation: "orb-turn 7s ease-in-out infinite" }} />
        </div>
      </div>
    </div>
  );
}
