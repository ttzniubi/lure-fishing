import { type TraitKey, type SpeciesKey } from "./data";
export type Fry = {
  species: SpeciesKey;
  trait: TraitKey;
  mod?: number;
  dye?: number;
};
export type Fighter = Fry & {
  stock?: Fry[];
  habitat?: import("./data").MapKey;
  species: SpeciesKey;
  trait: TraitKey;
  hp: number;
  attack: number;
  defense: number;
  speed: number;
};
export const skills = [
  ["破浪突袭", "蓄力 +2", "贴身突袭，积攒两格能量", "#79e9d1", "➤"],
  ["镜潮反击", "反弹 50%", "格挡直击，反弹一半伤害并蓄力一格", "#8ec9ff", "◈"],
  [
    "潜影追击",
    "闪避反打",
    "潜下躲过突袭或毒刺，绕后轻击。躲不开风暴",
    "#ceb2ff",
    "»",
  ],
  [
    "荆棘毒刺",
    "毒伤 3 轮",
    "命中后持续扣血，每轮 7 点，可用净化解除",
    "#c8eb71",
    "✦",
  ],
  ["月泉净化", "耗能 2", "清除中毒并恢复 28 点体力", "#5ee3ab", "✚"],
  ["雷暴漩涡", "耗能 4", "高伤害，穿透潜影。被镜潮反击克制", "#ffb673", "ϟ"],
] as const;
export function moveInfo(mod: number | undefined, k: number) {
  if (mod === 8 && k === 0)
    return [
      "聚能激光",
      "穿甲 · +2能",
      "蓄能发射光束，忽略目标 40% 防御。可反击或闪避，蓄力两格",
      "#efa1ff",
    ] as const;
  if (mod === 5 && k === 0)
    return [
      "机炮连射",
      "三连射 · +2能",
      "三发合计增伤 5，蓄力两格。可被反击或闪避",
      "#ff9c58",
    ] as const;
  if (mod === 6 && k === 5)
    return [
      "火箭齐射",
      "耗能 4",
      "双弹爆炸，伤害增加 16。穿透潜影，可被反击",
      "#ff7467",
    ] as const;
  if (mod === 7 && k === 2)
    return [
      "推进闪避",
      "喷射 · +2能",
      "喷射躲避突袭和毒刺，蓄力两格，下一轮突袭伤害 +10",
      "#69efff",
    ] as const;
  return skills[k];
}
export function fighter(f: Fighter) {
  return {
    ...f,
    max: f.hp,
    energy: 0,
    poison: 0,
    last: -1,
    wait: [0, 0, 0, 0, 0, 0],
  };
}
export type Unit = ReturnType<typeof fighter>;
export const costs = [0, 0, 0, 0, 2, 4];
export const legal = (u: Unit, k: number) =>
  Number.isInteger(k) && !!skills[k] && u.wait[k] === 0 && u.energy >= costs[k];
function strike(a: Unit, b: Unit, i: number, j: number) {
  const armor = b.defense * (a.mod === 8 && i === 0 ? 0.6 : 1);
  const power =
    Math.round(a.attack * 0.72 - armor * 0.53) +
    (a.speed > b.speed ? 3 : 0) +
    (a.trait === "thunder" ? 6 : a.trait === "flame" ? 4 : 0);
  const hit = [18, 0, 9, 9, 0, 51][i];
  const combo =
    (a.last === 2 && i === 0 ? 10 : 0) + (b.poison && i === 5 ? 12 : 0);
  const raw = hit
    ? Math.max(
        4,
        hit +
          power +
          combo +
          (a.mod === 5 && i === 0 ? 5 : a.mod === 6 && i === 5 ? 16 : 0) -
          (b.trait === "frost" ? 6 : 0),
      )
    : 0;
  return {
    damage: j === 1 ? 0 : j === 2 && [0, 3].includes(i) ? 0 : raw,
    reflect: j === 1 ? Math.round(raw * 0.5) : 0,
  };
}
export function turn(a: Unit, b: Unit, i: number, j: number) {
  if (!legal(a, i) || !legal(b, j)) throw Error("行动不可用");
  const x = strike(a, b, i, j),
    y = strike(b, a, j, i);
  function next(u: Unit, k: number, l: number, d: number, recoil: number) {
    const poison = k === 4 ? 0 : l === 3 && d > 0 ? 3 : u.poison;
    const heal = (k === 4 ? 28 : 0) + (u.trait === "star" ? 6 : 0);
    const hp = Math.min(
      u.max,
      Math.max(0, u.hp + heal - d - recoil - (poison ? 7 : 0)),
    );
    return {
      ...u,
      hp,
      last: k,
      energy: Math.min(
        4,
        u.energy - costs[k] + [2, 1, u.mod === 7 ? 2 : 1, 1, 0, 0][k],
      ),
      poison: Math.max(0, poison - 1),
      wait: u.wait.map((n, s) =>
        s === k ? [0, 2, 2, 3, 2, 1][s] : Math.max(0, n - 1),
      ),
    };
  }
  return [
    next(a, i, j, y.damage, x.reflect),
    next(b, j, i, x.damage, y.reflect),
  ];
}
export function npc(u: Unit, round: number, foe?: Unit) {
  if (foe && round > 1) {
    if ((u.poison || u.hp < u.max * 0.32) && legal(u, 4)) return 4;
    if (foe.energy === 4 && legal(u, 1) && Math.random() < 0.55) return 1;
    if (legal(u, 5) && (!legal(foe, 1) || foe.poison)) return 5;
    if (u.last === 2 && foe.wait[1]) return 0;
    if (foe.last === 0 && legal(u, 2) && Math.random() < 0.6) return 2;
  }
  const pool = [0, 0, 1, 2, 3, 3, 4, 5, 5, 5].filter(
    (k) => legal(u, k) && (k !== 4 || u.hp < u.max - 25 || u.poison),
  );
  return round === 1 ? 0 : pool[Math.floor(Math.random() * pool.length)];
}
