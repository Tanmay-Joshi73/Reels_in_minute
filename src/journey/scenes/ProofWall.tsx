"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { gsap } from "gsap";
import {
  PROOF_COUNTER_DURATION, PROOF_DAMPING,
} from "@/src/components/motion/scrollSettings";
import { clamp, lerp, ramp, smooth } from "../math";
import { journey, subscribe } from "../store";
import { DROP_TO_RIPPLE_END, PROOF_FOCUS_END, PROOF_FOCUS_START } from "../timeline";
import { formatReelViews, proofReels, proofTestimonials } from "./proofData";
import "./ProofWall.css";

export type ProofWallProps = {
  wallLead: RefObject<HTMLDivElement | null>;
  leadVideo: RefObject<HTMLVideoElement | null>;
  dropVideo: RefObject<HTMLVideoElement | null>;
  scroll: { progress: number };
};

const MOUNT_START = 0.738;
const COLLAPSE_START = 0.832;
const WALL_END = 0.847;
const FOCUS = proofReels.map((_, index) => index);
const LEAD_INDEX = 0;
const featuredViews = FOCUS.reduce<number>((total, index) => total + proofReels[index].views, 0);
const snapMillions = gsap.utils.snap(0.1);
const easeDrag = gsap.parseEase("sine.inOut");
type Reel = (typeof proofReels)[number];

export function ProofWall(props: ProofWallProps) {
  const [active, setActive] = useState(false);
  useEffect(() => {
    let mounted = false;
    return subscribe((p) => {
      const next = p >= MOUNT_START && p <= WALL_END;
      if (next === mounted) return;
      mounted = next;
      setActive(next);
    });
  }, []);
  return (
    <>
      <ProofTranscript />
      {active && <WallStage {...props} />}
    </>
  );
}

export function ProofTranscript() {
  return (
    <div className="sr-only">
      <h3>Proof reel gallery</h3>
      <ul>{proofReels.map((reel) => <li key={reel.title}>{reel.title}, {formatReelViews(reel.views)} sample views</li>)}</ul>
      <ul>{proofTestimonials.map((item) => (
        <li key={item.quote}>“{item.quote}” Translation “{item.translation}” — {[item.author, item.event].filter(Boolean).join(", ")}</li>
      ))}</ul>
    </div>
  );
}

export function StaticProofGallery() {
  const [selected, setSelected] = useState(0);
  const reelIndex = FOCUS[selected];
  const reel = proofReels[reelIndex];
  const testimonial = proofTestimonials.find((entry) => entry.reelIndex === reelIndex);
  return (
    <div className="rim-proof-static">
      <div key={reelIndex} className="rim-proof-static-feature">
        <video poster={reel.poster} controls muted playsInline preload="none" aria-label={reel.title}>
          <source src={reel.video.replace(/\.mp4$/, ".webm")} type="video/webm" />
          <source src={reel.video} type="video/mp4" />
        </video>
        {testimonial && (
          <blockquote><p>“{testimonial.quote}”</p><footer>“{testimonial.translation}” · {testimonial.event}</footer></blockquote>
        )}
      </div>
      <div role="group" aria-label="Choose a sample reel">
        {FOCUS.map((index, position) => (
          <button type="button" key={index} aria-pressed={position === selected} onClick={() => setSelected(position)}>
            {proofReels[index].title}
          </button>
        ))}
      </div>
      <ProofTranscript />
    </div>
  );
}

function WallStage({ wallLead, leadVideo, dropVideo, scroll }: ProofWallProps) {
  const stage = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const counterPanel = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const silhouette = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = stage.current;
    const lead = wallLead.current;
    const gallery = grid.current;
    if (!root || !lead || !gallery) return;

    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const videos = new Map<number, { element: HTMLVideoElement; onReady: () => void }>();
    const cardElements = cards.current.map((card) => ({
      card,
      screen: card?.querySelector<HTMLElement>(".rim-proof-screen"),
    }));
    let viewportWidth = 0;
    let viewportHeight = 0;
    let frame = 0;
    let last = 0;
    let p = journey.current;
    let follow = journey.freeze ? ramp(p, PROOF_FOCUS_START, PROOF_FOCUS_END) : scroll.progress;
    let slots: { x: number; y: number; scale: number }[] = [];
    function stopVideo(index: number) {
      const player = videos.get(index);
      if (!player) return;
      if (index === LEAD_INDEX && dropVideo.current && dropVideo.current.duration > 0 && p < DROP_TO_RIPPLE_END) {
        dropVideo.current.currentTime = player.element.currentTime % dropVideo.current.duration;
      }
      player.element.removeEventListener("loadedmetadata", player.onReady);
      player.element.pause();
      player.element.replaceChildren();
      player.element.load();
      player.element.remove();
      videos.delete(index);
      if (index === LEAD_INDEX) leadVideo.current = null;
    }

    function playVideo(index: number) {
      const screen = cardElements[index]?.screen;
      if (!screen || videos.has(index)) return;
      const reel: Reel = proofReels[FOCUS[index]];
      const element = document.createElement("video");
      element.muted = true;
      element.loop = true;
      element.playsInline = true;
      element.poster = reel.poster;
      const sharedTime = index === LEAD_INDEX ? dropVideo.current?.currentTime : undefined;
      const onReady = () => {
        const start = sharedTime ?? ("start" in reel ? reel.start : 0);
        if (Number.isFinite(element.duration) && element.duration > 0) element.currentTime = start % element.duration;
      };
      element.addEventListener("loadedmetadata", onReady);
      videos.set(index, { element, onReady });
      if (index === LEAD_INDEX) leadVideo.current = element;
      for (const [extension, type] of [["webm", "video/webm"], ["mp4", "video/mp4"]]) {
        const source = document.createElement("source");
        source.src = reel.video.replace(/\.mp4$/, `.${extension}`);
        source.type = type;
        element.append(source);
      }
      screen.prepend(element);
      void element.play().catch(() => {});
    }

    function draw(now: number) {
      frame = 0;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      const reduced = reduce.matches;
      const frozen = journey.freeze;
      const damping = frozen || reduced ? 1 : 1 - Math.exp(-PROOF_DAMPING * dt);
      const target = frozen ? ramp(p, PROOF_FOCUS_START, PROOF_FOCUS_END) : scroll.progress;
      follow = lerp(follow, target, damping);

      const cue = follow * FOCUS.length;
      const focused = Math.min(Math.floor(cue), FOCUS.length - 1);
      const beat = clamp(cue - focused);
      // Hold the card still in the middle of each beat so the clip and caption can be read.
      const dragIn = easeDrag(ramp(beat, 0, 0.3));
      const dragBack = easeDrag(ramp(beat, 0.7, 1));
      const focus = dragIn * (1 - dragBack);
      const incoming = smooth(p, DROP_TO_RIPPLE_END - 0.008, DROP_TO_RIPPLE_END);
      const reveal = smooth(p, DROP_TO_RIPPLE_END - 0.015, DROP_TO_RIPPLE_END + 0.006);
      const collapse = smooth(p, COLLAPSE_START, WALL_END - 0.003);
      const sceneOpacity = reveal * (1 - collapse);

      cardElements.forEach(({ card }, index) => {
        const slot = slots[index];
        if (!card || !slot) return;
        const active = index === focused && p > DROP_TO_RIPPLE_END;
        const lift = active && !reduced ? focus : 0;
        const opacity = index === LEAD_INDEX ? incoming * (1 - collapse) : sceneOpacity;
        card.style.opacity = String(opacity * (active ? 1 : 1 - focus * 0.53));
        card.style.zIndex = active ? "4" : "1";
        // Slide away from the slot at thumbnail size, then expand near the showcase.
        // Both directions use the same arc so it retraces cleanly on reverse scroll.
        const distance = Math.hypot(slot.x, slot.y);
        const arc = 4 * lift * (1 - lift);
        const bend = Math.min(36, distance * 0.16) * arc;
        const x = slot.x * lift + bend * slot.y / Math.max(distance, 1);
        const y = slot.y * lift - bend * slot.x / Math.max(distance, 1);
        const expansion = easeDrag(ramp(lift, 0.42, 1));
        card.style.transform = lift > 0
          ? `translate3d(${x}px,${y}px,0) scale(${lerp(1, slot.scale, expansion)})`
          : "none";
        card.style.setProperty("--proof-lift", String(expansion));
      });

      // The reel plays in the same element throughout its trip out of the grid.
      const playing = !frozen && p >= DROP_TO_RIPPLE_END - 0.016 && p < COLLAPSE_START
        ? p <= DROP_TO_RIPPLE_END ? LEAD_INDEX : focused
        : -1;
      for (const index of videos.keys()) if (index !== playing) stopVideo(index);
      if (playing >= 0) playVideo(playing);

      const total = snapMillions(featuredViews / 1_000_000 * clamp(follow / PROOF_COUNTER_DURATION));
      const label = `${total.toFixed(1)}M+`;
      if (counter.current && counter.current.textContent !== label) counter.current.textContent = label;
      if (counterPanel.current) {
        counterPanel.current.style.opacity = String(sceneOpacity);
        counterPanel.current.style.transform = `translateY(${(1 - reveal) * 12}px)`;
      }
      if (backdrop.current) backdrop.current.style.opacity = String(sceneOpacity);
      if (silhouette.current) {
        silhouette.current.style.transform = `scale(${lerp(1, 0.68, collapse)})`;
        silhouette.current.style.opacity = String(Math.sin(collapse * Math.PI) * 0.85);
      }

      if (!frozen && Math.abs(follow - target) > 0.0003) {
        wake();
      } else {
        last = 0;
      }
    }

    function wake() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function resize() {
      if (!root || !gallery) return;
      viewportWidth = root.clientWidth;
      viewportHeight = root.clientHeight;
      const mobile = viewportWidth < 768;
      const spotlightWidth = Math.min(viewportWidth * (mobile ? 0.49 : 0.23), viewportHeight * (mobile ? 0.26 : 0.38));
      slots = cardElements.map(({ card }) => {
        const width = card?.offsetWidth || 1;
        return {
          x: viewportWidth * 0.5 - (gallery.offsetLeft + (card?.offsetLeft ?? 0) + width / 2),
          y: viewportHeight * (mobile ? 0.55 : 0.53) - (gallery.offsetTop + (card?.offsetTop ?? 0) + (card?.offsetHeight ?? 0) / 2),
          scale: spotlightWidth / width,
        };
      });
      wake();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    observer.observe(gallery);
    resize();
    const unsubscribe = subscribe((progress) => {
      p = progress;
      wake();
    });
    reduce.addEventListener("change", wake);
    return () => {
      unsubscribe();
      observer.disconnect();
      cancelAnimationFrame(frame);
      reduce.removeEventListener("change", wake);
      for (const index of videos.keys()) stopVideo(index);
    };
  }, [dropVideo, leadVideo, scroll, wallLead]);

  return (
    <div ref={stage} className="rim-proof-stage" aria-hidden="true">
      <div ref={backdrop} className="rim-proof-atmosphere" />
      <div ref={grid} className="rim-proof-grid">
        {FOCUS.map((reelIndex, index) => {
          const reel = proofReels[reelIndex];
          return (
            <div key={reelIndex} className="rim-proof-tile" ref={(element) => { cards.current[index] = element; }}>
              <div ref={index === LEAD_INDEX ? wallLead : undefined} className="rim-proof-anchor">
                <div className="rim-proof-screen" style={{ backgroundImage: `url("${reel.poster}")` }}>
                  <span className="rim-proof-card-caption">{reel.title} · {formatReelViews(reel.views)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div ref={silhouette} className="rim-proof-silhouette" />
      <div ref={counterPanel} className="rim-proof-total">
        <p className="eyebrow">08 · The ripple</p>
        <p className="display rim-proof-heading">Shared while it still matters.</p>
        <div className="rim-proof-metric">
          <span ref={counter}>0.0M+</span>
          <span>Views delivered<br /><small>Sample reel metrics</small></span>
        </div>
        {proofTestimonials.map((item) => (
          <blockquote className="rim-proof-quote" key={item.quote}>
            <p>“{item.quote}”</p>
            <footer>“{item.translation}” <cite>· {[item.author, item.event].filter(Boolean).join(", ")}</cite></footer>
          </blockquote>
        ))}
      </div>
    </div>
  );
}
