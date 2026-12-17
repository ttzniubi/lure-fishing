import type { FoodKey } from "./data";

// Physics coordinates match the 800 × 500 tank, including the surface shown on impact.
export const WATERLINE = 131;
export const DROP_INTERVAL = 0.164;
const DROP_Y = 19;
const flight: Record<FoodKey, number> = {
  growth: 0.63,
  shrimp: 0.74,
  shell: 0.48,
  fly: 0.82,
  algae: 0.68,
  ice: 0.71,
  star: 0.86,
  prism: 0.58,
};
export interface Pellet {
  food: FoodKey;
  x: number;
  y: number;
  age: number;
  wetTime: number;
  flight: number;
  sourceX: number;
  hitX: number;
  phase: number;
  eaten: boolean;
  spin: number;
}
// Spread the stream across the middle of the tank, away from the corner controls.
// Reserving separate landing lanes also keeps the twelve silhouettes legible.
export function portion(
  food: FoodKey,
  x: number,
  i: number,
  rng: () => number,
): Pellet {
  const lane = ((i * 5 + 2) % 12) - 5.5;
  const sourceX = x + Math.sin(i * 2.15) * 12;
  const air = flight[food] * (0.94 + rng() * 0.12);
  const delay = i * DROP_INTERVAL;
  return {
    food,
    sourceX,
    x: sourceX,
    y: DROP_Y,
    hitX: Math.max(48, Math.min(752, x + lane * 29 + (rng() - 0.5) * 8)),
    age: -delay,
    wetTime: -air - delay,
    flight: air,
    phase: rng() * Math.PI * 2,
    spin: 0,
    eaten: false,
  };
}
export function advanceFood(p: Pellet, dt: number, reduced: boolean) {
  p.age += dt;
  p.wetTime = p.age - p.flight;
  if (p.age < 0 || p.eaten) return;
  const t = p.wetTime,
    a = p.phase;
  if (t < 0) {
    const u = p.age / p.flight;
    const drift = p.food === "fly" ? 16 : p.food === "star" ? 10 : 0;
    p.x =
      p.sourceX +
      (p.hitX - p.sourceX) * u +
      (reduced ? 0 : Math.sin(Math.PI * u) * Math.sin(a + u * 8) * drift);
    p.y = DROP_Y + (WATERLINE - DROP_Y) * u * (0.18 + 0.82 * u);
    p.spin = reduced
      ? 0
      : (p.food === "prism" ? 8 : p.food === "shell" ? 44 : 23) *
        Math.sin(a + u * 5);
    return;
  }
  // Absolute positions prevent drift at low frame rates. Every profile starts
  // exactly at the point where the food crosses the waterline.
  const sway = (hz: number, amount: number) =>
    amount * (Math.sin(t * hz + a) - Math.sin(a));
  let offset = 0,
    depth = 0,
    tilt = 0;
  switch (p.food) {
    case "growth":
      offset = sway(2, 5);
      depth = 31 * t;
      tilt = t * 27;
      break;
    case "shrimp":
      offset = sway(4.6, 12);
      depth = 29 * t + 5 * Math.sin(t * 8);
      tilt = 26 * Math.sin(t * 4.6);
      break;
    case "shell":
      offset = sway(1.8, 3);
      depth = 64 * t + 16 * (1 - Math.exp(-t * 5));
      tilt = 12 * Math.sin(2 * t + a);
      break;
    case "fly":
      offset = sway(5, 14) + Math.sin(a) * 10 * t;
      depth =
        t < 0.92
          ? -Math.abs(Math.sin((t * Math.PI) / 0.46)) * (20 - 12 * t)
          : 18 * (t - 0.92);
      tilt = 12 * Math.sin(8 * t + a);
      break;
    case "algae":
      offset = sway(3, 15);
      depth = t * 23 + Math.sin(t * 4) * 3;
      tilt = 22 * Math.sin(3 * t + a);
      break;
    case "ice":
      offset = sway(2, 4);
      depth = 12 * (1 - Math.exp(-t * 9)) + Math.max(0, t - 0.55) * 21;
      tilt = -12 * t;
      break;
    case "star":
      offset = sway(2.4, 18);
      depth = t * 19 + 3 * Math.sin(3 * t);
      tilt = 68 * t;
      break;
    case "prism":
      offset = sway(2.1, 8);
      depth = t < 0.42 ? -21 * Math.sin((Math.PI * t) / 0.42) : 36 * (t - 0.42);
      tilt = 7 * Math.sin(t * 8);
      break;
  }
  p.x = Math.min(760, Math.max(40, p.hitX + (reduced ? 0 : offset)));
  p.y = Math.min(440, WATERLINE + (reduced ? Math.max(depth, 0) : depth));
  p.spin = reduced ? 0 : tilt;
}
// A fly gets a moment to skim before fish grab it. Never award bites in the air.
export const edible = (p: Pellet) =>
  !p.eaten &&
  p.wetTime >= (p.food === "fly" ? 0.92 : p.food === "prism" ? 0.42 : 0.22) &&
  p.y >= WATERLINE;
