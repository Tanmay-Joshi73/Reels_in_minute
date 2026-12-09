"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { goTo, journey, progressToScroll, setTarget, startIntro, subscribe, type Tier } from "./store";
import { smooth } from "./math";
import { pToScroll, SCENES, scrollToP } from "./timeline";
import type { Fonts } from "./ui/panels";
import { SceneCopy } from "./dom/SceneCopy";
import { JourneyNav } from "./dom/JourneyNav";
import { Loader, type LoaderHandle } from "./dom/Loader";
import { StaticJourney } from "./dom/StaticJourney";

const CanvasStage = dynamic(() => import("./stage/CanvasStage"), { ssr: false });

type Mode = "pending" | "3d" | "static";

function detectTier(): Tier {
  const w = window.innerWidth;
  return w < 700 ? "mobile" : w < 1100 ? "tablet" : "desktop";
}

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function Journey() {
  const [mode, setMode] = useState<Mode>("pending");
  const [notice, setNotice] = useState<string | undefined>();
  const [tier, setTier] = useState<Tier>("desktop");
  const [fonts, setFonts] = useState<Fonts | null>(null);
  const [debug, setDebug] = useState(false);
  const spacer = useRef<HTMLDivElement>(null);
  const stageWrap = useRef<HTMLDivElement>(null);
  const loader = useRef<LoaderHandle>(null);
  const parts = useRef({ fonts: 0, video: 0, canvas: 0 });

  const report = useCallback(() => {
    const { fonts: f, video, canvas } = parts.current;
    loader.current?.set(f * 0.2 + video * 0.45 + canvas * 0.35);
    if (f && video && canvas) {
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
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || params.has("static")) {
      setMode("static");
      return;
    }
    if (!hasWebGL()) {
      setNotice("Your browser can’t display the 3D version, so here is the same story as a simple page.");
      setMode("static");
      return;
    }
    const t = detectTier();
    journey.tier = t;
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
  }, [report]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Static mode needs no loader.
  useEffect(() => {
    if (mode === "static") loader.current?.done();
  }, [mode]);

  // ── Smooth scroll: Lenis synced with GSAP ScrollTrigger ──
  useEffect(() => {
    if (mode !== "3d" || !spacer.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const params = new URLSearchParams(location.search);
    const fixedP = params.get("p");

    const lenis = new Lenis({ duration: 1.15, smoothWheel: true, anchors: false });
    journey.lenis = lenis;
    lenis.on("scroll", (l: Lenis) => {
      ScrollTrigger.update();
      journey.velocity = l.velocity;
      journey.invalidate();
    });
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    const st = ScrollTrigger.create({
      trigger: spacer.current,
      start: "top top",
      // Scene 05 (p 0.88–1) is the contact section rising over the dimmed canvas.
      endTrigger: "#contact",
      end: "top 18%",
      onUpdate: (self) => setTarget(scrollToP(self.progress)),
      onRefresh: (self) => {
        journey.range = [self.start, self.end];
        setTarget(scrollToP(self.progress));
      },
    });
    journey.range = [st.start, st.end];

    // Deterministic entry: ?p=0.35 (freezes the clip for screenshots) or #scene hash.
    if (fixedP !== null) {
      const p = Math.min(1, Math.max(0, parseFloat(fixedP) || 0));
      journey.freeze = params.get("freeze") !== "0";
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
        requestAnimationFrame(() => lenis.scrollTo(`#${id}`, { immediate: true, offset: -40 }));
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

    // Stage effects driven by progress: in scene 05 the canvas becomes a dim, softly blurred backdrop.
    const unsubFx = subscribe((p) => {
      const el = stageWrap.current;
      if (!el) return;
      const dim = smooth(p, 0.9, 0.995);
      const blur = 14 * dim;
      el.style.opacity = String(1 - 0.8 * dim);
      el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "";
    });

    const onResize = () => {
      const t = detectTier();
      if (t !== journey.tier) {
        journey.tier = t;
        setTier(t);
      }
      ScrollTrigger.refresh();
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      st.kill();
      unsubFx();
      gsap.ticker.remove(raf);
      lenis.destroy();
      journey.lenis = null;
      delete w.__journeyGoTo;
      delete w.__journey;
    };
  }, [mode]);

  const onVideoReady = useCallback(() => {
    parts.current.video = 1;
    report();
  }, [report]);
  const onReady = useCallback(() => {
    parts.current.canvas = 1;
    report();
  }, [report]);
  const onLost = useCallback(() => {
    setNotice("The 3D view stopped (the graphics context was lost), so here is the same story as a simple page.");
    setMode("static");
  }, []);

  if (mode === "static") {
    return (
      <>
        <JourneyNav />
        <StaticJourney notice={notice} />
      </>
    );
  }

  return (
    <>
      <Loader ref={loader} />
      <JourneyNav />

      {/* The single, persistent canvas */}
      <div ref={stageWrap} className="pointer-events-auto fixed inset-0 z-0 touch-pan-y" aria-hidden>
        {mode === "3d" && fonts ? (
          <CanvasStage tier={tier} fonts={fonts} debug={debug} onReady={onReady} onVideoReady={onVideoReady} onLost={onLost} />
        ) : (
          <div className="h-full w-full bg-ink" />
        )}
        <div className="vignette pointer-events-none absolute inset-0" />
      </div>

      <SceneCopy />

      {/* Text equivalent of the canvas for assistive tech */}
      <ol className="sr-only">
        <li>Scene 1: a raw vertical clip of dancers plays on a screen in a dark studio.</li>
        <li>Scene 2: an editing workspace assembles the clip on a timeline, adds transitions, music, captions and a colour grade.</li>
        <li>Scene 3: a divider sweeps across the screen, comparing the raw clip with the finished sample edit.</li>
        <li>Scene 4: the finished reel plays on a phone, marked ready to publish.</li>
      </ol>

      {/* Scroll length for the journey, with native anchors at each scene */}
      <div ref={spacer} id="journey" className="pointer-events-none relative h-[1400vh]">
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
