# Chal Chale: UI inventory

Every visible element on every screen, top to bottom, measured from the reference images scaled to 390 px wide
(`docs/reference-screens/`). Coordinates are y positions in CSS px at 390 px width (≈, measured from screenshots).
Tokens refer to `app/globals.css` (PRD UI section 3). D-numbers are the PRD wording replacements.

Reference scale factors to 390 px: 01 ×0.636 (390×1018) · 02 ×0.621 (390×994) · 03 ×0.552 (390×884) ·
04 ×1.026 (390×1642) · 05 ×0.867 (390×1387) · 06 ×1.0 (390×993) · 07 ×0.622 (390×995).

---

## Shared components

| Component | Look | Behaviour |
|---|---|---|
| Header A, row 1 (64 px) | logo tile 32 px at x16; label "CHAL CHALE" 11 px caps `--muted` tracked; state title 18 px / 600 Jakarta `--ink`; bell icon 24 px `--ink` at x≈316; profile circle 32 px `--purple` with white user icon at x 342–374 | bell → demo updates sheet; profile → sample traveller sheet (editable) |
| Header A, row 2 (≈56 px) | white 44 px back circle (soft shadow) at x16; centre block; white 44 px right circle at x330 | back → previous screen |
| Header B (one row, ≈64 px) | white 44 px back circle; 32 px logo; title 18 px / 600 never cut; ⋮ 24 px; 32 px purple profile circle | ⋮ → Reset conversation, Help |
| Bottom nav (80 px) | near-white bar, soft top edge; tabs Assistant (mic), Smart Chat (bubble), centre 56 px `--purple-soft` circle with white waveform raised ≈28 px above bar, Bookings (ticket), Discover (compass); icon 24 px, label 12 px; active `--purple`, inactive `--ink-2` | tabs navigate; centre starts listening from any tab |
| Mic button | 76 px `--purple` circle, white mic 30 px, halo ring 96 px (`rgba(83,65,205,.14)`), soft purple shadow | start/stop listening; stops speech within 300 ms |
| Side control | 50 px circle; white on Screen 2, `--lav-100` on Screen 3 (48 px) | per screen |
| Orb | one component, `state` = idle / listening / processing / responding (see below) | idle float + gentle rotation; listening scale/glow from real mic level; processing pulse; responding follows real output level |
| Status pill | white, fully rounded, dot + text | display |
| Info chip | `--lav-100`, icon + 13 px / 500 text, 28 px tall | display / tap to correct (Screen 3) |
| Primary button | full width, gradient `135deg #6C5CE7 → #5341CD`, white text, arrow; fully rounded on Screen 1 (60 px); square corners on Screens 5/6 (52 px) as in the reference | action |
| Secondary button | `--lav-50` face, `--purple` text, fully rounded, chevron | action |
| Demo notice | `--pink-50` box, info icon, caps 12 px / 700 heading, 15 px body | display |
| Assistant bubble | white, radius ≈20, 32 px `--purple` avatar with white train icon to the left (x16) | — |
| User bubble | `--lav-200`, radius ≈20, right aligned, 12 px muted timestamp + purple double tick under it | — |

### Orb looks
- **idle (Screen 2, image 02):** frame ≈220 px; white ring ≈4 px; inner disc grey-lilac (`#CECFD5` → `#EFE2F5`, light from the right); pastel glass sphere ≈136 px with white/cyan/lilac ribbons, centred slightly low; soft purple glow under the frame. Faint bright dot at the left edge of the disc.
- **listening (Screen 3, image 03):** pink ring `#EFD8EF` ≈255 px (≈20 px thick, soft), white circle ≈217 px, lilac glow `#F6EFFC` beyond; vivid sphere ≈152 px (deep purple, magenta, cyan, swirl), reflection under the sphere.
- **processing / responding:** idle look; pulse / output-level motion.

---

## Screen 1: Welcome (image 01; viewport 390 × 1018 reference, must fit 390 × 844 without scrolling)

Background: full-height gradient `--grad-pink #FED8E3` (top) → `--grad-lavender #DFD7F6` (middle) → `--grad-blue #DCEFFC` (bottom).

| # | Element | Text | Token / size | y (≈) | Behaviour |
|---|---|---|---|---|---|
| 1 | Logo tile | real logo (train + voice mark) | white 56 px, radius 16, purple-tinted shadow | 32–88 | — |
| 2 | Brand | CHAL CHALE | 28 px Jakarta 500–600 caps, tracking ≈0.06em, `--ink` | 112–132 | — |
| 3 | Tagline | Bolo. Samjho. Book Karo. | 20 px / 600 Jakarta, `--purple` | 148–164 | — |
| 4 | Pill | ✦ AI-Powered Voice Train Booking | white, 32 px, 13 px Inter `--ink-2`, sparkle icon `--purple` | 182–214 (x 74–316) | — |
| 5 | Train image | Vande Bharat illustration on white | ≈320 × 320 (x 35–355), sharp corners, purple-tinted shadow below | 230–550 | shrinks first (min 240) |
| 6 | Quote pill | “Kal subah Varanasi ke liye Vande Bharat” | white, 26 px, italic 12 px `--ink-2`, purple dot 8 px | 579–599 (x 58–332) | — |
| 7 | Feature card 1 | Natural Voice Discovery / Speak in Hindi, Hinglish or English [D1] | `--card-tint #F6F6FE` (translucent white), 64 px, radius 20; 36 px icon circle `--lav-200` with purple mic; title 15 px / 600 `--ink`; subtitle 14 px `--ink-2` | 612–676 | — |
| 8 | Feature card 2 | Instant Vande Bharat & Express / Sample availability, quotas & seat status [D1] | pink circle `--pink-100`, bolt `--ink-2` | 686–750 | — |
| 9 | Feature card 3 | Frictionless 1-Tap Booking / Simulated checkout, no real ticket [D1] | blue circle `#D6EAF8`, ticket icon `--ink-2` | 760–824 | — |
| 10 | Button | Get Started → | 60 px, fully rounded, gradient, 18 px / 500 white, purple shadow | 864–924 (x 16–374) | opens Screen 2, creates session |
| 11 | Page dots | — | 24×8 pill `--purple` + two 8 px `#C9C7FE`, 6 px gap | 958–966 | static indicator (O1) |
| 12 | Footer | Simulated booking prototype for Indian travellers | 13 px Inter `--ink-2`, tracking 0.01em | 984–996 | — |

## Screen 2: Voice Assistant, idle (images 02 and 06)

Background `--page #FBF8FF` with `--glow-blush #FCECF6` radial glow at top-left fading out by y≈500. Header A, title "Voice Idle".

| # | Element | Text | Token / size | y (≈) | Behaviour |
|---|---|---|---|---|---|
| 1 | Header A row 1 | CHAL CHALE / Voice Idle (title follows voice state) | see shared | 0–64 | bell, profile |
| 2 | Row 2 centre | ● Voice Assistant | dot 8 px `--purple`, 18 px / 600 Jakarta | 80 | — |
| 3 | Row 2 pill | 文A English & Hindi Enabled | `--lav-100`, 20 px tall, 12 px / 500 `--ink-2`, translate icon `--purple` | 97–115 | — |
| 4 | Row 2 right | sliders icon in white 44 px circle | — | 67–111 | opens sheet: reply language, voice speed (0.85 / 1.0 / 1.15) |
| 5 | Orb (idle) | — | frame 220 px centred | 143–363 | float |
| 6 | Headline | Where would you like to travel today? | 26 px / 34 Jakarta 600 `--ink`, tracking −0.02em, 2 lines | 385–453 | — |
| 7 | Supporting | Just speak naturally. I'll help you find your train, check quotas, and seat availability. | 16 px / 26 Inter `--ink-2`, 2 lines | 458–508 | — |
| 8 | Label | 💡 TRY SAYING | 12 px caps tracked 0.08em `--ink-2`, bulb `--purple` | 532–548 | — |
| 9 | Chip 1 | “Delhi se Varanasi kal subah” · Ask | white 50 px, fully rounded, x 25–365; 28 px `--lav-200` circle with purple mic; phrase 15 px / 600 `--ink`; Ask 13 px / 600 `--purple` | 560–610 | sends phrase as spoken |
| 10 | Chip 2 | “Mumbai to Goa Vande Bharat on Sunday” · Ask [D11] | pink circle, train icon `--ink-2` | 622–672 | sends phrase |
| 11 | Chip 3 | “Check Tatkal seats for Bangalore” · Ask | blue circle, seat icon `--ink-2` | 684–734 | Tatkal reply (on screen: "Tatkal assist is not in this prototype. I can search normal trains instead."; spoken: phrase 13) |
| 12 | Controls | speaker · mic · keyboard | 50 / 76 / 50 px, centres 87 px apart (x 108, 195, 282) | centre ≈800 | speaker toggles spoken replies (icon shows state); mic → permission → Screen 3; keyboard → Screen 4 |
| 13 | Caption | Tap mic to speak or tap keyboard for smart chat | 13 px Inter `--ink-2` (muted tone) | 860–872 | — |
| 14 | Bottom nav | Assistant active | 80 px | 914–994 | — |

At 844 px tall the orb frame shrinks (min 180) and gaps tighten; nothing is removed.

## Screen 3: Voice Assistant, listening (image 03)

Background `--page`, no glow. Header B "Voice Listening" (title follows state: Voice Listening / Voice Processing). No bottom nav.

| # | Element | Text | Token / size | y (≈) | Behaviour |
|---|---|---|---|---|---|
| 1 | Header B | ‹ · logo · Voice Listening · ⋮ · profile | — | 8–56 | back → Screen 2 (stops listening) |
| 2 | Status pill left | ● Listening… | white 28 px, dot `--purple`, 15 px / 500 `--ink` | 74–102 (x 16–125) | — |
| 3 | Status pill right | 🇮🇳 Hindi / English Mix | white 28 px, flag, 14 px / 500 `--ink-2` | 74–102 (x 221–374) | — |
| 4 | Orb (listening) | — | ring 255 / white 217 / sphere 152, centre y≈280 | 150–406 | scale/glow from mic level; rings pulse |
| 5 | Waveform pill | 11 bars | white 135×38, radius 19; bars 3 px wide, purple `#5341CD`, mauve `#7B5A6E`, charcoal `#4A4E5A` | 422–458 | heights follow mic level |
| 6 | Transcript card | LIVE SPEECH TRANSCRIPTION | white, radius 22, ≈161 px, soft shadow; label 11 px caps tracked `--ink-2` with speaking-person icon `--purple` | 502–662 | — |
| 7 | Transcript text | “Delhi se Varanasi, 20 December ko… AC Chair Car chahiye” | 20 px / 30 Jakarta 500 `--ink`; stations `--purple` 600; date `--pink-100` bg radius 8; class `--lav-200` bg radius 8 | 540–600 | tap a token to correct it |
| 8 | Status line | ● Listening to you… Keep speaking or tap done. · ⌫ | 14 px Inter `--ink-2`; clear icon 24 px `--ink` | 606–636 | ⌫ clears transcript |
| 9 | Chip row | 🚆 NDLS → BSB · 📅 Sun, 20 Dec [D4] · 💺 CC • Chair Car [D9] | `--lav-100` 28 px, 13 px / 500 `--ink`, icons `--purple`, scrolls sideways | 674–702 | chips appear as each slot is understood |
| 10 | Control bar | ⏸ · mic · ✓ | white bar 92 px radius 46 (x 16–374); pause 48 px `--lav-100`; mic 76 px; done 48 px `--lav-200` with purple check | 730–822 | pause keeps transcript; done → understand → Screen 4 or one question |
| 11 | Status line | ⟳ AI is processing your journey parameters… | 13 px / 500 `--ink-2`, refresh icon `--purple` | 832–846 | — |

## Screen 4: Smart Chat + trains (image 04)

Background `--page`. Header A "Smart Chat". Chat scrolls; composer fixed above the bottom nav (Smart Chat active).

| # | Element | Text | Token / size | y (≈) | Behaviour |
|---|---|---|---|---|---|
| 1 | Row 2 centre | Smart Chat [Live] / ● AI Train Concierge • Hindi & English | 18 px / 600; Live pill `--lav-100` 12 px / 600 `--purple`; sub-line 12 px `--ink-2` with 6 px purple dot | 68–108 | — |
| 2 | Row 2 right | अ / A pill · ⋮ circle | pill `--lav-100` 13 px `--purple`; ⋮ white 44 px | 68–108 | toggle reply language; menu |
| 3 | Assistant bubble 1 | Namaste! 🙏 How can I help you plan your journey today? · 09:41 AM | white radius 20, 16 px / 24 Inter `--ink`; time 12 px `--muted`; avatar 32 px at x16 | 115–213 (x 55–320) | — |
| 4 | User bubble | Delhi se Varanasi, 20 December ko. · 09:42 AM ✓✓ | `--lav-200`, 16 px `--ink` (navy tone); ticks `--purple` | 230–322 (x 80–374) | carried over from voice |
| 5 | Assistant bubble 2 | Got it! Found **{n} direct trains** for Sun, 20 Dec. Here are the top recommendations for you: [D2, D4] | `{n} direct trains` in `--purple` | 335–500 (x 55–374) | — |
| 6 | Route chip | ⟲ New Delhi (NDLS) → Varanasi Jn (BSB) | `--lav-100`, 13 px / 500 | 467–500 | — |
| 7 | Voice brief | ▶ · ● AI VOICE BRIEF · Vande Bharat is fastest wit… · 0:14 · 14 bars | `--dark-card #2E303C`, radius ≈14 (image), play 40 px white; label 11 px caps white; title 15 px white ellipsis; duration pill rgba(255,255,255,.12); bars white/lilac, played bars pink | 503–606 (x 56–374) | plays real speech; ≤14 s |
| 8 | Train card 1 | VANDE BHARAT EXP / (22436) / Runs: Daily except Thu · ⚡ Fastest • 8h 00m | white radius 24, padding 16; name 18 px / 700 caps Jakarta; number 14 px `--ink-2`; runs 14 px; badge `--lav-100` 13 px `--purple` | 620–1000 (x 55–374) | — |
| 9 | Timeline box | 06:00 NDLS New Delhi · 8 hrs nonstop · Plat 16 · 14:00 BSB Varanasi Jn | `--lav-50` radius 16; times 28 px / 500 Jakarta; code 14 px / 600; city 14 px `--muted`; dot–line–arrow–line–dot `--purple` | 760–855 | duration computed |
| 10 | Class row | CC (Chair Car) / ₹1,815 per passenger [D5] · ● Confirmed • AVL 42 | 17 px / 600; fare 14 px `--ink-2`; chip `--lav-100`, green dot, 14 px / 600 green `#1E8E5A` | 862–905 | — |
| 11 | Reason box | ⭐ Recommended: Fastest of the trains shown, and breakfast is included. [D3] | `--pink-50 #FFF3F8` radius 14, 13 px | 915–960 | built from fields |
| 12 | Primary (card) | Select Train & Pick Seats → | 44 px, fully rounded, gradient `#5644D0`, white 16 px / 600 | 978–1020 | select → Screen 5 |
| 13 | Train card 2 | KASHI V. EXPRESS / (14258) / Runs: Daily · ☾ Overnight • 13h 40m | as card 1 | 1025–1395 | — |
| 14 | Timeline 2 | 21:25 NDLS New Delhi · Overnight Sleep · Plat 5 · 11:05 BSB Next day arrival | dots grey `#6B6E7A` | 1150–1218 | — |
| 15 | Class row 2 | 3A (3rd AC Tier) / ₹1,210 per passenger · ● RAC 12 • Sample [D6] | chip `--pink-50`, orange dot `#F59E0B`, 14 px `--ink-2` | 1232–1270 | — |
| 16 | Info box | 🛏 Best for peaceful sleep. Save hotel costs and wake up fresh in Varanasi. | `--lav-50` radius 16, 14 px | 1282–1322 | — |
| 17 | Secondary | Select Kashi Express › | `--lav-50` 44 px, `--purple` 16 px / 600 | 1330–1375 | select → Screen 5 |
| 18 | Show more | Show more trains | secondary style | — | reveals card 3+ |
| 19 | Quick chips | Food Options · Compare Fares · Tatkal Availability | white 32 px pills, icon `--purple`, 14 px / 500, scroll sideways | 1420–1450 | food card; compare card; Tatkal reply |
| 20 | Composer | + · Type train, city, or date… · mic | white 56 px radius 28; + 40 px `--lav-100`; placeholder 17 px `--muted`; mic 44 px `--purple-face` | 1462–1512 | + → Add date / Change class; mic → Screen 3 |
| 21 | Bottom nav | Smart Chat active | 80 px | 1555–1642 | — |

## Screen 5: Booking Summary (image 05)

Background `--page`. Header B "Booking Summary". Scrolls; sticky footer. **Inner boxes, total band, notice, companion row and the Confirm button have square corners in the reference** (main white card and banner are rounded ≈28).

| # | Element | Text | Token / size | y (≈) | Behaviour |
|---|---|---|---|---|---|
| 1 | Step row | ● STEP 3 OF 3 • REVIEW · 🔒 Demo Session [D7] | 11 px caps 600 `--purple` tracked; right 12 px `--ink-2` | 72–86 | — |
| 2 | Banner | 🌅 Destination: Holy City of Varanasi · 8h Direct | ≈112 px, radius 28, photo, dark bottom gradient, white 14 px / 600; pill rgba(255,255,255,.25) 13 px | 94–206 (x 16–374) | — |
| 3 | Main card | — | white radius 28, padding 18, soft shadow | 222–1180 (x 16–374) | — |
| 4 | Train row | 🚆 Vande Bharat Express · #22436 | 40 px `--lav-200` circle; 19 px / 600 Jakarta; chip `--lav-100` 13 px / 700 `--purple` | 242–276 | — |
| 5 | Pills row | ✓ Sample Data • Demo [D7] · Speed: Up to 130 km/h | pink `--pink-100` 13 px / 600 `--ink`; right 12 px `--ink-2` | 282–300 | — |
| 6 | Time box | 06:00 AM / New Delhi (NDLS) · 8h 00m · ●▷● · Non-stop [D10] · 02:00 PM / Varanasi Jn (BSB) · 📅 Sunday, 20 Dec 2026 [D4] | `--lav-50`, square; times 20 px / 600 Jakarta; stations 12 px `--ink-2`; duration 11 px `--purple`; date 15 px `--ink` | 318–444 | — |
| 7 | Grid 2×2 | Boarding Station — Platform 16 (NDLS) · Travel Class — AC Chair Car (CC) · Quota Applied — General Quota (GN) · Allocated Seat — C4 - 42 (Window) | `--lav-50` cells, square, ≈80 px; label 11 px `--ink-2`; value 13 px / 600 `--ink` (seat `--purple`) with 16 px icon | 455–630 | seat cell → seat sheet |
| 8 | Passenger block | RS · Rajesh Sharma · 34 yrs • Male • Indian · Primary Traveler · 🍴 Veg Meal Included · ↑ Auto-Upgradation: Yes | `--lav-50` square; white 36 px initials circle `--purple`; name 15 px / 600; meta 12 px `--ink-2`; pill white 12 px `--purple`; chips white 12 px | 645–770 | via Modify sheet |
| 9 | Fare summary | 🧾 Fare Summary · Base Passenger Fare ₹1,420.00 · Catering Charges (Breakfast + Lunch) ⓘ ₹330.00 · Superfast & Reservation Surcharge ₹65.00 · IRCTC Convenience Fee (Simulated Waiver) FREE | heading 15 px / 600 with purple receipt icon; rows 14 px `--ink-2`, values 14 px `--ink`; FREE `--purple` | 790–960 | ⓘ explains catering |
| 10 | Total band | Total Amount / Inclusive of all demo taxes · ₹1,815 | `--lav-50` full-bleed band; 15 px / 600; 11 px `--ink-2`; total 34 px / 700 Jakarta `--purple` | 965–1040 | — |
| 11 | Demo notice | ⓘ PROTOTYPE DEMONSTRATION MODE · This is a simulated booking interface for demonstration purposes. No real payment, bank debit, or IRCTC ticket booking is processed. | `--pink-50 #FFECF2`, square; heading 12 px caps 700; body 15 px `--ink-2` | 1060–1170 | — |
| 12 | Companion row | 🎧 24x7 AI Travel Companion · Ask about your trip by voice (demo) [D8] · › | white, square, 56 px; 36 px `#D6EAF8` icon circle; 13 px / 600; 13 px `--ink-2` | 1218–1275 | → Screen 2 |
| 13 | Sticky CTA | Confirm Demo Booking → | 52 px, square, gradient, white 16 px / 600 | 1297–1350 (x 16–374) | creates demo booking → Screen 6 |
| 14 | Modify link | ✎ Modify Passenger or Train Details | 13 px / 500 `--ink-2` | 1362–1376 | sheet: name, age, gender, meal; change train; change class/date |

## Screen 6: Booking Confirmed (no reference; PRD 6.6)

`--page`, Pattern B spacing without back button (logo, title "Booking Confirmed", ⋮, profile).
1. White 96 px badge, soft green check (draws in once), faint concentric ring, one non-repeating sparkle.
2. "Booking Confirmed!" 26 px / 600; "Your demo booking is successful." 16 px `--ink-2`.
3. White card radius 24: purple pill "CC-DEMO-0001" + copy icon; rows: Vande Bharat Express #22436; NDLS 06:00 AM → BSB 02:00 PM · 8h 00m; Sunday, 20 Dec 2026; AC Chair Car (CC); Seat C4 - 42 (Window); Rajesh Sharma; total ₹1,815 (34 px / 700 `--purple`).
4. Demo notice: "Demo booking only. No actual railway ticket has been booked or issued."
5. Primary "Done" (as Confirm Demo Booking) and link "View in Bookings".
Behaviour: Done → Screen 2, conversation reset; booking stays in Bookings. Copy copies the reference.

## Screen 7: Voice Error / Recovery (image 07)

`--page`. Header B "Voice Error". No bottom nav. Everything fits the width (reference is cut at the right; not copied).

| # | Element | Text | Token / size | y (≈) | Behaviour |
|---|---|---|---|---|---|
| 1 | Pill left | ● VOICE ASSISTANCE • LIVE RECOVERY | white, 11 px caps / 600 tracked, mauve dot `#7B5A6E`, wraps to 2 lines | 72–110 (x 16–238) | — |
| 2 | Pill right | ⦀ Station Ambient Mode | `--lav-100`, 13 px / 500 `--ink-2`, waveform icon | 72–110 (x 240–374) | — |
| 3 | Label | You spoke Just now | 12 px; "You spoke" `--ink-2` 600, "Just now" `--muted` | 125–137 (right) | — |
| 4 | User bubble | “…delhi… sham ko… [🔇 unclear audio] …” | `#E8E4FF` radius 24, 18 px / 28 Inter `#2E2A6B`; unclear chip `#FFDEEA` radius 8 with muted-speaker icon | 142–262 (x 80–374) | captured words kept |
| 5 | Confidence pill | 🎙̸ Low Confidence (34%) · dotted waveform | white/`#F3F2FF` pill, 12 px / 600 `--purple`; dotted bars `--purple` | 222–258 | real confidence |
| 6 | Avatar | robot icon, pink status dot | 40 px `--purple` circle (image) | 302–342 | — |
| 7 | Card | Apologies! I couldn't catch that. / Platform hum or background noise might have interrupted your sentence. Let's get your journey back on track: | white radius 24 padding 16 (x 64–374); heading 20 px / 600 Jakarta; body 15 px / 23 `--ink-2` | 310–700 | — |
| 8 | Row 1 | 🎤 Try speaking again [Recommended] / Hold your phone closer or shield the mic | `--lav-50` radius 16; 40 px `--lav-200` icon circle; title 15 px / 600; pill `--pink-100` 11 px / 600; sub 14 px `--ink-2` | 410–470 | = Speak Again |
| 9 | Row 2 | ⌨ Type in Hindi or English / E.g., “Delhi to Varanasi kal sham” | pink circle | 475–530 | → Screen 4 with captured words in composer |
| 10 | Row 3 | 📅 Use a specific travel date / Say “Tomorrow” or “Friday evening” | blue circle | 535–590 | → Screen 4 with date chips |
| 11 | Tip box | 💡 Traveling through noisy junctions? You can switch languages anytime by saying “Hindi bolo”. | `--blue-50 #F6FCFF` radius 16, 14 px `--ink-2` | 600–695 | — |
| 12 | Section label | ✨ TAP TO AUTOFILL & RETRY · Popular routes | 12 px caps 600 `--ink-2` with purple wand; right 12 px `--ink-2` | 735–750 | — |
| 13 | Route chips | Delhi to Varanasi · Mumbai to Pune · Mumbai to Goa · Bangalore to Chennai | white 44 px pills, 16 px / 600, icons, scroll sideways | 760–805 | autofill route, then ask date |
| 14 | Buttons | ⌨ Type Details · 🎤 Speak Again | 56 px fully rounded; white / `--purple` | 832–888 | Type Details = Type Your Request; Speak Again = restart listening |
| 15 | Tooltip + mic | Tap to speak · 70 px mic | `--dark-card` tooltip 12 px white with pink dot; mic 70 px with halo | 888–982 | Retry Microphone (re-check permission, recreate recogniser) |

Mic denied variant: the tooltip+mic row is replaced by "Microphone is off. You can type instead."

## Bookings tab (no reference; PRD 6.8)

Header A (title "Bookings"; row 2 centre "My Bookings" + pill "Demo bookings only"), bottom nav (Bookings active). Vertical list of compact white cards (radius 24): train name + number, route NDLS → BSB, date, seat, total, CC-DEMO reference pill, "Demo booking" pill. Tap → its summary (read-only, Screen 5 layout). Empty state: illustration (ticket, not the orb), "No demo bookings yet", primary button to Screen 2.

## Discover tab (no reference; PRD 6.8)

Header A (title "Discover"; row 2 centre "Discover Routes" + pill "Sample data"), bottom nav (Discover active). Label "TRY SAYING"-style "SAMPLE ROUTES"; white chips in the Try-saying style (icon circle, quoted phrase, Ask). Tap → search in Smart Chat.
