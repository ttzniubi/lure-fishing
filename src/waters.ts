import type { MapKey } from "./data";
export const waters: Record<MapKey, [string, string]> = {
  reed: ["浅滩练竿", "绿区更宽，跟着金标稳收"],
  stream: ["逆流追漂", "绿区随水流漂移，预判交点"],
  city: ["霓虹切线", "命中后左右换道，跟住亮区"],
  frost: ["冰面滑行", "金标在两端减速，中间加速"],
  marsh: ["破草脱困", "每次命中都能拨开水草，扩大绿区"],
  lava: ["熔岩升温", "绿区逐渐收窄，命中后重新冷却"],
  crystal: ["双晶折射", "左右对称的两块晶区都能收线"],
  astral: ["星潮共振", "绿区随星光呼吸，在最宽时出手"],
};
export function tides(
  map: MapKey,
  t: number,
  speed: number,
  base: number,
  width: number,
  hits: number,
  sinceHit: number,
) {
  const a = t / speed;
  let marker = 0.5 + 0.48 * Math.sin(a),
    zone = base,
    w = width;
  switch (map) {
    case "reed":
      w += 0.08;
      break;
    case "stream":
      zone = 0.5 + 0.23 * Math.sin(a * 0.54 + 1.7);
      break;
    case "city":
      zone = hits % 2 ? 0.72 : 0.28;
      break;
    case "frost":
      marker = 0.5 + 0.47 * Math.tanh(2 * Math.sin(a * 0.72));
      break;
    case "marsh":
      w += hits * 0.065 - 0.04;
      break;
    case "lava":
      w += 0.09 - Math.min(0.16, sinceHit / 22000);
      break;
    case "crystal":
      zone = 0.25;
      w *= 0.84;
      break;
    case "astral":
      w += 0.06 + 0.12 * Math.cos(t / 410);
      break;
  }
  return { zone, marker, zoneWidth: Math.max(0.12, Math.min(0.48, w)) };
}
export function inWater(
  map: MapKey,
  marker: number,
  zone: number,
  width: number,
) {
  return (
    Math.abs(marker - zone) <= width / 2 ||
    (map === "crystal" && Math.abs(1 - marker - zone) <= width / 2)
  );
}
