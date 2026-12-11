import * as THREE from "three";

/**
 * Shader for THE clip. Samples the atlas (raw | edited | b-roll) and handles,
 * in one pass: live grade (scene 02), punch-in and cut to b-roll (scene 02),
 * the raw/edited split with a glowing divider (scene 03), the light sweep
 * payoff, rounded corners and fades.
 */
export function createScreenMaterial(texture: THREE.Texture, accent = new THREE.Color("#e0262c")) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    toneMapped: false,
    uniforms: {
      uTex: { value: texture },
      uHasTex: { value: 0 },
      uSplit: { value: 1 },
      uDivider: { value: 0 },
      uGrade: { value: 0 },
      uZoom: { value: 1 },
      uBroll: { value: 0 },
      uSweep: { value: -1 },
      uRough: { value: 0 },
      uReveal: { value: 1 },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uBright: { value: 1 },
      uAspect: { value: 9 / 16 },
      uRadius: { value: 0.035 },
      uAccent: { value: accent },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      uniform float uHasTex, uSplit, uDivider, uGrade, uZoom, uBroll, uSweep, uOpacity, uBright, uAspect, uRadius, uRough, uReveal, uTime;
      uniform vec3 uAccent;
      varying vec2 vUv;

      vec3 panel(float index, vec2 uv) {
        uv = clamp(uv, vec2(0.002), vec2(0.998));
        return texture2D(uTex, vec2((index + uv.x) / 3.0, uv.y)).rgb;
      }

      // Approximates the ffmpeg grade used for the sample edit.
      vec3 grade(vec3 c, float k) {
        vec3 g = (c - 0.5) * (1.0 + 0.14 * k) + 0.5;
        float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
        g = mix(vec3(l), g, 1.0 + 0.42 * k);
        g += vec3(0.045, 0.0, -0.055) * k * (1.0 - l * 0.5);
        vec2 v = vUv - 0.5;
        g *= 1.0 - k * 0.35 * dot(v, v) * 1.6;
        return clamp(g, 0.0, 1.0);
      }

      // Scene 03 "before": what an untouched phone clip really looks like. Flat,
      // washed out, slightly cool, handheld shake, soft focus.
      vec3 rough(vec3 c, float k) {
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        vec3 g = mix(vec3(l), c, 1.0 - 0.62 * k);
        g = (g - 0.5) * (1.0 - 0.34 * k) + 0.5 + 0.035 * k;
        g += vec3(-0.015, 0.005, 0.03) * k;
        return clamp(g, 0.0, 1.0);
      }

      void main() {
        // Rounded-rect mask in local units.
        vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
        vec2 q = abs(p) - (vec2(uAspect, 1.0) * 0.5 - uRadius);
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
        float aa = fwidth(d);
        float mask = 1.0 - smoothstep(-aa, aa, d);
        if (mask <= 0.0) discard;

        vec3 col;
        if (uHasTex < 0.5) {
          col = vec3(0.07, 0.07, 0.09);
        } else {
          vec2 zuv = (vUv - vec2(0.5, 0.55)) / uZoom + vec2(0.5, 0.55);
          // Handheld shake on the raw side (scene 03 only).
          vec2 shake = vec2(
            sin(uTime * 13.7) * 0.6 + sin(uTime * 5.3 + 1.7) * 0.9,
            cos(uTime * 11.1) * 0.5 + sin(uTime * 3.9 + 0.4) * 0.8
          ) * 0.0045 * uRough;
          vec2 ruv = (zuv - 0.5) / (1.0 + 0.035 * uRough) + 0.5 + shake;
          vec3 raw = mix(panel(0.0, ruv), panel(2.0, ruv), uBroll);
          if (uRough > 0.001) {
            // Soft focus: a cheap 4-tap blur.
            vec2 o = vec2(0.0024, 0.0014) * uRough;
            vec3 b = (panel(0.0, ruv + o) + panel(0.0, ruv - o) + panel(0.0, ruv + vec2(o.x, -o.y)) + panel(0.0, ruv - vec2(o.x, -o.y))) * 0.25;
            raw = mix(raw, b, 0.7 * uRough);
            raw = rough(raw, uRough);
          }
          raw = grade(raw, uGrade);
          vec3 edited = mix(raw, panel(1.0, vUv), uReveal);
          col = vUv.x < uSplit ? raw : edited;
        }

        // Divider: thin accent line plus soft glow.
        float dx = abs(vUv.x - uSplit) * uAspect;
        float line = 1.0 - smoothstep(0.0012, 0.0032, dx);
        float glow = exp(-dx * 55.0) * 0.55;
        col = mix(col, uAccent, clamp(line + glow * 0.6, 0.0, 1.0) * uDivider);
        col += uAccent * glow * 0.35 * uDivider;

        // Light streak (scene 03 payoff): a sharp diagonal core with a thin halo.
        float s = vUv.x * 0.62 + vUv.y * 0.38;
        float ds = abs(s - uSweep);
        float core = 1.0 - smoothstep(0.004, 0.011, ds);
        float halo = exp(-ds * 38.0) * 0.32;
        col += vec3(1.0, 0.97, 0.92) * (core * 0.95 + halo);

        gl_FragColor = vec4(col * uBright, mask * uOpacity);
        #include <colorspace_fragment>
      }
    `,
  });
}
