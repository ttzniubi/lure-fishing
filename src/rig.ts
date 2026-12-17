import type { State } from "./domain";
import { GEAR, type GearKey } from "./data";
import { RODS } from "./v2-data";

// Timing and flex are game tuning values. Keep the guide and simulation in sync.
const tune: Partial<Record<GearKey, [number, number, number, number]>> = {
  // charge ms, tip bend, line speed divisor, hook window ms
  rod: [1200, 20, 440, 2200],
  lightrod: [830, 34, 495, 2500],
  glassrod: [1040, 42, 540, 2700],
  nightrod: [920, 25, 470, 2400],
  powerrod: [1360, 13, 410, 2100],
  falconrod: [1080, 10, 370, 2000],
  abyssrod: [1540, 8, 405, 2300],
  travelrod: [1140, 21, 455, 2350],
};
export const retrieveModes = {
  minnow: {
    label: "抽停",
    action: "轻抽米诺",
    hint: "入水后轻抽，停顿等咬口",
    wait: 1800,
    depth: 0,
    color: 0x93eafa,
  },
  spoon: {
    label: "慢摇",
    action: "慢摇亮片",
    hint: "亮片飘落时慢摇，扩大绿区",
    wait: 2150,
    depth: 21,
    color: 0xffcc63,
  },
  vib: {
    label: "跳底",
    action: "提竿跳底",
    hint: "沉底后提竿，缩短等口时间",
    wait: 2450,
    depth: 47,
    color: 0xff7951,
  },
};
export function rig(e: State["equipped"]) {
  const [charge, bend, speed, windowMs] = tune[e.rod]!;
  const fast = e.reel === "baitcaster",
    sp = e.lure === "spoon",
    deep = e.lure === "vib";
  const length = Math.round(parseFloat(GEAR[e.rod].spec) * 78);
  return {
    fast,
    charge: charge - (fast ? 140 : 0),
    length,
    bend,
    stroke:
      RODS[e.rod]!.capacity >= 78 ? 8 : RODS[e.rod]!.capacity < 50 ? 4 : 6,
    speed: Math.round(speed * (fast ? 0.78 : 1) * (sp ? 1.1 : deep ? 0.91 : 1)),
    windowMs: windowMs + (sp ? 300 : deep ? -200 : 0),
    distance:
      Math.round(length * 1.3) + (fast ? 48 : 0) + (deep ? 36 : sp ? -30 : 0),
    target: fast ? 2 : 3,
    motion: retrieveModes[e.lure as keyof typeof retrieveModes],
  };
}
export function lurePose(
  k: GearKey,
  ms: number,
  trigger: number,
  depth: number,
) {
  const ratio = Math.min(1, ms / 1150),
    t = ms / 1000;
  const jerk = Math.max(0, 1 - trigger / 650);
  if (k === "spoon")
    return {
      x: Math.sin(t * 5) * 14 - t * 5 - jerk * 24,
      y: ratio * depth + Math.cos(t * 5) * 8 - jerk * 14,
      angle: Math.sin(t * 6) * 55,
    };
  if (k === "vib")
    return {
      x: Math.sin(t * 25) * 2 - jerk * 15,
      y: ratio * depth + Math.sin(t * 22) * 3 - jerk * 45,
      angle: jerk * 35 - 25,
    };
  return {
    x: Math.sin(t * 3) * 7 - jerk * 49,
    y: Math.sin(t * 5) * 4 - jerk * 9,
    angle: Math.cos(t * 4) * 8 + jerk * 22,
  };
}
