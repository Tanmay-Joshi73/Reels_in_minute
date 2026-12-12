"use client";

import { useEffect, useRef } from "react";
import { journey, subscribe } from "../store";
import { bump, clamp, ramp } from "../math";
import { FILM_GRAIN } from "@/src/components/motion/scrollSettings";

/**
 * Film light: one full-screen WebGL pass laid over every frame with screen blending,
 * so it only ever adds light. It ties the chapters together like footage from one camera:
 * - a fine, moving film grain over the whole story;
 * - at each scene cut, a warm light leak sweeps across the frame, driven by the paced
 *   story progress, so it plays forwards and backwards with the scroll;
 * - when you scroll fast, anamorphic red streaks stretch across the frame.
 */

/** Story progress at each visible scene cut, with the leak colour and sweep direction. */
const CUTS: { at: number; color: [number, number, number]; dir: 1 | -1 }[] = [
  { at: 0.094, color: [1.0, 0.42, 0.12], dir: 1 },   // phone turns into the story frame
  { at: 0.2, color: [1.0, 0.24, 0.2], dir: -1 },     // crowd lands in the editor
  { at: 0.36, color: [1.0, 0.42, 0.12], dir: 1 },    // editor hands off to the filmstrip
  { at: 0.415, color: [0.88, 0.15, 0.17], dir: -1 }, // filmstrip carries the cut
  { at: 0.651, color: [1.0, 0.3, 0.42], dir: 1 },    // 3D phone into the hand
  { at: 0.779, color: [0.62, 0.33, 1.0], dir: -1 },  // phone into the ripple
  { at: 0.84, color: [1.0, 0.3, 0.45], dir: 1 },     // ripple into the stats
  { at: 0.872, color: [1.0, 0.42, 0.12], dir: -1 },  // stats into every stage
  { at: 0.968, color: [0.88, 0.15, 0.17], dir: 1 },  // into your turn
];
const CUT_HALF_WIDTH = 0.011;

const VERTEX = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAGMENT = `
precision mediump float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uGrain;
uniform float uCut;
uniform float uSweep;
uniform vec3 uColor;
uniform float uVel;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec3 light = vec3(0.0);

  // Film grain, refreshed at 24 frames per second like projected film.
  float frame = floor(uTime * 24.0);
  float grain = hash(floor(uv * uRes) + frame * 17.0);
  light += vec3(grain * uGrain);

  // Light leak at a scene cut: a soft warm bloom travelling across the frame,
  // with a hot core and a horizontal anamorphic flare through it.
  if (uCut > 0.001) {
    vec2 centre = vec2(uSweep, 0.55 + 0.08 * sin(uSweep * 3.0));
    vec2 d = (uv - centre) * vec2(aspect, 1.0);
    float bloom = exp(-dot(d, d) * 5.5);
    float core = exp(-dot(d, d) * 26.0);
    float flare = exp(-abs(uv.y - centre.y) * 60.0) * exp(-abs(d.x) * 1.4);
    float edge = smoothstep(0.55, 0.0, uv.x) * 0.25 + smoothstep(0.45, 1.0, uv.x) * 0.25;
    light += uColor * (bloom * 0.2 + edge * bloom * 0.5) * uCut;
    light += mix(uColor, vec3(1.0, 0.92, 0.85), 0.6) * (core * 0.32 + flare * 0.3) * uCut;
  }

  // Anamorphic streaks when the scroll is fast.
  if (uVel > 0.01) {
    float row = floor(uv.y * 90.0);
    float pick = step(0.93, hash(vec2(row, floor(uTime * 12.0))));
    float along = 0.5 + 0.5 * sin(uv.x * 3.1416);
    float thin = exp(-abs(fract(uv.y * 90.0) - 0.5) * 9.0);
    light += vec3(1.0, 0.2, 0.22) * pick * along * thin * uVel * 0.35;
  }

  gl_FragColor = vec4(light, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/** Strongest cut near progress p: intensity, sweep position and colour. */
function cutAt(p: number) {
  let best = { strength: 0, sweep: 0.5, color: CUTS[0].color };
  for (const cut of CUTS) {
    const a = cut.at - CUT_HALF_WIDTH;
    const b = cut.at + CUT_HALF_WIDTH;
    if (p <= a || p >= b) continue;
    const strength = bump(p, a, b);
    if (strength <= best.strength) continue;
    const t = ramp(p, a, b);
    best = { strength, sweep: cut.dir > 0 ? -0.25 + 1.5 * t : 1.25 - 1.5 * t, color: cut.color };
  }
  return best;
}

export function FilmLight() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: "low-power" });
    if (!canvas || !gl) return;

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
      grain: gl.getUniformLocation(program, "uGrain"),
      cut: gl.getUniformLocation(program, "uCut"),
      sweep: gl.getUniformLocation(program, "uSweep"),
      color: gl.getUniformLocation(program, "uColor"),
      vel: gl.getUniformLocation(program, "uVel"),
    };

    // Half resolution is plenty for soft light, and keeps the grain filmic.
    const resize = () => {
      const scale = window.innerWidth < 768 ? 0.4 : 0.5;
      canvas.width = Math.max(1, Math.round(window.innerWidth * scale));
      canvas.height = Math.max(1, Math.round(window.innerHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.res, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener("resize", resize);

    let p = journey.current;
    let vel = 0;
    let raf = 0;
    let last = 0;
    let previous = 0;
    const start = performance.now();

    let sleeping = false;
    const render = (now: number) => {
      raf = requestAnimationFrame(render);
      // Grain only needs film frame rate; the light leak follows every frame.
      const cut = cutAt(p);
      // Photosensitivity guard: no light-leak cuts while a nav jump races through the story.
      if (performance.now() < journey.travelUntil) cut.strength = 0;
      const dt = previous ? Math.min((now - previous) / 1000, 0.1) : 0;
      previous = now;
      const target = journey.freeze ? 0 : clamp(Math.abs(journey.velocity) / 45);
      vel += (target - vel) * (1 - Math.exp(-8 * dt));
      const idle = cut.strength < 0.001 && vel < 0.01;
      if (idle && now - last < 1000 / FILM_GRAIN.idleFps) return;
      last = now;
      // A resting page past the story (contact form, footer) stops redrawing; scroll wakes it.
      if (idle && p >= FILM_GRAIN.sleepFrom && !journey.freeze) {
        cancelAnimationFrame(raf);
        raf = 0;
        sleeping = true;
      }
      // The grain fades as the contact section takes over the page.
      const grain = 0.05 * (1 - 0.6 * ramp(p, 0.97, 1));
      gl.uniform1f(u.time, journey.freeze ? 0 : (now - start) / 1000);
      gl.uniform1f(u.grain, grain);
      gl.uniform1f(u.cut, cut.strength);
      gl.uniform1f(u.sweep, cut.sweep);
      gl.uniform3f(u.color, cut.color[0], cut.color[1], cut.color[2]);
      gl.uniform1f(u.vel, vel);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const wake = () => {
      if (!sleeping || document.hidden) return;
      sleeping = false;
      previous = 0;
      raf = requestAnimationFrame(render);
    };
    const unsubscribe = subscribe((progress) => {
      p = progress;
      wake();
    });
    window.addEventListener("scroll", wake, { passive: true });
    const onVisibility = () => {
      sleeping = false;
      cancelAnimationFrame(raf);
      raf = document.hidden ? 0 : requestAnimationFrame(render);
    };
    document.addEventListener("visibilitychange", onVisibility);
    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      unsubscribe();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", wake);
      document.removeEventListener("visibilitychange", onVisibility);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      gl.deleteBuffer(buffer);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 h-full w-full mix-blend-screen"
    />
  );
}
