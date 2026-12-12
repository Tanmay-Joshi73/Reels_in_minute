"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

/**
 * Optional ambient crowd + subtle beat bed (off by default per script).
 * Synthesizes a gentle low-passed crowd wash + muffled 120 BPM pulse via Web Audio
 * so it requires zero external audio downloads.
 */
export function SoundToggle() {
  const [on, setOn] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      ctxRef.current?.close().catch(() => {});
    };
  }, []);

  const toggle = () => {
    if (!on) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = ctxRef.current ?? new AudioCtx();
      ctxRef.current = ctx;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});

      const master = gainRef.current ?? ctx.createGain();
      master.gain.setValueAtTime(0.001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.5);
      master.connect(ctx.destination);
      gainRef.current = master;

      // Soft pink-ish crowd ambience buffer
      const bufSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2) * 0.25;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 380;
      noise.connect(filter);
      filter.connect(master);
      noise.start();

      // Subtle muffled 120 BPM beat pulse
      timerRef.current = window.setInterval(() => {
        if (!ctxRef.current || !gainRef.current) return;
        const t = ctxRef.current.currentTime;
        const osc = ctxRef.current.createOscillator();
        const g = ctxRef.current.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(72, t);
        osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
        g.gain.setValueAtTime(0.28, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(g);
        g.connect(gainRef.current);
        osc.start(t);
        osc.stop(t + 0.17);
      }, 500);

      setOn(true);
    } else {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (ctxRef.current && gainRef.current) {
        gainRef.current.gain.setValueAtTime(0.0001, ctxRef.current.currentTime);
      }
      ctxRef.current?.suspend().catch(() => {});
      setOn(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? "Turn sound off" : "Turn sound on"}
      className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 font-mono text-[0.68rem] tracking-wider text-bone/75 uppercase transition-colors hover:border-white/30 hover:text-bone sm:inline-flex"
    >
      {on ? <Volume2 className="size-3.5 text-tally-text" /> : <VolumeX className="size-3.5 text-mute" />}
      <span>{on ? "Sound on" : "Sound off"}</span>
    </button>
  );
}

