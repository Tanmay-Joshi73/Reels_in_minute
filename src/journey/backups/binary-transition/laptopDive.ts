import { smooth } from "../../math";
import { BINARY_HOLE } from "./timeline";

/** Dolly progress over which the editor chrome (panels, timeline, laptop body) fades out. */
const DIVE_CHROME_FADE = [0.3, 0.75] as const;

export function createLaptopDive(layout: HTMLDivElement, video: HTMLVideoElement) {
  // Camera dive into the laptop's vertical preview, ahead of the binary black hole.
  // Measured without the zoom, then the layout scales about the preview's centre
  // until the preview fills 90% of the screen height.
  let base: { preview: DOMRect; layout: DOMRect } | null = null;
  const measure = () => {
    const applied = layout.style.transform;
    layout.style.transform = "";
    base = { preview: video.getBoundingClientRect(), layout: layout.getBoundingClientRect() };
    layout.style.transform = applied;
  };
  const dolly = (p: number) => {
    const dive = smooth(p, BINARY_HOLE.zoom[0], BINARY_HOLE.zoom[1]);
    if (dive <= 0) {
      if (layout.style.transform) layout.style.transform = "";
      layout.style.removeProperty("--dive-chrome");
      base = null;
      return;
    }
    // Only the preview survives the dolly: the editor chrome fades before it is blown up past the
    // frame (it used to linger, clipped at ~3x, as the black hole handed back at p 0.349).
    layout.style.setProperty("--dive-chrome", (1 - smooth(dive, DIVE_CHROME_FADE[0], DIVE_CHROME_FADE[1])).toFixed(3));
    if (!base) measure();
    if (!base || !base.preview.height) return;
    const { preview, layout: box } = base;
    // Rects are visual and may include the story stage's scale from the previous frame (a direct
    // jump into the dive); convert to layout px (the stage is at 1x during the dive).
    const k = layout.offsetWidth / box.width;
    const ox = (preview.left - box.left + preview.width / 2) * k;
    const oy = (preview.top - box.top + preview.height / 2) * k;
    const scale = Math.pow((window.innerHeight * 0.9) / (preview.height * k), dive);
    const cx = layout.offsetLeft + ox;
    const cy = layout.offsetTop + oy;
    layout.style.transformOrigin = `${ox}px ${oy}px`;
    layout.style.transform = `translate3d(${(window.innerWidth / 2 - cx) * dive}px, ${(window.innerHeight / 2 - cy) * dive}px, 0) scale(${scale.toFixed(4)})`;
  };
  return { update: dolly, invalidate: () => { base = null; } };
}
