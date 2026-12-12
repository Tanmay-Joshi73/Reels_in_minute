import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { subscribeScrollVelocity } from "@/src/components/motion/SmoothScroll";
import {
  COPY_HIDE_TIMESCALE,
  COPY_REVEAL_DURATION,
  HEADING_LINE_STAGGER,
  MOBILE_MOTION_STRENGTH,
  VELOCITY_SETTLE_DURATION,
  VELOCITY_SKEW_LIMIT,
} from "@/src/components/motion/scrollSettings";
import { journey, subscribe } from "./store";
import { chapterAt, EDIT_HANDOFF_END, EDIT_HANDOFF_START, PROOF_FOCUS_START, PROOF_FOCUS_END } from "./timeline";
import { ramp } from "./math";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

let activeChapter = 0;

export function setActiveChapter(index: number) {
  if (index === activeChapter) return;
  activeChapter = index;
  const label = `${String(index).padStart(2, "0")} / 07`;
  const counter = document.querySelector<HTMLElement>("[data-story-counter]");
  if (counter && counter.textContent !== label) {
    counter.textContent = label;
    // The counter rolls in when the chapter changes
    if (!journey.freeze && !window.matchMedia(REDUCED_MOTION).matches) {
      gsap.fromTo(counter, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, ease: "expo.out", overwrite: true });
    }
  }
  // Lets your CSS theme itself per chapter, e.g. [data-story-chapter="4"] { ... }
  document.documentElement.dataset.storyChapter = String(index);
  document.querySelectorAll("a[data-story-chapter]").forEach((link) => {
    if (Number(link.getAttribute("data-story-chapter")) === index) link.setAttribute("aria-current", "step");
    else link.removeAttribute("aria-current");
  });
}

export function installStoryMotion(root: HTMLElement, row: { progress: number }, proof: { progress: number }) {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  const reduced = window.matchMedia(REDUCED_MOTION).matches;
  const splits: SplitText[] = [];
  const reveals: ((p: number) => void)[] = [];
  let unsubscribe = () => { };
  let disposed = false;

  const context = gsap.context(() => {
    // Velocity skew. Each target can set its strength: data-scroll-velocity="1.5"
    if (!reduced) {
      const effectTargets = gsap.utils.toArray<HTMLElement>("[data-scroll-velocity]", root);
      gsap.set(effectTargets, { willChange: "transform" });
      const effects = effectTargets.map((element, index) => {
        const options = { duration: VELOCITY_SETTLE_DURATION + index * 0.05, ease: "power3.out" };
        return {
          intensity: Number(element.dataset.scrollVelocity) || 1,
          skew: gsap.quickTo(element, "skewY", options),
          scale: gsap.quickTo(element, "scaleY", options),
        };
      });
      const applyVelocity = () => {
        const strength = window.innerWidth < 768 ? MOBILE_MOTION_STRENGTH : 1;
        for (const effect of effects) {
          const angle = gsap.utils.clamp(
            -VELOCITY_SKEW_LIMIT,
            VELOCITY_SKEW_LIMIT,
            journey.velocity * 0.22 * effect.intensity,
          ) * strength;
          effect.skew(angle);
          effect.scale(1 + Math.abs(angle) * 0.005);
        }
      };
      unsubscribe = subscribeScrollVelocity(applyVelocity);
    }

    // Copy reveals. Journey copy (numeric cue) follows the paced story progress:
    // eyebrow, then heading lines rising out of a mask, then the body copy.
    // It plays when the story reaches the cue and rewinds when you scroll back,
    // so every pass through a chapter gets the same entrance.
    // Copy outside the journey (empty cue) plays once when it scrolls into view.
    for (const heading of root.querySelectorAll<HTMLElement>("[data-scroll-reveal]")) {
      const cueText = heading.dataset.scrollReveal;
      const cue = cueText ? Number(cueText) : NaN;
      const tracked = Number.isFinite(cue) && cue > 0;
      const companions = tracked && heading.parentElement
        ? Array.from(heading.parentElement.children).filter((el): el is HTMLElement => el !== heading && el instanceof HTMLElement)
        : [];
      const before = companions.filter((el) => heading.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING);
      const after = companions.filter((el) => !before.includes(el));
      let shown = false;
      let animation: gsap.core.Timeline | undefined;

      const split = SplitText.create(heading, {
        type: "lines",
        mask: "lines",
        autoSplit: true,
        onSplit(instance) {
          const tl = gsap.timeline({ paused: true, defaults: { ease: "expo.out" } });
          if (before.length) {
            tl.fromTo(before, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: COPY_REVEAL_DURATION * 0.8 }, 0);
          }
          tl.fromTo(
            instance.lines,
            { yPercent: 115, rotate: 4, transformOrigin: "0% 100%" },
            { yPercent: 0, rotate: 0, duration: COPY_REVEAL_DURATION, stagger: HEADING_LINE_STAGGER },
            before.length ? 0.12 : 0,
          );
          if (after.length) {
            tl.fromTo(after, { y: 22, opacity: 0, filter: "blur(6px)" }, { y: 0, opacity: 1, filter: "blur(0px)", duration: COPY_REVEAL_DURATION * 0.9, stagger: 0.08 }, 0.32);
          }
          if (shown) tl.progress(1);
          animation = tl;
          return tl;
        },
      });
      splits.push(split);

      const show = () => {
        if (shown) return;
        shown = true;
        if (journey.freeze || reduced) animation?.progress(1);
        else animation?.timeScale(1).play();
      };
      const hide = () => {
        if (!shown) return;
        shown = false;
        if (journey.freeze || reduced) animation?.progress(0);
        else animation?.timeScale(COPY_HIDE_TIMESCALE).reverse();
      };

      if (tracked) {
        // A small hysteresis band stops the copy flickering at the cue.
        reveals.push((p) => {
          if (p >= cue) show();
          else if (p < cue - 0.006) hide();
        });
      } else {
        ScrollTrigger.create({
          trigger: heading,
          start: cueText === "0" ? -1 : "top 88%",
          end: "max",
          once: true,
          onEnter: show,
        });
      }
    }
  }, root);

  // Everything below follows the paced story progress, not the raw scroll, so
  // the chapter counter, the film row, the proof wall and the copy stay in step
  // with the visuals even while the story is catching up with a fast scroll.
  const unsubscribeProgress = subscribe((p) => {
    setActiveChapter(chapterAt(p).index);
    row.progress = ramp(p, EDIT_HANDOFF_START, EDIT_HANDOFF_END);
    proof.progress = ramp(p, PROOF_FOCUS_START, PROOF_FOCUS_END);
    for (const reveal of reveals) reveal(p);
  });

  // Web fonts change line breaks and heights, so measure again once they load
  document.fonts?.ready.then(() => {
    if (!disposed) ScrollTrigger.refresh();
  });

  return () => {
    disposed = true;
    unsubscribe();
    unsubscribeProgress();
    splits.forEach((split) => split.revert());
    context.revert();
    activeChapter = 0;
    setActiveChapter(chapterAt(0).index);
  };
}