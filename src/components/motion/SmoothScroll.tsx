"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { journey, progressToScroll } from "@/src/journey/store";
import { SCROLL_LERP, STORY_SCROLL_LEAD } from "./scrollSettings";

const velocityListeners = new Set<() => void>();
const lenisListeners = new Set<() => void>();
const MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const noLenis = () => null;
const fullMotion = () => false;

function publishVelocity(velocity: number) {
  if (journey.velocity === velocity) return;
  journey.velocity = velocity;
  velocityListeners.forEach((listener) => listener());
}

export function subscribeScrollVelocity(listener: () => void) {
  velocityListeners.add(listener);
  return () => { velocityListeners.delete(listener); };
}

function subscribeLenis(listener: () => void) {
  lenisListeners.add(listener);
  return () => { lenisListeners.delete(listener); };
}

function subscribeMotionPreference(listener: () => void) {
  const preference = window.matchMedia(MOTION_QUERY);
  preference.addEventListener("change", listener);
  return () => preference.removeEventListener("change", listener);
}

export function useLenis() {
  return useSyncExternalStore(subscribeLenis, () => journey.lenis, noLenis);
}

export function useReducedMotion() {
  return useSyncExternalStore(subscribeMotionPreference, () => window.matchMedia(MOTION_QUERY).matches, fullMotion);
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion || window.matchMedia(MOTION_QUERY).matches || new URLSearchParams(window.location.search).has("static")) return;

    gsap.registerPlugin(ScrollTrigger);
    // Limit on how far the scroll may lead the story (STORY_SCROLL_LEAD), in scroll px, signed by
    // direction; Infinity when it does not apply (outside the story, during nav jumps, debugging).
    const leadRoom = (direction: number) => {
      const [start, end] = journey.range;
      if (!STORY_SCROLL_LEAD || end <= start + 1 || journey.freeze || performance.now() < journey.travelUntil) return Infinity;
      const story = progressToScroll(journey.current);
      // Never clamp scrolling once the visitor is in the Contact / Footer flow past the story.
      if (lenis.actualScroll >= end - 1) return Infinity;
      if (story >= end - 1 && direction > 0) return Infinity;
      return story + direction * STORY_SCROLL_LEAD * window.innerHeight;
    };
    const lenis = new Lenis({
      lerp: SCROLL_LERP,
      smoothWheel: true,
      anchors: false,
      // Wheel: absorb input once the target is already the maximum lead ahead of the story.
      virtualScroll: ({ deltaY, event }) => {
        if (!event.type.includes("wheel") || deltaY === 0) return true;
        const direction = Math.sign(deltaY);
        const limit = leadRoom(direction);
        if (!Number.isFinite(limit) || (limit - lenis.targetScroll) * direction > 0) return true;
        if (event.cancelable) event.preventDefault();
        return false;
      },
    });
    journey.scrollLead = () => (lenis.targetScroll - progressToScroll(journey.current)) / window.innerHeight;
    let idle: ReturnType<typeof setTimeout> | undefined;
    // Touch: the finger keeps native control, but momentum after it lifts stops at the lead limit.
    const clampMomentum = () => {
      if (lenis.isTouching || lenis.isScrolling !== "native") return;
      const direction = Math.sign(lenis.velocity) || 1;
      const limit = leadRoom(direction);
      if (Number.isFinite(limit) && (lenis.actualScroll - limit) * direction > 0) lenis.scrollTo(limit, { immediate: true, force: true });
    };
    const onScroll = (event: Lenis) => {
      clampMomentum();
      publishVelocity(event.velocity);
      journey.invalidate();
      ScrollTrigger.update();
      clearTimeout(idle);
      idle = setTimeout(() => publishVelocity(0), 90);
    };
    const tick = (seconds: number) => lenis.raf(seconds * 1000);

    lenis.on("scroll", onScroll);
    gsap.ticker.lagSmoothing(0);
    gsap.ticker.add(tick);
    journey.lenis = lenis;
    lenisListeners.forEach((listener) => listener());

    return () => {
      clearTimeout(idle);
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.off("scroll", onScroll);
      lenis.destroy();
      journey.lenis = null;
      lenisListeners.forEach((listener) => listener());
      publishVelocity(0);
    };
  }, [reducedMotion]);

  return children;
}
