"use client";

import { useSyncExternalStore } from "react";
import { journey } from "@/src/journey/store";
import { subscribeScrollVelocity } from "./SmoothScroll";

export function useScrollVelocity() {
  return useSyncExternalStore(subscribeScrollVelocity, () => journey.velocity, () => 0);
}
