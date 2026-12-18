"use client";

import { useEffect, useRef, type RefObject } from "react";
import Image from "next/image";
import { Check, Heart, MessageCircle, Send } from "lucide-react";
import { easeOutBack, lerp, ramp, smooth, windowed } from "../math";
import { journey, subscribe } from "../store";
import { useDeferredPreload } from "../media";
import { projectiveTransform, type DeliveryPhonePose, type ScreenQuad } from "../screenQuad";
import { DROP_DELIVERED, DROP_END, PHONE_TO_HAND_END, PHONE_TO_HAND_START, STAGE_IN } from "../timeline";
import "./Scene07Drop.css";

// Delivery receipt beside the copy. All three steps complete together at one cue, so the Drop
// takes a single scroll beat instead of three.
const STEPS_AT = 0.66;
const STEPS = [
  { label: "Moment captured", time: "8:15 PM", at: STEPS_AT },
  { label: "Cut, captioned, graded on site", time: "+9 min", at: STEPS_AT },
  { label: "Live on your feed", time: "8:29 PM", at: STEPS_AT },
] as const;

// Sample engagement shown on the posted reel; it climbs as the reel starts to spread.
const ENGAGEMENT = [
  { Icon: Heart, total: 1240 },
  { Icon: MessageCircle, total: 86 },
  { Icon: Send, total: 312 },
] as const;

// Story progress over which the phone flicks from the VIVO reel to the house reel: right at the
// start of the Drop, once this phone has taken over from the 3D phone (--drop-reel is in by
// 0.652) and before it moves into the hand.
const REEL_SWIPE = [0.651, 0.663] as const;

const compact = (value: number) => value >= 1000 ? `${(value / 1000).toFixed(1)}K` : String(value);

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

export function Scene07Drop({ deliveryPose, video }: {
  deliveryPose: RefObject<DeliveryPhonePose | null>;
  video: RefObject<HTMLVideoElement | null>;
}) {
  const scene = useRef<HTMLElement>(null);
  const phone = useRef<HTMLDivElement>(null);
  const steps = useRef<(HTMLLIElement | null)[]>([]);
  const counts = useRef<(HTMLSpanElement | null)[]>([]);
  const nextReel = useRef<HTMLVideoElement>(null);
  useDeferredPreload(video, "metadata");

  useEffect(() => {
    const frame = scene.current;
    const handset = phone.current;
    const reel = video.current;
    const house = nextReel.current;
    if (!frame || !handset || !reel || !house) return;

    let wasVisible = false;
    let playing = false;
    let housePlaying = false;
    let pendingTime: number | null = null;
    let raf = 0;
    let lastTransform = "";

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
      const grip = phoneCorners(slot, -5 * Math.PI / 180);
      const entering = deliveryPose.current?.quad ?? grip;
      const arc = Math.sin(arrival * Math.PI) * Math.min(38, slot.height * 0.13);
      const quad = grip.map((corner, index) => ({
        x: lerp(entering[index].x, corner.x, arrival) - slot.left,
        y: lerp(entering[index].y, corner.y, arrival) - slot.top - arc,
      })) as ScreenQuad;
      const matrix = projectiveTransform(quad);
      const transform = matrix ? `${matrix} scale(${1 / slot.width}, ${1 / slot.height})` : "";
      const moved = transform !== lastTransform;
      lastTransform = transform;
      if (matrix && moved) handset.style.transform = transform;
    };
    const unsubscribe = subscribe((p) => {
      // The posted phone stays up until Every stage crossfades in over it.
      const vis = windowed(p, 0.643, DROP_END, 0.01, DROP_END - STAGE_IN);
      if (vis <= 0 && !wasVisible) return;
      wasVisible = vis > 0;

      const notification = windowed(p, 0.663, 0.7, 0.011, 0.01);
      const playingNow = wasVisible && p >= PHONE_TO_HAND_START && p < DROP_END && !journey.freeze;

      frame.style.visibility = wasVisible ? "visible" : "hidden";
      frame.style.opacity = String(vis);
      frame.style.setProperty("--drop-notice", String(notification));
      frame.style.setProperty("--drop-posted", String(windowed(p, 0.704, 0.753, 0.009, 0.007)));
      frame.style.setProperty("--drop-reel", String(smooth(p, 0.643, 0.652)));
      frame.style.setProperty("--drop-arrival", String(smooth(p, PHONE_TO_HAND_START, PHONE_TO_HAND_END)));
      frame.style.setProperty("--drop-body", String(smooth(p, 0.643, 0.654)));
      frame.style.setProperty("--drop-room", String(smooth(p, 0.647, 0.669)));
      frame.style.setProperty("--drop-copy", String(smooth(p, 0.655, 0.675)));
      // The reel lands: a notification springs in, a light wave leaves the phone,
      // then the post goes up with a like burst and climbing engagement.
      frame.style.setProperty("--drop-notice-pop", String(easeOutBack(ramp(p, 0.663, 0.676))));
      frame.style.setProperty("--drop-wave", String(ramp(p, DROP_DELIVERED - 0.004, DROP_DELIVERED + 0.03)));
      frame.style.setProperty("--drop-glow", String(smooth(p, PHONE_TO_HAND_START, PHONE_TO_HAND_END) + 0.6 * windowed(p, DROP_DELIVERED - 0.006, DROP_DELIVERED + 0.02, 0.004, 0.014)));
      frame.style.setProperty("--drop-ui", String(smooth(p, 0.702, 0.714)));
      frame.style.setProperty("--drop-like", String(windowed(p, 0.71, 0.738, 0.004, 0.01)));
      frame.style.setProperty("--drop-like-pop", String(easeOutBack(ramp(p, 0.71, 0.718), 2.6)));
      // The Drop opens on the VIVO reel (continuing from the comparison) and straight away flicks
      // up to the client's reel: the house video.
      const swipe = smooth(p, REEL_SWIPE[0], REEL_SWIPE[1]);
      frame.style.setProperty("--drop-swipe", String(swipe));
      if (p > REEL_SWIPE[0] - 0.03) house.preload = "auto";
      const houseNow = wasVisible && !journey.freeze && p < DROP_END && swipe > 0;
      if (houseNow !== housePlaying) {
        housePlaying = houseNow;
        if (houseNow) {
          house.currentTime = 0;
          void house.play().catch(() => {});
        } else {
          house.pause();
        }
      }
      STEPS.forEach((step, index) => {
        const item = steps.current[index];
        if (!item) return;
        const done = p >= step.at;
        if (item.dataset.done !== String(done)) item.dataset.done = String(done);
        item.style.setProperty("--step", String(smooth(p, step.at - 0.008, step.at)));
      });
      const climb = smooth(p, 0.712, 0.77);
      ENGAGEMENT.forEach(({ total }, index) => {
        const count = counts.current[index];
        const text = compact(Math.round(total * climb));
        if (count && count.textContent !== text) count.textContent = text;
      });

      if (playing !== playingNow) {
        playing = playingNow;
        if (playing) {
          pendingTime = deliveryPose.current?.reelTime ?? 0;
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
      house.pause();
    };
  }, [deliveryPose, video]);

  return (
    <section ref={scene} aria-labelledby="drop-title" className="rim-drop">
      <div className="rim-drop-room" aria-hidden="true" />
      <div className="rim-drop-room rim-drop-room--next" aria-hidden="true" />

      <div className="rim-drop-copy">
        <p className="eyebrow text-tally-text">07 · The drop</p>
        <h2 id="drop-title" data-scroll-velocity data-scroll-reveal="0.655" className="display">
          Your reel is live before you leave.
        </h2>
        <p>14 minutes after the moment, it&apos;s on your phone and on your feed, while your guests are still here to share it.</p>
        <ol className="rim-drop-steps" aria-label="Delivery timeline">
          {STEPS.map((step, index) => (
            <li key={step.label} ref={(element) => { steps.current[index] = element; }} data-done="false">
              <span className="rim-drop-stepDot" aria-hidden="true"><Check /></span>
              <span className="rim-drop-stepLabel">{step.label}</span>
              <time>{step.time}</time>
            </li>
          ))}
        </ol>
      </div>

      <div className="rim-drop-deviceSlot">
        <div className="rim-drop-glow" aria-hidden="true" />
        <div className="rim-drop-waves" aria-hidden="true"><i /><i /><i /></div>
        <div className="rim-drop-grip" aria-hidden="true">
          <Image className="rim-drop-hand" src="/images/drop-hand.webp" alt="" fill sizes="(max-width: 767px) 55vw, 400px" />
        </div>
        <div ref={phone} className="rim-drop-handset">
          <div className="rim-drop-display">
            {/* The Caffeine Addict reel, the same 8 s loop as the canvas atlas, so the hand-off stays in sync. */}
            <video ref={video} muted playsInline loop preload="none" poster="/media/reels/caffeine-addict.webp" aria-label="Finished vertical reel">
              <source src="/media/reels/caffeine-addict.mp4" type="video/mp4" />
            </video>
            {/* The client's reel, swiped in from below once it is ready (REEL_SWIPE). */}
            <video ref={nextReel} className="rim-drop-nextReel" muted playsInline loop preload="none" poster="/media/reels/house.webp" aria-label="The client's finished reel">
              <source src="/media/reels/house.mp4" type="video/mp4" />
            </video>
            <div className="rim-drop-feed" aria-hidden="true">
              <ul className="rim-drop-rail">
                {ENGAGEMENT.map(({ Icon }, index) => (
                  <li key={index}><Icon /><span ref={(element) => { counts.current[index] = element; }}>0</span></li>
                ))}
              </ul>
              <div className="rim-drop-meta">
                <p><span className="rim-drop-avatar" /> <strong>@client</strong> <em>Collab</em></p>
                <p>with @reels_in_minutes · What a night at the expo 🔥</p>
              </div>
            </div>
            <span className="rim-drop-likeBurst" aria-hidden="true"><Heart /></span>
            <span aria-hidden="true" className="rim-drop-camera" />
            <div className="rim-drop-notification">
              <Image src="/images/logo-reels-in-minutes.png" alt="" width={36} height={36} className="rim-drop-appIcon" />
              <p><strong>Reels In Minutes <time>now</time></strong><span>Your reel is ready 🎬</span></p>
            </div>
            <div className="rim-drop-posted">
              <Check aria-hidden="true" />
              <p>Posted to your feed</p>
            </div>
          </div>
        </div>
      </div>

    </section>
  );
}
