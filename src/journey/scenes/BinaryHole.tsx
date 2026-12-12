"use client";

import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { bump, clamp, easeOutCubic, lerp, ramp, smooth, windowed } from "../math";
import { journey, subscribe } from "../store";
import { BINARY_HOLE } from "../timeline";
import { HOLE_CONFIG, HOLE_PHASES, HOLE_STAGES, POST, QUALITY, SLOW_FRAME_MS, STRUCTURE, stageColor } from "./binaryHoleConfig";
import { createGirderTunnel } from "./girderTunnel";
import "./BinaryHole.css";

/**
 * The binary black hole, at the end of the laptop edit.
 *
 * The camera has dived into the editor's vertical preview. This pass takes the live
 * preview frame as its image and, as you scroll:
 * 1. falls in: the camera accelerates down a binary tunnel, rolling, while the frame
 *    dissolves glyph by glyph into 0s and 1s, from the centre (the deepest point) out;
 * 2. pulls it into a black hole: space swirls and falls inward, the frame multiplies
 *    into a spiral of copies, glass panes flash across it and space folds on itself,
 *    inside a tunnel of solid girders (girderTunnel.ts) that lines the screen edges and
 *    keeps a clear core, compressing and shifting red → cyan → green as we go deeper;
 * 3. crosses the event horizon: the square modules fold into violet octagons,
 *    everything is swallowed by the centre, and we pass through it in a flash;
 * 4. the next frame zooms out of the centre still in binary, then rebuilds from the
 *    centre out into the finished, graded frame, which lifts into the Craft filmstrip.
 * The shader is the background of a small three.js scene; bloom, edge chromatic
 * aberration, vignette and grain run over both. Stage windows and tuning live in
 * binaryHoleConfig.ts. Everything is a function of
 * the paced story progress, so it plays in reverse too.
 */

const VERTEX = `
attribute vec2 position;
varying vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform vec4 uRect;
// Stage amounts, computed on the CPU from binaryHoleConfig.ts.
uniform float uDecode;
uniform float uPull;
uniform float uFold;
uniform float uShards;
uniform float uRebuild;
uniform float uFall;
uniform float uTravel;
uniform float uRoll;
uniform float uWarp;
uniform float uMorph;
uniform float uZoom;
uniform float uCore;
uniform float uFlash;
uniform float uTunnel;
uniform vec3 uColOuter;
uniform vec3 uColMid;
uniform vec3 uColDeep;
uniform vec3 uColViolet;
uniform vec3 uColFlash;
uniform vec3 uColEdge;
uniform float uVel;
uniform sampler2D uImg;
uniform sampler2D uGlyph;

#define PI 3.14159265

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 19.19)); }
mat2 rot(float a) { float c = cos(a); float s = sin(a); return mat2(c, -s, s, c); }

// Depth gradient: outer red -> sky blue -> green, overtaken by violet in the morph.
vec3 depthColour(float d) {
  vec3 c = d < 0.5 ? mix(uColOuter, uColMid, smoothstep(0.0, 0.5, d)) : mix(uColMid, uColDeep, smoothstep(0.5, 1.0, d));
  return mix(c, uColViolet, uMorph * (0.35 + 0.65 * clamp(d, 0.0, 1.0)));
}

// The editor preview at full grade: saturate(1.2) contrast(1.18).
vec3 grade(vec3 c) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, 1.2);
  return clamp((c - 0.5) * 1.18 + 0.5, 0.0, 1.0);
}

// The frame at q (height-normalised, relative to the preview centre).
vec3 frame(vec2 q, out float inside) {
  vec2 uv = q / (2.0 * uRect.zw) + 0.5;
  inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  return grade(texture2D(uImg, clamp(uv, 0.002, 0.998)).rgb);
}

float glyph(vec2 local, float bit) {
  return texture2D(uGlyph, vec2((local.x * 0.8 + 0.1) * 0.5 + bit * 0.5, local.y * 0.84 + 0.08)).r;
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
  vec2 centre = uRect.xy;
  // Camera roll about the hole while falling.
  p = centre + rot(uRoll) * (p - centre);

  float pull = uPull;
  float fold = uFold;
  float shards = uShards;
  float rebuild = uRebuild;
  float binAmt = uDecode * (1.0 - rebuild);

  // Glass panes: a Voronoi of refracting shards that flash in sudden bursts.
  float burst = step(0.42, hash(vec2(floor(uTime * 2.7), 3.1)));
  float shardK = shards * (0.3 + 0.7 * burst);
  vec2 g = p * 3.4;
  vec2 gi = floor(g);
  vec2 gf = fract(g);
  float f1 = 8.0;
  float f2 = 8.0;
  vec2 id = vec2(0.0);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 o = vec2(float(i), float(j));
      vec2 pt = 0.5 + 0.4 * sin(uTime * 0.7 + 6.2831 * hash2(gi + o));
      float d = length(o + pt - gf);
      if (d < f1) { f2 = f1; f1 = d; id = gi + o; }
      else if (d < f2) { f2 = d; }
    }
  }
  float edge = 1.0 - smoothstep(0.0, 0.018, f2 - f1);
  vec2 hs = hash2(id) - 0.5;

  // Falling in, the frame swells; then it is swallowed by the centre and the next one
  // zooms back out of it.
  vec2 q = (p - centre) / uZoom;
  q = rot(hs.x * 0.6 * shardK) * q + hs * 0.18 * shardK;

  // Gravity: swirl hardest near the core, and pull everything inward.
  float r = length(q);
  q = rot(pull * (1.7 / (r * 6.0 + 0.22)) + uTime * 0.3 * pull) * q;
  q *= 1.0 + pull * 2.6 * (1.0 - smoothstep(0.0, 1.0, r));

  // Multiply and fold: a spiral of nested copies, mirrored through rotating planes.
  if (fold > 0.001) {
    float a = atan(q.y, q.x);
    float L = log(2.3);
    float lr = log(max(length(q), 1e-4));
    lr = mod(lr - uTime * 0.4 + a * L / (2.0 * PI), L) - L * 0.5 + log(max(uRect.w, 0.05));
    vec2 dq = exp(lr) * vec2(cos(a), sin(a));
    vec2 fq = rot(uTime * 0.45) * dq;
    fq = mix(fq, abs(fq) - 0.06, 0.55);
    fq = rot(-uTime * 0.45 + fold * 1.4) * fq;
    q = mix(q, fq, fold);
  }

  // The frame, with chromatic splitting while space is bent.
  float bend = pull + shardK + fold * 0.6;
  vec2 dir = normalize(q + 1e-5);
  float ca = (0.003 + 0.012 * length(q)) * bend + uVel * 0.006 * bend;
  float ins;
  float tmp;
  vec3 pix = frame(q, ins);
  pix.r = frame(q + dir * ca, tmp).r;
  pix.b = frame(q - dir * ca, tmp).b;
  pix *= ins;

  // Binary: the frame broken into cells of 0s and 1s carrying the frame's colour.
  float cells = 46.0;
  vec2 cq = q * cells;
  vec2 cell = floor(cq);
  vec2 local = fract(cq);
  vec2 cellCentre = (cell + 0.5) / cells;
  float insC;
  vec3 block = frame(cellCentre, insC) * insC;
  float n = hash(cell);
  float rn = clamp(length(cellCentre) / max(uRect.w * 1.2, 0.05), 0.0, 1.0);
  // Decode from the centre (deepest) out; rebuild from the centre out as well.
  float front = rebuild > 0.0 ? 1.0 - rn : rn;
  float threshold = mix(n, front, 0.6);
  // A soft per-glyph threshold: each cell dissolves on its own noise value.
  float dd = binAmt - threshold;
  float isBin = smoothstep(0.0, 0.05, dd);
  float isBlock = step(threshold + 0.002, binAmt * 1.4) * (1.0 - isBin);
  float hot = exp(-dd * dd / 0.0005) * step(0.001, binAmt) * (1.0 - smoothstep(0.94, 1.0, binAmt));
  float bit = step(0.5, hash(cell + floor(uTime * 9.0 + n * 10.0)));
  float lum = dot(block, vec3(0.299, 0.587, 0.114));
  vec3 tint = mix(vec3(1.0, 0.22, 0.26), vec3(1.0, 0.56, 0.18), n);
  // Deeper in, the glyphs pick up the depth gradient.
  tint = mix(tint, depthColour(uFall * 0.8 + (1.0 - rn) * 0.25), 0.4 * uFall + 0.3 * uMorph);
  vec3 bin = glyph(local, bit) * mix(block * 1.9, tint, 0.45) * (0.45 + 1.2 * lum) * insC;
  vec3 col = mix(pix, block, isBlock);
  col = mix(col, bin, isBin);
  col += uColEdge * hot * insC * 0.9;

  // Panes catch the light along their edges.
  // Only panes over the image catch light, so empty space stays dark.
  float lit = max(ins, insC * isBin);
  col *= 1.0 + shardK * 0.3 * hs.y;
  col += vec3(0.78, 0.9, 1.0) * edge * shardK * (0.04 + 0.3 * lit);

  // Event horizon: a dark core with a photon ring and an orbiting ring of binary.
  vec2 h = p - centre;
  float hr = length(h);
  float hz = 0.075 * uCore;
  col *= smoothstep(hz * 0.9, hz * 1.5, hr);
  float ha = atan(h.y, h.x);
  vec2 pc = vec2(ha / (2.0 * PI) * 110.0 + uTime * 12.0 / (hr * 7.0 + 0.3), hr * 95.0);
  float pbit = step(0.5, hash(floor(pc) + floor(uTime * 7.0)));
  float pg = glyph(fract(pc), pbit) * step(0.35, hash(floor(pc) + 7.7));
  float ringR = hz * 2.3 + 0.015;
  float ring = exp(-pow((hr - ringR) / (0.025 + 0.06 * uCore), 2.0)) * uCore;
  vec3 ringCol = mix(vec3(1.0, 0.3, 0.24), uColViolet, uMorph);
  col += ring * (ringCol * pg * 1.8 + ringCol * 0.18);
  col += mix(vec3(1.0, 0.35, 0.4), uColViolet, uMorph) * exp(-pow((hr - hz * 1.2) / 0.01, 2.0)) * uCore * 1.4;
  // Binary rain falling in from the dark around the frame.
  col += vec3(0.95, 0.24, 0.3) * (1.0 - ins) * pg * pull * 0.3 * smoothstep(0.05, 0.7, hr);

  // The tunnel we fall down: rings of binary streaming out of the centre, warping.
  float tz = 0.28 / max(hr, 0.004) + uTravel;
  float ta = ha / (2.0 * PI) + 0.02 * uWarp * sin(tz * 1.7 + uTime * 0.6);
  vec2 tc = vec2(ta * 72.0, tz * 6.0);
  vec2 tcell = floor(tc);
  float tbit = step(0.5, hash(tcell + floor(uTime * 5.0 + hash(tcell) * 8.0)));
  float tg = glyph(fract(tc), tbit) * step(0.55, hash(tcell * 1.3 + 2.7));
  float tfade = smoothstep(0.03, 0.22, hr) * (1.0 - 0.5 * smoothstep(0.75, 1.4, hr));
  vec3 tcol = depthColour(clamp(uFall * 0.55 + (1.0 - smoothstep(0.0, 0.6, hr)) * 0.5, 0.0, 1.0));
  col += tcol * tg * tfade * uTunnel * (1.0 - 0.75 * ins * (1.0 - isBin));

  // Swallowed: everything outside a shrinking radius is pulled into the centre.
  float R = 2.4 * uZoom;
  col *= smoothstep(R, R * 0.4, hr);
  // Passing through the centre.
  col += uColFlash * uFlash * (exp(-hr / (0.015 + 0.22 * uFlash)) * 1.5 + 0.06);

  col *= smoothstep(1.45, 0.35, length(p));
  gl_FragColor = vec4(col, 1.0);
}`;

/** Two glyphs side by side: "0" on the left half, "1" on the right. */
function glyphCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 128, 64);
  const mono = getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains-mono").trim() || "monospace";
  ctx.font = `700 54px ${mono}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  ctx.fillText("0", 32, 34);
  ctx.fillText("1", 96, 34);
  return canvas;
}

const BITS = 1080 * 1920 * 24;

/** Last pass: chromatic aberration toward the edges, vignette and film grain. */
const FINISH = {
  uniforms: {
    tDiffuse: { value: null },
    uAberration: { value: POST.aberration },
    uVignette: { value: POST.vignette },
    uGrain: { value: POST.grain },
    uTime: { value: 0 },
    uAspect: { value: 1 },
  },
  vertexShader: `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`,
  fragmentShader: `
uniform sampler2D tDiffuse;
uniform float uAberration;
uniform float uVignette;
uniform float uGrain;
uniform float uTime;
uniform float uAspect;
varying vec2 vUv;
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
void main() {
  vec2 c = vUv - 0.5;
  float r2 = dot(c * vec2(uAspect, 1.0), c * vec2(uAspect, 1.0));
  vec2 off = c * uAberration * r2 * 4.0;
  vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
  col *= 1.0 - uVignette * smoothstep(0.15, 0.85, r2);
  col += (hash(vUv * 917.0 + fract(uTime) * 61.0) - 0.5) * uGrain;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}`,
};

export function BinaryHole({ videoRef }: { videoRef: RefObject<HTMLVideoElement | null> }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const statusRef = useRef<HTMLSpanElement>(null);
  const bitsRef = useRef<HTMLSpanElement>(null);
  const percentRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: true, stencil: false, powerPreference: "high-performance" });
    } catch {
      return;
    }
    // The shader's colours go to the screen as they are (no tone mapping or sRGB encode).
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setPixelRatio(1);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 200);

    // ── The black hole shader, drawn first as the scene's background ──
    const pixel = new THREE.DataTexture(new Uint8Array([20, 14, 22, 255]), 1, 1);
    pixel.needsUpdate = true;
    const glyphTex = new THREE.CanvasTexture(glyphCanvas());
    glyphTex.generateMipmaps = false;
    glyphTex.minFilter = THREE.LinearFilter;
    let videoTex: THREE.VideoTexture | null = null;
    const vec3 = (c: readonly number[]) => new THREE.Vector3(c[0], c[1], c[2]);
    const colors = HOLE_CONFIG.colors;
    const uniforms = {
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uRect: { value: new THREE.Vector4(0, 0, (0.45 * 9) / 16, 0.45) },
      uVel: { value: 0 },
      uImg: { value: pixel as THREE.Texture },
      uGlyph: { value: glyphTex },
      uDecode: { value: 0 },
      uPull: { value: 0 },
      uFold: { value: 0 },
      uShards: { value: 0 },
      uRebuild: { value: 0 },
      uFall: { value: 0 },
      uTravel: { value: 0 },
      uRoll: { value: 0 },
      uWarp: { value: 0 },
      uMorph: { value: 0 },
      uZoom: { value: 1 },
      uCore: { value: 0 },
      uFlash: { value: 0 },
      uTunnel: { value: 0 },
      uColOuter: { value: vec3(colors.outer) },
      uColMid: { value: vec3(colors.middle) },
      uColDeep: { value: vec3(colors.deep) },
      uColViolet: { value: vec3(colors.violet) },
      uColFlash: { value: vec3(colors.flash) },
      uColEdge: { value: vec3(colors.dissolveEdge) },
    };
    const bgGeometry = new THREE.BufferGeometry();
    bgGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 3, -1, -1, 3]), 2));
    const bgMaterial = new THREE.RawShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, depthTest: false, depthWrite: false });
    const background = new THREE.Mesh(bgGeometry, bgMaterial);
    background.frustumCulled = false;
    background.renderOrder = -1;
    scene.add(background);

    // ── The girder tunnel ──
    const tunnel = createGirderTunnel();
    scene.add(tunnel.group);

    // ── Post: bloom, then aberration / vignette / grain ──
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), POST.bloom.strength, POST.bloom.radius, POST.bloom.threshold);
    composer.addPass(bloom);
    const finish = new ShaderPass(FINISH);
    composer.addPass(finish);

    // ── Quality: start from the device tier, step down if frames stay slow ──
    let tier = journey.tier === "mobile" ? 0 : journey.tier === "tablet" ? 1 : QUALITY.length - 1;
    let pixelScale = 1;
    const resize = () => {
      const q = QUALITY[tier];
      pixelScale = q.canvasScale;
      const w = Math.max(1, Math.round(window.innerWidth * q.canvasScale));
      const h = Math.max(1, Math.round(window.innerHeight * q.canvasScale));
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      uniforms.uRes.value.set(w, h);
      finish.uniforms.uAspect.value = w / h;
      tunnel.setQuality(q.detail, q.particles);
    };
    resize();
    window.addEventListener("resize", resize);
    let slowTime = 0;
    let slowFrames = 0;

    // Reduced motion: slower and dimmer (the journey normally swaps to the static story).
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    let p = journey.current;
    let raf = 0;
    let previous = 0;
    let vel = 0;
    let shown = "";

    const visibility = (progress: number) =>
      smooth(progress, BINARY_HOLE.fadeIn[0], BINARY_HOLE.fadeIn[1]) * (1 - smooth(progress, BINARY_HOLE.fadeOut[0], BINARY_HOLE.fadeOut[1]));

    const S = HOLE_STAGES;
    const F = HOLE_CONFIG.fall;
    const inStage = (t: number, [a, b]: readonly [number, number]) => smooth(t, a, b);
    const accent: [number, number, number] = [0, 0, 0];
    const accent2: [number, number, number] = [0, 0, 0];
    const frame = {
      time: 0, t: 0, travel: 0, morph: 0, visible: 0, roll: 0, warp: 0,
      centreX: 0, centreY: 0, aspect: 1, pixelScale: 1, intensity: 1, accent, accent2,
    };

    const render = (now: number) => {
      raf = 0;
      const opacity = visibility(p);
      root.style.opacity = String(opacity);
      root.style.visibility = opacity > 0.001 ? "visible" : "hidden";
      if (opacity <= 0.001 || document.hidden) {
        previous = 0;
        return;
      }
      const dt = previous ? Math.min((now - previous) / 1000, 0.1) : 0;
      previous = now;
      const frozen = journey.freeze;
      vel += ((frozen ? 0 : clamp(Math.abs(journey.velocity) / 40)) - vel) * (1 - Math.exp(-6 * dt));
      const reduced = motionQuery.matches;
      const speed = reduced ? HOLE_CONFIG.reducedMotion.speed : 1;
      const intensity = reduced ? HOLE_CONFIG.reducedMotion.intensity : 1;
      const time = frozen ? 2.5 : now / 1000;

      // Slow GPU: drop a quality tier (once per second at most).
      if (!frozen && dt > 0 && tier > 0) {
        slowTime += dt;
        slowFrames++;
        if (slowFrames >= 60) {
          if ((slowTime / slowFrames) * 1000 > SLOW_FRAME_MS) {
            tier--;
            resize();
          }
          slowTime = 0;
          slowFrames = 0;
        }
      }

      // The live preview frame is the image that falls in and comes back.
      const video = videoRef.current;
      if (video && video.readyState >= 2 && !videoTex) {
        videoTex = new THREE.VideoTexture(video);
        videoTex.generateMipmaps = false;
        videoTex.minFilter = THREE.LinearFilter;
        uniforms.uImg.value = videoTex;
      }
      // Register the image to the preview on screen, wherever the dive has it.
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const box = video?.getBoundingClientRect();
      let cx = 0;
      let cy = 0;
      if (box && box.height > 0) {
        cx = (box.left + box.width / 2 - vw / 2) / vh;
        cy = -(box.top + box.height / 2 - vh / 2) / vh;
        uniforms.uRect.value.set(cx, cy, box.width / 2 / vh, box.height / 2 / vh);
      } else {
        uniforms.uRect.value.set(0, 0, (0.45 * 9) / 16, 0.45);
      }

      // ── Stages: all from the hole's own progress t (see binaryHoleConfig.ts) ──
      const t = ramp(p, BINARY_HOLE.run[0], BINARY_HOLE.run[1]);
      const fall = ramp(t, S.fall[0], S.fall[1]);
      const through = inStage(t, S.through);
      const emerge = ramp(t, S.emerge[0], S.emerge[1]);
      const swallow = inStage(t, S.swallow);
      // Distance down the tunnel (modules): accelerating, a rush while swallowed, and a slow drift at rest.
      const travel = (STRUCTURE.travel * Math.pow(fall, STRUCTURE.accel) + STRUCTURE.drift * time * fall + STRUCTURE.swallowRush * swallow) * speed;
      const roll = (F.roll * Math.pow(fall, 1.5) + F.wobble * Math.sin(time * 0.4) * fall) * speed * (1 - emerge);
      const pull = inStage(t, S.pull) * (1 - smooth(t, S.through[0], S.emerge[1]));
      const morph = inStage(t, S.morph);
      // Swell while falling, shrink into the centre, then the next frame zooms back out of it.
      const swell = 1 + F.swell * Math.pow(fall, 1.4) * (1 - emerge);
      const zoom = swell * (emerge > 0 ? lerp(HOLE_CONFIG.swallowZoom, 1, easeOutCubic(emerge)) : lerp(1, HOLE_CONFIG.swallowZoom, swallow));
      const warp = F.warp * Math.sin(Math.PI * fall) * speed;

      uniforms.uTime.value = time;
      uniforms.uVel.value = vel;
      uniforms.uDecode.value = inStage(t, S.decode);
      uniforms.uPull.value = pull;
      uniforms.uFold.value = bump(t, S.fold[0], S.fold[1]);
      uniforms.uShards.value = bump(t, S.shards[0], S.shards[1]) * intensity;
      uniforms.uRebuild.value = inStage(t, S.rebuild);
      uniforms.uFall.value = fall;
      uniforms.uTravel.value = travel * 0.25;
      uniforms.uRoll.value = roll;
      uniforms.uWarp.value = warp;
      uniforms.uMorph.value = morph;
      uniforms.uZoom.value = zoom;
      uniforms.uCore.value = pull * (1 - through);
      uniforms.uFlash.value = bump(t, S.through[0], S.through[1]) * HOLE_CONFIG.flash * intensity;
      uniforms.uTunnel.value = HOLE_CONFIG.tunnel.intensity * smooth(fall, 0, 0.25) * (1 - swallow) * intensity;

      frame.time = time;
      frame.t = t;
      frame.travel = travel;
      frame.morph = morph;
      const span = S.structure[1] - S.structure[0];
      frame.visible = windowed(t, S.structure[0], S.structure[1], span * 0.12, span * 0.08);
      frame.roll = -roll; // the shader rotates its lookup, so on screen it turns the other way
      frame.warp = warp;
      frame.centreX = (cx * 2 * vh) / vw;
      frame.centreY = cy * 2;
      frame.aspect = vw / vh;
      frame.pixelScale = pixelScale;
      frame.intensity = intensity;
      stageColor(t, accent);
      stageColor(t + STRUCTURE.secondaryOffset, accent2);
      tunnel.update(frame);

      bloom.strength = POST.bloom.strength * intensity;
      finish.uniforms.uTime.value = time;
      composer.render();

      const label = HOLE_PHASES.find((phase) => t < phase.until)!.label;
      const decoded = inStage(t, S.decode) * (1 - inStage(t, S.rebuild));
      const bits = `${Math.round(BITS * decoded).toLocaleString("en-IN")} bits`;
      const percent = `${Math.round(t * 100)}%`;
      if (statusRef.current && bitsRef.current && percentRef.current && shown !== label + bits + percent) {
        shown = label + bits + percent;
        statusRef.current.textContent = label;
        bitsRef.current.textContent = bits;
        percentRef.current.textContent = percent;
        root.style.setProperty("--hole-progress", t.toFixed(3));
      }
      raf = requestAnimationFrame(render);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(render);
    };

    const unsubscribe = subscribe((progress) => {
      p = progress;
      wake();
    });
    document.addEventListener("visibilitychange", wake);

    return () => {
      cancelAnimationFrame(raf);
      unsubscribe();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", wake);
      tunnel.dispose();
      bgGeometry.dispose();
      bgMaterial.dispose();
      pixel.dispose();
      glyphTex.dispose();
      videoTex?.dispose();
      bloom.dispose();
      finish.dispose();
      composer.dispose();
      renderer.dispose();
    };
  }, [videoRef]);

  return (
    <div ref={rootRef} className="rim-binary-hole" aria-hidden="true">
      <canvas ref={canvasRef} />
      <div className="rim-binary-hud">
        <p>
          <span ref={statusRef}>Decoding frame</span>
          <span ref={bitsRef}>0 bits</span>
          <span ref={percentRef}>0%</span>
        </p>
        <i />
      </div>
    </div>
  );
}
