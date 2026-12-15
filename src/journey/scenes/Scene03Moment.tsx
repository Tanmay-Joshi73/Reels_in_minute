"use client";

import { useEffect, useRef, type RefObject } from "react";
import dynamic from "next/dynamic";
import { AudioLines, Clapperboard, Film, Scissors, Type } from "lucide-react";
import { ramp, smooth, windowed } from "../math";
import { subscribe } from "../store";
import { useDeferredPreload } from "../media";
import { EDIT_HANDOFF_START, EDITOR_PHOTO_LANDING, EDITOR_VIDEO_ENTER } from "../timeline";

// The laptop model (R3F + drei) loads after hydration; its poster stands in meanwhile.
const LaptopChassis = dynamic(() => import("./MomentLaptopChassis").then((m) => m.LaptopChassis), {
  ssr: false,
  loading: () => <div className="rim-editor-model" data-loaded="false" aria-hidden="true" />,
});
import { BINARY_TRANSITION_ENABLED } from "../backups/binary-transition/timeline";
import { createLaptopDive } from "../backups/binary-transition/laptopDive";
import "./Scene03Moment.css";

const TRACKS = [
  { name: "Captions", Icon: Type, clips: ["Opening line"] },
  { name: "Video", Icon: Film, clips: ["Crowd wide", "Stage drop", "Reaction"] },
  { name: "Audio", Icon: AudioLines, clips: ["Music", "Crowd"] },
];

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

    const dive = BINARY_TRANSITION_ENABLED ? createLaptopDive(layout, video) : null;
    if (dive) window.addEventListener("resize", dive.invalidate);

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
      const peak = windowed(p, 0.244, 0.269, 0.003, 0.013);
      const newStatus = captions >= 1 ? "Cut ready" : p >= 0.25 ? "Adding opening line" : p >= EDITOR_PHOTO_LANDING ? "Assembling cut" : "Importing footage";
      const timecode = `00:${String(Math.floor(edit * 8)).padStart(2, "0")}:${String(Math.floor((edit * 8 % 1) * 24)).padStart(2, "0")}`;

      scene.style.visibility = visible ? "visible" : "hidden";
      scene.style.opacity = String(visibility);
      scene.style.setProperty("--editor-enter", String(enter));
      scene.style.setProperty("--edit-progress", String(edit));
      scene.style.setProperty("--edit-video", String(smooth(p, EDITOR_PHOTO_LANDING, EDITOR_VIDEO_ENTER)));
      scene.style.setProperty("--edit-captions", String(captions));
      scene.style.setProperty("--edit-color", String(captions));
      scene.style.setProperty("--edit-peak", String(peak));
      const impact = windowed(p, EDITOR_PHOTO_LANDING - 0.001, EDITOR_VIDEO_ENTER + 0.006, 0.003, 0.01);
      scene.style.setProperty("--screen-impact", String(impact));
      if (status.textContent !== newStatus) status.textContent = newStatus;
      if (time.textContent !== timecode) time.textContent = timecode;
      if (visible) {
        pendingTime = edit * 7.95;
        syncPreview();
      }
      dive?.update(p);
    });

    return () => {
      unsubscribe();
      if (dive) window.removeEventListener("resize", dive.invalidate);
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
