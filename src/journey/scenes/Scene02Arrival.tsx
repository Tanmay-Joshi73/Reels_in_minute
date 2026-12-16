"use client";

import { useEffect, useRef, type RefObject } from "react";
import Image from "next/image";
import { lerp, smooth } from "../math";
import { subscribe } from "../store";
import { EDITOR_PHOTO_LANDING, EDITOR_VIDEO_ENTER } from "../timeline";
import "./Scene02Arrival.css";

// Shape of the box the photo docks into on the editor monitor.
const CROWD_ASPECT = 1800 / 1013;

// Midpoint of all faces (from standing row's hair ~18.5% to sitting front row's chins ~61%).
const FACES_MIDDLE = 0.39;

export function Scene02Arrival({ monitorRef }: { monitorRef: RefObject<HTMLDivElement | null> }) {
  const sceneRef = useRef<HTMLElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scene = sceneRef.current;
    const photo = photoRef.current;
    if (!scene || !photo) return;

    let wasVisible = false;
    return subscribe((p) => {
      const appear = smooth(p, 0.099, 0.117);
      const exit = smooth(p, EDITOR_PHOTO_LANDING, EDITOR_VIDEO_ENTER);
      const visibility = appear * (1 - exit);
      const visible = visibility > 0;

      if (!visible && !wasVisible) return;
      wasVisible = visible;
      scene.style.visibility = visible ? "visible" : "hidden";
      scene.style.opacity = String(visibility);
      const dock = smooth(p, 0.185, EDITOR_PHOTO_LANDING);
      // A very slight push-in; the faces band keeps room for it.
      const push = 1 + 0.015 * smooth(p, 0.105, 0.181);
      const fit = smooth(dock, 0, 0.86);
      scene.style.setProperty("--arrival-shade", String(1 - dock));
      const monitor = monitorRef.current;
      const docking = dock > 0 && monitor !== null;
      photo.toggleAttribute("data-docking", docking);
      if (docking) {
        const stage = scene.getBoundingClientRect();
        const bounds = monitor.getBoundingClientRect();
        const padding = Math.min(6, bounds.width * 0.02);
        const width = Math.min(bounds.width - 2 * padding, (bounds.height - 2 * padding) * CROWD_ASPECT);
        const height = width / CROWD_ASPECT;
        const left = bounds.left + (bounds.width - width) / 2;
        const top = bounds.top + (bounds.height - height) / 2;

        // Moved with a translate and resized from the top-left corner: animating `inset` moved the
        // box's layout position every frame, which counts as layout shift (CLS).
        // Rects are visual (they include the story stage's scale); convert to the scene's own pixels.
        const k = scene.offsetWidth / stage.width;
        const x = (left - stage.left) * dock * k;
        const y = (top - stage.top) * dock * k;
        const boxWidth = scene.offsetWidth - x - (stage.right - left - width) * dock * k;
        const boxHeight = scene.offsetHeight - y - (stage.bottom - top - height) * dock * k;
        photo.style.width = `${boxWidth}px`;
        photo.style.height = `${boxHeight}px`;
        photo.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        scene.style.setProperty("--arrival-zoom", String(lerp(push, 1, fit)));
      } else {
        scene.style.setProperty("--arrival-zoom", String(push));
        photo.style.width = "";
        photo.style.height = "";
        photo.style.transform = "";
      }
      scene.style.setProperty("--arrival-copy", String(smooth(p, 0.116, 0.137) * (1 - smooth(p, 0.161, 0.182))));
    });
  }, [monitorRef]);

  return (
    <section ref={sceneRef} aria-labelledby="arrival-title" className="rim-arrival">
      <div ref={photoRef} className="rim-arrival-photo" style={{ "--faces-middle": `${FACES_MIDDLE * 100}%` } as React.CSSProperties}>
        <Image
          src="/images/arrival-crew.webp"
          alt="The crew together under the lights at an evening event"
          fill
          sizes="100vw"
          loading="eager"
          className="rim-arrival-crowd"
        />
      </div>
      <div className="rim-arrival-copy">
        <p className="eyebrow">02 · The arrival</p>
        <h2 data-scroll-velocity data-scroll-reveal="0.123" id="arrival-title" className="display">
          <span>A full crew.</span>{" "}<span>Not a guy with a phone.</span>
        </h2>
        {/* <p>
          Shooters, an on-site editor and a drone operator, sized to your event. Backed by Reddy Arts Media,
          in production since 2003.
        </p> */}
      </div>
    </section>
  );
}
