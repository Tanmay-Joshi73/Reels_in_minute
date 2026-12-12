/**
 * Magnetic controls: elements marked [data-magnetic] lean toward a nearby mouse pointer, and expose
 * the pointer position as --mx / --my for a glow that follows it (see .rim-cta in globals.css).
 * One listener for the page; each frame reads all rects, then writes damped transforms, and stops
 * once everything has settled. Fine pointers only; off on the low tier and under reduced motion.
 */
import { MAGNETIC } from "@/src/components/motion/scrollSettings";
import { upgradeOn } from "../upgrades";

type Pull = { x: number; y: number; tx: number; ty: number };

export function installMagnetic() {
  if (!upgradeOn("magnetic") || !window.matchMedia("(pointer: fine)").matches) return () => {};
  let px = -1e4;
  let py = -1e4;
  let frame = 0;
  const pulls = new Map<HTMLElement, Pull>();

  const update = () => {
    frame = 0;
    const els = document.querySelectorAll<HTMLElement>("[data-magnetic]");
    const rects: DOMRect[] = [];
    els.forEach((el) => rects.push(el.getBoundingClientRect()));
    let moving = false;
    els.forEach((el, i) => {
      const r = rects[i];
      // Distance from the pointer to the element's edge (0 inside it).
      const dx = Math.max(r.left - px, 0, px - r.right);
      const dy = Math.max(r.top - py, 0, py - r.bottom);
      const near = r.width > 0 && Math.hypot(dx, dy) < MAGNETIC.radius;
      let pull = pulls.get(el);
      if (!near && !pull) return;
      if (!pull) {
        pull = { x: 0, y: 0, tx: 0, ty: 0 };
        pulls.set(el, pull);
      }
      // The element's own offset is removed so its resting centre is the reference.
      const cx = r.left - pull.x + r.width / 2;
      const cy = r.top - pull.y + r.height / 2;
      const clampMax = (v: number) => Math.max(-MAGNETIC.max, Math.min(MAGNETIC.max, v));
      pull.tx = near ? clampMax((px - cx) * MAGNETIC.pull) : 0;
      pull.ty = near ? clampMax((py - cy) * MAGNETIC.pull) : 0;
      pull.x += (pull.tx - pull.x) * MAGNETIC.ease;
      pull.y += (pull.ty - pull.y) * MAGNETIC.ease;
      const settled = Math.abs(pull.tx - pull.x) < 0.05 && Math.abs(pull.ty - pull.y) < 0.05;
      if (!near && settled) {
        el.style.transform = "";
        el.style.removeProperty("--mx");
        el.style.removeProperty("--my");
        pulls.delete(el);
        return;
      }
      el.style.transform = `translate3d(${pull.x.toFixed(2)}px, ${pull.y.toFixed(2)}px, 0)`;
      if (near) {
        el.style.setProperty("--mx", `${(px - r.left).toFixed(0)}px`);
        el.style.setProperty("--my", `${(py - r.top).toFixed(0)}px`);
      } else {
        el.style.removeProperty("--mx");
        el.style.removeProperty("--my");
      }
      if (!settled) moving = true;
    });
    if (moving) frame = requestAnimationFrame(update);
  };
  const queue = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    px = e.clientX;
    py = e.clientY;
    queue();
  };
  const onLeave = () => {
    px = py = -1e4;
    queue();
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    pulls.forEach((_, el) => {
      el.style.transform = "";
    });
  };
}
