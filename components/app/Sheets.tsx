"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Armchair, Bell, House, CalendarDays, Check, CircleHelp, Gauge, Languages, RotateCcw, Ticket, TrainFront, Volume2, VolumeX } from "lucide-react";
import { Sheet, SheetRow } from "@/components/ui/Sheet";
import { bookingView, resetConversation, runSearch, saveSession, setSeat } from "@/lib/engine";
import { longDate, rupees, seatLabel, todayIST } from "@/lib/format";
import { setState, useApp, getState } from "@/lib/store";
import { speak, stopSpeaking, unlockAudio } from "@/lib/voice/player";
import { goHome, requestStartOver, startOver } from "@/lib/voice/controller";
import type { ClassCode, Traveller } from "@/lib/types";

const close = () => setState({ sheet: null });

export function Sheets() {
  const sheet = useApp((s) => s.sheet);
  if (!sheet) return null;
  switch (sheet) {
    case "bell": return <BellSheet />;
    case "profile": return <ProfileSheet />;
    case "settings": return <SettingsSheet />;
    case "startover": return <StartOverSheet />;
    case "menu": return <MenuSheet />;
    case "help": return <HelpSheet />;
    case "seat": return <SeatSheet />;
    case "modify": return <ModifySheet />;
    case "plus": return <PlusSheet />;
    case "catering": return <CateringSheet />;
    default: return null;
  }
}

function BellSheet() {
  const bookings = useApp((s) => s.bookings);
  const router = useRouter();
  return (
    <Sheet title="Demo booking updates" onClose={close}>
      {bookings.length === 0 ? (
        <p className="rounded-2xl bg-lav-50 px-4 py-4 text-[14px] leading-5 text-ink-2">No updates yet. Your demo bookings will appear here. No real tickets are booked.</p>
      ) : (
        bookings.slice(0, 5).map((b) => (
          <SheetRow
            key={b.reference}
            icon={<Bell size={18} aria-hidden />}
            title={`${b.reference} saved`}
            subtitle={`${b.train.name} · ${longDate(b.date)} · Demo booking only`}
            onClick={() => { close(); router.push(`/bookings/${b.reference}`); }}
          />
        ))
      )}
    </Sheet>
  );
}

function ProfileSheet() {
  const t = useApp((s) => s.traveller);
  return (
    <Sheet title="Sample profile" onClose={close}>
      <p className="mb-3 text-[13px] text-ink-2">This sample traveller is used for demo bookings. Edit any field.</p>
      <TravellerForm value={t} onSave={(v) => { setState({ traveller: v }); saveSession(); close(); }} />
    </Sheet>
  );
}

function TravellerForm({ value, onSave }: { value: Traveller; onSave: (t: Traveller) => void }) {
  const [v, setV] = useState<Traveller>(value);
  const field = "mt-1 block h-11 w-full rounded-xl border border-lav-200 bg-white px-3 text-[15px] text-ink outline-none focus:border-purple";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...v, firstName: v.firstName.trim() || value.firstName, lastName: v.lastName.trim() });
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="text-[12px] font-medium text-ink-2">First name<input className={field} value={v.firstName} onChange={(e) => setV({ ...v, firstName: e.target.value })} maxLength={30} /></label>
        <label className="text-[12px] font-medium text-ink-2">Last name<input className={field} value={v.lastName} onChange={(e) => setV({ ...v, lastName: e.target.value })} maxLength={30} /></label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-[12px] font-medium text-ink-2">Age<input className={field} type="number" min={1} max={120} value={v.age} onChange={(e) => setV({ ...v, age: Math.max(1, Math.min(120, Number(e.target.value) || v.age)) })} /></label>
        <label className="text-[12px] font-medium text-ink-2">Gender
          <select className={field} value={v.gender} onChange={(e) => setV({ ...v, gender: e.target.value as Traveller["gender"] })}>
            <option>Male</option><option>Female</option><option>Other</option>
          </select>
        </label>
      </div>
      <label className="block text-[12px] font-medium text-ink-2">Meal preference
        <select className={field} value={v.meal} onChange={(e) => setV({ ...v, meal: e.target.value as Traveller["meal"] })}>
          <option>Veg</option><option>Non-veg</option><option>No meal</option>
        </select>
      </label>
      <button type="submit" className="press btn-gradient h-12 w-full rounded-full text-[16px] font-semibold text-white">Save</button>
    </form>
  );
}

function SettingsSheet() {
  const settings = useApp((s) => s.settings);
  const set = (p: Partial<typeof settings>) => { setState({ settings: { ...getState().settings, ...p } }); saveSession(); };
  return (
    <Sheet title="Language and voice" onClose={close}>
      <p className="mb-2 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-2"><Languages size={15} className="text-purple" aria-hidden />Reply language</p>
      <div className="mb-4 grid grid-cols-3 gap-2">
        {([["auto", "Same as mine"], ["hi", "Hindi / Hinglish"], ["en", "English"]] as const).map(([k, label]) => (
          <button key={k} type="button" onClick={() => set({ replyLang: k })} className={`press min-h-11 rounded-2xl px-2 text-[13px] font-semibold ${settings.replyLang === k ? "bg-purple text-white" : "bg-lav-50 text-ink"}`}>{label}</button>
        ))}
      </div>
      <p className="mb-2 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-2"><Gauge size={15} className="text-purple" aria-hidden />Voice speed</p>
      <div className="mb-4 grid grid-cols-3 gap-2">
        {([0.85, 1, 1.15] as const).map((r) => (
          <button key={r} type="button" onClick={() => set({ speed: r })} className={`press min-h-11 rounded-2xl text-[14px] font-semibold ${settings.speed === r ? "bg-purple text-white" : "bg-lav-50 text-ink"}`}>{r.toFixed(r === 1 ? 1 : 2)}×</button>
        ))}
      </div>
      <TestSound />
      <SheetRow
        icon={settings.speaker ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}
        title={settings.speaker ? "Spoken replies on" : "Spoken replies off"}
        subtitle="Replies are always written in the chat"
        onClick={() => { if (settings.speaker) stopSpeaking("pause"); set({ speaker: !settings.speaker }); }}
        right={<span className={`h-7 w-12 rounded-full p-1 transition ${settings.speaker ? "bg-purple" : "bg-lav-200"}`}><span className={`block size-5 rounded-full bg-white transition ${settings.speaker ? "translate-x-5" : ""}`} /></span>}
      />
    </Sheet>
  );
}

/** "Test sound": the browser voice for the selected reply language and speed, started inside the tap. */
function TestSound() {
  const settings = useApp((s) => s.settings);
  const [playing, setPlaying] = useState(false);
  const test = () => {
    unlockAudio({ skipSynth: true }); // the test line itself starts the voice inside this tap
    const en = settings.replyLang === "en";
    setPlaying(true);
    void speak({ text: "Namaste, main Chal Chale hoon.", lang: en ? "english" : "hinglish", rate: settings.speed, immediate: true }).finally(() => setPlaying(false));
  };
  return (
    <div className="mb-3">
      <button type="button" onClick={test} className="press flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-lav-50 text-[14px] font-semibold text-purple" data-sound="test">
        <Volume2 size={17} strokeWidth={2.2} aria-hidden />
        {playing ? "Playing…" : "Test sound"}
      </button>
      <p className="mt-1.5 text-center text-[12px] leading-[16px] text-ink-2">Can&apos;t hear this? Check your volume and silent mode.</p>
    </div>
  );
}

/** "Start over" while a selected train is not booked yet: asked in the app, never with a browser popup. */
function StartOverSheet() {
  const router = useRouter();
  return (
    <Sheet title="Start a new search?" onClose={close}>
      <p className="mb-4 text-[14px] leading-[21px] text-ink-2">Start a new search? Your current trip details will be cleared.</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={close} className="press min-h-11 rounded-2xl bg-lav-50 text-[14px] font-semibold text-ink">Cancel</button>
        <button type="button" onClick={() => startOver((p) => router.push(p))} className="press min-h-11 rounded-2xl bg-purple text-[14px] font-semibold text-white">Start over</button>
      </div>
    </Sheet>
  );
}

function MenuSheet() {
  const router = useRouter();
  return (
    <Sheet title="Menu" onClose={close}>
      <SheetRow icon={<House size={18} aria-hidden />} title="Home" subtitle="Back to the voice assistant. Your conversation stays." onClick={() => goHome((p) => router.push(p))} />
      <SheetRow icon={<RotateCcw size={18} aria-hidden />} title="Start over" subtitle="Clears this trip and chat. Demo bookings stay in Bookings." onClick={() => requestStartOver((p) => router.push(p))} />
      <SheetRow icon={<CircleHelp size={18} aria-hidden />} title="Help" subtitle="How this prototype works" onClick={() => setState({ sheet: "help" })} />
    </Sheet>
  );
}

function HelpSheet() {
  return (
    <Sheet title="Help" onClose={close}>
      <div className="space-y-3 text-[14px] leading-[21px] text-ink-2">
        <p>Say or type your trip in Hindi, Hinglish or English, for example “Delhi se Varanasi, 20 December ko”. Chal Chale shows a few explained trains, you pick one, review it and confirm.</p>
        <p>This is a prototype. Trains, fares and seats are sample data, the booking is a saved demo booking, no payment is taken and no real ticket is booked. Never share payment details here.</p>
        <p>Tatkal, cancellations, refunds and PNR services are not part of this prototype.</p>
      </div>
    </Sheet>
  );
}

function SeatSheet() {
  const s = useApp((x) => x);
  const v = bookingView(s);
  if (!v) return null;
  return (
    <Sheet title="Pick a seat (sample)" onClose={close}>
      <p className="mb-3 text-[13px] text-ink-2">{v.train.name} · {v.cls.longLabel} ({v.classCode}). Sample seats, not live availability.</p>
      {v.cls.seats.map((seat) => (
        <SheetRow key={seat.id} icon={<Armchair size={18} aria-hidden />} title={seatLabel(seat)} active={seat.id === v.seat.id} onClick={() => { setSeat(seat.id); close(); }} right={seat.id === v.seat.id ? <Check size={20} className="text-purple" aria-hidden /> : undefined} />
      ))}
    </Sheet>
  );
}

function ModifySheet() {
  const s = useApp((x) => x);
  const router = useRouter();
  const v = bookingView(s);
  const [tab, setTab] = useState<"passenger" | "trip">("passenger");
  const [date, setDate] = useState(s.trip.date ?? "");
  if (!v) return null;
  const changeClass = (code: ClassCode) => {
    const cls = v.train.classes.find((c) => c.code === code)!;
    setState({ trip: { ...getState().trip, classCode: code, seatId: cls.seats[0].id } });
    saveSession();
    close();
  };
  return (
    <Sheet title="Modify details" onClose={close}>
      <div className="mb-4 grid grid-cols-2 gap-2 rounded-full bg-lav-50 p-1">
        {(["passenger", "trip"] as const).map((k) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`press min-h-10 rounded-full text-[14px] font-semibold ${tab === k ? "bg-white text-purple shadow-sm" : "text-ink-2"}`}>{k === "passenger" ? "Passenger" : "Train, class, date"}</button>
        ))}
      </div>
      {tab === "passenger" ? (
        <TravellerForm value={s.traveller} onSave={(t) => { setState({ traveller: t }); saveSession(); close(); }} />
      ) : (
        <div>
          <SheetRow icon={<TrainFront size={18} aria-hidden />} title="Change train" subtitle="Back to the train options" onClick={() => { close(); setState({ trip: { ...getState().trip, trainNumber: undefined } }); router.push("/chat"); }} />
          <p className="mb-2 mt-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-2">Class on {v.train.name}</p>
          {v.train.classes.map((c) => (
            <SheetRow key={c.code} icon={<Ticket size={18} aria-hidden />} title={`${c.longLabel} (${c.code})`} subtitle={`₹${rupees(c.base + c.catering + c.surcharge)} per passenger · sample`} active={c.code === v.classCode} onClick={() => changeClass(c.code)} />
          ))}
          <p className="mb-2 mt-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-2">Travel date</p>
          <div className="flex gap-2">
            <label className="flex h-12 flex-1 items-center gap-2 rounded-2xl bg-lav-50 px-3"><CalendarDays size={18} className="text-purple" aria-hidden />
              <input type="date" aria-label="Travel date" className="w-full bg-transparent text-[15px] text-ink outline-none" min={todayIST()} value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            <button type="button" disabled={!date || date === s.trip.date} onClick={() => { setState({ trip: { ...getState().trip, date, trainNumber: undefined, seatId: undefined } }); close(); void runSearch("chat"); }} className="press btn-gradient h-12 rounded-2xl px-5 text-[15px] font-semibold text-white disabled:opacity-50">Search</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function PlusSheet() {
  const s = useApp((x) => x);
  const [date, setDate] = useState(s.trip.date ?? "");
  const classes: [ClassCode, string][] = [["CC", "AC Chair Car"], ["EC", "Executive Chair Car"], ["3A", "3rd AC Tier"], ["2A", "2nd AC Tier"], ["SL", "Sleeper"]];
  const ready = Boolean(s.trip.from && s.trip.to);
  return (
    <Sheet title="Add to your request" onClose={close}>
      <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-2">Add date</p>
      <div className="mb-4 flex gap-2">
        <label className="flex h-12 flex-1 items-center gap-2 rounded-2xl bg-lav-50 px-3"><CalendarDays size={18} className="text-purple" aria-hidden />
          <input type="date" aria-label="Travel date" className="w-full bg-transparent text-[15px] text-ink outline-none" min={todayIST()} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button type="button" disabled={!date} onClick={() => { setState({ trip: { ...getState().trip, date, trainNumber: undefined } }); close(); if (ready) void runSearch("chat"); }} className="press btn-gradient h-12 rounded-2xl px-5 text-[15px] font-semibold text-white disabled:opacity-50">{ready ? "Search" : "Set"}</button>
      </div>
      <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-2">Change class</p>
      {classes.map(([code, label]) => (
        <SheetRow key={code} icon={<Ticket size={18} aria-hidden />} title={`${label} (${code})`} active={s.trip.classCode === code} onClick={() => { setState({ trip: { ...getState().trip, classCode: code, trainNumber: undefined } }); close(); if (ready && getState().trip.date) void runSearch("chat"); }} />
      ))}
    </Sheet>
  );
}

function CateringSheet() {
  const s = useApp((x) => x);
  const v = bookingView(s);
  return (
    <Sheet title="Catering charges" onClose={close}>
      <p className="text-[14px] leading-[21px] text-ink-2">
        {v?.train.cateringMeals
          ? `${v.train.name} includes ${v.train.cateringMeals.toLowerCase()} in the fare (sample data). The meal follows your profile preference: ${s.traveller.meal}.`
          : "This train has no catering charge in the sample data."}
      </p>
    </Sheet>
  );
}
