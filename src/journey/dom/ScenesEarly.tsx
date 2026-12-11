"use client";

import { useRef } from "react";
import { Arrival } from "./Arrival";
import { EditorTunnel } from "./EditorTunnel";
import { MomentEditor } from "./MomentEditor";

export function ScenesEarly() {
  const monitor = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  return (
    <>
      <MomentEditor monitorRef={monitor} videoRef={video} />
      <Arrival monitorRef={monitor} />
      <EditorTunnel videoRef={video} />
    </>
  );
}
