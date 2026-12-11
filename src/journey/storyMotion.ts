import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { subscribeScrollVelocity } from "@/src/components/motion/SmoothScroll";
import {
  HEADING_LINE_STAGGER,
  MOBILE_MOTION_STRENGTH,
  VELOCITY_SETTLE_DURATION,
  VELOCITY_SKEW_LIMIT,
} from "@/src/components/motion/scrollSettings";
import { journey, progressToScroll } from "./store";
import { chapterAt, CHAPTERS, EDIT_HANDOFF_END, EDIT_HANDOFF_START, PROOF_FOCUS_START, PROOF_FOCUS_END } from "./timeline";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export function setActiveChapter(index: number) {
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
  document.querySelectorAll("[data-story-chapter]").forEach((link) => {
    if (Number(link.getAttribute("data-story-chapter")) === index) link.setAttribute("aria-current", "step");
    else link.removeAttribute("aria-current");
  });
}

export function installStoryMotion(root: HTMLElement, pin: HTMLElement, row: { progress: number }, proof: { progress: number }) {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  const reduced = window.matchMedia(REDUCED_MOTION).matches;
  const splits: SplitText[] = [];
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

    // Heading reveals: lines rise out of a mask with a small rotation
    for (const heading of root.querySelectorAll<HTMLElement>("[data-scroll-reveal]")) {
      const cue = heading.dataset.scrollReveal;
      let hasPlayed = false;
      let animation: gsap.core.Tween | undefined;
      const split = SplitText.create(heading, {
        type: "lines",
        mask: "lines",
        autoSplit: true,
        onSplit(instance) {
          if (hasPlayed) return;
          animation = gsap.fromTo(
            instance.lines,
            { yPercent: 110, rotate: 4, transformOrigin: "0% 100%" },
            {
              yPercent: 0,
              rotate: 0,
              paused: true,
              duration: 1,
              stagger: HEADING_LINE_STAGGER,
              ease: "expo.out",
            },
          );
          return animation;
        },
      });
      splits.push(split);
      ScrollTrigger.create({
        trigger: heading,
        start: cue === "0" ? -1 : cue ? () => progressToScroll(Number(cue)) : "top 88%",
        end: "max",
        once: true,
        toggleActions: "play none none none",
        onEnter: () => {
          hasPlayed = true;
          if (journey.freeze || reduced) animation?.progress(1);
          else animation?.play();
        },
      });
    }

    for (const chapter of CHAPTERS) {
      ScrollTrigger.create({
        start: () => progressToScroll(chapter.start),
        end: () => progressToScroll(chapter.end),
        onEnter: () => setActiveChapter(chapter.index),
        onEnterBack: () => setActiveChapter(chapter.index),
        onLeaveBack: () => setActiveChapter(Math.max(1, chapter.index - 1)),
      });
    }

    ScrollTrigger.create({
      id: "proof-wall",
      start: () => progressToScroll(PROOF_FOCUS_START),
      end: () => progressToScroll(PROOF_FOCUS_END),
      onUpdate(self) {
        proof.progress = self.progress;
        journey.invalidate();
      },
      onRefresh(self) {
        proof.progress = self.progress;
      },
    });

    // Card-row scrub. Scrub is lower than before because EditHandoff now smooths the value itself.
    gsap.fromTo(row, { progress: 0 }, {
      progress: 1,
      ease: "none",
      scrollTrigger: {
        id: "craft-card-row",
        trigger: pin,
        pin: true,
        pinSpacing: false,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        scrub: 0.6,
        start: () => progressToScroll(EDIT_HANDOFF_START),
        end: () => progressToScroll(EDIT_HANDOFF_END),
        onUpdate: () => journey.invalidate(),
      },
      onUpdate: () => journey.invalidate(),
    });
  }, root);

  // Web fonts change line breaks and heights, so measure again once they load
  document.fonts?.ready.then(() => {
    if (!disposed) ScrollTrigger.refresh();
  });

  return () => {
    disposed = true;
    unsubscribe();
    splits.forEach((split) => split.revert());
    context.revert();
    setActiveChapter(chapterAt(0).index);
  };
}