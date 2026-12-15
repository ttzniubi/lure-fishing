import { describe, it, expect } from "vitest";
import {
  initialState,
  feed,
  buyFood,
  unlockMap,
  buyEquip,
  lengthOf,
  fishWidth,
  addToTank,
  settleCast,
  startBattle,
  claimBattle,
  validateState,
  dailyReward,
  claimMission,
  gearBonus,
  petStats,
} from "../src/domain";
describe("独立养成与经济", () => {
  it("每尾鱼有独立成长；相同路线三点觉醒，基础食不重置", () => {
    const s = initialState("测试");
    const p = s.pets[0],
      before = lengthOf(p);
    feed(s, p.id, "shrimp");
    feed(s, p.id, "growth");
    feed(s, p.id, "shrimp");
    expect(p.points).toBe(2);
    expect(p.trait).toBe("normal");
    buyFood(s, "shrimp");
    feed(s, p.id, "shrimp");
    expect(p.trait).toBe("flame");
    expect(lengthOf(p)).toBeGreaterThan(before);
    expect(s.food.shrimp).toBe(0);
    expect(s.stats.feeds).toBe(4);
  });
  it("换特殊路线从一点开始；虹晶只加强已有路线", () => {
    const s = initialState("测试"),
      p = s.pets[0];
    feed(s, p.id, "prism");
    expect(p.points).toBe(0);
    feed(s, p.id, "shrimp");
    feed(s, p.id, "shell");
    expect(p.route).toBe("armor");
    expect(p.points).toBe(1);
    buyFood(s, "prism");
    feed(s, p.id, "prism");
    expect(p.trait).toBe("armor");
    expect(p.points).toBe(3);
  });
  it("鱼食用尽与金币不足不会产生负数", () => {
    const s = initialState("测试"),
      p = s.pets[0];
    s.food.growth = 0;
    expect(() => feed(s, p.id, "growth")).toThrow();
    expect(p.growth).toBe(0);
    s.coins = 1;
    expect(() => buyFood(s, "prism")).toThrow();
    expect(s.coins).toBe(1);
    expect(() => buyFood(s, "growth", -1)).toThrow();
  });
  it("成长封顶，体长保持真实差别，原始鱼获不随养成改变", () => {
    const s = initialState("测试");
    const reward = settleCast(s, "once", true, "yellowcheek", 80)!;
    const p = addToTank(s, reward.record.id);
    p.growth = 199;
    feed(s, p.id, "growth");
    expect(p.growth).toBe(200);
    expect(lengthOf(p)).toBe(100);
    expect(reward.record.length).toBe(80);
    expect(fishWidth(80)).toBeGreaterThan(fishWidth(12) * 2);
  });
  it("入缸与钓鱼奖励均只结算一次", () => {
    const s = initialState("测试");
    const r = settleCast(s, "one", true, "bass", 40)!;
    const coins = s.coins;
    expect(settleCast(s, "one", true, "bass", 40)).toBeNull();
    expect(s.coins).toBe(coins);
    expect(s.records).toHaveLength(1);
    addToTank(s, r.record.id);
    expect(() => addToTank(s, r.record.id)).toThrow();
    expect(s.pets).toHaveLength(2);
  });
  it("失手也结算竿次，不发鱼与金币", () => {
    const s = initialState("测试");
    settleCast(s, "miss", false, "bass", 40);
    expect(s.stats.casts).toBe(1);
    expect(s.stats.catches).toBe(0);
    expect(s.coins).toBe(180);
    expect(s.records).toHaveLength(0);
  });
  it("地图扣款一次，装备共鸣影响成长和战斗", () => {
    const s = initialState("测试");
    unlockMap(s, "city");
    const coins = s.coins;
    unlockMap(s, "city");
    expect(s.coins).toBe(coins);
    s.coins = 1000;
    buyEquip(s, "lightrod");
    buyEquip(s, "spoon");
    expect(gearBonus(s).growth).toBe(5);
    const p = s.pets[0];
    s.activeMap = "reed";
    feed(s, p.id, "growth");
    expect(p.growth).toBe(27);
    p.trait = "flame";
    expect(petStats(s, p, "lava").attack - petStats(s, p, "reed").attack).toBe(
      4,
    );
  });
  it("每日补给和任务防重复领取", () => {
    const s = initialState("测试");
    dailyReward(s, 1800000000000);
    const coins = s.coins;
    expect(() => dailyReward(s, 1800000000000)).toThrow();
    expect(s.coins).toBe(coins);
    s.stats.feeds = 5;
    claimMission(s, "feed5");
    expect(() => claimMission(s, "feed5")).toThrow();
  });
});
describe("单机竞技与存档完整性", () => {
  it("极小体长和组别边缘的 NPC 保持同组且存档可恢复", () => {
    for (const length of [1, 14.9, 15, 44.9, 45, 280]) {
      const s = initialState("小鱼");
      s.pets[0].baseLength = length;
      s.pets[0].growth = 100;
      for (const rng of [() => 0, () => 0.99]) {
        const next = structuredClone(s);
        const b = startBattle(next, next.selected, rng);
        const playerLength = lengthOf(next.pets[0]),
          enemyLength = lengthOf(b.enemy);
        const group = (n: number) => (n < 25 ? 0 : n < 55 ? 1 : 2);
        expect(group(enemyLength)).toBe(group(playerLength));
        expect(() => validateState(next)).not.toThrow();
      }
    }
  });
  it("幼鱼不能比赛，参赛者按体长匹配；退出不发奖", () => {
    const s = initialState("测试"),
      p = s.pets[0];
    expect(() => startBattle(s, p.id)).toThrow();
    p.growth = 100;
    const b = startBattle(s, p.id, () => 0.5);
    expect(lengthOf(b.enemy)).toBeCloseTo(lengthOf(p), 0);
    expect(b.rounds.length).toBeLessThanOrEqual(3);
    expect(() => startBattle(s, p.id)).toThrow();
    b.abandoned = true;
    expect(() => claimBattle(s, b.id)).toThrow();
  });
  it("刷新后可以恢复对战，领取最多一次", () => {
    const s = initialState("测试");
    s.pets[0].growth = 120;
    const b = startBattle(s, s.selected, () => 0.4);
    const recovered = validateState(JSON.parse(JSON.stringify(s)));
    const coins = recovered.coins;
    claimBattle(recovered, b.id);
    expect(recovered.coins).toBe(coins + b.reward);
    expect(() => claimBattle(recovered, b.id)).toThrow();
    expect(validateState(recovered).battles[0].claimed).toBe(true);
  });
  it("拒绝负资产、无效装备、伪造奖励、重复鱼ID和不完整存档", () => {
    const s = initialState("测试");
    expect(() => validateState({ ...s, coins: -1 })).toThrow();
    expect(() =>
      validateState({
        ...s,
        equipped: { rod: "spinning", reel: "spinning", lure: "minnow" },
      }),
    ).toThrow();
    expect(() =>
      validateState({ ...s, pets: [s.pets[0], s.pets[0]] }),
    ).toThrow();
    expect(() => validateState({ version: 1 })).toThrow();
    s.pets[0].growth = 100;
    startBattle(s, s.selected);
    s.battles[0].reward = 999;
    expect(() => validateState(s)).toThrow();
  });
  it("拒绝非有限尺寸，丢弃未知字段，日期可保存", () => {
    const s = initialState("测试");
    expect(validateState(s).profile.created).toBe(s.profile.created);
    expect(() =>
      validateState({ ...s, pets: [{ ...s.pets[0], growth: NaN }] }),
    ).toThrow();
    expect(
      (validateState({ ...s, unknown: { admin: true } }) as any).unknown,
    ).toBeUndefined();
  });
});
