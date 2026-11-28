"use client";

// Sound reminders. A web page cannot read the device volume, the mute state or the iPhone Ring/Silent switch on
// any platform, so nothing here detects them: the app only reminds, in the traveller's language, adjusted to the
// kind of device the browser reports.

import { getState, setState } from "./store";

export type Platform = "iphone" | "ipad" | "android" | "desktop";

export function platform(): Platform {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent;
  if (/iPhone|iPod/.test(ua)) return "iphone";
  // iPadOS reports itself as a Mac; a Mac with a touch screen is an iPad
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1)) return "ipad";
  if (/Android/.test(ua)) return "android";
  return "desktop"; // Mac, Windows, Linux, ChromeOS
}

export function englishUser(): boolean {
  const s = getState();
  return s.settings.replyLang === "en" || (s.settings.replyLang === "auto" && s.lastLang === "english");
}

/** First-use hint (shown once per session on the first mic tap). */
export function soundHintText(p: Platform = platform(), en = englishUser()): string {
  if (en) {
    const first = "Turn your volume up to hear Chal Chale.";
    if (p === "iphone") return `${first} On iPhone, switch off silent mode (the Ring/Silent switch or setting) and press volume up.`;
    if (p === "ipad") return `${first} On iPad, switch off silent mode and press volume up.`;
    if (p === "android") return `${first} Press volume up and turn off Do Not Disturb.`;
    return `${first} Check the system volume and mute, and the speaker or headphone output.`;
  }
  const first = "Awaaz sunne ke liye volume on rakhein.";
  if (p === "iphone") return `${first} iPhone ka silent switch (ya Ring/Silent setting) band karein, volume button dabayein.`;
  if (p === "ipad") return `${first} iPad ka silent mode band karein, volume button dabayein.`;
  if (p === "android") return `${first} Volume button dabayein aur Do Not Disturb band karein.`;
  return `${first} Computer ka volume aur mute check karein, aur speaker ya headphone output dekhein.`;
}

/** Banner after a line could not be played. */
export function soundFailText(en = englishUser()): string {
  return en ? "Couldn't play sound. Check your volume and silent mode." : "Awaaz nahi chal paayi. Volume aur silent mode check karein.";
}

const HINT_KEY = "cc.soundHint";

/** Show the first-use hint once per session (called from the first mic tap). */
export function showSoundHintOnce() {
  try {
    if (sessionStorage.getItem(HINT_KEY)) return;
    sessionStorage.setItem(HINT_KEY, "1");
  } catch { /* storage off: still show once in memory */ }
  if (getState().soundHint) return;
  setState({ soundHint: soundHintText() });
}

export function dismissSoundHint() {
  if (getState().soundHint) setState({ soundHint: null });
}

let lastBannerAt = 0;
/** Banner when sound could not be played (at most once every 20 s). Never blocks the flow. */
export function showSoundBanner() {
  if (Date.now() - lastBannerAt < 20_000) return;
  lastBannerAt = Date.now();
  setState({ soundBanner: soundFailText() });
}
