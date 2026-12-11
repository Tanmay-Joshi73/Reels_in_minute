"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUpRight, CalendarDays, Check, Clapperboard, MapPin, Radio, Send } from "lucide-react";
import { lerp, smooth } from "../math";
import { subscribe } from "../store";
import "./Scene01Call.css";

const VENUE_IMAGE = "/images/team-stage-akurdi.jpg";

const PROOF = [
  { value: "10–15 min", label: "Moment to reel" },
  { value: "340+", label: "Reels made" },
  { value: "19M+", label: "Organic views" },
  { value: "6,000+", label: "Followers" },
];

const STEPS = [
  { label: "Request", Icon: Send },
  { label: "Crew booked", Icon: Check },
  { label: "On site", Icon: Radio },
];

export function Scene01Call() {
  const sceneRef = useRef<HTMLElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scene = sceneRef.current;
    const photo = photoRef.current;
    const portal = portalRef.current;
    if (!scene || !photo || !portal) return;

    let progress = 0;
    let bounds = photo.getBoundingClientRect();
    let width = window.innerWidth;
    let height = window.innerHeight;

    const render = (p: number) => {
      if (p > 0.112 && progress > 0.112) return;
      progress = p;

      // The request is ready at rest. Scroll sends it, books a crew, then opens the venue.
      const sent = smooth(p, 0.005, 0.026);
      const booked = smooth(p, 0.032, 0.062);
      const open = smooth(p, 0.071, 0.097);
      const sceneOpacity = 1 - smooth(p, 0.082, 0.101);
      const portalOpacity = smooth(p, 0.071, 0.079) * (1 - smooth(p, 0.097, 0.112));

      scene.style.setProperty("--sent", String(sent));
      scene.style.setProperty("--booked", String(booked));
      scene.style.setProperty("--tracker", String(lerp(sent * 12, 33, booked) + open * 34));
      scene.style.opacity = String(sceneOpacity);
      scene.style.visibility = sceneOpacity > 0 ? "visible" : "hidden";
      portal.style.visibility = portalOpacity > 0 ? "visible" : "hidden";
      if (portalOpacity <= 0) return;

      const remaining = 1 - open;
      portal.style.opacity = String(portalOpacity);
      portal.style.inset = `${bounds.top * remaining}px ${(width - bounds.right) * remaining}px ${(height - bounds.bottom) * remaining}px ${bounds.left * remaining}px`;
      portal.style.borderRadius = `${16 * remaining}px`;
      portal.style.setProperty("--venue-zoom", String(1 + 0.05 * open));
    };

    const measure = () => {
      bounds = photo.getBoundingClientRect();
      width = window.innerWidth;
      height = window.innerHeight;
      render(progress);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(scene);
    observer.observe(photo);
    window.addEventListener("resize", measure);
    const unsubscribe = subscribe(render);
    return () => {
      unsubscribe();
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <>
      <section ref={sceneRef} aria-label="Scene 01: The Call" className="rim-call-scene">
        <div className="rim-call-layout">
          <div>
            <p className="eyebrow flex items-center gap-3 text-bone/80">
              <span aria-hidden className="size-2 rounded-full bg-tally" />
              Pune’s instant event reels
            </p>
            <h1 className="display text-bone rim-call-title">
              Your reel is live{" "}
              <span>before you leave.</span>
            </h1>
            <p className="rim-call-description">
              We shoot and edit on site. Get your finished reels in 10 to 15 minutes, while the event is still running.
            </p>
            <dl className="rim-call-proof">
              {PROOF.map(({ value, label }) => (
                <div key={label}>
                  <dt className="display text-bone">{value}</dt>
                  <dd>{label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rim-call-device" aria-label="ReelsInMinute app preview">
            <div className="rim-call-screen">
              <div className="rim-call-systemBar" aria-hidden="true">
                <span>4:12</span><span className="rim-call-camera" /><span>▴ ▰</span>
              </div>
              <div className="rim-call-appHeader">
                <span className="rim-call-appIcon"><Clapperboard aria-hidden="true" /></span>
                <div>
                  <p>ReelsInMinute</p>
                  <span>Event booking</span>
                </div>
              </div>

              <div ref={photoRef} className="rim-call-venueCard">
                <Image src={VENUE_IMAGE} alt="" fill sizes="(max-width: 767px) 55vw, 360px" loading="eager" />
                <div className="rim-call-venueName">
                  <p><MapPin aria-hidden="true" /> Pune</p>
                  <p>Auto Cluster Expo</p>
                </div>
                <ArrowUpRight aria-hidden="true" className="rim-call-venueArrow" />
              </div>

              <div className="rim-call-requestDetails">
                <p><CalendarDays aria-hidden="true" /> Saturday · 10 AM–7 PM</p>
                <p><Clapperboard aria-hidden="true" /> 6 reels · camera crew + drone</p>
              </div>

              <div className="rim-call-status" aria-hidden="true">
                <span className="rim-call-draft"><Send /> Shoot request</span>
                <span className="rim-call-sent"><Check /> Request sent</span>
                <span className="rim-call-booked"><Check /> Crew confirmed</span>
              </div>

              <ol className="rim-call-tracker" aria-label="Booking progress">
                {STEPS.map(({ label, Icon }) => (
                  <li key={label}><Icon aria-hidden="true" />{label}</li>
                ))}
              </ol>
              <span aria-hidden="true" className="rim-call-homeIndicator" />
            </div>
          </div>
        </div>

        <div className="rim-call-cue">
          <ArrowDown aria-hidden="true" size={15} />
          <span>Scroll to follow the shoot</span>
        </div>
      </section>

      <div ref={portalRef} aria-hidden="true" className="rim-call-portal">
        <Image src={VENUE_IMAGE} alt="" fill sizes="100vw" loading="eager" />
      </div>
    </>
  );
}
