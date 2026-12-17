import { describe, it, expect } from "vitest";
import { Aquarium } from "../src/aquarium";
import {
  initialState,
  beginMeal,
  finishMeal,
  validateState,
  settleFishing,
  buyEquip,
  rodReady,
  salvageRod,
  makePet,
} from "../src/domain";
import { mapKeys, speciesKeys, MAPS } from "../src/data";
describe("V2 food, collection and rod lifecycle", () => {
  it("one meal reserves once, distributes growth to actual eaters and settles only once", () => {
    const s = initialState("V2");
    const other = makePet("perch", 24, "test");
    s.pets.push(other);
    const inventory = s.food.shrimp,
      meal = beginMeal(s, "shrimp");
    expect(s.food.shrimp).toBe(inventory - 1);
    expect(() => beginMeal(s, "shrimp")).toThrow();
    finishMeal(s, meal, [
      ...Array(6).fill(s.selected),
      ...Array(6).fill(other.id),
    ]);
    expect(s.pets[0].growth).toBe(8.5);
    expect(other.growth).toBe(8.5);
    expect(s.pets[0].points).toBe(1);
    expect(other.points).toBe(1);
    expect(s.stats.feeds).toBe(1);
    expect(s.meal).toBeUndefined();
    expect(finishMeal(s, meal)).toBeNull();
    expect(s.food.shrimp).toBe(inventory - 1);
  });
  it("pending meal can recover after reload; malformed or stale IDs cannot settle twice", () => {
    const s = initialState("V2"),
      meal = beginMeal(s, "growth");
    const restored = validateState(JSON.parse(JSON.stringify(s)));
    finishMeal(restored, meal);
    expect(restored.pets[0].growth).toBe(22);
    expect(restored.food.growth).toBe(4);
    expect(finishMeal(restored, meal)).toBeNull();
    expect(() =>
      validateState({ ...s, meal: { ...s.meal, selected: "missing" } }),
    ).toThrow();
  });
  it("only overloaded failed reeling breaks a rod, replacement costs coins and is idempotent", () => {
    const s = initialState("V2");
    expect(settleFishing(s, "small", false, "bass", 30, true).broken).toBe(
      false,
    );
    expect(
      settleFishing(s, "missed-bite", false, "pike", 90, false).broken,
    ).toBe(false);
    expect(settleFishing(s, "huge", false, "pike", 90, true).broken).toBe(true);
    expect(rodReady(s)).toBe(false);
    const coins = s.coins;
    buyEquip(s, "rod");
    expect(rodReady(s)).toBe(true);
    expect(s.coins).toBe(coins - 20);
    expect(settleFishing(s, "huge", false, "pike", 90, true).broken).toBe(
      false,
    );
    expect(s.brokenRods).toEqual([]);
  });
  it("successful huge catch never breaks, zero-coin player can recover without minting money", () => {
    const s = initialState("V2");
    expect(settleFishing(s, "huge-win", true, "pike", 90, true).broken).toBe(
      false,
    );
    s.brokenRods = ["rod"];
    s.coins = 7;
    salvageRod(s);
    expect(s.coins).toBe(0);
    expect(rodReady(s)).toBe(true);
    expect(() => salvageRod(s)).toThrow();
  });
  it("old saves gain new fields, discover all species and keep collection when journal is deleted", () => {
    const s = initialState("old");
    settleFishing(s, "pike", true, "pike", 75, false);
    const old = JSON.parse(JSON.stringify(s));
    delete old.brokenRods;
    delete old.collection;
    const upgraded = validateState(old);
    expect(upgraded.collection.pike!.best).toBe(75);
    upgraded.records = [];
    expect(validateState(upgraded).collection.pike!.ids).toHaveLength(1);
    expect(speciesKeys).toHaveLength(10);
    expect(mapKeys).toHaveLength(8);
    expect(new Set(mapKeys.flatMap((k) => [...MAPS[k].species]))).toEqual(
      new Set(speciesKeys),
    );
  });
});
describe("V2 steering simulation", () => {
  it("a tap changes behaviour without teleporting; positions remain bounded at varied frame times", () => {
    const a = new Aquarium(() => 0.5),
      f = a.add("a", 100, 12, 0),
      x = f.x;
    expect(a.tease("a")).toBe("curious");
    expect(f.x).toBe(x);
    expect(a.tease("a")).toBe("dart");
    for (let i = 0; i < 1000; i++) a.step(i % 2 ? 0.016 : 0.05);
    expect(f.x).toBeGreaterThanOrEqual(62);
    expect(f.x).toBeLessThanOrEqual(738);
    expect(Number.isFinite(f.y)).toBe(true);
  });
  it("food falls, more than one fish can win food, and each pellet is consumed once", () => {
    let seed = 12;
    const rng = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const a = new Aquarium(rng);
    for (let i = 0; i < 4; i++) a.add(String(i), 90, 12 + i, i);
    a.serve(0xabcdef);
    const firstY = a.pellets[0].y;
    a.step(0.03);
    expect(a.pellets[0].y).toBeGreaterThan(firstY);
    let result: string[] | null = null;
    for (let i = 0; i < 400 && !result; i++) result = a.step(0.033);
    expect(result).toHaveLength(12);
    expect(new Set(result).size).toBeGreaterThan(1);
    expect(a.step(0.033)).toBeNull();
    expect(a.eaten).toHaveLength(12);
  });
  it("reduced motion pauses idle swimming but leaves explicit feeding usable", () => {
    const a = new Aquarium(() => 0.5),
      f = a.add("a", 90, 12, 0),
      x = f.x;
    for (let i = 0; i < 30; i++) a.step(0.033, true);
    expect(f.x).toBe(x);
    a.serve(0xff0000);
    for (let i = 0; i < 360; i++) a.step(0.033, true);
    expect(a.eaten).toHaveLength(12);
  });
});
