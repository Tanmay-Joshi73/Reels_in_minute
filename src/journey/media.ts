"use client";

import { useEffect, type RefObject } from "react";

/** Runs `fn` once the page's load event has fired (now, if it already has). Returns a cancel. */
export function whenPageLoaded(fn: () => void) {
  if (document.readyState === "complete") {
    fn();
    return () => {};
  }
  window.addEventListener("load", fn, { once: true });
  return () => window.removeEventListener("load", fn);
}

/**
 * Story videos render with preload="none" and get their real preload after the page has loaded,
 * so none of them competes with scene 01 (the LCP) for bandwidth on a slow connection.
 */
export function useDeferredPreload(ref: RefObject<HTMLVideoElement | null>, preload: "metadata" | "auto") {
  useEffect(
    () =>
      whenPageLoaded(() => {
        const el = ref.current;
        if (!el || el.preload === preload) return;
        el.preload = preload;
        if (el.readyState === 0 && el.networkState !== HTMLMediaElement.NETWORK_LOADING) el.load();
      }),
    [ref, preload],
  );
}
