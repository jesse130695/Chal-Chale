# Chal Chale: voice-first rail travel assistant (prototype)

**Bolo. Samjho. Book Karo.** Say or type a trip in Hindi, Hinglish or English, get 2 to 3 explained train options, and confirm a **demo booking**.
This is a prototype: trains, fares and seats are **sample data**, no payment is taken, and no real IRCTC ticket is booked.

Built from `docs/Chal_Chale_PRD_v1_1.pdf` and the seven reference screens in `docs/reference-screens/`.
Planning docs: `docs/ui-inventory.md`, `docs/build-plan.md`.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Postgres, RLS) · Gemini (`gemini-3.5-flash-lite` for
understanding, `gemini-3.8-flash-tts` with voice Sulafat for speech) · browser SpeechRecognition · Plus Jakarta Sans + Inter via `next/font/local`.

## Speech (free tier)

The Gemini key stays on the free tier (10 speech requests a day). So:
- **Gemini voice (Sulafat)** speaks only the fixed lines (phrase lines 1, 3, 9, 10, 13–18). Each is generated once and cached in
  Supabase Storage (`tts-cache`); `npx tsx scripts/warm-tts.ts https://chal-chale.vercel.app --check` lists which are cached.
- **Browser voice** speaks every line with trip details (results brief, summary, confirmation, repeat trip): a soft female
  hi-IN or en-IN voice where the device offers one, at normal speed (known male voices are skipped).
- If Gemini fails or the daily limit is reached, the browser voice speaks instead, silently, with no error on screen.
  After a 429 the server stops asking Gemini for an hour.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env` and fill in the values. `.env` is git-ignored. Only `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` reach the browser.
3. **Database:** open the Supabase SQL editor and run `supabase/migrations/0001_init.sql`, then `supabase/seed.sql`
   (or, once the tables exist, `npx tsx scripts/seed.ts`). The secret key cannot create tables through the REST API,
   so step 3 needs the SQL editor or a database connection string.
4. `npm run dev`, then open http://localhost:3000 in Chrome (Hindi speech recognition works best in Chrome).

## Scripts

| Command | What it does |
|---|---|
| `npm test` | Unit tests: slot extraction, fare maths, weekday, ranking, phrase file (every spoken line ≤ 25 words) |
| `npx tsx scripts/gen-seed.ts` | Regenerates `supabase/seed.sql` from `lib/sample-data.ts` |
| `NEXT_PUBLIC_QA_HOOKS=1 npm run build && npm start`, then `npx tsx scripts/qa/shoot.ts pass-N` and `python3 -I scripts/qa/compare.py pass-N` | Visual QA: screenshots at 390 px and comparisons with the references (`qa/`) |

## Environment variables

| Name | Where | Used for |
|---|---|---|
| `GEMINI_API_KEY` | server | `/api/understand`, `/api/speak` |
| `RAILCORE_API_KEY`, `RAILCORE_BASE_URL` | server | Rail Core adapter (`TRAIN_SOURCE=railcore`) |
| `SUPABASE_SECRET_KEY` | server | writes (sessions, demo bookings, TTS cache) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser + server | reads limited by RLS to the session's own rows |
| `TRAIN_SOURCE` | server | `sample` (default) or `railcore` (falls back to sample data) |
| `GEMINI_TEXT_MODEL`, `GEMINI_TTS_MODEL`, `GEMINI_TTS_VOICE` | server | optional model overrides |
| `GITHUB_TOKEN`, `VERCEL_TOKEN` | build agent only | never used by the app, never added to Vercel |

## Assets

- `public/images/orb-*.png`, `train-vande-bharat.png`: extracted from the reference renders and upscaled 2×
  (the PRD's starter crops were not supplied). Replace with original high-resolution renders when available (PRD O6).
- `public/images/varanasi-ghats.jpg`: **placeholder crop from reference image 05; licence unknown.** Replace before any
  public use with a licensed or free photo, for example Wikimedia Commons “Varanasi Sunrise.jpg” by Jay.Jarosz (CC BY-SA 4.0,
  attribution required), and record its source here.
- Logo: original vector mark in `components/ui/Logo.tsx` and `public/icon.svg`.
