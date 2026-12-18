"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { journey, type Tier } from "../store";
import type { DeliveryPhonePose, ScreenQuad } from "../screenQuad";
import { sceneAt, STAGE_HIDDEN, stageCovered, stageOpacity } from "../timeline";
import { createVideo, type VideoHandle } from "../video";
import type { Fonts } from "../ui/panels";
import { Rig } from "./Rig";
import { Beam, Floor, Lights, Props } from "./Studio";
import { HeroScreen } from "./HeroScreen";
import { Phone } from "./Phone";
import { paletteAt } from "../colourScript";
import { upgradeOn } from "../upgrades";

type Props = {
  comparisonScreen: RefObject<ScreenQuad | null>;
  deliveryPose: RefObject<DeliveryPhonePose | null>;
  tier: Tier;
  fonts: Fonts;
  debug: boolean;
  onReady: () => void;
  onVideoReady: () => void;
  onLost: () => void;
};

export default function CanvasStage({ comparisonScreen, deliveryPose, tier, fonts, debug, onReady, onVideoReady, onLost }: Props) {
  const [video, setVideo] = useState<VideoHandle | null>(null);
  const [reflect, setReflect] = useState(tier === "desktop");
  const [dpr, setDpr] = useState<number>(tier === "mobile" ? 1.25 : 1.75);

  useEffect(() => {
    const v = createVideo(tier);
    // The video element is a browser-only resource created after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVideo(v);
    v.ready.then(onVideoReady);
    const onVis = () => {
      if (document.hidden) v.setActive(false);
      journey.invalidate();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      v.dispose();
    };
  }, [tier, onVideoReady]);

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, dpr]}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: false, stencil: false }}
      camera={{ fov: 34, near: 0.1, far: 60, position: [0, 2.45, 14] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          onLost();
        });
      }}
      aria-hidden
    >
      <color attach="background" args={["#0e0e10"]} />
      <fog attach="fog" args={["#0e0e10", 11, 30]} />

      <PerformanceMonitor
        onDecline={() => {
          // Idle-life frames run at a deliberately low rate; that is not a slow GPU.
          if (performance.now() - journey.lastIdleFrame < 3000) return;
          journey.declined = true;
          journey.quality = "low";
          setDpr(1);
          setReflect(false);
        }}
      />

      <Environment resolution={128} frames={1} environmentIntensity={0.35}>
        <Lightformer form="rect" intensity={3} color="#ffe6cc" position={[-4, 4, 4]} scale={[4, 6, 1]} target={[0, 2, 0]} />
        <Lightformer form="rect" intensity={1.6} color="#aab8ff" position={[4, 3, -3]} scale={[3, 6, 1]} target={[0, 2, 0]} />
        <Lightformer form="rect" intensity={1.2} color="#ffffff" position={[0, 7, 2]} scale={[10, 1, 1]} target={[0, 0, 0]} />
      </Environment>

      <Rig />
      <Lights tier={tier} />
      <Floor tier={tier} reflect={reflect} />
      <Props tier={tier} />
      <Beam count={tier === "desktop" ? 420 : tier === "tablet" ? 200 : 90} />
      <HeroScreen comparisonScreen={comparisonScreen} video={video} fonts={fonts} />
      <Phone fonts={fonts} deliveryPose={deliveryPose} video={video} />
      <VideoGate video={video} />
      <Grade />
      <RenderGate />
      <FirstFrame onReady={onReady} />
      <Warmup />
      {debug ? <DebugProbe video={video} /> : null}
    </Canvas>
  );
}

const GLOW = [0, 0, 0];
const GRADE = [0, 0, 0];

/** Colour script: the background and fog take the chapter's grade colour (colourScript.ts). */
function Grade() {
  const scene = useThree((s) => s.scene);
  const last = useRef(-1);
  const on = useRef(upgradeOn("colourScript"));
  useFrame(() => {
    if (!on.current) return;
    paletteAt(journey.current, GLOW, GRADE);
    const key = ((GRADE[0] | 0) << 16) | ((GRADE[1] | 0) << 8) | (GRADE[2] | 0);
    if (key === last.current) return;
    last.current = key;
    const bg = scene.background;
    if (bg instanceof THREE.Color) bg.setRGB(GRADE[0] / 255, GRADE[1] / 255, GRADE[2] / 255, THREE.SRGBColorSpace);
    if (scene.fog) scene.fog.color.setRGB(GRADE[0] / 255, GRADE[1] / 255, GRADE[2] / 255, THREE.SRGBColorSpace);
  }, -1);
  return null;
}

/** Play the clip only while the stage is actually visible (it is hidden for most of the story). */
function VideoGate({ video }: { video: VideoHandle | null }) {
  useFrame(() => {
    if (!video) return;
    video.setActive(journey.current < 0.97 && !document.hidden && !stageCovered(journey.current) && stageOpacity(journey.current) > STAGE_HIDDEN);
  });
  return null;
}

/**
 * Takes over rendering (priority 1 runs after the Rig and every scene update): the frame loop keeps
 * running, because the Rig drives the whole story's progress, but the scene is only drawn while the
 * stage is visible. The first frame is always drawn, which compiles the stage's shaders.
 */
function RenderGate() {
  useFrame(({ gl, scene, camera }) => {
    const p = journey.current;
    if ((stageOpacity(p) > STAGE_HIDDEN && !stageCovered(p)) || !journey.canvasReady) gl.render(scene, camera);
  }, 1);
  return null;
}

const TEXTURE_SLOTS = ["map", "alphaMap", "emissiveMap", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "envMap"] as const;

/**
 * Compiles every shader and uploads every texture once the browser is idle after the first frame.
 * Most of the stage starts hidden, and three.js only compiles what is visible, so each part used to
 * compile (and upload its canvas textures) on the frame it first appeared: a visible hitch in the
 * middle of a transition, the first time through the story.
 */
function Warmup() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const scheduled = useRef(false);
  useFrame(() => {
    if (scheduled.current || !journey.canvasReady) return;
    scheduled.current = true;
    const run = () => {
      const hidden: THREE.Object3D[] = [];
      scene.traverse((object) => {
        if (!object.visible) {
          hidden.push(object);
          object.visible = true;
        }
      });
      try {
        gl.compile(scene, camera);
        const seen = new Set<THREE.Texture>();
        scene.traverse((object) => {
          const material = (object as THREE.Mesh).material;
          if (!material) return;
          for (const m of Array.isArray(material) ? material : [material]) {
            for (const slot of TEXTURE_SLOTS) {
              const texture = (m as unknown as Record<string, unknown>)[slot];
              if (!(texture instanceof THREE.Texture) || texture instanceof THREE.VideoTexture || seen.has(texture)) continue;
              seen.add(texture);
              if (texture.image) gl.initTexture(texture);
            }
          }
        });
      } finally {
        for (const object of hidden) object.visible = false;
      }
    };
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(run, { timeout: 2500 });
    else setTimeout(run, 600);
  });
  return null;
}

function FirstFrame({ onReady }: { onReady: () => void }) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    journey.canvasReady = true;
    requestAnimationFrame(onReady);
  });
  return null;
}

function DebugProbe({ video }: { video: VideoHandle | null }) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const stats = useRef({ frames: 0, last: 0, fps: 0, calls: 0, tris: 0 });
  useFrame(() => {
    const s = stats.current;
    s.frames++;
    // autoReset is off while debugging: read last frame's totals, then reset.
    gl.info.autoReset = false;
    s.calls = gl.info.render.calls;
    s.tris = gl.info.render.triangles;
    gl.info.reset();
    const now = performance.now();
    if (now - s.last > 400) {
      s.fps = (s.frames * 1000) / (now - s.last);
      s.frames = 0;
      s.last = now;
      const el = document.getElementById("journey-debug");
      if (el) {
        const v = video?.el;
        el.textContent = [
          `p ${journey.current.toFixed(4)} → ${journey.target.toFixed(4)}`,
          `scene ${sceneAt(journey.current).index} ${sceneAt(journey.current).label}`,
          `fps ${s.fps.toFixed(0)} (rendered frames)`,
          `draw calls ${s.calls}  tris ${s.tris}`,
          `dpr ${gl.getPixelRatio().toFixed(2)}  tier ${journey.tier}`,
          v ? `video rs=${v.readyState} ${v.paused ? "paused" : "playing"} t=${v.currentTime.toFixed(2)} ${v.currentSrc.split("/").pop()}` : "video —",
        ].join("\n");
        (window as unknown as { __journeyStats: unknown }).__journeyStats = {
          p: journey.current,
          fps: s.fps,
          calls: s.calls,
          tris: s.tris,
          camera: [camera.position.x, camera.position.y, camera.position.z],
          video: v ? { readyState: v.readyState, paused: v.paused, time: v.currentTime, src: v.currentSrc } : null,
        };
      }
    }
  });
  return null;
}
