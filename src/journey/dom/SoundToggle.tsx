"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { SOUND } from "../soundConfig";
import { upgradeOn } from "../upgrades";
import type { SoundBed } from "./soundBed";

/**
 * Sound is off by default and only starts on a click. When on, a procedural bed follows the story
 * (soundBed.ts); a slider sets the master volume. One audio graph is built and reused, it fades on
 * toggle and ducks while the tab is hidden.
 */
export function SoundToggle() {
  const [on, setOn] = useState(false);
  const [volume, setVolume] = useState<number>(SOUND.volume);
  const bed = useRef<SoundBed | null>(null);

  useEffect(() => {
    const onVis = () => bed.current?.setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      bed.current?.dispose();
      bed.current = null;
    };
  }, []);

  const toggle = async () => {
    if (on) {
      bed.current?.stop();
      setOn(false);
      return;
    }
    if (!upgradeOn("sound")) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!bed.current) {
      const { SoundBed } = await import("./soundBed");
      bed.current = new SoundBed(new AudioCtx());
      bed.current.setVolume(volume);
    }
    bed.current.start();
    setOn(true);
  };

  return (
    <div className="hidden items-center gap-2 sm:flex">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={on}
        aria-label={on ? "Turn sound off" : "Turn sound on"}
        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 font-mono text-[0.68rem] tracking-wider text-bone/75 uppercase transition-colors hover:border-white/30 hover:text-bone"
      >
        {on ? <Volume2 className="size-3.5 text-tally-text" /> : <VolumeX className="size-3.5 text-mute" />}
        <span>{on ? "Sound on" : "Sound off"}</span>
      </button>
      {on ? (
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          aria-label="Sound volume"
          onChange={(e) => {
            const v = Number(e.target.value);
            setVolume(v);
            bed.current?.setVolume(v);
          }}
          className="hidden w-16 accent-tally lg:block"
        />
      ) : null}
    </div>
  );
}
