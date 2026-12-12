"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { rippleProof } from "@/src/content/siteContent";
import { ramp, smooth, windowed } from "../math";
import { subscribe } from "../store";
import { ProofWall, type ProofWallProps } from "./ProofWall";
import "./Scene08Ripple.css";

export function Scene08Ripple(props: ProofWallProps) {
  const root = useRef<HTMLElement>(null);
  const stats = useRef<HTMLDivElement>(null);
  const statCounts = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => subscribe((p) => {
    const frame = root.current;
    const proof = stats.current;
    if (!frame || !proof) return;
    const vis = windowed(p, 0.749, 0.879, 0.022, 0.012);
    frame.style.visibility = vis > 0 ? "visible" : "hidden";
    frame.style.opacity = String(vis);
    const statsIn = smooth(p, 0.833, 0.846);
    const statsOut = smooth(p, 0.864, 0.877);
    proof.style.visibility = statsIn > 0 && statsOut < 1 ? "visible" : "hidden";
    frame.style.setProperty("--ripple-stats", String(statsIn * (1 - statsOut)));
    frame.style.setProperty("--ripple-rise", String((1 - statsIn) * 32 - statsOut * 100));
    if (statsIn === 0) return;
    rippleProof.stats.forEach(({ value }, index) => {
      const count = statCounts.current[index];
      if (!count) return;
      const progress = ramp(p, 0.836, 0.858);
      const [amount, suffix] = value.replaceAll(",", "").match(/^[\d.]+|[^\d.]+$/g) ?? ["0", ""];
      count.textContent = `${Math.round(Number(amount) * progress).toLocaleString("en-IN")}${suffix}`;
    });
  }), []);

  return (
    <section ref={root} aria-labelledby="ripple-title" className="rim-ripple">
      <ProofWall {...props} />
      <div ref={stats} className="rim-ripple-proof">
        <p className="eyebrow text-tally-text">08 · The ripple</p>
        <h2 id="ripple-title" data-scroll-velocity data-scroll-reveal="0.842" className="display">Shared while it still matters.</h2>
        <p>{rippleProof.note}</p>
        <dl>
          {rippleProof.stats.map((item, index) => (
            <div key={item.label}>
              <dt>{item.label}</dt>
              <dd ref={(element) => { statCounts.current[index] = element; }} className="display">{item.value}</dd>
            </div>
          ))}
        </dl>
        {rippleProof.measuredOn && <p className="rim-ripple-date">Measured <time dateTime={rippleProof.measuredOn}>{rippleProof.measuredOn}</time></p>}
      </div>
    </section>
  );
}

export function RippleLogoMarquee() {
  return (
    <section aria-label="Trusted by" className="rim-ripple-logos">
      <p className="eyebrow">{rippleProof.partnerLabel}</p>
      <div className="rim-ripple-logoMask">
        <div className="animate-marquee rim-ripple-logoTrack">
          {[false, true].map((duplicate) => (
            <ul key={String(duplicate)} aria-hidden={duplicate || undefined}>
              {rippleProof.partners.map((partner) => (
                <li key={partner.name}>
                  <Image src={partner.logo} alt={duplicate ? "" : partner.name} width={partner.w} height={partner.h} />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}
