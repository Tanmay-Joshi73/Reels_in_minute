"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { BINARY_TRANSITION_ENABLED } from "./backups/binary-transition/timeline";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useLenis, useReducedMotion } from "@/src/components/motion/SmoothScroll";
import { STORY_DESKTOP_VH, STORY_MOBILE_VH } from "@/src/components/motion/scrollSettings";
import { installStoryMotion, setActiveChapter } from "./storyMotion";
import { goTo, journey, progressToScroll, setTarget, startIntro, subscribe, type Tier } from "./store";
import { smooth } from "./math";
import { chapterAt, JOURNEY_SCROLL_SCALE, pToScroll, craftAfterglow, CRAFT_AFTERGLOW, SCENES, scrollToP, stageOpacity, STAGE_HIDDEN, STAGE_COVERED, STORY_FRAME_RADIUS, STORY_FRAME_SCALE, storyFrameExpansion, storyFrameScale } from "./timeline";
import type { Fonts } from "./ui/panels";
import { JourneyNav } from "./dom/JourneyNav";
import { StageBoundary } from "./dom/StageBoundary";
import { FilmLight } from "./dom/FilmLight";
import { Scene01Call } from "./scenes/Scene01Call";
import { Scene02Arrival } from "./scenes/Scene02Arrival";
import { Scene03Moment } from "./scenes/Scene03Moment";
import { Scene04Handoff } from "./scenes/Scene04Handoff";
import type { DeliveryPhonePose, ScreenQuad } from "./screenQuad";
import { Scene06FilmTransfer } from "./scenes/Scene06FilmTransfer";
import { Scene06Transform } from "./scenes/Scene06Transform";
import { Scene07Drop } from "./scenes/Scene07Drop";
import { Scene09EveryStage } from "./scenes/Scene09EveryStage";
import { Loader, type LoaderHandle } from "./dom/Loader";
import { SkipTarget } from "@/src/components/ui/SkipTarget";
import { StaticJourney } from "./dom/StaticJourney";
import { paletteAt } from "./colourScript";
import { upgradeOn } from "./upgrades";

const CanvasStage = dynamic(() => import("./stage/CanvasStage"), { ssr: false });
// three.js and the post-processing chain stay out of the first bundle (scene 01 is plain DOM).
const BinaryHole = dynamic(() => import("./backups/binary-transition/BinaryHole").then((m) => m.BinaryHole), { ssr: false });

type Mode = "pending" | "3d" | "static";

function detectTier(): Tier {
  const w = window.innerWidth;
  return w < 700 ? "mobile" : w < 1100 ? "tablet" : "desktop";
}

function hasWebGL() {
  try {
    // three.js only renders with WebGL 2; a WebGL 1-only browser would crash the stage later.
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    // Release the probe's context straight away (browsers cap live contexts).
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}


// Colour script scratch (0-255), reused every frame.
const GLOW = [0, 0, 0];
const GRADE = [0, 0, 0];
export function Journey() {
  const [mode, setMode] = useState<Mode>("pending");
  // Bumped to rebuild the 3D stage (a fresh canvas and WebGL context) after a loss or crash.
  const [stageKey, setStageKey] = useState(0);
  const failures = useRef<number[]>([]);
  const [notice, setNotice] = useState<string | undefined>();
  const [tier, setTier] = useState<Tier>("desktop");
  const [fonts, setFonts] = useState<Fonts | null>(null);
  const [debug, setDebug] = useState(false);
  const lenis = useLenis();
  const reducedMotion = useReducedMotion();
  const spacer = useRef<HTMLDivElement>(null);
  const editorVideo = useRef<HTMLVideoElement>(null);
  const editorMonitor = useRef<HTMLDivElement>(null);
  const transferCard = useRef<HTMLDivElement>(null);
  const comparisonScreen = useRef<ScreenQuad | null>(null);
  const deliveryPose = useRef<DeliveryPhonePose | null>(null);
  const dropReel = useRef<HTMLVideoElement>(null);
  const [craftRow] = useState(() => ({ progress: 0 }));
  const stageWrap = useRef<HTMLDivElement>(null);
  const storyStageRef = useRef<HTMLDivElement>(null);
  const afterglowRef = useRef<HTMLDivElement>(null);
  const gradeRef = useRef<HTMLDivElement>(null);
  const loader = useRef<LoaderHandle>(null);
  const parts = useRef({ fonts: 0, video: 0, canvas: 0 });

  const report = useCallback(() => {
    const { fonts: f, video, canvas } = parts.current;
    loader.current?.set(f * 0.6 + video * 0.2 + canvas * 0.2);
    // Scene 01 is plain DOM: reveal it as soon as the fonts are in. The 3D stage is hidden until
    // p 0.42, so its canvas and clip keep loading behind the story (they used to hold the loader).
    if (f) {
      loader.current?.done();
      startIntro();
    }
  }, []);

  // ── Decide mode, tier and fonts ──
  // Capability detection needs window, so it runs after hydration by design.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setDebug(params.has("debug"));
    if (reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches || params.has("static")) {
      setMode("static");
      return;
    }
    if (!hasWebGL() && !hasWebGL()) {
      setNotice("Your browser can’t display the 3D version, so here is the same story as a simple page.");
      setMode("static");
      return;
    }
    const t = detectTier();
    journey.tier = t;
    journey.quality = t === "mobile" ? "low" : "high";
    setTier(t);
    setMode("3d");

    const root = getComputedStyle(document.documentElement);
    const sans = root.getPropertyValue("--font-inter-tight").trim() || "system-ui, sans-serif";
    const mono = root.getPropertyValue("--font-jetbrains-mono").trim() || "ui-monospace, monospace";
    Promise.all([
      document.fonts.load(`600 20px ${sans}`),
      document.fonts.load(`700 20px ${sans}`),
      document.fonts.load(`500 20px ${mono}`),
    ])
      .catch(() => {})
      .then(() => document.fonts.ready)
      .then(() => {
        setFonts({ sans, mono });
        parts.current.fonts = 1;
        report();
      });

    // Never trap the visitor behind the loader.
    const failsafe = setTimeout(() => {
      loader.current?.done();
      startIntro();
    }, 9000);
    return () => clearTimeout(failsafe);
  }, [report, reducedMotion]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Static mode needs no loader.
  useEffect(() => {
    if (mode === "static") loader.current?.done();
  }, [mode]);

  // ── Smooth scroll: Lenis synced with GSAP ScrollTrigger ──
  useEffect(() => {
    const main = document.getElementById("main");
    if (mode !== "3d" || !lenis || !spacer.current || !main) return;
    const params = new URLSearchParams(location.search);
    const fixedP = params.get("p");
    if (fixedP !== null) journey.freeze = params.get("freeze") !== "0";
    // A resize changes the story's scroll length (per-tier heights), so the same scroll offset would
    // land on a different moment. Keep the story where it was: remember p at the start of a resize
    // burst and scroll back to it once the new range is measured.
    let resizeKeep: number | null = null;
    let resizeTimer = 0;

    const context = gsap.context(() => {
      gsap.to("[data-story-progress]", {
        scaleX: 1,
        ease: "none",
        scrollTrigger: { start: 0, end: "max", scrub: true },
      });
      const master = ScrollTrigger.create({
        trigger: spacer.current,
        start: "top top",
        endTrigger: "#contact",
        end: "top bottom",
        refreshPriority: 1,
        onUpdate: (self) => setTarget(scrollToP(self.progress)),
        onRefresh: (self) => {
          journey.range = [self.start, self.end];
          if (resizeKeep !== null && resizeKeep < 1) {
            lenis.scrollTo(progressToScroll(resizeKeep), { immediate: true, force: true });
            setTarget(resizeKeep);
            setActiveChapter(chapterAt(resizeKeep).index);
            return;
          }
          setTarget(scrollToP(self.progress));
          setActiveChapter(chapterAt(scrollToP(self.progress)).index);
        },
      });
      journey.range = [master.start, master.end];
    }, main);

    let anchorFrame = 0;
    // Deterministic entry: ?p=0.35 (freezes the clip for screenshots) or #scene hash.
    if (fixedP !== null) {
      const p = Math.min(1, Math.max(0, parseFloat(fixedP) || 0));
      lenis.scrollTo(progressToScroll(p), { immediate: true, force: true });
      journey.target = p;
      journey.snap = true;
      setTarget(p);
    } else if (location.hash) {
      const id = location.hash.slice(1);
      const s = SCENES.find((x) => x.id === id);
      if (s && s.id !== "contact") {
        goTo(s.anchor, { immediate: true });
        journey.snap = true;
      } else if (id && document.getElementById(id)) {
        // Anchors below the journey (#contact, #selected-work): wait for layout.
        anchorFrame = requestAnimationFrame(() => lenis.scrollTo(`#${id}`, { immediate: true, offset: -40 }));
      }
    }

    // QA hook: deterministic jump (used by scripts/qa.mjs with ?p= or ?debug).
    const w = window as unknown as { __journeyGoTo?: (p: number) => void; __journey?: typeof journey };
    if (fixedP !== null || params.has("debug")) {
      w.__journey = journey;
      w.__journeyGoTo = (p: number) => {
        journey.freeze = true;
        lenis.scrollTo(progressToScroll(p), { immediate: true, force: true });
        journey.target = p;
        journey.snap = true;
        setTarget(p);
        journey.invalidate();
      };
    }

    const disposeMotion = installStoryMotion(main, craftRow);

    // Stage effects driven by progress:
    // - Hidden during the booking, arrival and laptop editor
    // - Fades in as the laptop hands off to the Craft workspace
    // - In Scene 10 (Your turn), dims and blurs into the backdrop
    const colourScript = upgradeOn("colourScript");
    let gradeKey = -1;
    const unsubFx = subscribe((p) => {
      if (storyStageRef.current) {
        const expansion = storyFrameExpansion(p);
        const base = storyFrameScale(innerWidth, innerHeight);
        const scale = base + (1 - base) * expansion;
        const radius = STORY_FRAME_RADIUS * (1 - expansion) / scale;
        storyStageRef.current.style.transform = `scale(${scale.toFixed(4)})`;
        storyStageRef.current.style.borderRadius = `${radius.toFixed(1)}px`;
      }
      const grade = gradeRef.current;
      if (grade && colourScript) {
        paletteAt(p, GLOW, GRADE);
        const key = ((GLOW[0] | 0) << 16) ^ ((GLOW[1] | 0) << 8) ^ (GLOW[2] | 0) ^ (((GRADE[0] | 0) * 7 + (GRADE[1] | 0) * 131 + (GRADE[2] | 0)) << 24);
        if (key !== gradeKey) {
          gradeKey = key;
          grade.style.setProperty("--grade", `${GRADE[0] | 0} ${GRADE[1] | 0} ${GRADE[2] | 0}`);
          grade.style.setProperty("--glow", `${GLOW[0] | 0} ${GLOW[1] | 0} ${GLOW[2] | 0}`);
        }
      }
      const glow = afterglowRef.current;
      if (glow) {
        const g = craftAfterglow(p) * CRAFT_AFTERGLOW.strength;
        glow.style.visibility = g > 0.002 ? "visible" : "hidden";
        if (g > 0.002) {
          glow.style.opacity = g.toFixed(3);
          const drift = (p - CRAFT_AFTERGLOW.fadeIn[0]) / (CRAFT_AFTERGLOW.fadeOut[1] - CRAFT_AFTERGLOW.fadeIn[0]);
          glow.style.transform = `translate3d(${((drift - 0.5) * CRAFT_AFTERGLOW.drift).toFixed(2)}%, 0, 0)`;
        }
      }
      const el = stageWrap.current;
      if (!el) return;
      // The stage blurs into a backdrop for the contact section. Under the opaque Every-stage panel
      // the blur would be invisible work; phones (low quality) skip it and keep only the dimming.
      const blur = journey.quality === "high" && p > STAGE_COVERED[1] ? 14 * smooth(p, 0.9, 0.995) : 0;
      const op = stageOpacity(p);
      el.style.opacity = String(op);
      // Past the story (contact and footer) the stage is only a dim backdrop: let clicks through to
      // the links on top of it. Same while it is invisible.
      // (R3F puts pointer-events: auto on its own wrappers, so the whole subtree is switched off.)
      el.toggleAttribute("data-click-through", p >= 0.99 || op < STAGE_HIDDEN);
      el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "";
    });

    const onResize = () => {
      // Mobile browsers fire resize when the virtual keyboard opens/closes on form inputs;
      // refreshing ScrollTrigger mid-typing locks or jumps the contact form scroll.
      const active = document.activeElement;
      if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT")) {
        return;
      }
      if (resizeKeep === null && !journey.freeze) resizeKeep = journey.target;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeKeep = null;
      }, 600);
      const t = detectTier();
      if (t !== journey.tier) {
        journey.tier = t;
        journey.quality = t === "mobile" || journey.declined ? "low" : "high";
        setTier(t);
      }
      ScrollTrigger.refresh();
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      window.clearTimeout(resizeTimer);
      cancelAnimationFrame(anchorFrame);
      disposeMotion();
      context.revert();
      unsubFx();
      delete w.__journeyGoTo;
      delete w.__journey;
    };
  }, [mode, lenis, craftRow]);

  const onVideoReady = useCallback(() => {
    parts.current.video = 1;
    report();
  }, [report]);
  const onReady = useCallback(() => {
    parts.current.canvas = 1;
    report();
  }, [report]);
  // Browsers drop WebGL contexts routinely: a tab left in the background, a GPU reset, too many
  // 3D tabs open. Rebuild the stage instead of giving up; only fall back to the simple page when
  // the 3D view keeps failing (more than 3 times in 2 minutes).
  const recover = useCallback((reason: "lost" | "crash") => {
    const now = performance.now();
    failures.current = failures.current.filter((t) => now - t < 120_000);
    failures.current.push(now);
    if (failures.current.length > 3) {
      setNotice(
        reason === "lost"
          ? "The 3D view keeps losing its graphics context on this device, so here is the same story as a simple page."
          : "The 3D view keeps hitting an error on this device, so here is the same story as a simple page.",
      );
      setMode("static");
      return;
    }
    const rebuild = () => {
      journey.canvasReady = false;
      setStageKey((k) => k + 1);
      journey.invalidate();
    };
    if (!document.hidden) {
      setTimeout(rebuild, 400);
      return;
    }
    // A hidden tab can't get a new context reliably; rebuild when the visitor comes back.
    const onVisible = () => {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", onVisible);
      setTimeout(rebuild, 200);
    };
    document.addEventListener("visibilitychange", onVisible);
  }, []);
  const onLost = useCallback(() => recover("lost"), [recover]);
  const onCrash = useCallback(() => recover("crash"), [recover]);

  if (mode === "static") {
    return (
      <>
        <JourneyNav animated={false} />
        <SkipTarget />
        <StaticJourney notice={notice} />
      </>
    );
  }

  return (
    <>
      <Loader ref={loader} />
      <JourneyNav animated={mode === "3d"} />
      <SkipTarget />

      <Scene01Call />
      {/* Lay out the scenes at their original size, then fit the whole stage inside the frame. */}
      <div
        ref={storyStageRef}
        className="pointer-events-none fixed inset-0 z-[19] overflow-hidden"
        style={{
          transform: `scale(${STORY_FRAME_SCALE})`,
          borderRadius: STORY_FRAME_RADIUS / STORY_FRAME_SCALE,
        }}
        data-story-stage
      >
        {/* The single, persistent canvas */}
        <div
          ref={stageWrap}
          style={{ opacity: 0 }}
          className="pointer-events-auto fixed inset-0 z-0 touch-pan-y data-[click-through]:pointer-events-none data-[click-through]:[&_*]:pointer-events-none!"
          aria-hidden
        >
          {mode === "3d" && fonts ? (
            <StageBoundary key={stageKey} onError={onCrash}>
              <CanvasStage comparisonScreen={comparisonScreen} deliveryPose={deliveryPose} tier={tier} fonts={fonts} debug={debug} onReady={onReady} onVideoReady={onVideoReady} onLost={onLost} />
            </StageBoundary>
          ) : (
            <div className="h-full w-full bg-ink" />
          )}
          <div className="vignette pointer-events-none absolute inset-0" />
        </div>

        <div ref={afterglowRef} className="rim-craft-afterglow" style={{ visibility: "hidden" }} aria-hidden />
        <Scene03Moment monitorRef={editorMonitor} videoRef={editorVideo} />
        {/* Binary transition kept in backups and disabled for the live story. */}
        {BINARY_TRANSITION_ENABLED && mode === "3d" && (
          <StageBoundary>
            <BinaryHole videoRef={editorVideo} />
          </StageBoundary>
        )}
        <Scene02Arrival monitorRef={editorMonitor} />
        <Scene06Transform />
        <Scene07Drop deliveryPose={deliveryPose} video={dropReel} />
        <Scene09EveryStage />
        <div ref={gradeRef} className="rim-grade" aria-hidden />
      </div>

      {mode === "3d" && <Scene06FilmTransfer card={transferCard} screen={comparisonScreen} />}
      {mode === "3d" && <FilmLight />}

      {/* Text equivalent of the canvas for assistive tech */}
      <ol className="sr-only">
        <li>Scene 1: the ReelsInMinute app confirms a crew and drone for an event. The phone turns horizontally to reveal the rest of the shoot.</li>
        <li>Scene 2: the crew arrives at the venue as the crowd gathers.</li>
        <li>Scene 3: the crowd image lands inside the laptop editor. The 15-minute clock starts at the key moment.</li>
        {BINARY_TRANSITION_ENABLED && <li>The camera dives into the laptop&apos;s preview: the frame breaks into binary, falls into a black hole and rebuilds as the finished cut.</li>}
        <li>Scene 4: the on-site editor assembles the cut. A filmstrip carries the cut into the raw and finished comparison.</li>
        <li>Scene 6: a divider sweeps across, comparing the raw clip with the finished 1080x1920 reel.</li>
        <li>Scene 7: the reel lands on the client&apos;s phone in 14 minutes 12 seconds and is posted during the event.</li>
        <li>Scene 9: the same 15-minute workflow scales across expos, corporates, colleges, festivals, weddings and civic events.</li>
      </ol>

      {/* Resize the scroll track so the other scenes keep their original pacing. */}
      <div
        ref={spacer}
        id="journey"
        className="pointer-events-none relative h-[var(--story-mobile-height)] lg:h-[var(--story-desktop-height)]"
        style={{
          "--story-mobile-height": `${STORY_MOBILE_VH * JOURNEY_SCROLL_SCALE}vh`,
          "--story-desktop-height": `${STORY_DESKTOP_VH * JOURNEY_SCROLL_SCALE}vh`,
        } as React.CSSProperties}
      >
        {/* Fixed rather than pinned, so the film row follows the paced story progress. */}
        {mode === "3d" && (
          <div className="fixed inset-x-0 top-0 z-[24] h-dvh">
            <Scene04Handoff videoRef={editorVideo} row={craftRow} transferCard={transferCard} />
          </div>
        )}
        {SCENES.filter((s) => s.id !== "contact").map((s) => (
          <span
            key={s.id}
            id={s.id}
            className="absolute left-0 h-px w-px"
            style={{ top: `calc(${pToScroll(s.anchor)} * 100%)` }}
          />
        ))}
      </div>

      {debug ? (
        <pre
          id="journey-debug"
          className="pointer-events-none fixed right-3 bottom-3 z-50 rounded-md bg-black/75 px-3 py-2 font-mono text-[11px] leading-relaxed text-bone/90"
        />
      ) : null}
    </>
  );
}
