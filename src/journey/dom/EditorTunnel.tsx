"use client";

import { useEffect, useRef, type RefObject } from "react";
import { easeInCubic, lerp, ramp, smooth } from "../math";
import { subscribe } from "../store";
import { BINARY_TUNNEL_END, BINARY_TUNNEL_START } from "../timeline";
import { drawBinaryTunnel, samplePhoto } from "./binaryTunnel";
import "./EditorTunnel.css";

export function EditorTunnel({ videoRef }: { videoRef: RefObject<HTMLVideoElement | null> }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const field = fieldRef.current;
    const frame = frameRef.current;
    const context = field?.getContext("2d");
    const frameContext = frame?.getContext("2d");
    if (!root || !field || !frame || !context || !frameContext) return;

    let visible = false;
    let pixels: Uint8ClampedArray | null = null;
    let capturedTime = -1;

    const capture = () => {
      const video = videoRef.current;
      if (!visible || !video || video.readyState < 2 || video.seeking || video.currentTime === capturedTime) return;
      capturedTime = video.currentTime;
      frameContext.filter = "saturate(1.2) contrast(1.18)";
      frameContext.drawImage(video, 0, 0, frame.width, frame.height);
      frameContext.filter = "none";
      pixels = samplePhoto(frame);
    };

    const video = videoRef.current;
    video?.addEventListener("seeked", capture);

    const unsubscribe = subscribe((p) => {
      const reveal = smooth(p, BINARY_TUNNEL_START, 0.366);
      const exit = smooth(p, 0.411, BINARY_TUNNEL_END);
      const opacity = reveal * (1 - exit);
      if (opacity <= 0 && !visible) return;
      visible = opacity > 0;
      root.style.visibility = visible ? "visible" : "hidden";
      root.style.opacity = String(opacity);
      if (!visible) return;
      capture();

      const stage = root.getBoundingClientRect();
      const source = videoRef.current?.getBoundingClientRect();
      if (!source || !stage.width || !stage.height) return;

      const lift = smooth(p, BINARY_TUNNEL_START, 0.369);
      const drift = ramp(p, 0.364, 0.388);
      const fall = easeInCubic(ramp(p, 0.376, 0.407));
      const conversion = smooth(p, 0.389, 0.407);
      const rush = smooth(p, 0.405, 0.423);
      const holeX = stage.width * 0.51;
      const holeY = stage.height * 0.51;
      const sway = Math.sin(drift * Math.PI);
      const floatX = holeX + stage.width * (0.15 - drift * 0.23);
      const floatY = holeY - stage.height * (0.085 + sway * 0.115);
      const sourceX = source.left + source.width / 2 - stage.left;
      const sourceY = source.top + source.height / 2 - stage.top;
      const x = lerp(lerp(sourceX, floatX, lift), holeX, fall);
      const y = lerp(lerp(sourceY, floatY, lift), holeY, fall);
      const floatingWidth = Math.min(stage.height * 0.27, stage.width * 0.34);
      const width = lerp(lerp(source.width, floatingWidth, lift), floatingWidth * 0.24, fall);
      const height = width * 16 / 9;
      const roll = -11 * lift + 25 * sway + 28 * fall;
      const frameOpacity = 1 - conversion;
      const pitch = (12 + 20 * sway) * lift + 31 * fall;
      frame.style.width = `${width}px`;
      frame.style.left = `${x}px`;
      frame.style.top = `${y}px`;
      frame.style.opacity = String(frameOpacity);
      frame.style.transform = `translate(-50%, -50%) perspective(780px) rotateX(${pitch}deg) rotateY(${-20 * lift + 35 * sway}deg) rotateZ(${roll}deg)`;
      root.style.setProperty("--hole-arrival", String(smooth(p, 0.352, 0.379)));
      root.style.setProperty("--hole-burst", String(Math.sin(Math.PI * rush)));

      const density = Math.min(window.devicePixelRatio, 1.5);
      const canvasWidth = Math.round(stage.width * density);
      const canvasHeight = Math.round(stage.height * density);
      if (field.width !== canvasWidth || field.height !== canvasHeight) {
        field.width = canvasWidth;
        field.height = canvasHeight;
      }
      context.setTransform(density, 0, 0, density, 0, 0);
      drawBinaryTunnel(
        context, stage.width, stage.height, { x: x - width / 2, y: y - height / 2, width, height },
        pixels, drift * 0.36 + fall * 0.64, smooth(p, 0.36, 0.388), conversion * (1 - rush), rush,
      );
    });

    return () => {
      unsubscribe();
      video?.removeEventListener("seeked", capture);
    };
  }, [videoRef]);

  return (
    <div ref={rootRef} className="rim-editor-tunnel" aria-hidden="true">
      <div className="rim-tunnel-hole" />
      <canvas ref={fieldRef} className="rim-tunnel-field" />
      <canvas ref={frameRef} className="rim-tunnel-frame" width={360} height={640} />
      <div className="rim-tunnel-burst" />
    </div>
  );
}
