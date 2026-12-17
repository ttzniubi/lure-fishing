import {
  SPECIES,
  TRAITS,
  type SpeciesKey,
  type TraitKey,
  type GearKey,
} from "./data";
import { RODS } from "./v2-data";
// Original pixel sprites: no borrowed game characters or brand logos.
export function fishPixels(
  species: SpeciesKey,
  frame = 0,
  trait: TraitKey = "normal",
) {
  const pixels: string[][] = Array.from({ length: 32 }, () =>
    Array(64).fill(""),
  );
  const put = (x: number, y: number, c: string) => {
    if (x >= 0 && x < 64 && y >= 0 && y < 32) pixels[y][x] = c;
  };
  const outline = "#101f32",
    light = "#e9f4cc",
    dark = "#31596b";
  const long = ["pike", "snakehead", "topmouth", "yellowcheek"].includes(
    species,
  );
  const top = long ? 10 : 8,
    bottom = long ? 22 : 25;
  const body =
    trait === "normal" ? SPECIES[species].color : TRAITS[trait].color;
  const tailShift = [0, -1, 1][frame % 3];
  for (let x = 11; x < 59; x++) {
    const radius = Math.sin(((x - 10) / 50) * Math.PI) * ((bottom - top) / 2);
    for (let y = Math.ceil(16 - radius); y <= Math.floor(16 + radius); y++) {
      let c = y < 14 ? body : y < 19 ? body : light;
      if (
        y === Math.ceil(16 - radius) ||
        y === Math.floor(16 + radius) ||
        x === 58
      )
        c = outline;
      if (y === 14 && x > 22 && x < 49) c = light;
      if (y === 17 && x < 48) c = dark;
      put(x, y, c);
    }
  }
  // Forked tail and stepped dorsal fins keep the silhouette readable at 1x.
  for (let x = 3; x <= 16; x++)
    for (let y = 9 + tailShift; y <= 24 + tailShift; y++) {
      const d = Math.abs(y - (16 + tailShift));
      if (d > Math.max(1, (x - 3) * 0.32) && d < 9 - (x - 3) * 0.4)
        put(
          x,
          y,
          x === 3 || y === 9 + tailShift || y === 24 + tailShift
            ? outline
            : body,
        );
    }
  const dorsalX = species === "pike" ? 19 : 25;
  for (let x = dorsalX; x < 44; x++)
    for (let y = top - 4 + (x % 4 < 2 ? 0 : 2); y < top + 5; y++)
      put(x, y, y === top - 4 ? outline : x % 3 === 0 ? light : body);
  for (let x = 28; x < 36; x++)
    for (let y = 21; y < 28 + (frame === 1 ? 1 : 0); y++)
      if (x + y < 62) put(x, y, x === 28 || y === 27 ? outline : dark);
  if (species === "perch" || species === "zander")
    for (let x = 22; x < 47; x += 6)
      for (let y = 11; y < 21; y++) put(x, y, dark);
  if (["mandarin", "snakehead", "pike", "trout"].includes(species))
    for (let x = 19; x < 49; x += 4)
      for (let y = 11; y < 22; y += 4)
        if ((x + y) % 3) put(x, y, species === "pike" ? light : dark);
  if (species === "trout" || species === "palechub")
    for (let x = 21; x < 51; x++) put(x, 17, "#ef87b6");
  if (species === "snakehead")
    for (let x = 16; x < 54; x++) put(x, 11, "#3e5270");
  if (species === "pike")
    for (let x = 55; x < 63; x++)
      for (let y = 15; y < 20; y++)
        put(x, y, y === 15 || y === 19 ? outline : body);
  for (let x = 51; x < 56; x++)
    for (let y = 11; y < 16; y++) put(x, y, outline);
  put(52, 12, "#fff7dc");
  put(53, 12, "#fff7dc");
  put(53, 13, "#e8b75d");
  for (let x = 46; x < 49; x++) for (let y = 16; y < 22; y++) put(x, y, dark);
  put(58, 18, outline);
  put(59, 18, outline);
  if (frame === 2) put(60, 19, outline);
  const rects: string[] = [];
  pixels.forEach((row, y) =>
    row.forEach((c, x) => {
      if (c)
        rects.push(
          `<rect x="${x}" y="${y}" width="1" height="1" fill="${c}"/>`,
        );
    }),
  );
  return rects.join("");
}
export function fishSvg(
  species: SpeciesKey,
  frame = 0,
  trait: TraitKey = "normal",
) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 32" shape-rendering="crispEdges">${fishPixels(species, frame, trait)}</svg>`;
}
export const fishSrc = (species: SpeciesKey, trait: TraitKey = "normal") =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(fishSvg(species, 0, trait))}`;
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
