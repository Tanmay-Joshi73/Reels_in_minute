import { lerp, smooth, windowed } from "../math";
import { FILM_TRANSFER_LAND, FILM_TRANSFER_START, PHONE_TO_HAND_END, PHONE_TO_HAND_START } from "../timeline";

/** Lower-frame reflections follow the filmstrip transfer and the delivery phone handoff. */
export function filmTransportLightAt(p: number, mobile: boolean) {
  const transfer = windowed(p, FILM_TRANSFER_START, FILM_TRANSFER_LAND, 0.017, 0.021);
  const delivery = windowed(p, PHONE_TO_HAND_START, PHONE_TO_HAND_END, 0.006, 0.009);
  const handoff = delivery > 0;
  const travel = handoff
    ? smooth(p, PHONE_TO_HAND_START, PHONE_TO_HAND_END)
    : smooth(p, FILM_TRANSFER_START, FILM_TRANSFER_LAND);

  return {
    x: handoff ? lerp(0.44, 0.83, travel) : lerp(0.96, 0.56, travel),
    y: handoff ? lerp(0.20, 0.31, travel) : lerp(0.29, 0.21, travel),
    strength: (transfer + delivery * 0.8) * (mobile ? 0.48 : 1),
  };
}

export const FILM_TRANSPORT_LIGHT_GLSL = `
uniform vec3 uTransport;

vec3 filmTransportReflection(vec2 uv, float aspect) {
  vec2 d = uv - uTransport.xy;
  float x = d.x * mix(0.85, 1.6, smoothstep(0.6, 1.7, aspect));
  float spread = exp(-x * x * 13.0) * smoothstep(0.20, 0.53, uv.x);
  float bend = d.y - 0.12 * d.x + 0.23 * d.x * d.x;
  float warm = exp(-abs(bend) * 38.0);
  float cool = exp(-abs(bend + 0.027) * 51.0);
  float halo = exp(-abs(bend) * 12.0);
  return spread * uTransport.z * (
    vec3(0.125, 0.023, 0.041) * warm
    + vec3(0.052, 0.032, 0.092) * cool
    + vec3(0.045, 0.011, 0.027) * halo
  );
}
`;
