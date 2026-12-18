import type { GearKey, MapKey, SpeciesKey } from "./data";
export const GAME_BUILD = "V2.3.3-RIPTIDE";
// Fictional game brands. Capacities are gameplay balance values, not equipment specifications.
export const RODS: Partial<
  Record<
    GearKey,
    {
      brand: string;
      color: string;
      handle: string;
      capacity: number;
      style: string;
      replace: number;
    }
  >
> = {
  rod: {
    brand: "苇岸 REED",
    color: "#8cb89d",
    handle: "#ba9362",
    capacity: 52,
    style: "cork",
    replace: 20,
  },
  lightrod: {
    brand: "溪光 CREEK",
    color: "#8edee0",
    handle: "#d7b47c",
    capacity: 33,
    style: "split",
    replace: 100,
  },
  powerrod: {
    brand: "熔岩 EMBER",
    color: "#ef8070",
    handle: "#71687a",
    capacity: 78,
    style: "split",
    replace: 180,
  },
  glassrod: {
    brand: "虹溪 RAINBOW",
    color: "#edb86c",
    handle: "#e5c78f",
    capacity: 43,
    style: "cork",
    replace: 65,
  },
  nightrod: {
    brand: "夜航 NIGHTFALL",
    color: "#ac9ee6",
    handle: "#657896",
    capacity: 58,
    style: "split",
    replace: 125,
  },
  falconrod: {
    brand: "赤隼 FALCON",
    color: "#ef6269",
    handle: "#454e6c",
    capacity: 96,
    style: "split",
    replace: 240,
  },
  abyssrod: {
    brand: "深渊 ABYSS",
    color: "#61d4e8",
    handle: "#516381",
    capacity: 135,
    style: "split",
    replace: 340,
  },
  travelrod: {
    brand: "霜岭 FROST",
    color: "#c0daed",
    handle: "#809baf",
    capacity: 66,
    style: "cork",
    replace: 175,
  },
};
export const RARITY: Record<SpeciesKey, { label: string; stars: number }> = {
  bass: { label: "常见", stars: 1 },
  topmouth: { label: "少见", stars: 2 },
  mandarin: { label: "稀有", stars: 3 },
  snakehead: { label: "少见", stars: 2 },
  yellowcheek: { label: "珍稀", stars: 4 },
  palechub: { label: "常见", stars: 1 },
  perch: { label: "少见", stars: 2 },
  trout: { label: "稀有", stars: 3 },
  pike: { label: "珍稀", stars: 4 },
  zander: { label: "稀有", stars: 3 },
};
export const MAP_LOOK: Record<
  MapKey,
  {
    sky: number;
    horizon: number;
    water: number;
    deep: number;
    foliage: number;
    accent: number;
    weather: string;
  }
> = {
  reed: {
    sky: 0x233e59,
    horizon: 0xe8ae83,
    water: 0x33798b,
    deep: 0x19394f,
    foliage: 0x42685f,
    accent: 0xe9d48d,
    weather: "苇影 / 微风",
  },
  city: {
    sky: 0x252949,
    horizon: 0xac6eab,
    water: 0x2c536e,
    deep: 0x172b49,
    foliage: 0x303b61,
    accent: 0x78ded7,
    weather: "霓虹 / 夜色",
  },
  lava: {
    sky: 0x482a42,
    horizon: 0xf28c67,
    water: 0x714553,
    deep: 0x302b47,
    foliage: 0x553544,
    accent: 0xffc170,
    weather: "余烬 / 暖流",
  },
  crystal: {
    sky: 0x302b59,
    horizon: 0x9b88d1,
    water: 0x565087,
    deep: 0x242e50,
    foliage: 0x575c81,
    accent: 0xbea4f5,
    weather: "晶光 / 回声",
  },
  frost: {
    sky: 0x415a78,
    horizon: 0xbcdfdf,
    water: 0x477f9d,
    deep: 0x233f63,
    foliage: 0x688ca0,
    accent: 0xdcefeb,
    weather: "浮雪 / 冷风",
  },
  astral: {
    sky: 0x232142,
    horizon: 0x786baf,
    water: 0x4d5084,
    deep: 0x252d55,
    foliage: 0x655d8a,
    accent: 0xf3d791,
    weather: "流星 / 星潮",
  },
  stream: {
    sky: 0x244648,
    horizon: 0x9ac895,
    water: 0x377f83,
    deep: 0x1b4150,
    foliage: 0x3a7564,
    accent: 0xc6e991,
    weather: "萤火 / 飞瀑",
  },
  marsh: {
    sky: 0x453651,
    horizon: 0xe8a39c,
    water: 0x6b6787,
    deep: 0x303c59,
    foliage: 0x65556a,
    accent: 0xefd098,
    weather: "暮色 / 倒木",
  },
};
