# Chal Chale: build plan

Source of truth: `docs/Chal_Chale_PRD_v1_1.pdf` (PRD v1.1) and `docs/reference-screens/` (7 images).
Order of authority: images (look, wording) → PRD UI section tokens and D-list → PRD behaviour/scope/data → PRD "Voice persona and tone" for speech.

## 1. Stack

| Layer | Choice | Notes |
|---|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 | one route per screen, client state in a React store |
| Fonts | Plus Jakarta Sans (headings, numbers) + Inter (body), `next/font/local` from `@fontsource-variable/*` files | nothing fetched at run time (fonts.googleapis.com is also blocked in the build workspace) |
| Icons | `lucide-react` | stroke icons matching the references |
| Database | Supabase Postgres via `@supabase/supabase-js` | server writes with the secret key; browser reads with the publishable key under RLS |
| Understanding | Gemini `gemini-3.5-flash-lite` (latest stable Flash-Lite on ai.google.dev/gemini-api/docs/models, checked 27 Nov 2026), `generateContent` with JSON output | server only (`/api/understand`) |
| Speech out | Gemini `gemini-3.8-flash-tts` via the Interactions API (`POST /v1beta/interactions`), voice `Sulafat`, style in `annotations[].type=speech_metadata` | server only (`/api/speak`); browser `speechSynthesis` fallback |
| Speech in | Web Speech API `SpeechRecognition` (`hi-IN` / `en-IN`), Web Audio `AnalyserNode` for level | Chrome recommended (PRD) |
| Train data | adapter: Rail Core (`https://ir.railcore.tech/v1/routes/trains`, header `X-RailCore-Key`) or labelled sample data | every result carries `source` |
| Hosting | Vercel | app keys in project env; GitHub/Vercel tokens never in the app |
| QA | Playwright (Chromium) screenshots at 390 × 844 and 390 × 1018; Pillow side-by-side and 50 % overlay; Vitest for logic | `qa/` |

Model names are read from env (`GEMINI_TEXT_MODEL`, `GEMINI_TTS_MODEL`, `GEMINI_TTS_VOICE`) with the defaults above.

## 2. Routes

| Path | Screen | Header | Bottom nav |
|---|---|---|---|
| `/` | 1 Welcome | none | no |
| `/assistant` | 2 Voice idle (and processing/responding states) | A "Voice Idle" | yes |
| `/assistant/listening` | 3 Voice listening | B "Voice Listening" | no |
| `/chat` | 4 Smart Chat + trains | A "Smart Chat" | yes |
| `/booking/summary` | 5 Booking Summary | B "Booking Summary" | no |
| `/booking/confirmed` | 6 Booking Confirmed | B (no back) | no |
| `/assistant/recovery` | 7 Voice Error / Recovery | B "Voice Error" | no |
| `/bookings`, `/bookings/[ref]` | Bookings tab, booking detail | A "Bookings" / B | yes / no |
| `/discover` | Discover tab | A "Discover" | yes |
| `/dev/components` | component sheet (Phase 1 gate only) | — | — |

Server routes: `/api/session` (GET/POST), `/api/understand` (POST), `/api/trains` (POST), `/api/demo-booking` (POST), `/api/bookings` (GET), `/api/speak` (POST → `audio/wav`).

## 3. Tables (Supabase, RLS on)

```
sessions       id uuid pk, messages jsonb, trip jsonb, mode text ('voice'|'chat'), settings jsonb, updated_at timestamptz
sample_trains  id serial, name, number unique, runs_on int[] (0=Sun), from_code, from_name, to_code, to_name,
               departure time, arrival time, arrival_day_offset int, platform text, classes jsonb, route text, has_catering bool
demo_bookings  id uuid pk, reference text unique ('CC-DEMO-0001'), session_id uuid, train jsonb, route text, journey_date date,
               class_code text, seat text, quota text, passengers jsonb, fare jsonb, total int, source text, created_at timestamptz
demo_booking_seq  sequence for the reference number
```
RLS: browser (anon role, publishable key) may `select` only rows whose `id` / `session_id` equals the `x-session-id` request header
(`current_setting('request.headers')`). No insert/update/delete policies for anon: all writes go through server routes with the secret key.
`next_demo_reference()` SQL function returns `CC-DEMO-` + lpad(nextval, 4).

## 4. One trip object, one fare calculation

`lib/trip.ts` holds the `Trip` type (from, to, date, class, passengers, selected train, seat, quota, traveller) and
`lib/fare.ts` holds `fareFor(train, classCode, passengers)` → `{ base, catering, surcharge, convenience: 0, perPassenger, total }`.
Every screen, every spoken line and the saved booking read from these. Weekday, "Sun, 20 Dec", "Sunday, 20 Dec 2026", 12-hour and
24-hour times and durations are formatted in `lib/format.ts` from the same values (20 Dec 2026 → Sunday, computed, never typed).

## 5. Components (built once)

`HeaderA`, `HeaderB`, `BottomNav`, `Orb`, `MicButton`, `RoundButton`, `StatusPill`, `InfoChip`, `TrySayingChip`, `PrimaryButton`,
`SecondaryButton`, `DemoNotice`, `AssistantBubble`, `UserBubble`, `VoiceBriefPlayer`, `TrainCard`, `TimelineBox`, `Sheet`
(bottom sheet used by bell, profile, sliders, ⋮, seat picker, modify), `LoadingDots`, `Logo`.

## 6. Voice

- `lib/voice/phrases.ts`: the 18 lines with id, Hinglish (Roman), Hindi (Devanagari) and English, placeholders filled from the trip object.
- `/api/speak`: text ≤ 300 chars, language, optional phrase id → WAV. Fixed lines 1, 3, 9, 10, 13–18 cached in Supabase Storage
  bucket `tts-cache` (key = hash of model + voice + style + text); lines with placeholders generated per request.
- Client `speech.ts`: Web Audio playback with analyser (drives the responding orb), playback rate 0.85 / 1.0 / 1.15, stop within
  300 ms on mic / pause / done, 2.5 s timeout → `speechSynthesis` fallback (female hi-IN / en-IN voice where available).
- Speaker off → no `/api/speak` calls. Typed input → text only (voice brief still playable).
- Events (`tts_requested`, `tts_played`, `tts_cache_hit`, `tts_fallback`, `speech_interrupted`) logged as counts with characters, no text.

## 7. Conflicts found and how they are resolved

| # | Conflict | Resolution |
|---|---|---|
| K1 | Screen 5: PRD gives radius 16/14 for time box, grid cells, passenger block, notice; the image shows **square** inner boxes, total band, notice, companion row and a **square** Confirm button | Image wins (component shape). Screen 6 reuses Screen 5 styles, so its notice and Done button are square too. Main card and banner stay rounded ≈28 as in the image |
| K2 | Voice brief radius: PRD ≈24, image ≈14 | Image (≈14) |
| K3 | Screen 4 cards, voice brief and bubbles start at x≈55 (after the avatar column), PRD silent | Image |
| K4 | Image 06 shows a large pale circle behind the Screen 2 controls; image 02 does not | Image 02 is the reference; 06 is for measurements only (PRD reference map) |
| K5 | Screen 7 avatar: PRD "rounded-square", image shows a circle | Image (circle) |
| K6 | Tatkal reply: PRD 6.2 on-screen string vs phrase 13 spoken string | On screen: "Tatkal assist is not in this prototype. I can search normal trains instead." Spoken: phrase 13. Offer a normal search |
| K7 | Journey A asks for chair car, but the Screen 4 reference (typed "Delhi se Varanasi, 20 December ko.", no class) shows a CC and a 3A card | Class is a hard filter when given (PRD key logic). With no class each train shows its primary class (Vande Bharat CC, Kashi 3A), which is what the reference shows; QA uses the reference request |
| K8 | Rail Core results cannot reproduce the PRD's fixed Journey A numbers (₹1,815 etc.) and only return a total fare | Adapter built; `TRAIN_SOURCE=sample` (default) uses labelled sample data, `TRAIN_SOURCE=railcore` tries Rail Core first and falls back to sample data on failure/empty. Rail Core results are labelled "Rail Core" and show the total only. Decision for Jesse Robert |
| K9 | Starter crops in `assets/` (PRD 10) were not supplied | Cropped from the reference images myself into `docs/assets/` |
| K10 | Varanasi photo must be licensed/free; image hosts are unreachable from the build workspace | Uses the reference crop as the PRD fallback; flagged in README and the final report until a licensed photo is supplied |
| K11 | Screen 1 at 844 px must fit 1018 px of content | Train image shrinks first (320 → min 240), then gaps tighten (layout fit computed from viewport height) |
| K12 | Chip in Screen 3 "CC / Executive" | D9 → "CC • Chair Car" |
| K13 | Reference timestamps 09:41 / 09:42 AM | Real message times are shown (the reference values were the capture time) |

## 8. D-list (applied exactly) and open decisions (defaults)

D1–D11 applied as written in PRD UI section A (see final report). O1 static dots · O2 D-list applied · O3 seat sheet on Screen 5 ·
O4 Screen 6 / Bookings / Discover built from the other screens · O5 Plus Jakarta Sans + Inter · O6 built from the screenshots ·
O7 references in `docs/reference-screens/`, crops in `docs/assets/`.

## 9. Phases and gates

0 docs → 1 foundation + component sheet screenshot → 2 screens + qa/ side-by-sides (≥2 passes each) → 3 Supabase + trains + booking
(Journey A by tap, survives refresh) → 4 voice + understanding (A, B, C by voice and typing) → 5 states and recovery → 6 QA checklists,
push, deploy, live test.

**Blocked in this workspace (reported 27 Nov 2026):** network policy returns 403 for `*.supabase.co`, `generativelanguage.googleapis.com`,
`api.vercel.com` and `ir.railcore.tech`; the git proxy refuses pushes to `jesse130695/Chal-Chale` until the GitHub account is linked.
Gates 3, 4 and 6 cannot pass until these are opened.
