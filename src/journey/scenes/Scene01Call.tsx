"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import Image from "next/image";
import { ArrowDown, ArrowRight, Check, Send } from "lucide-react";
import { lerp, smooth } from "../math";
import { subscribe } from "../store";
import { STORY_FRAME_RADIUS, storyFrameExpansion, storyFrameScale } from "../timeline";
import { clients, type Client } from "@/src/content/siteContent";
import "./Scene01Call.css";

const VENUE_IMAGE = "/images/team-pune-metro.jpg";

const VIBES = [
  { label: "Concert", src: "/images/app/concert.webp" },
  { label: "College fest", src: "/images/app/college-fest.webp" },
  { label: "House", src: "/images/app/house.webp" },
];

function Viewfinder() {
  return (
    <div className="rim-call-viewfinder" aria-hidden="true">
      <span /><span /><span /><span />
    </div>
  );
}

/** Optical sizing: wide marks get wider and shorter, tall marks narrower, so every logo carries similar weight. */
function logoBox(w: number, h: number) {
  const ratio = w / h;
  return { "--logo-w": Math.min(2.6, Math.sqrt(ratio)), "--logo-h": Math.min(1.15, 1 / Math.sqrt(ratio)) } as CSSProperties;
}

function ClientLogo({ client }: { client: Client }) {
  if (client.wordmark) {
    return (
      <li className="rim-call-clientWordmark" style={logoBox(2.6, 1)}>
        <b>{client.wordmark[0]}</b>
        <small>{client.wordmark[1]}</small>
      </li>
    );
  }
  return (
    <li className="rim-call-clientLogo" style={logoBox(client.w, client.h)}>
      <Image src={client.logo} alt={client.name} fill sizes="160px" />
    </li>
  );
}

/** Client band along the foot of the hero: white logos on an endless marquee (listed twice, so the loop has no seam). */
function ClientBand() {
  return (
    <div className="rim-call-clients">
      <p className="rim-call-clientsLabel">
        <span>Trusted by</span>
        <strong>{clients.length} brands &amp; events</strong>
      </p>
      <div className="rim-call-marquee">
        <div className="rim-call-marqueeTrack">
          <ul aria-label="Clients we have worked with">
            {clients.map((client) => <ClientLogo key={client.name} client={client} />)}
          </ul>
          <ul aria-hidden="true">
            {clients.map((client) => <ClientLogo key={client.name} client={client} />)}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function Scene01Call() {
  const sceneRef = useRef<HTMLElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const deviceRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scene = sceneRef.current;
    const dock = dockRef.current;
    const device = deviceRef.current;
    const frame = frameRef.current;
    if (!scene || !dock || !device || !frame) return;

    let progress = 0;
    let frameSettled = false;
    let bounds = dock.getBoundingClientRect();
    let viewportWidth = window.innerWidth;
    let viewportHeight = window.innerHeight;

    const render = (p: number, resize = false) => {
      const expansion = storyFrameExpansion(p);
      const frameOpacity = smooth(p, 0.082, 0.089) * (1 - expansion);
      frame.style.opacity = String(frameOpacity);
      frame.style.visibility = frameOpacity > 0 ? "visible" : "hidden";
      scene.style.visibility = p < 0.103 ? "visible" : "hidden";
      if (p >= 0.181 && frameSettled && !resize) return;
      frameSettled = p >= 0.181;

      const booked = smooth(p, 0.008, 0.036);
      const turn = smooth(p, 0.044, 0.084);
      const open = smooth(p, 0.084, 0.131);
      const screen = smooth(p, 0.062, 0.084);
      const frameScale = storyFrameScale(viewportWidth, viewportHeight);
      // Land just inside the Arrival frame so the handoff always expands, including on portrait screens.
      const growth = Math.min(
        1.32,
        (viewportWidth * frameScale - 16) / bounds.height,
        (viewportHeight * frameScale - 16) / bounds.width,
      );
      const centerX = viewportWidth / 2;
      const centerY = viewportHeight / 2 + 8;

      scene.style.setProperty("--booked", String(booked));
      scene.style.setProperty("--scan", String(smooth(p, 0.005, 0.036)));
      scene.style.setProperty("--copy-out", String(smooth(p, 0.045, 0.069)));
      scene.style.setProperty("--screen-in", String(screen));
      scene.style.opacity = String(1 - smooth(p, 0.084, 0.103));

      const dockX = bounds.left + bounds.width / 2;
      const dockY = bounds.top + bounds.height / 2;
      const x = (centerX - dockX) * turn;
      const y = (centerY - dockY) * turn;
      const angle = Math.PI / 2 * turn;
      const rotatedWidth = bounds.width * Math.cos(angle) + bounds.height * Math.sin(angle);
      const rotatedHeight = bounds.height * Math.cos(angle) + bounds.width * Math.sin(angle);
      const roomX = Math.min(dockX + x, viewportWidth - dockX - x) - 10;
      const roomY = Math.min(dockY + y, viewportHeight - dockY - y) - 10;
      const scale = Math.min(lerp(1, growth, turn), 2 * roomX / rotatedWidth, 2 * roomY / rotatedHeight);
      device.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${angle}rad) scale(${scale})`;

      // Once the phone is level, its screen expands to frame the live journey.
      const startWidth = bounds.height * growth;
      const startHeight = bounds.width * growth;
      const margin = (1 - frameScale) * (1 - expansion) / 2;
      const insetX = viewportWidth * margin;
      const insetY = viewportHeight * margin;
      // Translate + size from the top-left (not `inset`), so the frame never registers as layout shift.
      const frameTop = lerp(centerY - startHeight / 2, insetY, open);
      const frameSide = lerp((viewportWidth - startWidth) / 2, insetX, open);
      const frameBottom = lerp(viewportHeight - centerY - startHeight / 2, insetY, open);
      frame.style.width = `${viewportWidth - 2 * frameSide}px`;
      frame.style.height = `${viewportHeight - frameTop - frameBottom}px`;
      frame.style.transform = `translate3d(${frameSide}px, ${frameTop}px, 0)`;
      frame.style.setProperty("--frame-radius", `${lerp(34, STORY_FRAME_RADIUS * (1 - expansion), open)}px`);
      frame.style.setProperty("--frame-corner", `${lerp(14, 27, open)}px`);
      frame.style.setProperty("--frame-matte", String(lerp(0.82, 0.3, open)));
      frame.style.setProperty("--arrival-photo", String(1 - smooth(p, 0.097, 0.112)));
    };

    const measure = () => {
      bounds = dock.getBoundingClientRect();
      viewportWidth = window.innerWidth;
      viewportHeight = window.innerHeight;
      render(progress, true);
    };
    const update = (p: number) => {
      progress = p;
      render(p);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(dock);
    if (dock.parentElement) observer.observe(dock.parentElement);
    window.addEventListener("resize", measure);
    measure();
    const unsubscribe = subscribe(update);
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
          <div className="rim-call-copy">
            <h1 data-scroll-velocity data-scroll-reveal="0" className="display text-bone rim-call-title">
              Your reel is live{" "}
              <span>before you leave.</span>
            </h1>
            <p className="rim-call-description">
              We shoot and edit on site. Get your finished reels in 10 to 15 minutes after the event ends.
            </p>
          </div>

          <div ref={dockRef} className="rim-call-dock">
            <div ref={deviceRef} className="rim-call-device" aria-label="ReelsInMinute app preview">
              <div className="rim-call-screen">
                <div className="rim-call-systemBar" aria-hidden="true">
                  <span>4:12</span><span className="rim-call-camera" /><span>▴ ▰</span>
                </div>
                <div className="rim-call-appHeader">
                  <span className="rim-call-avatar" aria-hidden="true">AB</span>
                </div>

                <p className="rim-call-tagline">You’re at the right place</p>

                <div className="rim-call-venueCard">
                  <Image src={VENUE_IMAGE} alt="" fill sizes="(max-width: 767px) 55vw, 360px" loading="eager" />
                  <div className="rim-call-venueName">
                    <p>Get your event reel before the party ends</p>
                    <span className="rim-call-bookNow">Book now <ArrowRight aria-hidden="true" /></span>
                  </div>
                  <Viewfinder />
                  <span className="rim-call-scan" aria-hidden="true" />
                </div>

                <div className="rim-call-vibes">
                  <div className="rim-call-vibesHead">
                    <p>Discover your vibe</p>
                    <span>View all</span>
                  </div>
                  <ul>
                    {VIBES.map((vibe) => (
                      <li key={vibe.label}>
                        <span className="rim-call-vibeImage">
                          <Image src={vibe.src} alt="" fill sizes="(max-width: 767px) 20vw, 120px" loading="eager" />
                        </span>
                        {vibe.label}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rim-call-status" aria-hidden="true">
                  <span className="rim-call-draft"><Send /> Shoot request</span>
                  <span className="rim-call-booked"><Check /> Partner Booked<i>CREW PASS</i></span>
                </div>

                <span aria-hidden="true" className="rim-call-homeIndicator" />
                <div className="rim-call-rotatingScreen" aria-hidden="true">
                  <Image src={VENUE_IMAGE} alt="" fill sizes="(max-width: 767px) 65vw, 600px" loading="eager" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <ClientBand />

        <div className="rim-call-cue">
          <ArrowDown aria-hidden="true" size={15} />
          <span>Scroll to follow the shoot</span>
        </div>
      </section>
      <div ref={frameRef} className="rim-call-storyFrame" aria-hidden="true">
        <div className="rim-call-arrivalPhoto">
          <Image src={VENUE_IMAGE} alt="" fill sizes="100vw" loading="eager" />
        </div>
        <Viewfinder />
      </div>
    </>
  );
}
