/**
 * Procedural sound bed: crowd wash, 120 BPM thump, a drone that deepens through the story, a riser
 * and bit ticks during the black-hole fall, a whoosh at the pass-through and a chime at Book.
 * Every voice is synthesised (no downloads). The graph is built once and reused across toggles;
 * all level changes are ramps, so there are no clicks. Mix and levels: soundConfig.ts.
 */
import { BINARY_HOLE, BINARY_TRANSITION_ENABLED } from "../backups/binary-transition/timeline";
import { clamp, lerp, ramp, smooth } from "../math";
import { journey } from "../store";
import { HOLE_STAGES } from "../backups/binary-transition/binaryHoleConfig";
import { SOUND, SOUND_MIX } from "../soundConfig";

const TICK_MS = 50;

function mixAt(p: number) {
  let i = 0;
  while (i < SOUND_MIX.length - 2 && p >= SOUND_MIX[i + 1].at) i++;
  const a = SOUND_MIX[i];
  const b = SOUND_MIX[i + 1];
  const k = clamp((p - a.at) / Math.max(1e-6, b.at - a.at), 0, 1);
  return { crowd: lerp(a.crowd, b.crowd, k), beat: lerp(a.beat, b.beat, k), drone: lerp(a.drone, b.drone, k) };
}

export class SoundBed {
  private ctx: AudioContext;
  private master: GainNode;
  private crowd: GainNode;
  private beatBus: GainNode;
  private drone: GainNode;
  private droneFilter: BiquadFilterNode;
  private riser: GainNode;
  private riserFilter: BiquadFilterNode;
  private fx: GainNode;
  private noise: AudioBuffer;
  private timer = 0;
  private nextBeat = 0;
  private nextTick = 0;
  private lastHoleT = 0;
  private lastP = -1;
  private lastWhoosh = -10;
  private volume: number = SOUND.volume;
  private on = false;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    const out = ctx.createDynamicsCompressor();
    out.threshold.value = -18;
    out.connect(ctx.destination);
    this.master = this.gain(0, out);
    this.fx = this.gain(1, this.master);

    // Pink-ish noise, 2 s, shared by the crowd, the riser and the whoosh.
    const n = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.95 * b2 + w * 0.048;
      d[i] = (b0 + b1 + b2) * 0.25;
    }

    this.crowd = this.gain(0, this.master);
    const crowdLp = this.filter("lowpass", 380, this.crowd);
    this.loop(crowdLp);

    this.beatBus = this.gain(0, this.master);

    this.drone = this.gain(0, this.master);
    this.droneFilter = this.filter("lowpass", SOUND.drone.filterFrom, this.drone);
    for (const [type, hz, level] of [["sawtooth", SOUND.drone.hz, 0.18], ["sawtooth", SOUND.drone.hz * 1.006, 0.18], ["sine", SOUND.drone.hz / 2, 0.5]] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = hz;
      o.connect(this.gain(level, this.droneFilter));
      o.start();
    }

    this.riser = this.gain(0, this.master);
    this.riserFilter = this.filter("bandpass", SOUND.riser.from, this.riser);
    this.riserFilter.Q.value = 6;
    this.loop(this.riserFilter);
  }

  private gain(value: number, to: AudioNode) {
    const g = this.ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  }

  private filter(type: BiquadFilterType, hz: number, to: AudioNode) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.connect(to);
    return f;
  }

  private loop(to: AudioNode) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    s.connect(to);
    s.start();
  }

  private level() {
    return this.volume * SOUND.maxGain;
  }

  start() {
    if (this.on) return;
    this.on = true;
    void this.ctx.resume();
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(this.level(), t, SOUND.fadeIn / 3);
    this.nextBeat = t + 0.05;
    this.nextTick = t;
    this.lastP = journey.current;
    this.lastHoleT = ramp(journey.current, BINARY_HOLE.run[0], BINARY_HOLE.run[1]);
    this.run();
  }

  stop() {
    if (!this.on) return;
    this.on = false;
    window.clearInterval(this.timer);
    this.timer = 0;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(0, t, SOUND.fadeOut / 3);
    window.setTimeout(() => {
      if (!this.on) void this.ctx.suspend();
    }, SOUND.fadeOut * 1000 + 150);
  }

  /** Tab hidden: duck and suspend. Visible again: resume where it was. */
  setHidden(hidden: boolean) {
    if (!this.on) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    if (hidden) {
      window.clearInterval(this.timer);
      this.timer = 0;
      this.master.gain.setTargetAtTime(0, t, SOUND.duck / 3);
      window.setTimeout(() => {
        if (document.hidden) void this.ctx.suspend();
      }, SOUND.duck * 1000 + 100);
    } else {
      void this.ctx.resume().then(() => {
        const now = this.ctx.currentTime;
        this.nextBeat = now + 0.05;
        this.nextTick = now;
        this.master.gain.setTargetAtTime(this.level(), now, SOUND.fadeIn / 3);
        this.run();
      });
    }
  }

  setVolume(v: number) {
    this.volume = clamp(v, 0, 1);
    if (this.on) this.master.gain.setTargetAtTime(this.level(), this.ctx.currentTime, 0.05);
  }

  dispose() {
    window.clearInterval(this.timer);
    void this.ctx.close();
  }

  private run() {
    if (!this.timer) this.timer = window.setInterval(() => this.tick(), TICK_MS);
  }

  /** Every 50 ms: follow the story mix and schedule beats, ticks and one-shots just ahead. */
  private tick() {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const p = journey.current;
    const m = mixAt(p);
    const holeT = ramp(p, BINARY_HOLE.run[0], BINARY_HOLE.run[1]);
    const inHole = BINARY_TRANSITION_ENABLED && p >= BINARY_HOLE.zoom[0] && p <= BINARY_HOLE.fadeOut[1];
    const speed = clamp(Math.abs(journey.velocity) / 30, 0, 1);
    const travelling = performance.now() < journey.travelUntil;

    this.crowd.gain.setTargetAtTime(m.crowd, t, SOUND.follow);
    this.beatBus.gain.setTargetAtTime(m.beat, t, SOUND.follow);
    this.drone.gain.setTargetAtTime(m.drone, t, SOUND.follow);
    const depth = inHole ? holeT : ramp(p, 0, 0.3) * 0.4;
    this.droneFilter.frequency.setTargetAtTime(lerp(SOUND.drone.filterFrom, SOUND.drone.filterTo, depth), t, SOUND.follow);

    // Riser: a band of noise sweeping up through the fall, gone by the pass-through.
    const fall = inHole ? smooth(holeT, 0.02, 0.2) * (1 - smooth(holeT, HOLE_STAGES.through[0] - 0.04, HOLE_STAGES.through[0])) : 0;
    this.riser.gain.setTargetAtTime(fall * SOUND.riser.level * (0.6 + 0.4 * speed), t, 0.12);
    this.riserFilter.frequency.setTargetAtTime(lerp(SOUND.riser.from, SOUND.riser.to, holeT ** 1.5), t, 0.12);

    while (this.nextBeat < t + SOUND.lookAhead) {
      if (m.beat > 0.01) this.thump(this.nextBeat);
      this.nextBeat += SOUND.beat;
    }

    // Bit ticks while the frame decodes into binary: faster as the scroll moves faster.
    const decoding = inHole && holeT < HOLE_STAGES.decode[1] + 0.2;
    const rate = decoding ? lerp(SOUND.ticks.min, SOUND.ticks.max, speed) + 4 : 0;
    if (rate > 0.5) {
      if (this.nextTick < t) this.nextTick = t;
      while (this.nextTick < t + SOUND.lookAhead) {
        this.click(this.nextTick);
        this.nextTick += 1 / rate;
      }
    }

    // One-shots on crossing, forward only, never during nav jumps.
    if (BINARY_TRANSITION_ENABLED && !travelling && this.lastHoleT < HOLE_STAGES.through[0] && holeT >= HOLE_STAGES.through[0] && t - this.lastWhoosh > 1.5) {
      this.lastWhoosh = t;
      this.whoosh(t + 0.02);
    }
    if (!travelling && this.lastP >= 0 && this.lastP < 0.97 && p >= 0.97) this.chime(t + 0.02);
    this.lastHoleT = holeT;
    this.lastP = p;
  }

  private thump(at: number) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(72, at);
    o.frequency.exponentialRampToValueAtTime(38, at + 0.14);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.28, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    o.connect(g).connect(this.beatBus);
    o.start(at);
    o.stop(at + 0.18);
  }

  private click(at: number) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = "square";
    o.frequency.value = 2200 + Math.random() * 1600;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(SOUND.ticks.level, at + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.018);
    o.connect(g).connect(this.fx);
    o.start(at);
    o.stop(at + 0.02);
  }

  private whoosh(at: number) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(4200, at);
    f.frequency.exponentialRampToValueAtTime(160, at + 1.3);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(SOUND.whooshLevel, at + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
    s.connect(f).connect(g).connect(this.fx);
    s.start(at);
    s.stop(at + 1.45);
  }

  private chime(at: number) {
    for (const [hz, level, decay] of [[880, 1, 1.8], [1318.5, 0.5, 1.4], [1760, 0.25, 1]] as const) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = "sine";
      o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(SOUND.chimeLevel * level, at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      o.connect(g).connect(this.fx);
      o.start(at);
      o.stop(at + decay + 0.05);
    }
  }
}
