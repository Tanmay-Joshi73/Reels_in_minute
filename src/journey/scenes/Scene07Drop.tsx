"use client";

import { useEffect, useRef, type RefObject } from "react";
import Image from "next/image";
import { Check, Clapperboard } from "lucide-react";
import { lerp, smooth, windowed } from "../math";
import { journey, subscribe } from "../store";
import { projectiveTransform, type DeliveryPhonePose, type ScreenQuad } from "../screenQuad";
import { DROP_TO_RIPPLE_END, PHONE_TO_HAND_END, PHONE_TO_HAND_START } from "../timeline";
import "./Scene07Drop.css";

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;

function phoneCorners(bounds: DOMRect, angle = 0): ScreenQuad {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return CORNERS.map(([side, vertical]) => {
    const x = side * bounds.width / 2;
    const y = vertical * bounds.height / 2;
    return { x: bounds.left + bounds.width / 2 + x * cos - y * sin, y: bounds.top + bounds.height / 2 + x * sin + y * cos };
  }) as ScreenQuad;
}

export function Scene07Drop({ wallLead, deliveryPose, video, wallVideo }: {
  wallLead: RefObject<HTMLDivElement | null>;
  deliveryPose: RefObject<DeliveryPhonePose | null>;
  video: RefObject<HTMLVideoElement | null>;
  wallVideo: RefObject<HTMLVideoElement | null>;
}) {
  const scene = useRef<HTMLElement>(null);
  const phone = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = scene.current;
    const handset = phone.current;
    const reel = video.current;
    if (!frame || !handset || !reel) return;

    let wasVisible = false;
    let playing = false;
    let pendingTime: number | null = null;
    let raf = 0;

    const syncReel = () => {
      if (pendingTime === null || !Number.isFinite(reel.duration) || reel.duration <= 0) return;
      reel.currentTime = pendingTime % reel.duration;
      pendingTime = null;
    };
    reel.addEventListener("loadedmetadata", syncReel);

    const positionPhone = () => {
      raf = 0;
      const p = journey.current;
      const slot = handset.parentElement?.getBoundingClientRect();
      if (!slot?.width || !slot.height) return;
      const arrival = smooth(p, PHONE_TO_HAND_START, PHONE_TO_HAND_END);
      const departure = smooth(p, 0.749, DROP_TO_RIPPLE_END - 0.007);
      const grip = phoneCorners(slot, -5 * Math.PI / 180);
      const entering = deliveryPose.current?.quad ?? grip;
      const wall = departure > 0 ? wallLead.current?.getBoundingClientRect() : undefined;
      const exiting = wall && wall.width ? phoneCorners(wall) : grip;
      const arc = Math.sin(arrival * Math.PI) * Math.min(38, slot.height * 0.13);
      const quad = grip.map((corner, index) => ({
        x: lerp(lerp(entering[index].x, corner.x, arrival), exiting[index].x, departure) - slot.left,
        y: lerp(lerp(entering[index].y, corner.y, arrival), exiting[index].y, departure) - slot.top - arc,
      })) as ScreenQuad;
      const matrix = projectiveTransform(quad);
      if (matrix) handset.style.transform = `${matrix} scale(${1 / slot.width}, ${1 / slot.height})`;
    };
    const unsubscribe = subscribe((p) => {
      const vis = windowed(p, 0.643, DROP_TO_RIPPLE_END, 0.01, 0.008);
      if (vis <= 0 && !wasVisible) return;
      wasVisible = vis > 0;

      const travel = smooth(p, 0.749, DROP_TO_RIPPLE_END - 0.007);
      const notification = windowed(p, 0.663, 0.7, 0.011, 0.01);
      const playingNow = wasVisible && p >= PHONE_TO_HAND_START && p < DROP_TO_RIPPLE_END && !journey.freeze;

      frame.style.visibility = wasVisible ? "visible" : "hidden";
      frame.style.opacity = String(vis);
      frame.style.setProperty("--drop-travel", String(travel));
      frame.style.setProperty("--drop-notice", String(notification));
      frame.style.setProperty("--drop-posted", String(windowed(p, 0.704, 0.753, 0.009, 0.007)));
      frame.style.setProperty("--drop-reel", String(smooth(p, 0.643, 0.652)));
      frame.style.setProperty("--drop-arrival", String(smooth(p, PHONE_TO_HAND_START, PHONE_TO_HAND_END)));
      frame.style.setProperty("--drop-body", String(smooth(p, 0.643, 0.654)));
      frame.style.setProperty("--drop-room", String(smooth(p, 0.647, 0.669)));
      frame.style.setProperty("--drop-copy", String(smooth(p, 0.655, 0.675)));

      if (playing !== playingNow) {
        playing = playingNow;
        if (playing) {
          const wall = wallVideo.current;
          pendingTime = wall && !wall.paused ? wall.currentTime : (deliveryPose.current?.reelTime ?? 0);
          syncReel();
          void reel.play().catch(() => {});
        } else {
          pendingTime = null;
          reel.pause();
        }
      }
      if (wasVisible && !raf) raf = requestAnimationFrame(positionPhone);
    });

    const onResize = () => {
      if (wasVisible && !raf) raf = requestAnimationFrame(positionPhone);
    };
    window.addEventListener("resize", onResize);

    return () => {
      unsubscribe();
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(raf);
      reel.removeEventListener("loadedmetadata", syncReel);
      reel.pause();
    };
  }, [deliveryPose, video, wallLead, wallVideo]);

  return (
    <section ref={scene} aria-labelledby="drop-title" className="rim-drop">
      <div className="rim-drop-room" aria-hidden="true" />

      <div className="rim-drop-copy">
        <p className="eyebrow text-tally">07 · The drop</p>
        <h2 id="drop-title" data-scroll-velocity data-scroll-reveal="0.655" className="display">
          Your reel is live before you leave.
        </h2>
        <p>14 minutes after the moment, it&apos;s on your phone and on your feed, while your guests are still here to share it.</p>
      </div>

      <div className="rim-drop-deviceSlot">
        <div className="rim-drop-grip" aria-hidden="true">
          <Image className="rim-drop-hand" src="/images/drop-hand.webp" alt="" fill sizes="(max-width: 767px) 55vw, 400px" />
        </div>
        <div ref={phone} className="rim-drop-handset">
          <div className="rim-drop-display">
            <video ref={video} muted playsInline loop preload="metadata" poster="/media/edited.jpg" aria-label="Finished vertical reel">
              <source src="/media/edited-720.mp4" type="video/mp4" />
              <source src="/media/edited-720.webm" type="video/webm" />
            </video>
            <span aria-hidden="true" className="rim-drop-camera" />
            <div className="rim-drop-notification">
              <Clapperboard aria-hidden="true" />
              <p><strong>Reels In Minutes</strong><span>Your reel is ready 🎬</span></p>
            </div>
            <div className="rim-drop-posted">
              <Check aria-hidden="true" />
              <p>Posted to @client</p>
              <span>Collab with @reels_in_minutes</span>
            </div>
          </div>
        </div>
      </div>

    </section>
  );
}
