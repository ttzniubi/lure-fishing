import { type Room, validateRoom } from "./room";
import {
  SPECIES,
  TRAITS,
  FOODS,
  MAPS,
  GEAR,
  speciesKeys,
  foodKeys,
  mapKeys,
  gearKeys,
  type SpeciesKey,
  type TraitKey,
  type FoodKey,
  type MapKey,
  type GearKey,
  type GearSlot,
} from "./data";
import { RODS, RARITY } from "./v2-data";
import {styles} from "./styles-fish"
export interface Pet {
  fallen?: true;
  mod?:number
  dye?:number
  id: string;
  species: SpeciesKey;
  name: string;
  baseLength: number;
  adultCm?: number;
  growth: number;
  trait: TraitKey;
  route: TraitKey;
  points: number;
  fed: number;
  lastFed: number;
  born: number;
  source: string;
  sourceRecordId?: string;
}
export interface CatchRecord {
  id: string;
  species: SpeciesKey;
  length: number;
  weight: number;
  at: number;
  source: "game" | "photo";
  photoId?: string;
  note: string;
  spotId?: string;
  added: boolean;
  map: MapKey;
}
export interface Spot {
  id: string;
  name: string;
  lat: number;
  lng: number;
  note: string;
}
export interface BattleRound {
  round: number;
  playerDamage: number;
  enemyDamage: number;
  heal: number;
  enemyHeal: number;
  playerHp: number;
  enemyHp: number;
  effect: string;
}
export interface Battle {
  id: string;
  petId: string;
  enemy: Pet;
  map: MapKey;
  maxHp: number;
  enemyMaxHp: number;
  rounds: BattleRound[];
  win: boolean;
  reward: number;
  claimed: boolean;
  abandoned: boolean;
  at: number;
}
export interface State {
  room?: Room;
  version: 1;
  profile: { name: string; created: number };
  coins: number;
  pets: Pet[];
  selected: string;
  food: Record<FoodKey, number>;
  maps: MapKey[];
  activeMap: MapKey;
  gear: GearKey[];
  equipped: Record<GearSlot, GearKey>;
  brokenRods: GearKey[];
  meal?: { id: string; food: FoodKey; selected: string };
  collection: Partial<
    Record<SpeciesKey, { ids: string[]; best: number; traits: TraitKey[] }>
  >;
  records: CatchRecord[];
  spots: Spot[];
  battles: Battle[];
  settledCasts: string[];
  stats: {
    casts: number;
    catches: number;
    feeds: number;
    wins: number;
    daily: string;
    missions: string[];
  };
  settings: { sound: boolean; reducedMotion: boolean };
}
export const id = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const round1 = (n: number) => Math.round(n * 10) / 10;
export const lengthOf = (p: Pet) =>
  round1(p.baseLength + p.growth / 10 + (p.adultCm ?? 0));
export const sizeGroup = (p: Pet) =>
  lengthOf(p) < 25 ? "微物组" : lengthOf(p) < 55 ? "中型组" : "巨物组";
export const stageOf = (p: Pet) =>
  p.growth >= 200
    ? "传说"
    : p.growth >= 100
      ? "成鱼"
      : p.growth >= 40
        ? "成长中"
        : "幼鱼";
export const fishWidth = (length: number) => 30 + 2.4 * length;
export function makePet(
  species: SpeciesKey,
  length: number,
  source: string,
  now = Date.now(),
): Pet {
  return {
    id: id(),
    species,
    name: SPECIES[species].name,
    baseLength: round1(length),
    growth: 0,
    trait: "normal",
    route: "normal",
    points: 0,
    fed: 0,
    lastFed: now,
    born: now,
    source,
  };
}
export function initialState(
  name: string,
  starter: SpeciesKey = "bass",
  now = Date.now(),
): State {
  const pet = makePet(
    starter,
    round1(SPECIES[starter].base * 0.55),
    "初始领养",
    now,
  );
  return {
    version: 1,
    profile: { name: name.trim().slice(0, 16) || "苇岸旅人", created: now },
    coins: 180,
    pets: [pet],
    selected: pet.id,
    food: Object.fromEntries(
      foodKeys.map((k) => [k, FOODS[k].start]),
    ) as Record<FoodKey, number>,
    maps: ["reed"],
    activeMap: "reed",
    gear: ["rod", "spinning", "minnow"],
    equipped: { rod: "rod", reel: "spinning", lure: "minnow" },
    brokenRods: [],
    collection: {},
    records: [],
    spots: [],
    battles: [],
    settledCasts: [],
    stats: { casts: 0, catches: 0, feeds: 0, wins: 0, daily: "", missions: [] },
    settings: { sound: false, reducedMotion: false },
  };
}
export function gearBonus(s: State) {
  return Object.values(s.equipped).reduce(
    (a, k) => {
      let g = GEAR[k];
      if (s.brokenRods?.includes(k)) return a;
      return {
        control: a.control + g.control,
        attack: a.attack + g.attack,
        defense: a.defense + g.defense,
        growth: a.growth + g.growth,
        coins: a.coins + g.coins,
      };
    },
    { control: 0, attack: 0, defense: 0, growth: 0, coins: 0 },
  );
}
export function petStats(s: State, p: Pet, map = s.activeMap) {
  const sp = SPECIES[p.species],
    g = gearBonus(s),
    level = Math.floor(p.growth / 20),mod=styles[p.mod??0];
  return {
    hp: mod.hp + 90 + level * 5 + Math.floor(lengthOf(p) / 2),
    attack:
      sp.atk + mod.atk +
      level +
      g.attack +
      (p.trait === "flame" ? 8 + (map === "lava" ? 4 : 0) : 0),
    defense:
      sp.def + mod.def +
      Math.floor(level / 2) +
      g.defense +
      (p.trait === "armor" ? 8 + (map === "crystal" ? 4 : 0) : 0),
    speed: sp.speed + mod.spd + Math.floor(level / 2) + (p.trait === "haste" ? 8 : 0),
  };
}
// A lost fish keeps its identity, catch history and upgrades, but cannot act.
export function fallInTank(s:State, id:string) {
  const target=s.pets.find(p=>p.id===id)
  if(!target || target.fallen || id===s.selected || s.meal) throw Error("目标不可攻击")
  target.fallen=true
}
export function reviveInTank(s:State,id:string) {
  const p=s.pets.find(p=>p.id===id)
  if(!p?.fallen || s.meal) throw Error(s.meal?"等投喂结束再复活":"这尾鱼还活着")
  delete p.fallen
}
export function feed(s: State, petId: string, food: FoodKey, now = Date.now()) {
  const p = s.pets.find((p) => p.id === petId);
  if (!p || p.fallen) throw Error("没有找到可喂养的鱼");
  if (s.food[food] < 1) throw Error("鱼食用完了，先补充一份");
  const f = FOODS[food];
  s.food[food]--;
  s.stats.feeds++;
  return nourish(s, p, food, 1, now);
}
// Live preview is always derived from the pre-meal pet. Save once at settlement.
export function mealGrowth(s: State, p: Pet, food: FoodKey, share: number) {
  const limit = p.growth >= 200;
  const bonus =
    FOODS[food].growth +
    gearBonus(s).growth +
    (s.activeMap === "reed"
      ? 2
      : ["stream", "marsh"].includes(s.activeMap)
        ? 1
        : 0);
  const growth = Math.min(200, round1(p.growth + bonus * share));
  const adultCm = Math.min(
    60,
    round1((p.adultCm ?? 0) + (limit ? share * 1.2 : 0)),
  );
  return { growth, adultCm, length: p.baseLength + growth / 10 + adultCm };
}
function nourish(s: State, p: Pet, food: FoodKey, share: number, now: number) {
  const f = FOODS[food];
  const before = p.trait;
  const change = mealGrowth(s, p, food, share);
  p.growth = change.growth;
  if (change.adultCm) p.adultCm = change.adultCm;
  p.fed++;
  p.lastFed = now;
  if (share < 0.25) return `${p.name}吃到了一点口粮`;
  if (f.trait === "prism") {
    if (p.route !== "normal") p.points = Math.min(3, p.points + 2);
  } else if (f.trait !== "normal") {
    if (p.route === f.trait) p.points = Math.min(3, p.points + 1);
    else {
      p.route = f.trait;
      p.points = 1;
    }
  }
  if (p.points >= 3 && p.route !== "normal") p.trait = p.route;
  return before !== p.trait
    ? `觉醒成功！${p.name}获得了「${TRAITS[p.trait].name}」`
    : `${p.name}吃饱了，体长 ${lengthOf(p)} cm`;
}
export function beginMeal(s: State, food: FoodKey) {
  if (s.meal) throw Error("上一份鱼食还没吃完，稍等一下");
  if (s.food[food] < 1) throw Error("鱼食用完了，先补充一份");
  s.food[food]--;
  s.meal = { id: id(), food, selected: s.selected };
  return s.meal.id;
}
export function finishMeal(s: State, mealId: string, eaters: string[] = []) {
  const meal = s.meal;
  if (!meal || meal.id !== mealId) return null;
  const portions = eaters
    .slice(0, 12)
    .filter((id) => s.pets.some((p) => !p.fallen && p.id === id));
  while (portions.length < 12) portions.push(meal.selected);
  const counts = new Map<string, number>();
  portions.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
  const results: string[] = [];
  for (const [petId, count] of counts) {
    const p = s.pets.find((p) => p.id === petId)!;
    const previous = p.trait;
    nourish(s, p, meal.food, count / 12, Date.now());
    results.push(
      `${p.name} ×${count} · ${lengthOf(p)} cm${previous !== p.trait ? " · 觉醒「" + TRAITS[p.trait].name + "」" : ""}`,
    );
  }
  s.stats.feeds++;
  delete s.meal;
  return `投喂完成：${results.join("、")}。成长按吃到的颗粒分配；吃到至少3粒可推进变异。`;
}
export const rodReady = (s: State) => !s.brokenRods.includes(s.equipped.rod);
export function settleFishing(
  s: State,
  castId: string,
  success: boolean,
  species: SpeciesKey,
  length: number,
  overload: boolean,
) {
  if (s.settledCasts.includes(castId)) return { catch: null, broken: false };
  const rod = s.equipped.rod;
  const broken = !success && overload && length > (RODS[rod]?.capacity ?? 999);
  const result = settleCast(s, castId, success, species, length);
  if (broken && !s.brokenRods.includes(rod)) s.brokenRods.push(rod);
  return { catch: result, broken };
}
export function salvageRod(s: State) {
  if (
    s.coins >= 20 ||
    s.gear.some((k) => GEAR[k].slot === "rod" && !s.brokenRods.includes(k))
  )
    throw Error("可以补购入门竿，或换用已拥有的完好鱼竿");
  s.coins = 0;
  if (!s.gear.includes("rod")) s.gear.push("rod");
  s.brokenRods = s.brokenRods.filter((k) => k !== "rod");
  s.equipped.rod = "rod";
}
export function buyFood(s: State, k: FoodKey, count = 1) {
  if (!Number.isInteger(count) || count < 1 || count > 99)
    throw Error("购买数量不正确");
  const cost = FOODS[k].price * count;
  if (s.coins < cost) throw Error("金币不足，可以去钓鱼赚取");
  s.coins -= cost;
  s.food[k] += count;
}
export function unlockMap(s: State, k: MapKey) {
  if (s.maps.includes(k)) return;
  if (s.coins < MAPS[k].price) throw Error("金币不足，先去钓场积攒一些");
  s.coins -= MAPS[k].price;
  s.maps.push(k);
}
export function buyEquip(s: State, k: GearKey) {
  const g = GEAR[k];
  if (!s.gear.includes(k) || s.brokenRods.includes(k)) {
    const cost = s.brokenRods.includes(k) ? RODS[k]!.replace : g.price;
    if (s.coins < cost) throw Error("金币不足");
    s.coins -= cost;
    if (!s.gear.includes(k)) s.gear.push(k);
    s.brokenRods = s.brokenRods.filter((v) => v !== k);
  }
  s.equipped[g.slot] = k;
}
export function addToTank(s: State, recordId: string) {
  const r = s.records.find((r) => r.id === recordId);
  if (!r) throw Error("鱼获记录不存在");
  if (r.added) throw Error("这尾鱼已经住进鱼缸了");
  if (s.pets.length >= 100) throw Error("鱼缸已住满 100 尾鱼");
  const p = makePet(
    r.species,
    r.length,
    r.source === "photo" ? "实拍鱼获" : "像素钓场",
  );
  r.added = true;
  p.sourceRecordId = r.id;
  s.pets.push(p);
  s.selected = p.id;
  return p;
}
export function settleCast(
  s: State,
  castId: string,
  success: boolean,
  species: SpeciesKey,
  length: number,
  now = Date.now(),
) {
  if (s.settledCasts.includes(castId)) return null;
  s.settledCasts.push(castId);
  s.stats.casts++;
  if (!success) return null;
  const reward = 18 + Math.floor(length / 6) + gearBonus(s).coins;
  s.coins += reward;
  s.stats.catches++;
  const r: CatchRecord = {
    id: id(),
    species,
    length: round1(length),
    weight: Math.max(1, Math.round(Math.pow(length / 45, 3) * 1200)) / 1000,
    at: now,
    source: "game",
    note: "来自像素钓场",
    added: false,
    map: s.activeMap,
  };
  s.records.unshift(r);
  return { record: r, reward };
}
export function rollCatch(map: MapKey, rng = Math.random) {
  const pool = MAPS[map].species;
  const weights = pool.map((k) => [0, 5, 3, 2, 1][RARITY[k].stars]);
  let draw = rng() * weights.reduce((a, b) => a + b, 0);
  let species: SpeciesKey = pool[pool.length - 1];
  for (let i = 0; i < pool.length; i++) {
    draw -= weights[i];
    if (draw < 0) {
      species = pool[i];
      break;
    }
  }
  return {
    species,
    length: round1(SPECIES[species].base * (0.5 + rng() * 0.85)),
  };
}
function hit(
  p: Pet,
  a: ReturnType<typeof petStats>,
  b: ReturnType<typeof petStats>,
  map: MapKey,
  rng: () => number,
) {
  return Math.max(
    5,
    Math.round(
      a.attack * 1.65 -
        b.defense * 0.6 +
        (a.speed > b.speed ? 4 : 0) +
        (p.trait === "thunder" ? 6 + (map === "city" ? 4 : 0) : 0) +
        rng() * 7,
    ),
  );
}
export function startBattle(
 s:State, petId:string, rng=Math.random, now=Date.now()
) {
 const {p,enemy,a,b}=matchGuardian(s,petId,rng,now);
 if(p.growth<100)throw Error("成长达到 100 后才可以参赛");
 return simulateBattle(s,p,enemy,a,b,rng,now);
}
export function matchGuardian(
  s: State,
  petId: string,
  rng = Math.random,
  now = Date.now(),
) {
  if (s.battles.some((b) => !b.claimed && !b.abandoned))
    throw Error("先完成正在进行的对战");
  const p = s.pets.find((p) => p.id === petId);
  if (!p || p.fallen) throw Error("先选择一尾活鱼");

  const species = speciesKeys[Math.floor(rng() * speciesKeys.length)] ?? "bass";
  const enemy = makePet(
    species,
    lengthOf(p) * (0.9 + rng() * 0.2) - 10,
    "水域守卫",
    now,
  );
  const targetLength = lengthOf(p),
    lower = targetLength < 25 ? 3 : targetLength < 55 ? 25 : 55,
    upper = targetLength < 25 ? 24.9 : targetLength < 55 ? 54.9 : 300;
  enemy.baseLength = round1(
    Math.max(Math.max(11, lower), Math.min(upper, enemy.baseLength + 10)) - 10,
  );
  enemy.growth = 100;
  enemy.trait =
    (
      [
        "normal",
        "flame",
        "armor",
        "haste",
        "thunder",
        "frost",
        "star",
      ] as TraitKey[]
    )[Math.floor(rng() * 7)] ?? "normal";
  enemy.name = `${MAPS[s.activeMap].name}守卫`;
  const a = petStats(s, p),
    neutral = {
      ...s,
      equipped: { rod: "rod", reel: "spinning", lure: "minnow" },
    } as State,
    b = petStats(neutral, enemy);
  return {p,enemy,a,b};
}
function simulateBattle(s:State,p:Pet,enemy:Pet,a:ReturnType<typeof petStats>,b:ReturnType<typeof petStats>,rng:()=>number,now:number){
 const petId=p.id;
 let ah = a.hp,
    bh = b.hp;
  const rounds: BattleRound[] = [];
  for (let i = 1; i <= 3; i++) {
    const pd = Math.max(
      3,
      hit(p, a, b, s.activeMap, rng) - (enemy.trait === "frost" ? 6 : 0),
    );
    const ed = Math.max(
      3,
      hit(enemy, b, a, s.activeMap, rng) -
        (p.trait === "frost" ? 6 + (s.activeMap === "frost" ? 4 : 0) : 0),
    );
    const heal =
        p.trait === "star" ? 6 + (s.activeMap === "astral" ? 4 : 0) : 0,
      enemyHeal = enemy.trait === "star" ? 6 : 0;
    ah = Math.max(0, Math.min(a.hp, ah - ed + heal));
    bh = Math.max(0, Math.min(b.hp, bh - pd + enemyHeal));
    rounds.push({
      round: i,
      playerDamage: pd,
      enemyDamage: ed,
      heal,
      enemyHeal,
      playerHp: ah,
      enemyHp: bh,
      effect: p.trait === "normal" ? "水流冲击" : TRAITS[p.trait].name,
    });
    if (ah === 0 || bh === 0) break;
  }
  const win = ah / a.hp >= bh / b.hp;
  const battle: Battle = {
    id: id(),
    petId,
    enemy,
    map: s.activeMap,
    maxHp: a.hp,
    enemyMaxHp: b.hp,
    rounds,
    win,
    reward: win ? 60 : 20,
    claimed: false,
    abandoned: false,
    at: now,
  };
  s.battles.unshift(battle);
  return battle;
}
export function claimBattle(s: State, battleId: string) {
  const b = s.battles.find((b) => b.id === battleId);
  if (!b || b.claimed || b.abandoned) throw Error("本场奖励已领取或对战已结束");
  b.claimed = true;
  s.coins += b.reward;
  if (b.win) s.stats.wins++;
  return b.reward;
}
export function localDay(now = Date.now()) {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
export function dailyReward(s: State, now = Date.now()) {
  const day = localDay(now);
  if (s.stats.daily === day) throw Error("今天已经领取了");
  s.stats.daily = day;
  s.coins += 40;
  s.food.growth += 2;
}
export const MISSIONS = [
  {
    key: "catch3",
    name: "初试锋芒",
    desc: "在像素钓场钓获 3 尾鱼",
    reward: 60,
    progress: (s: State) => s.stats.catches,
    target: 3,
  },
  {
    key: "feed5",
    name: "水下饲育员",
    desc: "累计喂养 5 次",
    reward: 50,
    progress: (s: State) => s.stats.feeds,
    target: 5,
  },
  {
    key: "mutate",
    name: "第一次觉醒",
    desc: "培养 1 尾变异鱼",
    reward: 80,
    progress: (s: State) => s.pets.filter((p) => p.trait !== "normal").length,
    target: 1,
  },
  {
    key: "maps3",
    name: "水域探险家",
    desc: "解锁 3 张水域地图",
    reward: 100,
    progress: (s: State) => s.maps.length,
    target: 3,
  },
];
export function claimMission(s: State, k: string) {
  const m = MISSIONS.find((m) => m.key === k);
  if (!m || s.stats.missions.includes(k) || m.progress(s) < m.target)
    throw Error("还没有完成这项任务");
  s.stats.missions.push(k);
  s.coins += m.reward;
}

// Reconstruct imports explicitly: never merge arbitrary keys into the live save.
export function validateState(input: unknown): State {
  const o = input as any;
  const fail = (): never => {
    throw Error("存档格式不完整或数据不合法，请使用本 App 导出的备份");
  };
  const str = (v: any, max = 500): string =>
    typeof v === "string" && v.length <= max ? v : fail();
  const num = (v: any, min = 0, max = 1e15): number =>
    typeof v === "number" && Number.isFinite(v) && v >= min && v <= max
      ? v
      : fail();
  const int = (v: any, min = 0, max = 1e7): number =>
    Number.isInteger(v) ? num(v, min, max) : fail();
  const bool = (v: any): boolean => (typeof v === "boolean" ? v : fail());
  const key = <T>(v: any, keys: readonly T[]): T =>
    keys.includes(v) ? v : fail();
  const arr = (v: any, max = 10000): any[] =>
    Array.isArray(v) && v.length <= max ? v : fail();
  const tk = Object.keys(TRAITS) as TraitKey[];
  const pet = (p: any): Pet => ({
    ...(p.fallen !== undefined && bool(p.fallen) ? {fallen:true as const} : {}),
    id: str(p.id, 100),
    species: key(p.species, speciesKeys),
    name: str(p.name, 24),
      mod:int(p.mod??0,0,styles.length-1),dye:int(p.dye??0,0,4),
    baseLength: num(p.baseLength, 1, 300),
    ...(p.adultCm !== undefined ? { adultCm: num(p.adultCm, 0, 60) } : {}),
    growth: num(p.growth, 0, 200),
    trait: key(p.trait, tk),
    route: key(p.route, tk),
    points: int(p.points, 0, 3),
    fed: int(p.fed),
    lastFed: num(p.lastFed),
    born: num(p.born),
    source: str(p.source, 100),
    ...(p.sourceRecordId ? { sourceRecordId: str(p.sourceRecordId, 100) } : {}),
  });
  if (!o || o.version !== 1) fail();
  const s: State = {
    version: 1,
    profile: {
      name: str(o.profile?.name, 16),
      created: num(o.profile?.created),
    },
    coins: int(o.coins),
    pets: arr(o.pets, 100).map(pet),
    selected: str(o.selected, 100),
    food: Object.fromEntries(
      foodKeys.map((k) => [k, int(o.food?.[k], 0, 99999)]),
    ) as Record<FoodKey, number>,
    maps: arr(o.maps, mapKeys.length).map((k) => key(k, mapKeys)),
    activeMap: key(o.activeMap, mapKeys),
    gear: arr(o.gear, gearKeys.length).map((k) => key(k, gearKeys)),
    equipped: {
      rod: key(o.equipped?.rod, gearKeys),
      reel: key(o.equipped?.reel, gearKeys),
      lure: key(o.equipped?.lure, gearKeys),
    },
    brokenRods: arr(o.brokenRods ?? [], gearKeys.length).map((k) =>
      key(k, gearKeys),
    ),
    collection: Object.fromEntries(
      Object.entries(o.collection ?? {}).map(([k, v]) => {
        key(k, speciesKeys);
        const entry = v as any;
        return [
          k,
          {
            ids: arr(entry.ids).map((v) => str(v, 100)),
            best: num(entry.best, 1, 300),
            traits: arr(entry.traits, tk.length).map((t) => key(t, tk)),
          },
        ];
      }),
    ),
    ...(o.meal
      ? {
          meal: {
            id: str(o.meal.id, 100),
            food: key(o.meal.food, foodKeys),
            selected: str(o.meal.selected, 100),
          },
        }
      : {}),
    records: arr(o.records).map((r: any) => ({
      id: str(r.id, 100),
      species: key(r.species, speciesKeys),
      length: num(r.length, 1, 300),
      weight: num(r.weight, 0, 500),
      at: num(r.at),
      source: key(r.source, ["game", "photo"] as const),
      ...(r.photoId ? { photoId: str(r.photoId, 100) } : {}),
      note: str(r.note),
      ...(r.spotId ? { spotId: str(r.spotId, 100) } : {}),
      added: bool(r.added),
      map: key(r.map, mapKeys),
    })),
    spots: arr(o.spots, 1000).map((p: any) => ({
      id: str(p.id, 100),
      name: str(p.name, 40),
      lat: num(p.lat, -90, 90),
      lng: num(p.lng, -180, 180),
      note: str(p.note, 200),
    })),
    battles: arr(o.battles, 10000).map((b: any) => ({
      id: str(b.id, 100),
      petId: str(b.petId, 100),
      enemy: pet(b.enemy),
      map: key(b.map, mapKeys),
      maxHp: num(b.maxHp, 1, 10000),
      enemyMaxHp: num(b.enemyMaxHp, 1, 10000),
      rounds: arr(b.rounds, 3).map((r: any) => ({
        round: int(r.round, 1, 3),
        playerDamage: num(r.playerDamage, 0, 10000),
        enemyDamage: num(r.enemyDamage, 0, 10000),
        heal: num(r.heal, 0, 10000),
        enemyHeal: num(r.enemyHeal, 0, 10000),
        playerHp: num(r.playerHp, 0, 10000),
        enemyHp: num(r.enemyHp, 0, 10000),
        effect: str(r.effect, 40),
      })),
      win: bool(b.win),
      reward: key(b.reward, [20, 60] as any) as unknown as number,
      claimed: bool(b.claimed),
      abandoned: bool(b.abandoned),
      at: num(b.at),
    })),
    settledCasts: arr(o.settledCasts).map((v) => str(v, 100)),
    stats: {
      casts: int(o.stats?.casts),
      catches: int(o.stats?.catches),
      feeds: int(o.stats?.feeds),
      wins: int(o.stats?.wins),
      daily: str(o.stats?.daily, 30),
      missions: arr(o.stats?.missions, 4).map((k) =>
        key(
          k,
          MISSIONS.map((m) => m.key),
        ),
      ),
    },
    settings: {
      sound: bool(o.settings?.sound),
      reducedMotion: bool(o.settings?.reducedMotion),
    },
  };
  if (
    !s.pets.length ||
    !s.pets.some((p) => !p.fallen && p.id === s.selected) ||
    !s.maps.includes("reed") ||
    !s.maps.includes(s.activeMap)
  )
    fail();
  for (const slot of ["rod", "reel", "lure"] as GearSlot[])
    if (
      !s.gear.includes(s.equipped[slot]) ||
      GEAR[s.equipped[slot]].slot !== slot
    )
      fail();
  if (
    s.brokenRods.some((k) => GEAR[k].slot !== "rod" || !s.gear.includes(k)) ||
    new Set(s.brokenRods).size !== s.brokenRods.length
  )
    fail();
  if (o.room) s.room = validateRoom(s, o.room);
  if (s.meal && !s.pets.some((p) => !p.fallen && p.id === s.meal!.selected)) fail();
  for (const r of s.records) {
    const entry = (s.collection[r.species] ??= {
      ids: [],
      best: r.length,
      traits: [],
    });
    if (!entry.ids.includes(r.id)) entry.ids.push(r.id);
    entry.best = Math.max(entry.best, r.length);
  }
  for (const p of s.pets) {
    const entry = s.collection[p.species];
    if (entry && p.trait !== "normal" && !entry.traits.includes(p.trait))
      entry.traits.push(p.trait);
  }
  for (const list of [s.pets, s.records, s.spots, s.battles])
    if (new Set(list.map((v) => v.id)).size !== list.length) fail();
  if (
    s.battles.some(
      (b) => !s.pets.some((p) => p.id === b.petId) || !b.rounds.length,
    ) ||
    s.battles.filter((b) => !b.claimed && !b.abandoned).length > 1
  )
    fail();
  if (s.battles.some((b) => b.reward !== (b.win ? 60 : 20))) fail();
  return s;
}
