/**
 * "Moments you can touch" in the black hole (installed while it is mounted):
 *  - bullet time: press and hold (mouse/pen at once; touch after holding still) -> `held()` is true;
 *  - easter egg: type EASTER_EGG.word, or tap the hole quickly EASTER_EGG.taps times -> palette swap.
 * Clicks on links, buttons and form fields are ignored. Flags: upgrades.ts.
 */
import { BULLET_TIME, EASTER_EGG } from "./binaryHoleConfig";
import { journey } from "../../store";
import { upgradeOn } from "../../upgrades";
import { announce } from "../../dom/announce";

const INTERACTIVE = "a, button, input, select, textarea, label, [role='button'], [contenteditable='true'], dialog";

export function installHoleTouch(isActive: () => boolean) {
  const bullet = upgradeOn("bulletTime");
  const egg = upgradeOn("easterEgg");
  let holding = false;
  let touchTimer = 0;
  let startX = 0;
  let startY = 0;
  let typed = "";
  const taps: number[] = [];

  const flip = () => {
    journey.paletteFlip = !journey.paletteFlip;
    journey.invalidate();
    announce(journey.paletteFlip ? "Binary palette flipped." : "Binary palette restored.");
  };

  const onDown = (e: PointerEvent) => {
    if (!isActive() || (e.target as Element | null)?.closest?.(INTERACTIVE)) return;
    if (egg) {
      const now = performance.now();
      taps.push(now);
      while (taps.length && now - taps[0] > EASTER_EGG.tapMs) taps.shift();
      if (taps.length >= EASTER_EGG.taps) {
        taps.length = 0;
        flip();
      }
    }
    if (!bullet) return;
    if (e.pointerType === "touch") {
      startX = e.clientX;
      startY = e.clientY;
      window.clearTimeout(touchTimer);
      touchTimer = window.setTimeout(() => {
        holding = true;
      }, BULLET_TIME.touchHoldMs);
    } else if (e.button === 0) holding = true;
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch" && touchTimer && Math.hypot(e.clientX - startX, e.clientY - startY) > 8) {
      window.clearTimeout(touchTimer);
      touchTimer = 0;
    }
  };
  const onUp = () => {
    window.clearTimeout(touchTimer);
    touchTimer = 0;
    holding = false;
  };
  const onKey = (e: KeyboardEvent) => {
    if (!egg || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
    if ((e.target as Element | null)?.closest?.("input, textarea, select, [contenteditable='true']")) return;
    typed = (typed + e.key.toLowerCase()).slice(-EASTER_EGG.word.length);
    if (typed === EASTER_EGG.word) {
      typed = "";
      flip();
    }
  };

  window.addEventListener("pointerdown", onDown, { passive: true });
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  window.addEventListener("blur", onUp);
  window.addEventListener("keydown", onKey);
  return {
    held: () => holding && isActive(),
    dispose: () => {
      window.clearTimeout(touchTimer);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", onUp);
      window.removeEventListener("keydown", onKey);
    },
  };
}
