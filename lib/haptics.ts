// Haptic feedback for the scorer. Android uses the Vibration API; iOS Safari
// (18+) has none, but toggling a native <input switch> produces a system haptic,
// so we fall back to that. Everything here is a no-op where unsupported.

import { isFour, isSix, isTeamWicket, type Ball } from "@/lib/scoring";

export type HapticKind = "tap" | "boundary" | "six" | "wicket" | "milestone";

const PATTERNS: Record<HapticKind, number[]> = {
  tap: [12],
  boundary: [25, 50, 25],
  six: [30, 50, 30, 50, 60],
  wicket: [90, 70, 180],
  milestone: [40, 60, 40, 60, 140],
};

const STORAGE_KEY = "ballbyball:haptics";

export function hapticsEnabled() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setHapticsEnabled(on: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {
    // Private mode etc.: the setting just won't stick.
  }
}

let iosSwitch: HTMLLabelElement | null = null;
function iosTick() {
  if (!iosSwitch) {
    const label = document.createElement("label");
    label.ariaHidden = "true";
    label.style.cssText =
      "position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    iosSwitch = label;
  }
  iosSwitch.click();
}

export function haptic(kind: HapticKind) {
  if (typeof window === "undefined" || !hapticsEnabled()) return;
  const pattern = PATTERNS[kind];
  if (typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
    return;
  }
  // iOS: one tick per pulse (vibrate patterns alternate pulse / pause).
  if (!/iPhone|iPad|iPod/.test(navigator.userAgent)) return;
  let at = 0;
  pattern.forEach((ms, i) => {
    if (i % 2 === 0) setTimeout(iosTick, at);
    at += ms;
  });
}

/** The feedback a freshly scored ball deserves. */
export function hapticForBall(ball: Pick<Ball, "runs" | "extra" | "wicket">, isMilestone: boolean): HapticKind {
  if (isTeamWicket(ball)) return "wicket";
  if (isMilestone) return "milestone";
  if (isSix(ball)) return "six";
  if (isFour(ball)) return "boundary";
  return "tap";
}
