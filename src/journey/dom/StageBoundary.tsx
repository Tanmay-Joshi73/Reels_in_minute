"use client";

import { Component, type ReactNode } from "react";

/**
 * Catches a crash in a WebGL layer. With onError the journey hands over to the static story;
 * without it the layer just disappears (an optional effect such as the black hole).
 */
export class StageBoundary extends Component<{ onError?: (error: unknown) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
    this.props.onError?.(error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
