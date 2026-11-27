"""Side-by-side and 50 % overlay of each screen against its reference (both at 390 px wide).
Usage: python3 -I scripts/qa/compare.py <pass-label>"""
import sys, os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PASS = sys.argv[1] if len(sys.argv) > 1 else "pass-1"
REF = os.path.join(ROOT, "docs/reference-screens")
SHOTS = os.path.join(ROOT, "qa/shots", PASS)
OUT = os.path.join(ROOT, "qa/compare", PASS)
os.makedirs(OUT, exist_ok=True)

PAIRS = [
    ("01-welcome.png", "01-welcome-1018.png"),
    ("02-voice-idle.png", "02-voice-idle-994.png"),
    ("06-voice-idle-390px-measure.png", "02-voice-idle-994.png"),
    ("03-voice-listening.png", "03-voice-listening-884.png"),
    ("04-smart-chat-trains.png", "04-smart-chat-trains-1642.png"),
    ("05-booking-summary.png", "05-booking-summary-1387.png"),
    ("07-voice-error-recovery.png", "07-voice-error-recovery-995.png"),
]

def at390(path):
    im = Image.open(path).convert("RGB")
    w, h = im.size
    return im.resize((390, round(h * 390 / w)), Image.LANCZOS)

def label(im, text):
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 390, 18), fill=(25, 27, 39))
    d.text((6, 3), text, fill=(255, 255, 255))
    return im

for ref_name, shot_name in PAIRS:
    sp = os.path.join(SHOTS, shot_name)
    if not os.path.exists(sp):
        continue
    ref = at390(os.path.join(REF, ref_name))
    ours = at390(sp)
    h = max(ref.height, ours.height)
    side = Image.new("RGB", (390 * 2 + 12, h + 18), (236, 232, 247))
    side.paste(label(Image.new("RGB", (390, 18)), f"REFERENCE {ref_name}"), (0, 0))
    side.paste(label(Image.new("RGB", (390, 18)), f"BUILD {shot_name} ({PASS})"), (402, 0))
    side.paste(ref, (0, 18))
    side.paste(ours, (402, 18))
    base = ref.crop((0, 0, 390, min(ref.height, ours.height)))
    top = ours.crop((0, 0, 390, base.height))
    overlay = Image.blend(base, top, 0.5)
    stem = ref_name.replace(".png", "")
    side.save(os.path.join(OUT, f"{stem}-side-by-side.png"))
    overlay.save(os.path.join(OUT, f"{stem}-overlay.png"))
    print("wrote", stem)
