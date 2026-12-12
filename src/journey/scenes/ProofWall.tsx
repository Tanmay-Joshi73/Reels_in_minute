"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { gsap } from "gsap";
import { Bookmark, Heart, MessageCircle, Repeat2, Send } from "lucide-react";
import {
  PROOF_COUNTER_DURATION, PROOF_DAMPING, PROOF_MAX_VIDEOS,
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

// The Ripple: the reel that just dropped stands in the middle, ripples spread
// across the floor beneath it, and the other reels ride those ripples on a
// tilted orbit. Scrolling turns the orbit so each reel comes round to the front.
const ORBIT = FOCUS.filter((index) => index !== LEAD_INDEX);
const ORBIT_TURN = (ORBIT.length - 1) / ORBIT.length; // every reel reaches the front once
const REACTIONS = [Heart, Send, Repeat2, Bookmark, Heart, MessageCircle, Send, Heart];

type Geometry = { cx: number; ly: number; oy: number; rx: number; ry: number; mobile: boolean };

function WallStage({ wallLead, leadVideo, dropVideo, scroll }: ProofWallProps) {
  const stage = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const bigCounter = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const nowTitle = useRef<HTMLSpanElement>(null);
  const nowViews = useRef<HTMLSpanElement>(null);
  const lead = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const backdrop = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = stage.current;
    const leadEl = lead.current;
    const leadScreen = wallLead.current?.querySelector<HTMLElement>(".rim-proof-screen");
    if (!host || !leadEl || !leadScreen) return;
    const root = host;
    const leadTile = leadEl;

    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const videos = new Map<number, { element: HTMLVideoElement; onReady: () => void }>();
    const screens = new Map<number, HTMLElement>([[LEAD_INDEX, leadScreen]]);
    ORBIT.forEach((reelIndex, slot) => {
      const screen = cards.current[slot]?.querySelector<HTMLElement>(".rim-proof-screen");
      if (screen) screens.set(reelIndex, screen);
    });
    let geometry: Geometry = { cx: 0, ly: 0, oy: 0, rx: 1, ry: 1, mobile: false };
    let frame = 0;
    let last = 0;
    let p = journey.current;
    let follow = journey.freeze ? ramp(p, PROOF_FOCUS_START, PROOF_FOCUS_END) : scroll.progress;
    let shownTitle = "";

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
      const screen = screens.get(index);
      if (!screen || videos.has(index)) return;
      const reel: Reel = proofReels[index];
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
      // H.264 first: hardware-decoded almost everywhere (VP9 often falls back to software decode,
      // which cost mobile ~a third of its frames while two reels played).
      for (const [extension, type] of [["mp4", "video/mp4"], ["webm", "video/webm"]]) {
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

      const incoming = smooth(p, DROP_TO_RIPPLE_END - 0.008, DROP_TO_RIPPLE_END);
      const reveal = smooth(p, DROP_TO_RIPPLE_END - 0.015, DROP_TO_RIPPLE_END + 0.006);
      const collapse = smooth(p, COLLAPSE_START, WALL_END - 0.003);
      const sceneOpacity = reveal * (1 - collapse);
      const { cx, ly, oy, rx, ry, mobile } = geometry;

      // The lead phone receives the delivered reel, then sinks back as the scene closes.
      leadTile.style.opacity = String(incoming * (1 - collapse));
      leadTile.style.transform = `translate3d(${cx}px, ${ly}px, 0) translate(-50%, -50%) scale(${lerp(1, 0.72, collapse)})`;
      if (field.current) {
        field.current.style.opacity = String(sceneOpacity);
        field.current.style.transform = `translate3d(${cx}px, ${oy}px, 0) scale(${lerp(0.6, 1, reveal) * lerp(1, 0.4, collapse)}, ${lerp(0.6, 1, reveal) * lerp(1, 0.4, collapse)})`;
      }

      // Each reel launches out of the lead phone as the first ripple passes,
      // then rides the orbit. The front of the orbit is the bottom of the ellipse.
      const spin = (reduced ? 0 : follow * ORBIT_TURN) * Math.PI * 2;
      let front = -1;
      let frontDepth = -1;
      ORBIT.forEach((reelIndex, slot) => {
        const card = cards.current[slot];
        if (!card) return;
        const launch = easeDrag(ramp(follow, 0.015 + slot * 0.022, 0.11 + slot * 0.022)) * reveal;
        const angle = (slot / ORBIT.length) * Math.PI * 2 - spin;
        const depth = (Math.cos(angle) + 1) / 2;
        const out = launch * (1 - collapse);
        const x = Math.sin(angle) * rx * out;
        const y = (Math.cos(angle) * ry) * out + (ly - oy) * (1 - out) * 0.6;
        const scale = lerp(0.35, lerp(0.58, 1.06, depth), out);
        card.style.transform = `translate3d(${cx + x}px, ${oy + y}px, 0) translate(-50%, -100%) rotateY(${(-Math.sin(angle) * 24 * out).toFixed(2)}deg) scale(${scale.toFixed(4)})`;
        card.style.opacity = String(out * lerp(0.4, 1, depth));
        card.style.zIndex = String(depth > 0.5 ? 8 + Math.round(depth * 10) : 1 + Math.round(depth * 6));
        card.style.setProperty("--depth", depth.toFixed(3));
        if (launch > 0.9 && depth > frontDepth) {
          frontDepth = depth;
          front = slot;
        }
      });
      ORBIT.forEach((_, slot) => {
        cards.current[slot]?.style.setProperty("--proof-lift", String(slot === front ? smooth(frontDepth, 0.9, 1) : 0));
      });

      // Video: the lead keeps playing; the reel at the front of the orbit plays too.
      const live = !frozen && p >= DROP_TO_RIPPLE_END - 0.016 && p < COLLAPSE_START;
      const wanted = new Set<number>();
      const frontLive = live && front >= 0 && frontDepth > 0.86;
      if (live && (!frontLive || PROOF_MAX_VIDEOS[journey.tier] > 1)) wanted.add(LEAD_INDEX);
      if (frontLive) wanted.add(ORBIT[front]);
      for (const index of videos.keys()) if (!wanted.has(index)) stopVideo(index);
      for (const index of wanted) playVideo(index);

      const nowReel = proofReels[front >= 0 ? ORBIT[front] : LEAD_INDEX];
      if (nowTitle.current && nowViews.current && shownTitle !== nowReel.title) {
        shownTitle = nowReel.title;
        nowTitle.current.textContent = nowReel.title;
        nowViews.current.textContent = `${formatReelViews(nowReel.views)} sample views`;
        if (!frozen && !reduced) gsap.fromTo(nowTitle.current.parentElement, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: "expo.out", overwrite: true });
      }

      const fill = clamp(follow / PROOF_COUNTER_DURATION);
      const label = `${snapMillions(featuredViews / 1_000_000 * fill).toFixed(1)}M+`;
      if (counter.current && counter.current.textContent !== label) counter.current.textContent = label;
      if (bigCounter.current) {
        if (bigCounter.current.dataset.text !== label) {
          bigCounter.current.dataset.text = label;
          bigCounter.current.firstElementChild!.textContent = label;
        }
        bigCounter.current.style.setProperty("--fill", fill.toFixed(3));
        bigCounter.current.style.opacity = String(sceneOpacity);
        bigCounter.current.style.transform = `translateY(${((1 - reveal) * 40 + collapse * 30).toFixed(1)}px)`;
      }
      if (copy.current) {
        copy.current.style.opacity = String(sceneOpacity);
        copy.current.style.transform = `translateY(${((1 - reveal) * 16).toFixed(1)}px)`;
      }
      if (backdrop.current) backdrop.current.style.opacity = String(sceneOpacity);
      root.style.setProperty("--ripple-live", live && !reduced ? "running" : "paused");
      root.dataset.mobile = String(mobile);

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
      const width = root.clientWidth;
      const height = root.clientHeight;
      const mobile = width < 768;
      const leadWidth = mobile ? Math.min(width * 0.34, height * 0.19) : Math.min(width * 0.135, height * 0.245);
      const leadHeight = leadWidth * 16 / 9;
      const cardHeight = leadHeight * 0.5;
      const rx = mobile ? width * 0.38 : Math.min(width * 0.24, height * 0.44);
      const ry = mobile ? height * 0.06 : Math.min(width * 0.06, height * 0.1);
      // Fit the phone, the orbit and the front card into the available band.
      const top = mobile ? height * 0.36 : height * 0.12;
      const bottom = mobile ? height * 0.95 : height * 0.95;
      const span = leadHeight + ry + cardHeight * 0.05;
      const ly = top + (bottom - top - span) / 2 + leadHeight / 2;
      root.style.setProperty("--lead-w", `${leadWidth}px`);
      root.style.setProperty("--card-w", `${leadWidth * 0.5}px`);
      root.style.setProperty("--orbit-rx", `${rx}px`);
      root.style.setProperty("--orbit-ry", `${ry}px`);
      geometry = { cx: mobile ? width * 0.5 : width * 0.665, ly, oy: ly + leadHeight * 0.5, rx, ry, mobile };
      wake();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(root);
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

  const leadReel = proofReels[LEAD_INDEX];
  return (
    <div ref={stage} className="rim-proof-stage" aria-hidden="true">
      <div ref={backdrop} className="rim-proof-atmosphere" />
      <div ref={bigCounter} className="rim-proof-bignum" data-text="0.0M+"><span>0.0M+</span></div>

      <div ref={field} className="rim-proof-field">
        {[0, 1, 2, 3, 4].map((ring) => <i key={ring} className="rim-proof-wave" style={{ animationDelay: `${ring * -1.1}s` }} />)}
        <i className="rim-proof-orbit" />
      </div>

      <div ref={lead} className="rim-proof-lead">
        <span className="rim-proof-live"><i />Just posted</span>
        <div ref={wallLead} className="rim-proof-anchor">
          <div className="rim-proof-screen" style={{ backgroundImage: `url("${leadReel.poster}")` }} />
        </div>
        <div className="rim-proof-reactions">
          {REACTIONS.map((Icon, index) => (
            <span key={index} style={{ animationDelay: `${index * -0.62}s`, bottom: `${22 + ((index * 23) % 46)}%` }}><Icon /></span>
          ))}
        </div>
      </div>

      {ORBIT.map((reelIndex, slot) => {
        const reel = proofReels[reelIndex];
        return (
          <div key={reelIndex} className="rim-proof-tile" ref={(element) => { cards.current[slot] = element; }}>
            <div className="rim-proof-anchor">
              <div className="rim-proof-screen" style={{ backgroundImage: `url("${reel.poster}")` }}>
                <span className="rim-proof-card-caption">{reel.title} · {formatReelViews(reel.views)} sample</span>
              </div>
            </div>
          </div>
        );
      })}

      <div ref={copy} className="rim-proof-total">
        <p className="eyebrow">08 · The ripple</p>
        <p className="display rim-proof-heading">One reel. Then everyone shares it.</p>
        <div className="rim-proof-metric">
          <span ref={counter}>0.0M+</span>
          <span>Views on these eight reels<br /><small>Sample figures</small></span>
        </div>
        <p className="rim-proof-now"><span><i /><span ref={nowTitle}>{leadReel.title}</span> · <span ref={nowViews}>{formatReelViews(leadReel.views)} sample views</span></span></p>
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
