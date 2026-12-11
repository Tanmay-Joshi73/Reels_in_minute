"use client";

import { useRef } from "react";
import { Arrival } from "./Arrival";
import { MomentEditor } from "./MomentEditor";

export function ScenesEarly() {
  const monitor = useRef<HTMLDivElement>(null);

  return (
    <>
      <MomentEditor monitorRef={monitor} />
      <Arrival monitorRef={monitor} />
    </>
  );
}
