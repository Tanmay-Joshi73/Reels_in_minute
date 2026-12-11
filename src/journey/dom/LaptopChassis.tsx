"use client";

import { Component, Suspense, useEffect, useState, type ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrthographicCamera, useGLTF } from "@react-three/drei";
import { subscribe } from "../store";

function ChassisModel() {
  const { scene } = useGLTF("/models/rim-laptop-chassis.glb");
  return <primitive object={scene} />;
}

function FitCamera() {
  const width = useThree((state) => state.size.width);
  return (
    <OrthographicCamera
      makeDefault
      near={0.1}
      far={24}
      position={[0, 1.48, 6]}
      rotation={[-Math.atan(1.48 / 6), 0, 0]}
      zoom={width / 3.27}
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

export function LaptopChassis() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (mounted) return;
    return subscribe((p) => {
      if (p >= 0.115 && p < 0.39) setMounted(true);
    });
  }, [mounted]);

  return (
    <div className="rim-editor-base" aria-hidden="true">
      {mounted && (
        <ChassisFallback>
          <Canvas
            frameloop="demand"
            dpr={[1, 1.5]}
            gl={{ alpha: true, antialias: true }}
          >
            <FitCamera />
            <hemisphereLight color="#eeeaff" groundColor="#372738" intensity={2.4} />
            <directionalLight color="#fff0ec" position={[-3, 6, 3]} intensity={3.2} />
            <directionalLight color="#a8adff" position={[3, 2, -2]} intensity={1.8} />
            <Suspense fallback={null}>
              <ChassisModel />
            </Suspense>
          </Canvas>
        </ChassisFallback>
      )}
    </div>
  );
}
