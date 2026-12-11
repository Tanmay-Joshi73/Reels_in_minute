/**
 * Editor UI for scene 02, drawn into 2D canvases (used as CanvasTextures).
 * Every function is a pure drawing of progress `p`; nothing is stateful.
 * Inspired by professional NLEs, not a copy of any specific application.
 */
import { BEATS, CLIP } from "../timeline";
import { bump, clamp, easeOutBack, easeOutCubic, lerp, ramp, smooth } from "../math";

export const C = {
  bg: "#18181f",
  lane: "#20202a",
  laneHi: "#2a2a36",
  line: "rgba(255,255,255,0.08)",
  text: "#bdbdc8",
  white: "#f2f2f5",
  accent: "#e0262c",
  clip: "#34405c",
  clipEdge: "#5a6a92",
  broll: "#3a2f48",
  brollEdge: "#584872",
  caption: "#29382f",
  captionEdge: "#3f5a49",
  wave: "#7d8aa8",
};

export type Fonts = { sans: string; mono: string };

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function frame(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.clearRect(0, 0, w, h);
  rr(ctx, 2, 2, w - 4, h - 4, 22);
  ctx.fillStyle = C.bg;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 3;
  ctx.stroke();
}

export const timecode = (t: number, fps = 24) => {
  const s = Math.floor(t);
  const f = Math.min(fps - 1, Math.floor((t - s) * fps));
  return `00:00:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
};

/** Playhead time (s) on the sample timeline for progress p. */
export const playheadTime = (p: number) => ramp(p, 0.255, 0.43) * CLIP.length;

/* ───────────────────────── Timeline (2048 × 520) ───────────────────────── */

export const TIMELINE_SIZE = [2048, 520] as const;

export function drawTimeline(ctx: CanvasRenderingContext2D, p: number, f: Fonts) {
  const [W, H] = TIMELINE_SIZE;
  frame(ctx, W, H);

  const x0 = 190;
  const x1 = W - 40;
  const tx = (t: number) => x0 + (t / CLIP.length) * (x1 - x0);
  const lanes = [
    { id: "V2", name: "B-roll" },
    { id: "V1", name: "Main" },
    { id: "T1", name: "Captions" },
    { id: "A1", name: "Music" },
    { id: "A2", name: "Nat sound" },
  ];
  const top = 78;
  const laneH = 74;
  const gap = 10;
  const laneY = (i: number) => top + i * (laneH + gap);
  const lock = smooth(p, 0.43, 0.445);

  // Header
  ctx.font = `500 28px ${f.mono}`;
  ctx.fillStyle = C.text;
  ctx.textBaseline = "middle";
  ctx.fillText("SEQUENCE · FESTIVAL_REEL_01 · 1080×1920 · 24p", 34, 38);
  const ph = playheadTime(p);
  ctx.textAlign = "right";
  ctx.fillStyle = lock > 0 ? C.accent : C.white;
  ctx.fillText(lock > 0.5 ? "LOCKED  " + timecode(CLIP.length) : timecode(ph), W - 34, 38);
  ctx.textAlign = "left";

  // Ruler
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, 64);
  ctx.lineTo(x1, 64);
  ctx.stroke();
  for (let t = 0; t <= CLIP.length; t += 0.5) {
    const x = tx(t);
    ctx.fillStyle = t % 1 === 0 ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.15)";
    ctx.fillRect(x - 1, t % 1 === 0 ? 54 : 58, 2, t % 1 === 0 ? 10 : 6);
  }

  // Beat markers (audio beat), aligned with the cuts
  const beats = smooth(p, 0.325, 0.35);
  if (beats > 0) {
    const phB = playheadTime(p);
    for (let t = 0.6; t < CLIP.length; t += 0.6) {
      const isCut = CLIP.cuts.some((c) => Math.abs(c - t) < 0.31);
      // Pulse as the playhead crosses the beat.
      const pulse = p >= 0.25 ? clamp(1 - Math.abs(phB - t) / 0.22) : 0;
      const sz = 8 * (1 + 0.9 * pulse);
      ctx.globalAlpha = beats * (isCut ? 1 : 0.5);
      ctx.fillStyle = C.accent;
      const x = tx(t);
      ctx.beginPath();
      ctx.moveTo(x - sz, 64);
      ctx.lineTo(x + sz, 64);
      ctx.lineTo(x, 64 + sz * 1.3);
      ctx.fill();
      if (isCut && pulse > 0) {
        ctx.globalAlpha = beats * pulse * 0.35;
        ctx.fillRect(x - 3, 78, 6, H - 92);
      }
    }
    ctx.globalAlpha = 1;
  }

  // Lanes draw in
  lanes.forEach((lane, i) => {
    const r = smooth(p, 0.19 + i * 0.003, 0.203 + i * 0.003);
    if (r <= 0) return;
    const y = laneY(i);
    ctx.globalAlpha = r;
    ctx.fillStyle = C.lane;
    rr(ctx, x0, y, (x1 - x0) * r, laneH, 8);
    ctx.fill();
    ctx.font = `600 30px ${f.mono}`;
    ctx.fillStyle = C.white;
    ctx.fillText(lane.id, 30, y + laneH / 2 - 13);
    ctx.fillStyle = C.text;
    ctx.font = `500 21px ${f.mono}`;
    ctx.fillText(lane.name.toUpperCase(), 30, y + laneH / 2 + 17);
    ctx.globalAlpha = 1;
  });

  // ── Video clips: one block lands on V1, splits at markers, re-sequences ──
  const land = easeOutCubic(ramp(p, 0.203, 0.214));
  const markers = ramp(p, 0.214, 0.228);
  // Segments slide apart and re-sequence with an overshoot.
  const apart = easeOutBack(ramp(p, 0.226, 0.238), 2.2);
  const lift = easeOutBack(ramp(p, 0.238, 0.255), 1.6);
  const graded = smooth(p, 0.385, 0.42);
  const edges = [0, ...CLIP.cuts, CLIP.length];
  const segs = edges.slice(0, -1).map((s, i) => ({ s, e: edges[i + 1], i, isB: i === 1 || i === 3 }));
  const active = segs.find((sg) => ph >= sg.s && ph < sg.e);
  const showPlayhead = p >= 0.25;

  if (land > 0) {
    segs.forEach((sg) => {
      const centre = (sg.i - 2) * 22 * apart * (1 - clamp(lift));
      const yV1 = laneY(1) + 6;
      const yV2 = laneY(0) + 6;
      const y = sg.isB ? lerp(yV1, yV2, lift) : yV1 + (1 - clamp(lift)) * 0;
      const dropY = (1 - land) * -60;
      const gapPx = markers >= 1 ? 4 : 0;
      const x = tx(sg.s) + gapPx + centre;
      const w = tx(sg.e) - tx(sg.s) - gapPx * 2;
      const isActive = showPlayhead && active?.i === sg.i && lock < 1;
      ctx.globalAlpha = land;
      ctx.fillStyle = sg.isB && lift > 0.5 ? C.broll : C.clip;
      rr(ctx, x, y + dropY, w, laneH - 12, 7);
      ctx.fill();
      // Grade tint
      if (graded > 0) {
        ctx.fillStyle = `rgba(255,140,60,${0.16 * graded})`;
        ctx.fill();
      }
      ctx.lineWidth = isActive ? 4 : 2;
      ctx.strokeStyle = isActive ? C.accent : sg.isB && lift > 0.5 ? C.brollEdge : C.clipEdge;
      ctx.stroke();
      // Thumbnail strip hint
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      for (let k = x + 10; k < x + w - 20; k += 44) ctx.fillRect(k, y + dropY + 8, 32, laneH - 28);
      // Label
      ctx.font = `600 25px ${f.mono}`;
      ctx.fillStyle = C.white;
      const label = sg.isB && lift > 0.5 ? `BROLL_0${sg.i === 1 ? 1 : 2}` : `CROWD_A_0${sg.i + 1}`;
      if (w > 150) ctx.fillText(label, x + 14, y + dropY + 22);
      if (graded > 0.3 && w > 160) {
        ctx.globalAlpha = land * graded;
        ctx.fillStyle = C.accent;
        ctx.fillText("● GRADE", x + 14, y + dropY + laneH - 30);
      }
      // Punch-in badge
      const punch = smooth(p, 0.3, 0.31);
      if (sg.i === 2 && punch > 0) {
        ctx.globalAlpha = punch;
        ctx.fillStyle = C.white;
        ctx.textAlign = "right";
        ctx.fillText("ZOOM 122%", x + w - 14, y + dropY + 22);
        ctx.textAlign = "left";
      }
      ctx.globalAlpha = 1;
    });

    // Razor cuts: a blade sweeps to each cut point; each cut flashes white.
    if (markers > 0 && apart < 1) {
      const yTop = laneY(1) - 10;
      CLIP.cuts.forEach((c, i) => {
        const m = ramp(markers, i * 0.2, i * 0.2 + 0.25);
        if (m <= 0) return;
        const x = tx(c);
        const flash = bump(markers, i * 0.2 + 0.18, i * 0.2 + 0.42);
        ctx.globalAlpha = (1 - clamp(apart)) * clamp(m * 2);
        ctx.fillStyle = C.accent;
        ctx.fillRect(x - 2, yTop, 4, laneH + 20);
        if (flash > 0) {
          const grd = ctx.createRadialGradient(x, yTop + laneH / 2 + 10, 0, x, yTop + laneH / 2 + 10, 70);
          grd.addColorStop(0, `rgba(255,255,255,${0.9 * flash})`);
          grd.addColorStop(1, "rgba(255,255,255,0)");
          ctx.globalAlpha = 1;
          ctx.fillStyle = grd;
          ctx.fillRect(x - 70, yTop - 30, 140, laneH + 80);
        }
        ctx.globalAlpha = 1;
      });
      // The blade itself, travelling between cuts.
      const k = Math.min(CLIP.cuts.length - 1, Math.floor(markers / 0.2));
      const local = clamp((markers - k * 0.2) / 0.2);
      const from = k === 0 ? tx(0) : tx(CLIP.cuts[k - 1]);
      const bx = lerp(from, tx(CLIP.cuts[k]), easeOutCubic(clamp(local * 1.6)));
      ctx.globalAlpha = (1 - smooth(markers, 0.85, 1)) * (1 - clamp(apart));
      ctx.fillStyle = C.white;
      ctx.beginPath();
      ctx.moveTo(bx - 14, yTop - 26);
      ctx.lineTo(bx + 14, yTop - 26);
      ctx.lineTo(bx, yTop - 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(bx - 1.5, yTop - 4, 3, laneH + 24);
      ctx.globalAlpha = 1;
    }
  }

  // ── Transition glyphs ──
  const kinds = ["DISSOLVE", "PUSH", "ZOOM", "DISSOLVE"];
  CLIP.cuts.forEach((c, i) => {
    const t0 = BEATS.transitions[0] + 0.004 + i * 0.012;
    const pop = easeOutBack(ramp(p, t0, t0 + 0.008));
    if (pop <= 0) return;
    const x = tx(c);
    const y = laneY(1) - 6;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pop, pop);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = bump(p, t0, t0 + 0.02) > 0.2 ? C.accent : "#e8e8ee";
    rr(ctx, -11, -11, 22, 22, 4);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = clamp(pop);
    ctx.font = `600 22px ${f.mono}`;
    ctx.fillStyle = C.text;
    ctx.textAlign = "center";
    ctx.fillText(kinds[i], x, laneY(0) - 10 + (i % 2) * 0);
    ctx.textAlign = "left";
    ctx.globalAlpha = 1;
  });

  // ── Captions track ──
  CLIP.captions.forEach((cap, i) => {
    const g = smooth(p, 0.335 + i * 0.016, 0.347 + i * 0.016);
    if (g <= 0) return;
    const y = laneY(2) + 6;
    const x = tx(cap.start);
    const w = (tx(cap.end) - x) * g;
    ctx.fillStyle = C.caption;
    rr(ctx, x, y, w, laneH - 12, 7);
    ctx.fill();
    ctx.strokeStyle = C.captionEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, laneH - 12);
    ctx.clip();
    ctx.font = `700 27px ${f.sans}`;
    ctx.fillStyle = C.white;
    ctx.fillText(cap.words.join(" "), x + 12, y + (laneH - 12) / 2);
    ctx.restore();
  });

  // ── Audio waveforms ──
  const drawWave = (lane: number, amp: number, seed: number, a: number, b: number) => {
    const r = smooth(p, a, b);
    if (r <= 0) return;
    const y = laneY(lane) + laneH / 2;
    const end = x0 + (x1 - x0) * r;
    ctx.fillStyle = C.wave;
    for (let x = x0 + 4; x < end; x += 6) {
      const t = (x - x0) / (x1 - x0);
      const beat = Math.pow(Math.abs(Math.sin(t * Math.PI * 13.33)), 6);
      const n = Math.abs(Math.sin(x * 0.11 + seed) * Math.cos(x * 0.037 + seed * 2));
      const hgt = (0.18 + 0.55 * n * amp + 0.35 * beat * amp) * (laneH - 16);
      ctx.fillRect(x, y - hgt / 2, 3, hgt);
    }
  };
  drawWave(3, 1, 1.3, 0.3, 0.33);
  drawWave(4, 0.45, 4.1, 0.31, 0.345);

  // ── Lock-in flash around the sequence ──
  const lockFlash = bump(p, 0.43, 0.452);
  if (lockFlash > 0) {
    ctx.globalAlpha = lockFlash;
    rr(ctx, 3, 3, W - 6, H - 6, 22);
    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // ── Playhead ──
  if (showPlayhead) {
    const a = smooth(p, 0.25, 0.258);
    const x = tx(ph);
    ctx.globalAlpha = a;
    ctx.fillStyle = C.accent;
    ctx.fillRect(x - 1.5, 56, 3, H - 70);
    ctx.beginPath();
    ctx.moveTo(x - 12, 50);
    ctx.lineTo(x + 12, 50);
    ctx.lineTo(x + 12, 60);
    ctx.lineTo(x, 70);
    ctx.lineTo(x - 12, 60);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/* ───────────────────────── Colour panel (900 × 1000) ───────────────────────── */

export const SIDE_SIZE = [900, 1000] as const;

export function drawGrade(ctx: CanvasRenderingContext2D, p: number, f: Fonts) {
  const [W, H] = SIDE_SIZE;
  frame(ctx, W, H);
  const g = smooth(p, BEATS.grade[0], BEATS.grade[1] - 0.01);
  const on = smooth(p, BEATS.grade[0] - 0.01, BEATS.grade[0] + 0.005);

  ctx.textBaseline = "middle";
  ctx.font = `600 32px ${f.mono}`;
  ctx.fillStyle = on > 0.5 ? C.accent : C.text;
  ctx.fillText("COLOUR", 44, 56);
  ctx.font = `500 24px ${f.mono}`;
  ctx.textAlign = "right";
  ctx.fillStyle = C.text;
  ctx.fillText(g > 0.02 ? "NODE 01 · WARM FILM" : "NODE 01 · BYPASS", W - 44, 56);
  ctx.textAlign = "left";
  ctx.fillStyle = C.line;
  ctx.fillRect(44, 92, W - 88, 2);

  // Wheels
  const wheels = [
    { name: "LIFT", dx: -0.1, dy: 0.15 },
    { name: "GAMMA", dx: 0.22, dy: -0.12 },
    { name: "GAIN", dx: 0.34, dy: -0.26 },
  ];
  wheels.forEach((w, i) => {
    const cx = 160 + i * 290;
    const cy = 250;
    const r = 105;
    const grad = ctx.createConicGradient(0, cx, cy);
    ["#ff5a5a", "#ffd25a", "#6aff8a", "#5ad8ff", "#7a6aff", "#ff5ad2", "#ff5a5a"].forEach((c, k) =>
      grad.addColorStop(k / 6, c),
    );
    ctx.globalAlpha = 0.22 + 0.25 * on;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 16, 0, Math.PI * 2);
    ctx.fillStyle = C.bg;
    ctx.fill();
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - r + 16, cy);
    ctx.lineTo(cx + r - 16, cy);
    ctx.moveTo(cx, cy - r + 16);
    ctx.lineTo(cx, cy + r - 16);
    ctx.stroke();
    // Puck
    const px = cx + w.dx * g * (r - 16);
    const py = cy + w.dy * g * (r - 16);
    ctx.beginPath();
    ctx.arc(px, py, 12, 0, Math.PI * 2);
    ctx.fillStyle = g > 0.02 ? C.accent : C.white;
    ctx.fill();
    ctx.font = `600 27px ${f.mono}`;
    ctx.fillStyle = C.text;
    ctx.textAlign = "center";
    ctx.fillText(w.name, cx, cy + r + 36);
    // A cursor drags the gamma puck while the preview warms up.
    if (i === 1 && g > 0.01 && g < 0.995) {
      ctx.save();
      ctx.translate(px + 6, py + 6);
      ctx.fillStyle = C.white;
      ctx.strokeStyle = "rgba(0,0,0,0.8)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 40);
      ctx.lineTo(10, 30);
      ctx.lineTo(18, 46);
      ctx.lineTo(25, 43);
      ctx.lineTo(17, 27);
      ctx.lineTo(30, 27);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }
    ctx.textAlign = "left";
  });

  // Curve
  const bx = 44;
  const by = 450;
  const bw = W - 88;
  const bh = 300;
  ctx.fillStyle = C.lane;
  rr(ctx, bx, by, bw, bh, 12);
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1.5;
  for (let k = 1; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(bx + (bw * k) / 4, by);
    ctx.lineTo(bx + (bw * k) / 4, by + bh);
    ctx.moveTo(bx, by + (bh * k) / 4);
    ctx.lineTo(bx + bw, by + (bh * k) / 4);
    ctx.stroke();
  }
  ctx.beginPath();
  for (let k = 0; k <= 60; k++) {
    const x = k / 60;
    const s = x + g * 0.09 * Math.sin((x - 0.5) * Math.PI * 2) * -1;
    const y = clamp(s);
    const X = bx + x * bw;
    const Y = by + bh - y * bh;
    if (k === 0) ctx.moveTo(X, Y);
    else ctx.lineTo(X, Y);
  }
  ctx.strokeStyle = g > 0.02 ? C.accent : C.white;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.font = `600 25px ${f.mono}`;
  ctx.fillStyle = C.text;
  ctx.fillText("CURVES · MASTER", bx + 18, by + 30);
  // Before / after toggle
  ctx.textAlign = "right";
  ctx.fillStyle = g > 0.5 ? C.accent : C.text;
  ctx.fillText(g > 0.5 ? "AFTER" : "BEFORE", bx + bw - 18, by + 30);
  ctx.textAlign = "left";

  // Sliders
  const sliders = [
    { name: "CONTRAST", from: 1.0, to: 1.12 },
    { name: "SATURATION", from: 1.0, to: 1.42 },
    { name: "TEMPERATURE", from: 0, to: 6 },
  ];
  sliders.forEach((s, i) => {
    const y = 810 + i * 60;
    const v = lerp(s.from, s.to, g);
    ctx.font = `600 25px ${f.mono}`;
    ctx.fillStyle = C.text;
    ctx.fillText(s.name, 44, y);
    ctx.textAlign = "right";
    ctx.fillStyle = g > 0.02 ? C.white : C.text;
    ctx.fillText(s.name === "TEMPERATURE" ? `+${v.toFixed(1)}` : v.toFixed(2), W - 44, y);
    ctx.textAlign = "left";
    const sx = 330;
    const sw = W - 44 - 120 - sx;
    ctx.fillStyle = C.lane;
    ctx.fillRect(sx, y - 3, sw, 6);
    const k = s.name === "TEMPERATURE" ? v / 12 + 0.5 : (v - 0.6) / 1.2;
    ctx.fillStyle = g > 0.02 ? C.accent : C.white;
    ctx.beginPath();
    ctx.arc(sx + sw * clamp(k), y, 10, 0, Math.PI * 2);
    ctx.fill();
  });
}

/* ───────────────────────── Effects panel (900 × 1000) ───────────────────────── */

const ROWS: { at: number; until: number; name: string; detail: string }[] = [
  { at: 0.214, until: 0.24, name: "Cut", detail: "4 edits on V1" },
  { at: 0.24, until: 0.27, name: "B-roll", detail: "2 cutaways on V2" },
  { at: 0.274, until: 0.29, name: "Dissolve", detail: "8 frames" },
  { at: 0.286, until: 0.3, name: "Push", detail: "6 frames" },
  { at: 0.298, until: 0.315, name: "Punch-in", detail: "122% · centre" },
  { at: 0.315, until: 0.35, name: "Music", detail: "cuts on the beat" },
  { at: 0.335, until: 0.39, name: "Captions", detail: "3 lines · word timing" },
  { at: 0.38, until: 0.425, name: "Grade", detail: "contrast · warmth" },
];

export function drawEffects(ctx: CanvasRenderingContext2D, p: number, f: Fonts) {
  const [W, H] = SIDE_SIZE;
  frame(ctx, W, H);
  ctx.textBaseline = "middle";
  ctx.font = `600 32px ${f.mono}`;
  ctx.fillStyle = C.text;
  ctx.fillText("EFFECTS", 44, 56);
  ctx.font = `500 24px ${f.mono}`;
  ctx.textAlign = "right";
  ctx.fillText(`${ROWS.filter((r) => p >= r.at).length} APPLIED`, W - 44, 56);
  ctx.textAlign = "left";
  ctx.fillStyle = C.line;
  ctx.fillRect(44, 92, W - 88, 2);

  ROWS.forEach((r, i) => {
    const a = smooth(p, r.at, r.at + 0.006);
    if (a <= 0) return;
    const y = 130 + i * 74;
    const activeRow = p >= r.at && p < r.until;
    ctx.globalAlpha = a;
    ctx.fillStyle = activeRow ? C.laneHi : C.lane;
    rr(ctx, 44, y + (1 - a) * 14, W - 88, 60, 10);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(76, y + 30 + (1 - a) * 14, 7, 0, Math.PI * 2);
    ctx.fillStyle = activeRow ? C.accent : "rgba(255,255,255,0.35)";
    ctx.fill();
    ctx.font = `600 33px ${f.sans}`;
    ctx.fillStyle = C.white;
    ctx.fillText(r.name, 100, y + 30 + (1 - a) * 14);
    ctx.font = `500 23px ${f.mono}`;
    ctx.fillStyle = C.text;
    ctx.textAlign = "right";
    ctx.fillText(r.detail.toUpperCase(), W - 66, y + 30 + (1 - a) * 14);
    ctx.textAlign = "left";
    ctx.globalAlpha = 1;
  });

  // Export row
  const ex = smooth(p, 0.425, 0.432);
  if (ex > 0) {
    const y = 130 + ROWS.length * 74 + 12;
    const prog = ramp(p, 0.428, 0.445);
    ctx.globalAlpha = ex;
    ctx.fillStyle = C.lane;
    rr(ctx, 44, y, W - 88, 76, 10);
    ctx.fill();
    ctx.font = `600 32px ${f.sans}`;
    ctx.fillStyle = prog >= 1 ? C.accent : C.white;
    ctx.fillText(prog >= 1 ? "Render complete" : "Rendering", 66, y + 26);
    ctx.font = `500 23px ${f.mono}`;
    ctx.fillStyle = C.text;
    ctx.textAlign = "right";
    ctx.fillText("1080 × 1920 · H.264", W - 66, y + 26);
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.fillRect(66, y + 54, W - 132, 6);
    ctx.fillStyle = C.accent;
    ctx.fillRect(66, y + 54, (W - 132) * prog, 6);
    ctx.globalAlpha = 1;
  }
}

/* ───────────────────────── Preview captions (1024 × 360) ───────────────────────── */

export const CAPTION_SIZE = [1024, 360] as const;
const ALL_WORDS = CLIP.captions.flatMap((c, line) => c.words.map((w) => ({ w, line })));

export function drawCaptions(ctx: CanvasRenderingContext2D, p: number, f: Fonts) {
  const [W, H] = CAPTION_SIZE;
  ctx.clearRect(0, 0, W, H);
  const k = ramp(p, 0.337, 0.405) * ALL_WORDS.length;
  if (k <= 0) return;
  const idx = Math.min(ALL_WORDS.length - 1, Math.floor(k));
  const line = ALL_WORDS[idx].line;
  const words = ALL_WORDS.map((x, i) => ({ ...x, i })).filter((x) => x.line === line && x.i <= idx);

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const size = words.reduce((n, w) => n + w.w.length, 0) > 16 ? 70 : 84;
  ctx.font = `700 ${size}px ${f.sans}`;
  ctx.lineJoin = "round";
  // Wrap into at most two rows
  const rows: (typeof words)[] = [[]];
  let rowW = 0;
  const space = ctx.measureText(" ").width;
  words.forEach((w) => {
    const ww = ctx.measureText(w.w).width;
    if (rowW + ww > W - 120 && rows[rows.length - 1].length) {
      rows.push([]);
      rowW = 0;
    }
    rows[rows.length - 1].push(w);
    rowW += ww + space;
  });
  rows.forEach((row, ri) => {
    const total = row.reduce((n, w) => n + ctx.measureText(w.w).width, 0) + space * (row.length - 1);
    let x = (W - total) / 2;
    const y = H / 2 + (ri - (rows.length - 1) / 2) * (size * 1.08);
    row.forEach((w) => {
      const isActive = w.i === idx;
      const pop = isActive ? easeOutBack(clamp((k - idx) * 3)) : 1;
      const ww = ctx.measureText(w.w).width;
      ctx.save();
      ctx.translate(x + ww / 2, y);
      ctx.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop);
      ctx.lineWidth = 12;
      ctx.strokeStyle = "rgba(7,7,10,0.9)";
      ctx.strokeText(w.w, -ww / 2, 0);
      ctx.fillStyle = isActive ? C.accent : C.white;
      ctx.fillText(w.w, -ww / 2, 0);
      ctx.restore();
      x += ww + space;
    });
  });
}
