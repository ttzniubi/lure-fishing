import type { MapKey } from "./data";
import { MAP_LOOK } from "./v2-data";
const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");
export function landscapeSrc(map: MapKey) {
  const p = MAP_LOOK[map];
  let pieces = "";
  const rect = (
    x: number,
    y: number,
    w: number,
    h: number,
    c: number,
    opacity = 1,
  ) =>
    (pieces += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${hex(c)}" opacity="${opacity}"/>`);
  rect(0, 0, 400, 240, p.sky);
  rect(0, 80, 400, 70, p.horizon, 0.6);
  rect(300, 35, 30, 30, p.accent, 0.8);
  for (let layer = 0; layer < 2; layer++) {
    let points = "0,170 ";
    for (let x = 0; x <= 420; x += 20)
      points += `${x},${110 - layer * 20 - Math.round(Math.sin(x / 60 + layer) * 25)} `;
    pieces += `<polygon points="${points}400,180" fill="${hex(layer ? p.foliage : p.deep)}" opacity=".8"/>`;
  }
  rect(0, 140, 400, 100, p.water);
  for (let i = 0; i < 24; i++)
    rect((i * 53) % 400, 145 + i * 4, 8 + (i % 5) * 8, 1, p.accent, 0.25);
  if (map === "city")
    for (let i = 0; i < 8; i++) {
      rect(150 + i * 30, 90 - (i % 3) * 15, 20, 55 + (i % 3) * 15, p.deep);
      rect(156 + i * 30, 100 - (i % 3) * 15, 3, 6, p.accent);
    }
  if (map === "stream") {
    rect(305, 92, 38, 70, p.accent, 0.6);
    for (let i = 0; i < 6; i++)
      rect(308 + i * 6, 98 + (i % 2) * 15, 2, 40, 0xdff3e0, 0.7);
  }
  if (map === "marsh")
    for (let i = 0; i < 3; i++) rect(200 + i * 40, 150 + i * 10, 70, 5, p.deep);
  if (["crystal", "frost", "astral", "lava"].includes(map))
    for (let i = 0; i < 5; i++)
      pieces += `<polygon points="${180 + i * 40},142 ${188 + i * 40},${70 + (i % 3) * 20} ${204 + i * 40},142" fill="${hex(p.accent)}" opacity=".6"/>`;
  for (let i = 0; i < 10; i++) {
    rect(i % 2 ? 390 : 4, 150 + i * 6, 3, 45, p.foliage);
    rect(i % 2 ? 377 : 7, 147 + i * 6, 17, 4, p.accent, 0.4);
  }
  rect(0, 233, 400, 7, p.deep);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240" shape-rendering="crispEdges">${pieces}</svg>`)}`;
}
