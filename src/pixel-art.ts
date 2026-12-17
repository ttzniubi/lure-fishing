import type { GearKey } from "./data";
import { RODS } from "./v2-data";
export function rodSvg(key: GearKey, broken = false) {
  const r = RODS[key];
  if (!r) return "";
  const bits: string[] = [];
  const rect = (x: number, y: number, w: number, h: number, c: string) =>
    bits.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`,
    );
  for (let i = 0; i < 25; i++) {
    if (broken && i > 16) continue;
    rect(14 + i * 3, 63 - i * 2, 5, 4, "#101f32");
    rect(15 + i * 3, 63 - i * 2, 3, 2, r.color);
    if (i % 4 === 1) rect(18 + i * 3, 60 - i * 2, 2, 3, "#eef3d8");
  }
  rect(12, 64, 17, 7, "#101f32");
  rect(14, 65, 14, 4, r.handle);
  for (let i = 0; i < 4; i++) rect(14 + i * 4, 65, 1, 4, "#775e52");
  rect(25, 57, 7, 5, "#e7bf72");
  rect(31, 54, 7, 11, "#233451");
  rect(32, 56, 5, 7, r.color);
  if (r.style === "split") {
    rect(9, 71, 9, 4, r.handle);
    rect(20, 65, 5, 3, "#283e5a");
  }
  if (broken) {
    rect(59, 24, 8, 2, "#f78d80");
    rect(65, 18, 2, 7, "#ffd88c");
    rect(68, 24, 7, 2, "#f78d80");
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 80" shape-rendering="crispEdges">${bits.join("")}</svg>`;
}
export const rodSrc = (key: GearKey, broken = false) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(rodSvg(key, broken))}`;
