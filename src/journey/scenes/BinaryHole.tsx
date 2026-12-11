"use client";

import { useEffect, useRef, type RefObject } from "react";
import { clamp, ramp, smooth } from "../math";
import { journey, subscribe } from "../store";
import { BINARY_HOLE } from "../timeline";
import "./BinaryHole.css";

/**
 * The binary black hole, at the end of the laptop edit.
 *
 * The camera has dived into the editor's vertical preview. This pass takes the live
 * preview frame as its image and, as you scroll:
 * 1. decodes it: pixels coarsen into blocks, then into 0s and 1s, from the edges in;
 * 2. pulls it into a black hole: space swirls and falls inward, the frame multiplies
 *    into a spiral of copies, glass panes flash across it and space folds on itself;
 * 3. crosses the event horizon: a ring of binary orbits the dark core;
 * 4. rebuilds it slowly, from the centre out, back into the finished, graded frame,
 *    which then lifts into the Craft filmstrip.
 * Everything is a function of the paced story progress, so it plays in reverse too.
 */

const VERTEX = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uT;
uniform vec4 uRect;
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
float bump(float t, float a, float b) {
  float m = mix(a, b, 0.5);
  return smoothstep(a, m, t) * (1.0 - smoothstep(m, b, t));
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
  float t = uT;

  float decode = smoothstep(0.0, 0.3, t);
  float pull = smoothstep(0.1, 0.46, t) * (1.0 - smoothstep(0.56, 0.9, t));
  float fold = bump(t, 0.24, 0.76);
  float shards = bump(t, 0.16, 0.8);
  float rebuild = smoothstep(0.56, 0.98, t);
  float binAmt = decode * (1.0 - rebuild);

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

  vec2 q = p - centre;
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
  // Decode from the edges in; rebuild from the centre out.
  float front = t < 0.55 ? 1.0 - rn : rn;
  float threshold = mix(n, front, 0.6);
  float isBin = step(threshold + 0.002, binAmt);
  float isBlock = step(threshold + 0.002, binAmt * 1.4) * (1.0 - isBin);
  float bit = step(0.5, hash(cell + floor(uTime * 9.0 + n * 10.0)));
  float lum = dot(block, vec3(0.299, 0.587, 0.114));
  vec3 tint = mix(vec3(1.0, 0.22, 0.26), vec3(1.0, 0.56, 0.18), n);
  vec3 bin = glyph(local, bit) * mix(block * 1.9, tint, 0.45) * (0.45 + 1.2 * lum) * insC;
  vec3 col = mix(pix, block, isBlock);
  col = mix(col, bin, isBin);

  // Panes catch the light along their edges.
  // Only panes over the image catch light, so empty space stays dark.
  float lit = max(ins, insC * isBin);
  col *= 1.0 + shardK * 0.3 * hs.y;
  col += vec3(0.78, 0.9, 1.0) * edge * shardK * (0.04 + 0.3 * lit);

  // Event horizon: a dark core with a photon ring and an orbiting ring of binary.
  vec2 h = p - centre;
  float hr = length(h);
  float hz = 0.075 * pull;
  col *= smoothstep(hz * 0.9, hz * 1.5, hr);
  float ha = atan(h.y, h.x);
  vec2 pc = vec2(ha / (2.0 * PI) * 110.0 + uTime * 12.0 / (hr * 7.0 + 0.3), hr * 95.0);
  float pbit = step(0.5, hash(floor(pc) + floor(uTime * 7.0)));
  float pg = glyph(fract(pc), pbit) * step(0.35, hash(floor(pc) + 7.7));
  float ringR = hz * 2.3 + 0.015;
  float ring = exp(-pow((hr - ringR) / (0.025 + 0.06 * pull), 2.0)) * pull;
  col += ring * (vec3(1.0, 0.3, 0.24) * pg * 1.8 + vec3(1.0, 0.42, 0.3) * 0.18);
  col += vec3(1.0, 0.35, 0.4) * exp(-pow((hr - hz * 1.2) / 0.01, 2.0)) * pull * 1.4;
  // Binary rain falling in from the dark around the frame.
  col += vec3(0.95, 0.24, 0.3) * (1.0 - ins) * pg * pull * 0.3 * smoothstep(0.05, 0.7, hr);

  col *= smoothstep(1.45, 0.35, length(p));
  gl_FragColor = vec4(col, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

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

const PHASES = [
  { until: 0.16, label: "Decoding frame" },
  { until: 0.42, label: "Breaking into binary" },
  { until: 0.6, label: "Event horizon" },
  { until: 0.97, label: "Rebuilding the cut" },
  { until: Infinity, label: "Cut ready" },
];
const BITS = 1080 * 1920 * 24;

export function BinaryHole({ videoRef }: { videoRef: RefObject<HTMLVideoElement | null> }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const statusRef = useRef<HTMLSpanElement>(null);
  const bitsRef = useRef<HTMLSpanElement>(null);
  const percentRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!root || !canvas || !gl) return;

    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vertex || !fragment || !program) return;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const u = {
      res: gl.getUniformLocation(program, "uRes"),
      time: gl.getUniformLocation(program, "uTime"),
      t: gl.getUniformLocation(program, "uT"),
      rect: gl.getUniformLocation(program, "uRect"),
      vel: gl.getUniformLocation(program, "uVel"),
      img: gl.getUniformLocation(program, "uImg"),
      glyph: gl.getUniformLocation(program, "uGlyph"),
    };

    // Textures are uploaded bottom-up so the shader's y axis points up.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    const makeTexture = (unit: number) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return tex;
    };
    const imageTex = makeTexture(0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 14, 22, 255]));
    const glyphTex = makeTexture(1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glyphCanvas());
    gl.uniform1i(u.img, 0);
    gl.uniform1i(u.glyph, 1);

    const resize = () => {
      const scale = window.innerWidth < 768 ? 0.55 : 0.7;
      canvas.width = Math.max(1, Math.round(window.innerWidth * scale));
      canvas.height = Math.max(1, Math.round(window.innerHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.res, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener("resize", resize);

    let p = journey.current;
    let raf = 0;
    let previous = 0;
    let vel = 0;
    let uploadedTime = -1;
    let shown = "";

    const visibility = (progress: number) =>
      smooth(progress, BINARY_HOLE.fadeIn[0], BINARY_HOLE.fadeIn[1]) * (1 - smooth(progress, BINARY_HOLE.fadeOut[0], BINARY_HOLE.fadeOut[1]));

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

      // The live preview frame is the image that falls in and comes back.
      const video = videoRef.current;
      if (video && video.readyState >= 2 && video.currentTime !== uploadedTime) {
        uploadedTime = video.currentTime;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, imageTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      }
      // Register the image to the preview on screen, wherever the dive has it.
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const box = video?.getBoundingClientRect();
      if (box && box.height > 0) {
        gl.uniform4f(u.rect, (box.left + box.width / 2 - vw / 2) / vh, -(box.top + box.height / 2 - vh / 2) / vh, box.width / 2 / vh, box.height / 2 / vh);
      } else {
        gl.uniform4f(u.rect, 0, 0, 0.45 * 9 / 16, 0.45);
      }

      const t = ramp(p, BINARY_HOLE.run[0], BINARY_HOLE.run[1]);
      gl.uniform1f(u.time, frozen ? 2.5 : now / 1000);
      gl.uniform1f(u.t, t);
      gl.uniform1f(u.vel, vel);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      const label = PHASES.find((phase) => t < phase.until)!.label;
      const decoded = smooth(t, 0, 0.3) * (1 - smooth(t, 0.56, 0.98));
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
      gl.deleteTexture(imageTex);
      gl.deleteTexture(glyphTex);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      gl.deleteBuffer(buffer);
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
