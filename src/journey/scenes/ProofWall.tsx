"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";
import { Heart, MessageCircle, Play, Send } from "lucide-react";
import {
  MOBILE_MOTION_STRENGTH, PROOF_COLUMN_DRIFT, PROOF_COUNTER_DURATION, PROOF_CURVE_DEGREES,
  PROOF_CURVE_DEPTH, PROOF_DAMPING, PROOF_PERSPECTIVE_PX, PROOF_SPOTLIGHT_DEPTH,
  PROOF_SPOTLIGHT_SCALE, PROOF_VELOCITY_DRIFT, VELOCITY_REFERENCE,
} from "@/src/components/motion/scrollSettings";
import { clamp, lerp, ramp, smooth } from "../math";
import { journey, subscribe } from "../store";
import { DROP_TO_RIPPLE_END, PROOF_FOCUS_END, PROOF_FOCUS_START } from "../timeline";
import { formatReelViews, proofReels, proofTestimonials, proofViewTotal } from "./proofData";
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
const CRAFT_ROW = [3, 1, 0, 2, 4];
const FOCUS = [0, 1, 2, 3, 4];
const snapMillions = gsap.utils.snap(0.1);
const easeFocus = gsap.parseEase("power3.inOut");

type Reel = (typeof proofReels)[number];
type Tile = { col: number; row: number; reelIndex: number };
const tiles: Tile[] = Array.from({ length: 45 }, (_, index) => {
  const col = index % 9 - 4;
  const row = Math.floor(index / 9) - 2;
  return {
    col,
    row,
    reelIndex: row === 0 && Math.abs(col) < 3 ? CRAFT_ROW[col + 2]
      : row === -1 && col === -1 ? 3
      : row === 1 && col === 1 ? 4
      : (index * 3 + Math.floor(index / 9)) % proofReels.length,
  };
});
const leadIndex = tiles.findIndex(({ col, row }) => col === 0 && row === 0);
const desktopTargets = FOCUS.map((reel) => tiles.findIndex((tile) => tile.row === 0 && Math.abs(tile.col) <= 2 && tile.reelIndex === reel));
const mobileTargets = [
  leadIndex, leadIndex - 1, leadIndex + 1,
  tiles.findIndex((tile) => tile.col === -1 && tile.row === -1),
  tiles.findIndex((tile) => tile.col === 1 && tile.row === 1),
];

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
  const reactions = useRef<HTMLDivElement>(null);
  const silhouette = useRef<HTMLDivElement>(null);
  const quotes = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const root = stage.current;
    const lead = wallLead.current;
    if (!root || !lead) return;

    gsap.registerPlugin(SplitText);
    const splits: SplitText[] = [];
    const context = gsap.context(() => {
      for (const quote of quotes.current) {
        const text = quote?.querySelector("p");
        if (text) splits.push(SplitText.create(text, { type: "lines", mask: "lines" }));
      }
    }, root);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const fine = matchMedia("(pointer: fine)");
    const videos = new Map<number, { element: HTMLVideoElement; onReady: () => void }>();
    const cardElements = cards.current.map((card) => ({
      card,
      screen: card?.querySelector<HTMLElement>(".rim-proof-screen"),
    }));
    const visible = new Set<number>();
    let viewportWidth = 0;
    let viewportHeight = 0;
    let width = 0;
    let height = 0;
    let gap = 0;
    let frame = 0;
    let last = 0;
    let p = journey.current;
    let follow = journey.freeze ? ramp(p, PROOF_FOCUS_START, PROOF_FOCUS_END) : scroll.progress;
    let velocity = 0;
    let sourceVelocity = 0;
    let pointerX = 0;
    let pointerY = 0;
    let tiltX = 0;
    let tiltY = 0;

    function stopVideo(index: number) {
      const player = videos.get(index);
      if (!player) return;
      if (index === leadIndex && dropVideo.current && dropVideo.current.duration > 0 && p < DROP_TO_RIPPLE_END) {
        dropVideo.current.currentTime = player.element.currentTime % dropVideo.current.duration;
      }
      player.element.removeEventListener("loadedmetadata", player.onReady);
      player.element.pause();
      player.element.removeAttribute("src");
      player.element.load();
      player.element.remove();
      videos.delete(index);
      if (index === leadIndex) leadVideo.current = null;
    }

    function playVideo(index: number) {
      const screen = cardElements[index]?.screen;
      if (!screen || videos.has(index)) return;
      const reel: Reel = proofReels[tiles[index].reelIndex];
      const element = document.createElement("video");
      element.muted = true;
      element.loop = true;
      element.playsInline = true;
      element.poster = reel.poster;
      const sharedTime = index === leadIndex ? dropVideo.current?.currentTime : undefined;
      const onReady = () => {
        const start = sharedTime ?? ("start" in reel ? reel.start : 0);
        if (Number.isFinite(element.duration) && element.duration > 0) element.currentTime = start % element.duration;
      };
      element.addEventListener("loadedmetadata", onReady);
      videos.set(index, { element, onReady });
      if (index === leadIndex) leadVideo.current = element;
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
      const mobile = viewportWidth < 768;
      const reduced = reduce.matches;
      const frozen = journey.freeze;
      const strength = reduced ? 0 : mobile ? MOBILE_MOTION_STRENGTH : 1;
      const damping = frozen ? 1 : 1 - Math.exp(-PROOF_DAMPING * dt);
      const target = frozen ? ramp(p, PROOF_FOCUS_START, PROOF_FOCUS_END) : scroll.progress;
      follow = lerp(follow, target, damping);
      velocity = lerp(velocity, frozen || reduced ? 0 : sourceVelocity, damping);
      sourceVelocity *= Math.exp(-8 * dt);
      tiltX = lerp(tiltX, frozen || mobile || reduced ? 0 : pointerX, damping);
      tiltY = lerp(tiltY, frozen || mobile || reduced ? 0 : pointerY, damping);

      const targets = mobile ? mobileTargets : desktopTargets;
      const cue = follow * targets.length;
      const current = Math.min(Math.floor(cue), targets.length - 1);
      const handoff = current < targets.length - 1 ? easeFocus(ramp(cue - current, 0.62, 1)) : 0;
      const next = targets[Math.min(current + 1, targets.length - 1)];
      const focused = handoff >= 0.5 ? next : targets[current];
      const focusWeight = (index: number) => index === targets[current] ? 1 - handoff : index === next ? handoff : 0;
      const emphasis = smooth(p, DROP_TO_RIPPLE_END, DROP_TO_RIPPLE_END + 0.005);
      const collapse = smooth(p, COLLAPSE_START, WALL_END - 0.003);

      // Mobile stations above and below the centre row slide into the visible stage.
      const trackY = -(tiles[targets[current]].row * (1 - handoff) + tiles[next].row * handoff) * (height + gap);
      const poses = new Map<number, { x: number; y: number; scale: number }>();
      visible.clear();
      tiles.forEach(({ col, row }, index) => {
        const card = cardElements[index].card;
        if (!card) return;
        const isLead = index === leadIndex;
        const side = col % 2 === 0 ? 1 : -1;
        const seed = row === 0 ? 0.754 + Math.max(0, Math.abs(col) - 2) * 0.005 : 0.761 + Math.abs(row) * 0.004;
        const spread = smooth(p, seed, seed + 0.022);
        const clip = mobile && Math.abs(col) > 1;
        const focus = focusWeight(index) * emphasis * (1 - collapse);
        const travel = (reduced ? 1 : spread) * (1 - collapse * strength);
        const columnX = col * (width + gap);
        const mobileInset = mobile ? -col * width * 0.25 * focus : 0;
        const x = (columnX + mobileInset + tiltX * 13 * emphasis) * travel;
        const y = (row * (height + gap) + trackY * emphasis * strength
          + side * ((follow - 0.5) * height * PROOF_COLUMN_DRIFT + velocity * PROOF_VELOCITY_DRIFT) * strength * emphasis
          + tiltY * 11 * emphasis) * travel;
        const depth = (-col * col * PROOF_CURVE_DEPTH * travel + focus * PROOF_SPOTLIGHT_DEPTH) * strength;
        const scale = (1 + focus * (PROOF_SPOTLIGHT_SCALE - 1) * strength) * lerp(row === 0 ? 0.88 : 0.66, 1, travel);
        const opacity = isLead
          ? smooth(p, DROP_TO_RIPPLE_END - 0.008, DROP_TO_RIPPLE_END) * (1 - collapse)
          : spread * (1 - collapse) * (1 - 0.25 * emphasis * (1 - focus));
        if (clip || opacity <= 0 || Math.abs(x) > viewportWidth / 2 + width * 1.3 || Math.abs(y) > viewportHeight / 2 + height * 1.3) {
          if (!card.hidden) card.hidden = true;
          return;
        }
        card.hidden = false;
        visible.add(index);
        // The lead keeps a stable, untransformed slot while the Drop phone flies in.
        const landing = isLead && p <= DROP_TO_RIPPLE_END;
        const renderScale = landing ? 1 : scale;
        card.style.transform = landing ? "none" : `translate3d(${x}px,${y}px,${depth}px) rotateY(${(-col * PROOF_CURVE_DEGREES + tiltX * 2) * strength * travel}deg) rotateX(${(-row * 2 + tiltY * 2) * strength * travel}deg) scale(${renderScale})`;
        card.style.zIndex = String(Math.round(20 + focus * 30 - Math.abs(col)));
        card.style.opacity = String(opacity);
        card.style.setProperty("--proof-dim", String(emphasis * (1 - focus) * 0.55));
        card.style.setProperty("--proof-rim", String(focus));
        poses.set(index, { x: landing ? 0 : x, y: landing ? 0 : y, scale: renderScale * PROOF_PERSPECTIVE_PX / (PROOF_PERSPECTIVE_PX - depth) });
      });
      // Keep the centre slot measurable even before its reel is visible.
      if (!visible.has(leadIndex) && p <= DROP_TO_RIPPLE_END) {
        const card = cardElements[leadIndex].card;
        if (card) {
          card.hidden = false;
          card.style.opacity = "0";
          card.style.transform = "none";
        }
      }

      const playing = new Set<number>();
      if (!frozen && p >= DROP_TO_RIPPLE_END - 0.016 && p < COLLAPSE_START) {
        const primary = p < DROP_TO_RIPPLE_END ? leadIndex : focused;
        playing.add(primary);
        if (emphasis > 0 && !reduced) {
          for (const neighbour of [focused - 1, focused + 1]) {
            if (visible.has(neighbour) && Math.abs(tiles[neighbour].col - tiles[focused].col) === 1) playing.add(neighbour);
          }
        }
      }
      for (const index of videos.keys()) if (!playing.has(index)) stopVideo(index);
      for (const index of playing) playVideo(index);

      const total = snapMillions(proofViewTotal / 1_000_000 * clamp(follow / PROOF_COUNTER_DURATION));
      const label = `${total.toFixed(1)}M+`;
      if (counter.current && counter.current.textContent !== label) counter.current.textContent = label;
      if (counterPanel.current) counterPanel.current.style.opacity = String(emphasis * (1 - collapse));
      if (silhouette.current) {
        silhouette.current.style.transform = `scale(${lerp(1.15, 0.68, collapse * strength)})`;
        silhouette.current.style.opacity = String(Math.sin(collapse * Math.PI) * 0.85);
      }

      const reactionsAt = poses.get(focused);
      if (reactions.current) {
        const weight = reactionsAt ? focusWeight(focused) * emphasis * (1 - collapse) : 0;
        reactions.current.style.opacity = String(weight);
        if (reactionsAt) reactions.current.style.transform = `translate3d(${reactionsAt.x + width * 0.23}px,${reactionsAt.y + height * 0.12}px,0)`;
        reactions.current.querySelectorAll<HTMLElement>(".rim-proof-heart").forEach((heart, index) => {
          const rise = clamp((cue % 1) * 1.85 - index * 0.12);
          heart.style.opacity = mobile || reduced ? "0" : String(Math.sin(rise * Math.PI));
          heart.style.transform = `translate3d(${index % 3 * 12}px,${-rise * 108}px,0)`;
        });
      }
      proofTestimonials.forEach((item, quoteIndex) => {
        const quote = quotes.current[quoteIndex];
        if (!quote) return;
        const index = targets.find((candidate) => tiles[candidate].reelIndex === item.reelIndex);
        const pose = index === undefined ? undefined : poses.get(index);
        const weight = index === undefined ? 0 : focusWeight(index);
        const reveal = weight * emphasis * (1 - collapse);
        quote.style.opacity = String(reveal);
        if (!pose || !reveal) return;
        const leftSide = pose.x > viewportWidth * 0.12;
        const quoteWidth = Math.min(290, viewportWidth * (mobile ? 0.83 : 0.27));
        const x = mobile ? -quoteWidth / 2 : pose.x + (leftSide ? -width * pose.scale / 2 - 34 - quoteWidth : width * pose.scale / 2 + 34);
        const y = mobile ? viewportHeight * 0.27 : pose.y + height * 0.13;
        quote.style.transform = `translate3d(${clamp(x, -viewportWidth / 2 + 14, viewportWidth / 2 - quoteWidth - 14)}px,${y}px,0)`;
        quote.classList.toggle("rim-proof-quote-left", leftSide);
        quote.style.setProperty("--proof-connector", String(reveal));
        splits[quoteIndex]?.lines.forEach((line, lineIndex) => {
          const lineProgress = clamp(reveal * 1.35 - lineIndex * 0.1);
          (line as HTMLElement).style.transform = reduced || frozen ? "none" : `translateY(${(1 - lineProgress) * (target > (index === leadIndex ? 0.12 : 0.3) && weight < 1 ? -100 : 100)}%)`;
        });
      });

      if (!frozen && (Math.abs(follow - target) > 0.0003 || Math.abs(velocity) > 0.003
        || Math.abs(tiltX - (mobile || reduced ? 0 : pointerX)) > 0.003
        || Math.abs(tiltY - (mobile || reduced ? 0 : pointerY)) > 0.003)) {
        wake();
      } else {
        last = 0;
      }
    }

    function wake() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function resize() {
      if (!root || !lead) return;
      viewportWidth = root.clientWidth;
      viewportHeight = root.clientHeight;
      width = lead.offsetWidth;
      height = lead.offsetHeight;
      gap = viewportWidth < 768 ? 8 : 14;
      wake();
    }
    function move(event: PointerEvent) {
      if (viewportWidth < 768 || !fine.matches || reduce.matches || journey.freeze) return;
      pointerX = clamp(event.clientX / viewportWidth * 2 - 1, -1, 1);
      pointerY = clamp(event.clientY / viewportHeight * 2 - 1, -1, 1);
      wake();
    }
    function resetPointer() {
      pointerX = 0;
      pointerY = 0;
      wake();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    resize();
    const unsubscribe = subscribe((progress) => {
      p = progress;
      sourceVelocity = journey.freeze ? 0 : clamp(journey.velocity / VELOCITY_REFERENCE, -1, 1);
      wake();
    });
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("blur", resetPointer);
    document.documentElement.addEventListener("pointerleave", resetPointer);
    reduce.addEventListener("change", wake);
    return () => {
      unsubscribe();
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("blur", resetPointer);
      document.documentElement.removeEventListener("pointerleave", resetPointer);
      reduce.removeEventListener("change", wake);
      for (const index of videos.keys()) stopVideo(index);
      splits.forEach((split) => split.revert());
      context.revert();
    };
  }, [dropVideo, leadVideo, scroll, wallLead]);

  return (
    <div ref={stage} className="rim-proof-stage" aria-hidden="true" style={{ perspective: PROOF_PERSPECTIVE_PX }}>
      {tiles.map(({ col, row, reelIndex }, index) => {
        const reel = proofReels[reelIndex];
        return (
          <div key={`${col}:${row}`} className="rim-proof-tile" ref={(element) => { cards.current[index] = element; }}>
            <div ref={index === leadIndex ? wallLead : undefined} className="rim-proof-anchor">
              <div className="rim-proof-screen" style={{ backgroundImage: `url("${reel.poster}")` }}>
                <span className="rim-proof-dim" />
                <span className="rim-proof-plays"><Play />{formatReelViews(reel.views)}</span>
              </div>
            </div>
          </div>
        );
      })}
      <div ref={silhouette} className="rim-proof-silhouette" />
      <div ref={counterPanel} className="rim-proof-total">
        <p><span ref={counter}>0.0M+</span> views delivered</p>
        <small>Sample reel metrics</small>
      </div>
      <div ref={reactions} className="rim-proof-reactions">
        {Array.from({ length: 7 }, (_, i) => <span className="rim-proof-heart" key={i}><Heart /></span>)}
        <span><MessageCircle /> Reel comments</span>
        <span><Send /> Shared</span>
      </div>
      {proofTestimonials.map((item, index) => (
        <div className="rim-proof-quote" key={item.quote} ref={(element) => { quotes.current[index] = element; }}>
          <svg className="rim-proof-connector" width="35" height="8" viewBox="0 0 35 8">
            <path d="M1 4H34" strokeDasharray="4 3" />
          </svg>
          <blockquote><p>“{item.quote}”</p><footer>“{item.translation}” · {[item.author, item.event].filter(Boolean).join(", ")}</footer></blockquote>
        </div>
      ))}
    </div>
  );
}
