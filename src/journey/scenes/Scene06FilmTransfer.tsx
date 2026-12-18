"use client";

import { useEffect, useRef, type RefObject } from "react";
import { lerp, smooth } from "../math";
import { projectiveTransform, type ScreenQuad } from "../screenQuad";
import { journey, subscribe } from "../store";
import { useDeferredPreload } from "../media";
import { FILM_TRANSFER_END, FILM_TRANSFER_LAND, FILM_TRANSFER_START, pToScroll } from "../timeline";
import "./Scene06FilmTransfer.css";

function cardQuad(rect: DOMRect): ScreenQuad {
  return [
    { x: rect.left, y: rect.top },
    { x: rect.right, y: rect.top },
    { x: rect.right, y: rect.bottom },
    { x: rect.left, y: rect.bottom },
  ];
}

export function Scene06FilmTransfer({ card, screen }: {
  card: RefObject<HTMLDivElement | null>;
  screen: RefObject<ScreenQuad | null>;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  useDeferredPreload(video, "metadata");

  useEffect(() => {
    const tile = frame.current;
    const clip = video.current;
    if (!tile || !clip) return;

    let raf = 0;
    let origin: ScreenQuad | null = null;
    let playing = false;

    const render = () => {
      raf = 0;
      const p = journey.current;
      if (p <= FILM_TRANSFER_START || p >= FILM_TRANSFER_END) {
        tile.style.visibility = "hidden";
        if (playing) clip.pause();
        playing = false;
        if (p <= FILM_TRANSFER_START) {
          origin = null;
          if (clip.readyState && clip.currentTime > 0) clip.currentTime = 0;
        }
        return;
      }

      const target = screen.current;
      if (!target) return;
      if (!origin || p < FILM_TRANSFER_START + 0.008) {
        const source = card.current?.getBoundingClientRect();
        if (source && source.width > 0) origin = cardQuad(source);
      }
      if (!origin) return;

      // The omitted workspace is compressed on the master timeline. Interpolate
      // in physical scroll space so the shot keeps the same pace through the cut.
      const travel = smooth(pToScroll(p), pToScroll(FILM_TRANSFER_START), pToScroll(FILM_TRANSFER_LAND));
      const lift = Math.sin(Math.PI * travel) * 28;
      const quad = origin.map((corner, i) => ({
        x: lerp(corner.x, target[i].x, travel),
        y: lerp(corner.y, target[i].y, travel) - lift,
      })) as ScreenQuad;
      const transform = projectiveTransform(quad);
      if (!transform) return;
      tile.style.visibility = "visible";
      tile.style.transform = `${transform} scale(${1 / 360}, ${1 / 640})`;
      tile.style.opacity = String(smooth(p, FILM_TRANSFER_START, FILM_TRANSFER_START + 0.006) * (1 - smooth(p, FILM_TRANSFER_LAND + 0.007, FILM_TRANSFER_END)));

      const shouldPlay = !journey.freeze && p >= FILM_TRANSFER_LAND - 0.003;
      if (shouldPlay !== playing) {
        playing = shouldPlay;
        if (playing) void clip.play().catch(() => {});
        else clip.pause();
      }
      raf = requestAnimationFrame(render);
    };

    const unsubscribe = subscribe((p) => {
      if (p <= FILM_TRANSFER_START) origin = null;
      if (!raf && p > FILM_TRANSFER_START && p < FILM_TRANSFER_END) raf = requestAnimationFrame(render);
    });

    return () => {
      unsubscribe();
      cancelAnimationFrame(raf);
      clip.pause();
    };
  }, [card, screen]);

  return (
    <div ref={frame} className="rim-film-transfer" aria-hidden="true">
      {/* Same reel as the Craft row's last card, so the card keeps its picture as it flies. */}
      <video ref={video} poster="/media/reels/caffeine-addict.webp" muted loop playsInline preload="none">
        <source src="/media/reels/caffeine-addict.mp4" type="video/mp4" />
      </video>
    </div>
  );
}
