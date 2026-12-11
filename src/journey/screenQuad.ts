export type ScreenPoint = { x: number; y: number };
export type ScreenQuad = [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint];
export type DeliveryPhonePose = { quad: ScreenQuad; reelTime: number };

/** Maps a unit square onto a projected screen, clockwise from the top left. */
export function projectiveTransform([a, b, c, d]: ScreenQuad) {
  const ax = b.x - c.x;
  const ay = b.y - c.y;
  const bx = d.x - c.x;
  const by = d.y - c.y;
  const cx = a.x - b.x + c.x - d.x;
  const cy = a.y - b.y + c.y - d.y;
  const determinant = ax * by - bx * ay;
  if (Math.abs(determinant) < 1e-5) return null;

  const g = (cx * by - bx * cy) / determinant;
  const h = (ax * cy - cx * ay) / determinant;
  return `matrix3d(${b.x - a.x + g * b.x},${b.y - a.y + g * b.y},0,${g},${d.x - a.x + h * d.x},${d.y - a.y + h * d.y},0,${h},0,0,1,0,${a.x},${a.y},0,1)`;
}
