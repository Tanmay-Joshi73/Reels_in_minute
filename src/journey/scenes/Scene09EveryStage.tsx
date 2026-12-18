"use client";

import { useEffect, useRef } from "react";
import { stagePanels } from "@/src/content/siteContent";
import { ramp, smooth } from "../math";
import { journey, progressToScroll, subscribe } from "../store";
import { DROP_END, STAGE_IN } from "../timeline";
import { whenPageLoaded } from "../media";

export function Scene09EveryStage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  // Posters are set after the page has loaded (six images nobody sees until the Drop ends).
  useEffect(
    () =>
      whenPageLoaded(() => {
        rootRef.current?.querySelectorAll<HTMLVideoElement>("video[data-poster]").forEach((v) => {
          v.poster = v.dataset.poster ?? "";
        });
      }),
    [],
  );
  // A panel clip decodes only while the scene is on screen and the panel itself is in view (on a
  // phone that is about one of six; they all used to autoplay from page load).
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const videos = [...root.querySelectorAll("video")];
    const inView = new Set<HTMLVideoElement>();
    let sceneOn = false;
    let holdUntil = 0;
    let holdTimer: number | null = null;
    let lastP = 0;
    // Start a clip downloading before its card arrives, so it is playing (not a poster) on arrival.
    const fetchClip = (v: HTMLVideoElement | undefined) => {
      if (!v || v.preload === "auto") return;
      v.preload = "auto";
      if (v.readyState === 0 && v.networkState !== HTMLMediaElement.NETWORK_LOADING) v.load();
    };
    let warmed = false;
    const sync = () => {
      videos.forEach((v, i) => {
        const want = sceneOn && inView.has(v);
        if (want && v.paused) v.play().catch(() => {});
        else if (!want && !v.paused) v.pause();
        if (want) fetchClip(videos[i + 1]);
      });
    };
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const v = e.target as HTMLVideoElement;
        if (e.isIntersecting) inView.add(v);
        else inView.delete(v);
      }
      sync();
    }, { threshold: 0.15 });
    videos.forEach((v) => observer.observe(v));

    const phone = window.matchMedia("(max-width: 767px)");
    const onLayout = () => applyTrack(lastP);
    phone.addEventListener("change", onLayout);
    const applyTrack = (p: number) => {
      // Vertical scroll drives the row on every screen size: the story layer ignores touches, so
      // a sideways swipe on phones never reached the row and it stayed on the first card.
      // Phones stack the cards in a column instead, and each one rises in from below.
      const track = trackRef.current;
      const viewport = viewportRef.current;
      if (!track || !viewport) return;
      const holding = !journey.freeze && performance.now() < holdUntil;
      const hx = holding ? 0 : ramp(p, 0.885, 0.96);
      track.style.transition = holding ? "transform 250ms ease-out" : "";
      if (phone.matches) {
        const maxShift = Math.max(0, track.scrollHeight - viewport.clientHeight);
        track.style.transform = `translate3d(0, ${-hx * maxShift}px, 0)`;
      } else {
        const maxShift = Math.max(0, track.scrollWidth - window.innerWidth);
        track.style.transform = `translate3d(${-hx * maxShift}px, 0, 0)`;
      }
    };

    const unsubscribe = subscribe((p) => {
      lastP = p;
      // The first two clips start downloading while the Drop is still on screen.
      if (!warmed && p >= 0.78) {
        warmed = true;
        fetchClip(videos[0]);
        fetchClip(videos[1]);
      }
      const holding = !journey.freeze && performance.now() < holdUntil;
      // Stay opaque through the 1.3s hold AND until the last card settles at center (p = 0.985).
      const enter = smooth(p, STAGE_IN, DROP_END);
      const exit = holding ? 0 : smooth(p, 0.985, 0.998);
      const vis = enter * (1 - exit);
      root.style.opacity = String(vis);
      root.style.visibility = vis < 0.005 ? "hidden" : "visible";
      const nowOn = vis >= 0.005;
      if (nowOn !== sceneOn) {
        sceneOn = nowOn;
        sync();
        if (sceneOn && p < 0.91 && !journey.freeze) {
          holdUntil = performance.now() + 1300;
          if (holdTimer) window.clearTimeout(holdTimer);
          holdTimer = window.setTimeout(() => {
            holdUntil = 0;
            applyTrack(lastP);
          }, 1300);
        } else if (!sceneOn) {
          holdUntil = 0;
          if (holdTimer) {
            window.clearTimeout(holdTimer);
            holdTimer = null;
          }
        }
      }
      // During the 5s hold, prevent vertical scroll from advancing into #contact prematurely.
      if (holding && p > 0.89 && journey.lenis) {
        journey.lenis.scrollTo(progressToScroll(0.89), { immediate: true, force: true });
      }
      applyTrack(p);
    });
    return () => {
      if (holdTimer) window.clearTimeout(holdTimer);
      unsubscribe();
      observer.disconnect();
      phone.removeEventListener("change", onLayout);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      style={{ opacity: 0, visibility: "hidden" }}
      className="fixed inset-0 z-25 flex flex-col justify-center overflow-hidden bg-ink pt-16 max-md:justify-start max-md:pt-20 max-md:pb-5"
    >
      <div className="mx-auto mb-4 w-full max-w-[1440px] px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow text-tally-text">08 · Every stage · ∞ Repeat</p>
            <h2 data-scroll-velocity data-scroll-reveal="0.877" className="display mt-1.5 text-[clamp(1.8rem,3.4vw,3rem)]">One crew. Every kind of moment.</h2>
          </div>
        </div>
      </div>

      <div ref={viewportRef} className="w-full overflow-hidden max-md:min-h-0 max-md:flex-1">
        <div
          ref={trackRef}
          className="flex w-max gap-5 px-5 pb-4 will-change-transform max-md:w-full max-md:flex-col max-md:gap-4 max-md:pb-0 md:pl-10 md:pr-[33vw]"
        >
          {stagePanels.map((panel) => (
            <article
              key={panel.id}
              className="relative flex h-[calc(100svh-14rem)] min-h-[16rem] w-full shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-ink-2 p-6 md:h-[64vh] md:w-[44vw] lg:w-[34vw]"
            >
              <video
                className="absolute inset-0 h-full w-full object-cover opacity-75"
                muted
                loop
                playsInline
                preload="none"
                data-poster={panel.poster}
              >
                <source src={panel.video} type="video/mp4" />
              </video>
              <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/35 to-ink/45" />

              <div className="relative z-10">
                <span className="block truncate font-mono text-xs tracking-wider text-bone/90 uppercase">{panel.sector}</span>
              </div>

              <div className="relative z-10">
                <p className="font-mono text-xs text-tally-text">{panel.clients}</p>
                <h3 className="display mt-2 text-2xl text-balance text-bone sm:text-3xl">{panel.headline}</h3>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
