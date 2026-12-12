/**
 * Nav jumps (chapter links, Book a shoot, Skip story).
 *
 * A jump to the next or previous chapter still travels there smoothly. A longer jump used to
 * fast-forward the whole story in about a second, flicking bright scenes past several times a
 * second (a photosensitivity risk, and it read as a teleport). Instead it now cuts: a dark cover
 * fades in over the scenes (the nav and clock stay on top), the story snaps to the destination
 * underneath, and the cover fades out.
 */
import { JUMP_CUT } from "@/src/components/motion/scrollSettings";
import { CHAPTERS, chapterAt } from "../timeline";
import { goTo, journey, progressToScroll, setTarget } from "../store";

let cover: HTMLDivElement | null = null;
let busy = false;

function getCover() {
  if (cover?.isConnected) return cover;
  cover = document.createElement("div");
  cover.setAttribute("aria-hidden", "true");
  // Above the scenes and film light (z-30), below the nav and clock (z-40).
  cover.style.cssText = `position:fixed;inset:0;z-index:39;pointer-events:none;opacity:0;background:${JUMP_CUT.colour};transition:opacity ${JUMP_CUT.fadeIn}s ease-in`;
  document.body.appendChild(cover);
  return cover;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)));

function chapterIndex(p: number) {
  return CHAPTERS.findIndex((c) => c.id === chapterAt(p).id);
}

/** Snap the story (and the scroll) to `p`, or to an element below the story (e.g. #contact). */
function snap(p: number, element?: HTMLElement | null) {
  const lenis = journey.lenis;
  if (element && lenis) lenis.scrollTo(element, { immediate: true, force: true, offset: -40 });
  else if (lenis) lenis.scrollTo(p >= 1 ? progressToScroll(1) + 1 : progressToScroll(p), { immediate: true, force: true });
  journey.target = p;
  journey.snap = true;
  setTarget(p);
  journey.invalidate();
}

/**
 * Jump to progress `p` (and optionally an element below the story). Adjacent chapters travel;
 * anything further cuts through the dark cover.
 */
export async function jumpTo(p: number, element?: HTMLElement | null) {
  if (busy) return;
  const lenis = journey.lenis;
  const far = Math.abs(chapterIndex(p) - chapterIndex(journey.current)) > JUMP_CUT.maxTravelChapters;
  if (!far) {
    if (element && lenis) {
      goTo(p);
      lenis.scrollTo(element, { duration: 1.4, offset: -40 });
    } else goTo(p);
    return;
  }
  busy = true;
  const el = getCover();
  el.style.transition = `opacity ${JUMP_CUT.fadeIn}s ease-in`;
  el.style.opacity = "1";
  await wait(JUMP_CUT.fadeIn * 1000);
  snap(p, element);
  // Let the scenes render their new state before revealing them.
  await nextFrame();
  await nextFrame();
  await wait(JUMP_CUT.hold * 1000);
  el.style.transition = `opacity ${JUMP_CUT.fadeOut}s ease-out`;
  el.style.opacity = "0";
  await wait(JUMP_CUT.fadeOut * 1000);
  busy = false;
}
