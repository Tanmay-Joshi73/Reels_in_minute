/**
 * The single video source for the canvas: an atlas `raw | edited | b-roll`
 * (one decoder, so raw and edited are frame-locked by construction).
 */
import * as THREE from "three";
import { journey, type Tier } from "./store";

export type VideoHandle = {
  el: HTMLVideoElement;
  texture: THREE.VideoTexture;
  ready: Promise<void>;
  setActive: (active: boolean) => void;
  dispose: () => void;
};

export const FREEZE_TIME = 4.25;

export function pickSource(tier: Tier) {
  // The Caffeine Addict reel (scripts/build-vivo-atlas.sh): the same reel as the Craft row's last card.
  const base = tier === "mobile" ? "/media/journey-vivo-mobile" : "/media/journey-vivo";
  const probe = document.createElement("video");
  const h264 = probe.canPlayType('video/mp4; codecs="avc1.640028"');
  const vp9 = probe.canPlayType('video/webm; codecs="vp9"');
  // Prefer H.264 (hardware decode everywhere it exists); fall back to VP9.
  if (h264) return { src: `${base}.mp4`, poster: `${base}.jpg` };
  if (vp9) return { src: `${base}.webm`, poster: `${base}.jpg` };
  return { src: `${base}.mp4`, poster: `${base}.jpg` };
}

export function createVideo(tier: Tier): VideoHandle {
  const { src } = pickSource(tier);
  const el = document.createElement("video");
  // The clip is first seen at p 0.42: start downloading it only after the page has loaded, so it
  // does not compete with scene 01's images on a slow connection.
  const attach = () => {
    if (!disposed && !el.src) el.src = src;
  };
  el.muted = true;
  el.loop = true;
  el.playsInline = true;
  el.preload = "auto";
  el.crossOrigin = "anonymous";
  el.setAttribute("aria-hidden", "true");

  const texture = new THREE.VideoTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  let active = false;
  let rvfc = 0;
  let disposed = false;
  if (document.readyState === "complete") attach();
  else window.addEventListener("load", attach, { once: true });

  // Render a canvas frame only when the video produces a new frame.
  const hasRVFC = "requestVideoFrameCallback" in HTMLVideoElement.prototype;
  const onFrame = () => {
    if (disposed) return;
    journey.invalidate();
    if (active) rvfc = el.requestVideoFrameCallback(onFrame);
  };
  let fallbackTimer: ReturnType<typeof setInterval> | null = null;

  const ready = new Promise<void>((resolve) => {
    const done = () => resolve();
    if (el.readyState >= 2) done();
    el.addEventListener("loadeddata", done, { once: true });
    el.addEventListener("error", done, { once: true });
    setTimeout(done, 12000);
  });

  el.addEventListener("seeked", () => journey.invalidate());

  const setActive = (next: boolean) => {
    if (journey.freeze) {
      if (!el.paused) el.pause();
      if (Math.abs(el.currentTime - FREEZE_TIME) > 0.02) el.currentTime = FREEZE_TIME;
      return;
    }
    if (next === active) return;
    active = next;
    if (active) {
      el.play().catch(() => {});
      if (hasRVFC) rvfc = el.requestVideoFrameCallback(onFrame);
      else fallbackTimer = setInterval(() => journey.invalidate(), 1000 / 24);
    } else {
      el.pause();
      if (hasRVFC && rvfc) el.cancelVideoFrameCallback(rvfc);
      if (fallbackTimer) clearInterval(fallbackTimer);
      fallbackTimer = null;
    }
  };

  const dispose = () => {
    disposed = true;
    window.removeEventListener("load", attach);
    setActive(false);
    texture.dispose();
    el.removeAttribute("src");
    el.load();
  };

  return { el, texture, ready, setActive, dispose };
}
