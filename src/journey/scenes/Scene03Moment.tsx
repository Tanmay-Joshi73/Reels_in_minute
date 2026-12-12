"use client";

import { useEffect, useRef, type RefObject } from "react";
import dynamic from "next/dynamic";
import { AudioLines, Clapperboard, Film, Scissors, Type } from "lucide-react";
import { ramp, smooth, windowed } from "../math";
import { subscribe } from "../store";
import { useDeferredPreload } from "../media";
import { BINARY_HOLE, EDIT_HANDOFF_START, EDITOR_PHOTO_LANDING, EDITOR_VIDEO_ENTER } from "../timeline";

// The laptop model (R3F + drei) loads after hydration; its poster stands in meanwhile.
const LaptopChassis = dynamic(() => import("./MomentLaptopChassis").then((m) => m.LaptopChassis), {
  ssr: false,
  loading: () => <div className="rim-editor-model" data-loaded="false" aria-hidden="true" />,
});
import "./Scene03Moment.css";

const TRACKS = [
  { name: "Captions", Icon: Type, clips: ["Opening line", "Crowd reaction"] },
  { name: "Video", Icon: Film, clips: ["Crowd wide", "Stage drop", "Reaction"] },
  { name: "Audio", Icon: AudioLines, clips: ["Music", "Crowd"] },
];

/** Dolly progress over which the editor chrome (panels, timeline, laptop body) fades out. */
const DIVE_CHROME_FADE = [0.3, 0.75] as const;

export function Scene03Moment({ monitorRef, videoRef }: {
  monitorRef: RefObject<HTMLDivElement | null>;
  videoRef: RefObject<HTMLVideoElement | null>;
}) {
  const sceneRef = useRef<HTMLElement>(null);
  const layoutRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLSpanElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);

  useDeferredPreload(videoRef, "auto");

  useEffect(() => {
    const scene = sceneRef.current;
    const layout = layoutRef.current;
    const video = videoRef.current;
    const status = statusRef.current;
    const time = timeRef.current;
    if (!scene || !layout || !video || !status || !time) return;

    let wasVisible = false;
    let pendingTime = 0;

    // Camera dive into the laptop's vertical preview, ahead of the binary black hole.
    // Measured without the zoom, then the layout scales about the preview's centre
    // until the preview fills 90% of the screen height.
    let base: { preview: DOMRect; layout: DOMRect } | null = null;
    const measure = () => {
      const applied = layout.style.transform;
      layout.style.transform = "";
      base = { preview: video.getBoundingClientRect(), layout: layout.getBoundingClientRect() };
      layout.style.transform = applied;
    };
    const dolly = (p: number) => {
      const dive = smooth(p, BINARY_HOLE.zoom[0], BINARY_HOLE.zoom[1]);
      if (dive <= 0) {
        if (layout.style.transform) layout.style.transform = "";
        layout.style.removeProperty("--dive-chrome");
        base = null;
        return;
      }
      // Only the preview survives the dolly: the editor chrome fades before it is blown up past the
      // frame (it used to linger, clipped at ~3x, as the black hole handed back at p 0.349).
      layout.style.setProperty("--dive-chrome", (1 - smooth(dive, DIVE_CHROME_FADE[0], DIVE_CHROME_FADE[1])).toFixed(3));
      if (!base) measure();
      if (!base || !base.preview.height) return;
      const { preview, layout: box } = base;
      // Rects are visual and may include the story stage's scale from the previous frame (a direct
      // jump into the dive); convert to layout px (the stage is at 1x during the dive).
      const k = layout.offsetWidth / box.width;
      const ox = (preview.left - box.left + preview.width / 2) * k;
      const oy = (preview.top - box.top + preview.height / 2) * k;
      const scale = Math.pow((window.innerHeight * 0.9) / (preview.height * k), dive);
      const cx = layout.offsetLeft + ox;
      const cy = layout.offsetTop + oy;
      layout.style.transformOrigin = `${ox}px ${oy}px`;
      layout.style.transform = `translate3d(${(window.innerWidth / 2 - cx) * dive}px, ${(window.innerHeight / 2 - cy) * dive}px, 0) scale(${scale.toFixed(4)})`;
    };
    const onResize = () => { base = null; };
    window.addEventListener("resize", onResize);

    // Coalesce scrubbing while the browser is still decoding the last seek.
    const syncPreview = () => {
      if (video.readyState === 0 || video.seeking) return;
      const target = Math.min(pendingTime, video.duration - 0.05);
      if (Number.isFinite(target) && target >= 0 && Math.abs(target - video.currentTime) >= 0.04) {
        video.currentTime = target;
      }
    };
    video.addEventListener("loadedmetadata", syncPreview);
    video.addEventListener("seeked", syncPreview);

    const unsubscribe = subscribe((p) => {
      const enter = smooth(p, 0.181, 0.213);
      const visibility = enter * (1 - smooth(p, EDIT_HANDOFF_START, 0.371));
      const visible = visibility > 0;
      if (!visible && !wasVisible) return;
      wasVisible = visible;

      const edit = ramp(p, EDITOR_PHOTO_LANDING, 0.343);
      const captions = smooth(p, 0.25, 0.275);
      const color = smooth(p, 0.279, 0.316);
      const peak = windowed(p, 0.244, 0.269, 0.003, 0.013);
      const newStatus = p >= 0.317 ? "Cut ready" : p >= 0.279 ? "Grading color" : p >= 0.25 ? "Adding captions" : p >= EDITOR_PHOTO_LANDING ? "Assembling cut" : "Importing footage";
      const timecode = `00:${String(Math.floor(edit * 8)).padStart(2, "0")}:${String(Math.floor((edit * 8 % 1) * 24)).padStart(2, "0")}`;

      scene.style.visibility = visible ? "visible" : "hidden";
      scene.style.opacity = String(visibility);
      scene.style.setProperty("--editor-enter", String(enter));
      scene.style.setProperty("--edit-progress", String(edit));
      scene.style.setProperty("--edit-video", String(smooth(p, EDITOR_PHOTO_LANDING, EDITOR_VIDEO_ENTER)));
      scene.style.setProperty("--edit-captions", String(captions));
      scene.style.setProperty("--edit-color", String(color));
      scene.style.setProperty("--edit-peak", String(peak));
      const impact = windowed(p, EDITOR_PHOTO_LANDING - 0.001, EDITOR_VIDEO_ENTER + 0.006, 0.003, 0.01);
      scene.style.setProperty("--screen-impact", String(impact));
      if (status.textContent !== newStatus) status.textContent = newStatus;
      if (time.textContent !== timecode) time.textContent = timecode;
      if (visible) {
        pendingTime = edit * 7.95;
        syncPreview();
      }
      dolly(p);
    });

    return () => {
      unsubscribe();
      window.removeEventListener("resize", onResize);
      video.removeEventListener("loadedmetadata", syncPreview);
      video.removeEventListener("seeked", syncPreview);
    };
  }, [videoRef]);

  return (
    <section ref={sceneRef} aria-labelledby="moment-editor-title" className="rim-moment-editor">
      <div ref={layoutRef} className="rim-editor-layout">
        <div className="rim-editor-copy">
          <p className="eyebrow">03 · The moment</p>
          <h2 data-scroll-velocity data-scroll-reveal="0.199" id="moment-editor-title" className="display">The moment happens once. We’re already rolling.</h2>
          <p>The second it happens, the 15-minute clock starts.</p>
        </div>

        <div className="rim-editor-laptop" aria-label="ReelsInMinute editing software preview">
          <div className="rim-editor-screen">
            <div className="rim-editor-header">
              <span><Clapperboard aria-hidden="true" /> RIM Studio</span>
              <span>Event highlight · 9:16</span>
            </div>

            <div className="rim-editor-workspace">
              <div className="rim-editor-media">
                <p>Media</p>
                <span><Film aria-hidden="true" /> Crowd wide</span>
                <span><Film aria-hidden="true" /> Stage drop</span>
                <span><AudioLines aria-hidden="true" /> Crowd audio</span>
              </div>

              <div ref={monitorRef} className="rim-editor-monitor">
                <div className="rim-editor-preview">
                  <video ref={videoRef} poster="/media/raw.jpg" preload="none" muted playsInline aria-hidden="true">
                    <source src="/media/raw-720.mp4" type="video/mp4" />
                    <source src="/media/raw-720.webm" type="video/webm" />
                  </video>
                  <span className="rim-editor-caption">WHAT A NIGHT</span>
                </div>
                <span className="rim-editor-captured">Key moment captured</span>
                <div className="rim-editor-impact" aria-hidden="true">
                  <i /><i /><i /><i /><i /><i /><i />
                </div>
              </div>

              <div className="rim-editor-notes">
                <p>Edit notes</p>
                <span><Scissors aria-hidden="true" /> Cut on the beat</span>
                <span><Type aria-hidden="true" /> Add opening caption</span>
                <span>Warm highlights</span>
              </div>
            </div>

            <div className="rim-editor-timeline">
              <div className="rim-editor-timelineHeader">
                <span ref={statusRef}>Importing footage</span>
                <span ref={timeRef}>00:00:00</span>
              </div>
              <div className="rim-editor-tracks">
                {TRACKS.map(({ name, Icon, clips }) => (
                  <div className="rim-editor-track" key={name}>
                    <span className="rim-editor-trackName"><Icon aria-hidden="true" /><span>{name}</span></span>
                    <div className="rim-editor-clips">
                      {clips.map((clip) => <span key={clip}>{clip}</span>)}
                    </div>
                  </div>
                ))}
                <div className="rim-editor-playhead" aria-hidden="true" />
              </div>
            </div>
          </div>
          <LaptopChassis />
        </div>
      </div>
    </section>
  );
}
