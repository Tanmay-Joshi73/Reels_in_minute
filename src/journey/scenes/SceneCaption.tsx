"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { subscribe } from "../store";

export function SceneCaption({ id, className, visibility, children }: {
  id: string;
  className: string;
  visibility: (progress: number) => number;
  children: ReactNode;
}) {
  const caption = useRef<HTMLDivElement>(null);

  useEffect(() => subscribe((p) => {
    const element = caption.current;
    if (!element) return;
    const opacity = visibility(p);
    element.style.opacity = String(opacity);
    element.style.visibility = opacity < 0.002 ? "hidden" : "visible";
    element.style.setProperty("--shift", `${(1 - opacity) * 18}px`);
  }), [visibility]);

  return (
    <div
      id={id}
      ref={caption}
      className={`copy-side absolute ${className}`}
      style={{ opacity: 0, visibility: "hidden", transform: "translateY(var(--shift, 0px))" }}
    >
      {children}
    </div>
  );
}
