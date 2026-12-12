"use client";

import { Component, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, Lightformer, PerspectiveCamera, useGLTF } from "@react-three/drei";
import { subscribe } from "../store";

const CAMERA_TILT = 22 * Math.PI / 180;

function ChassisModel({ onReady }: { onReady: () => void }) {
  const { scene } = useGLTF("/models/rim-macbook-neo.glb");
  const posedScene = useMemo(() => {
    const laptop = scene.clone(true);
    const lid = laptop.getObjectByName("Lid");
    // Keep the lid perpendicular to the camera while the deck recedes below it.
    if (lid) lid.rotation.x -= CAMERA_TILT;
    return laptop;
  }, [scene]);
  useEffect(onReady, [onReady]);
  return <primitive object={posedScene} />;
}

function FitCamera() {
  const distance = 1.04;
  const center = 0.076;
  const rise = Math.sin(CAMERA_TILT);
  const forward = Math.cos(CAMERA_TILT);
  return (
    <PerspectiveCamera
      makeDefault
      near={0.05}
      far={4}
      fov={17}
      position={[0, distance * rise + center * forward, distance * forward - center * rise]}
      rotation={[-CAMERA_TILT, 0, 0]}
    />
  );
}

class ChassisFallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Progress band (master p) in which the laptop model's canvas exists: the editor, through the dive. */
const CHASSIS_MOUNT = [0.105, 0.39] as const;

export function LaptopChassis() {
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const showModel = useCallback(() => setReady(true), []);
  // Mounted only around the editor scenes; unmounting releases its WebGL context (the model stays cached).
  useEffect(
    () =>
      subscribe((p) => {
        const next = p >= CHASSIS_MOUNT[0] && p < CHASSIS_MOUNT[1];
        setMounted((was) => (was === next ? was : next));
        if (!next) setReady(false);
      }),
    [],
  );

  return (
    <div className="rim-editor-model" data-loaded={ready} aria-hidden="true">
      {mounted && (
        <ChassisFallback>
          <Canvas
            frameloop="demand"
            dpr={[1, 1.5]}
            gl={{ alpha: true, antialias: true }}
          >
            <FitCamera />
            <hemisphereLight color="#e6eaf0" groundColor="#222025" intensity={0.85} />
            <directionalLight color="#fff8ef" position={[-3, 5, 4]} intensity={1.35} />
            <Environment resolution={128} frames={1} environmentIntensity={0.58}>
              <Lightformer position={[-2, 3, 2]} rotation={[Math.PI / 3, 0, 0]} scale={[5, 3, 1]} intensity={2.1} />
              <Lightformer position={[2, 1, -2]} rotation={[0, Math.PI, 0]} scale={[2, 4, 1]} intensity={1.35} color="#dce6f5" />
            </Environment>
            <Suspense fallback={null}>
              <ChassisModel onReady={showModel} />
            </Suspense>
          </Canvas>
        </ChassisFallback>
      )}
    </div>
  );
}
