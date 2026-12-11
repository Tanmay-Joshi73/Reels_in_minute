"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshReflectorMaterial } from "@react-three/drei";
import * as THREE from "three";
import { journey, type Tier } from "../store";
import { smooth } from "../math";
import { HANDOFF, INTRO, stageP } from "../timeline";
import { introTime } from "../store";

const KEY_POS = new THREE.Vector3(-4.6, 6.6, 5.2);
const KEY_TARGET = new THREE.Vector3(0, 1.8, 0);

/** Shared fade helper: keeps materials opaque (cheaper) until they actually fade. */
export function fadeMaterials(materials: THREE.Material[], o: number) {
  for (const m of materials) {
    const wantTransparent = o < 0.999;
    if (m.transparent !== wantTransparent) {
      m.transparent = wantTransparent;
      m.needsUpdate = true;
    }
    m.opacity = o;
  }
}

export function Floor({ tier, reflect }: { tier: Tier; reflect: boolean }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} matrixAutoUpdate={false} onUpdate={(m) => m.updateMatrix()}>
      <planeGeometry args={[60, 60]} />
      {reflect && tier === "desktop" ? (
        <MeshReflectorMaterial
          resolution={512}
          blur={[240, 80]}
          mixBlur={0.8}
          mixStrength={3.2}
          mixContrast={1.1}
          roughness={0.6}
          depthScale={0.6}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          color="#0c0c11"
          metalness={0.35}
          mirror={0}
        />
      ) : (
        <meshStandardMaterial color="#0c0c11" roughness={0.88} metalness={0.2} />
      )}
    </mesh>
  );
}

export function Lights({ tier }: { tier: Tier }) {
  const key = useRef<THREE.SpotLight>(null);
  const rim = useRef<THREE.SpotLight>(null);
  const fill = useRef<THREE.DirectionalLight>(null);
  const rimL = useRef<THREE.SpotLight>(null);
  const rimR = useRef<THREE.SpotLight>(null);
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.copy(KEY_TARGET);
    o.updateMatrixWorld();
    return o;
  }, []);
  const rimTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, 2, 0);
    o.updateMatrixWorld();
    return o;
  }, []);

  useFrame(() => {
    const p = stageP(journey.current);
    // Opening: rim, then key come on one by one (lights "warm up" with a short ease).
    const it = introTime();
    const rimOn = smooth(it, INTRO.rim[0], INTRO.rim[1]);
    const keyOn = smooth(it, INTRO.key[0], INTRO.key[1]);
    // Key light rises as the camera dollies in (scene 01).
    if (key.current) key.current.intensity = (170 + 110 * smooth(p, 0.0, 0.13)) * keyOn;
    if (rim.current) rim.current.intensity = (90 + 50 * smooth(p, 0.46, 0.55)) * rimOn;
    if (it < INTRO.length && !journey.freeze) journey.invalidate();
    // Scene 04: strong rims so the phone separates from the background.
    const phone = smooth(p, 0.638, 0.7) * (1 - smooth(p, 0.9, 0.97));
    if (rimL.current) rimL.current.intensity = 260 * phone;
    if (rimR.current) rimR.current.intensity = 200 * phone;
    if (fill.current) fill.current.intensity = 0.3 + 1.3 * phone;
  });

  return (
    <>
      <ambientLight intensity={0.2} />
      <spotLight ref={rimL} position={[-2.8, 3.6, -2.2]} target={rimTarget} color="#ffd2b0" angle={0.45} penumbra={0.7} decay={2} intensity={0} />
      <spotLight ref={rimR} position={[2.8, 3.2, -2.4]} target={rimTarget} color="#b8c4ff" angle={0.45} penumbra={0.7} decay={2} intensity={0} />
      <spotLight
        ref={key}
        position={KEY_POS.toArray()}
        target={target}
        color="#ffe2c2"
        angle={0.42}
        penumbra={0.85}
        decay={2}
        intensity={150}
      />
      <spotLight
        ref={rim}
        position={[3.2, 4.6, -5]}
        target={rimTarget}
        color="#a9b6ff"
        angle={0.5}
        penumbra={0.9}
        decay={2}
        intensity={90}
      />
      {tier !== "mobile" ? <directionalLight ref={fill} position={[0.5, 3, 8]} intensity={0.25} color="#f2f2f5" /> : null}
    </>
  );
}

/** Tripod, light stand and ring light: minimal, outside the focal area. Fade out in scene 02. */
export function Props({ tier }: { tier: Tier }) {
  const group = useRef<THREE.Group>(null);
  const practical = useRef<THREE.PointLight>(null);
  const mats = useMemo(
    () => ({
      metal: new THREE.MeshStandardMaterial({ color: "#1b1b22", metalness: 0.8, roughness: 0.35 }),
      dark: new THREE.MeshStandardMaterial({ color: "#0f0f14", metalness: 0.3, roughness: 0.6 }),
      glow: new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe6cc").multiplyScalar(1.6), toneMapped: false }),
    }),
    [],
  );
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  const lensMat = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, "rgba(255,236,214,0.9)");
    grd.addColorStop(0.18, "rgba(255,226,196,0.45)");
    grd.addColorStop(0.5, "rgba(255,206,170,0.1)");
    grd.addColorStop(1, "rgba(255,206,170,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 });
  }, []);
  useEffect(
    () => () => {
      lensMat.map?.dispose();
      lensMat.dispose();
    },
    [lensMat],
  );

  useFrame(() => {
    const p = stageP(journey.current);
    const o = 1 - smooth(p, HANDOFF.studioOut[0], HANDOFF.studioOut[1]); // studio dissolves into the edit room
    if (group.current) group.current.visible = o > 0.001;
    fadeMaterials([mats.metal, mats.dark], o);
    const ringOn = smooth(introTime(), INTRO.ring[0], INTRO.ring[1]);
    // Slow, subtle ring-light flicker (a practical light, not a strobe).
    const t = performance.now() / 1000;
    const flicker = journey.freeze ? 1 : 0.92 + 0.05 * Math.sin(t * 1.7) + 0.03 * Math.sin(t * 7.3 + 1.2);
    const lit = flicker * (0.06 + 0.94 * ringOn);
    mats.glow.color.setRGB(1.6 * lit, 1.44 * lit, 1.28 * lit);
    fadeMaterials([mats.glow], o);
    if (practical.current) practical.current.intensity = 9 * o * lit * ringOn;
    // Gentle lens glow around the ring light (a camera-facing sprite).
    lensMat.opacity = 0.42 * o * ringOn * flicker;
    if (o > 0.001 && !journey.freeze) journey.invalidate();
  });

  const legs = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
  return (
    <group ref={group}>
      {/* Tripod with camera, camera-left, facing the screen */}
      <group position={[-2.75, 0, 2.6]} rotation-y={-0.55}>
        {legs.map((a) => (
          <mesh key={a} material={mats.metal} position={[Math.sin(a) * 0.32, 0.62, Math.cos(a) * 0.32]} rotation={[Math.cos(a) * 0.28, 0, -Math.sin(a) * 0.28]}>
            <cylinderGeometry args={[0.018, 0.024, 1.3, 8]} />
          </mesh>
        ))}
        <mesh material={mats.metal} position={[0, 1.36, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.3, 10]} />
        </mesh>
        <mesh material={mats.dark} position={[0, 1.6, 0]}>
          <boxGeometry args={[0.22, 0.17, 0.32]} />
        </mesh>
        <mesh material={mats.dark} position={[0, 1.62, -0.24]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.07, 0.08, 0.16, 20]} />
        </mesh>
      </group>

      {/* Light stand with ring light, camera-right (kept inside the frame, glow included) */}
      <group position={[2.55, 0, 2.2]} rotation-y={0.5}>
        {legs.map((a) => (
          <mesh key={a} material={mats.metal} position={[Math.sin(a) * 0.24, 0.12, Math.cos(a) * 0.24]} rotation={[Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2]}>
            <cylinderGeometry args={[0.014, 0.014, 0.5, 6]} />
          </mesh>
        ))}
        <mesh material={mats.metal} position={[0, 1.05, 0]}>
          <cylinderGeometry args={[0.016, 0.02, 2.0, 8]} />
        </mesh>
        <mesh material={mats.dark} position={[0, 2.05, 0]}>
          <torusGeometry args={[0.36, 0.05, 12, 48]} />
        </mesh>
        <mesh material={mats.glow} position={[0, 2.05, 0.012]}>
          <torusGeometry args={[0.36, 0.024, 8, 48]} />
        </mesh>
        {/* On phones the stand sits at the frame edge, so the glow is left out rather than clipped. */}
        {tier !== "mobile" ? <sprite material={lensMat} position={[0, 2.05, 0.05]} scale={[1.35, 1.35, 1]} renderOrder={5} /> : null}
        {tier !== "mobile" ? <pointLight ref={practical} position={[0, 2.05, 0.4]} color="#ffd6ad" intensity={7} distance={7} decay={2} /> : null}
      </group>
    </group>
  );
}

/** Volumetric-looking key-light beam with dust motes drifting inside it. */
export function Beam({ count }: { count: number }) {
  const beam = useRef<THREE.Mesh>(null);
  const points = useRef<THREE.Points>(null);

  const { geo, mat, dustGeo, dustMat } = useMemo(() => {
    const dir = new THREE.Vector3().subVectors(KEY_TARGET, KEY_POS);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(0.05, 2.1, len, 40, 1, true);
    geo.translate(0, -len / 2, 0);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uOpacity: { value: 0.05 }, uLen: { value: len } },
      vertexShader: /* glsl */ `
        varying float vY; varying vec3 vN; varying vec3 vV;
        void main() {
          vY = position.y;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uOpacity, uLen; varying float vY; varying vec3 vN; varying vec3 vV;
        void main() {
          float along = clamp(-vY / uLen, 0.0, 1.0);
          float edge = pow(abs(dot(vN, vV)), 1.6);
          float a = uOpacity * edge * smoothstep(0.0, 0.15, along) * (1.0 - along * 0.75);
          gl_FragColor = vec4(vec3(1.0, 0.9, 0.78) * a, a);
        }`,
    });

    // Dust: points inside the cone (seeded, so screenshots are deterministic).
    let st = 0x9e3779b9;
    const rand = () => {
      st = (st + 0x6d2b79f5) | 0;
      let t = Math.imul(st ^ (st >>> 15), 1 | st);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const t = 0.25 + rand() * 0.7;
      const r = Math.sqrt(rand()) * (0.05 + 2.0 * t) * 0.85;
      const a = rand() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = -t * len;
      pos[i * 3 + 2] = Math.sin(a) * r;
      seed[i] = rand();
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    const dustMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uPx: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float aSeed; uniform float uTime, uPx; varying float vA;
        void main() {
          vec3 p = position;
          float t = uTime * (0.04 + aSeed * 0.05);
          p.x += sin(t * 6.2831 + aSeed * 40.0) * 0.12;
          p.z += cos(t * 5.1 + aSeed * 21.0) * 0.12;
          p.y += mod(t + aSeed, 1.0) * 0.6 - 0.3;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (2.0 + aSeed * 3.0) * uPx * (6.0 / -mv.z);
          vA = 0.35 + 0.65 * fract(aSeed * 7.13);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uOpacity; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d) * vA * uOpacity * 0.85;
          gl_FragColor = vec4(vec3(1.0, 0.93, 0.85) * a, a);
        }`,
    });
    return { geo, mat, dustGeo, dustMat };
  }, [count]);

  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
    },
    [geo, mat, dustGeo, dustMat],
  );

  const quat = useMemo(() => {
    const dir = new THREE.Vector3().subVectors(KEY_TARGET, KEY_POS).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  }, []);

  useFrame((state) => {
    const p = stageP(journey.current);
    const o = (1 - smooth(p, HANDOFF.studioOut[0], HANDOFF.studioOut[1])) * smooth(introTime(), INTRO.beam[0], INTRO.beam[1]);
    mat.uniforms.uOpacity.value = 0.11 * o * (0.75 + 0.45 * smooth(p, 0.0, 0.13));
    dustMat.uniforms.uOpacity.value = o;
    dustMat.uniforms.uTime.value = state.clock.elapsedTime;
    dustMat.uniforms.uPx.value = state.gl.getPixelRatio();
    if (beam.current) beam.current.visible = o > 0.001;
    if (points.current) points.current.visible = o > 0.001 && count > 0;
  });

  return (
    <group position={KEY_POS.toArray()} quaternion={quat}>
      <mesh ref={beam} geometry={geo} material={mat} renderOrder={2} />
      {count > 0 ? <points ref={points} geometry={dustGeo} material={dustMat} renderOrder={3} /> : null}
    </group>
  );
}
