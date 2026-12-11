"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { journey } from "@/src/journey/store";
import { SCROLL_LERP } from "./scrollSettings";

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
    const lenis = new Lenis({ lerp: SCROLL_LERP, smoothWheel: true, anchors: false });
    let idle: ReturnType<typeof setTimeout> | undefined;
    const onScroll = (event: Lenis) => {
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
