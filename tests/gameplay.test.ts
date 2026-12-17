import { rig, lurePose } from "../src/rig";
import { arrange, roomState } from "../src/room";
import { gearKeys, GEAR } from "../src/data";
import { mealGrowth, lengthOf } from "../src/domain";
import { describe, it, expect } from "vitest";
import { Aquarium } from "../src/aquarium";
import { foodKeys } from "../src/data";
import { foodPixels, FOOD_SIZE } from "../src/food-art";
import { advanceFood, edible, portion, WATERLINE } from "../src/food-motion";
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
import { mapKeys, speciesKeys, MAPS, TRAITS, type TraitKey } from "../src/data";
import { fishRuns, CELL_H, CELL_W } from "../src/fish-art";
describe("G02 species art", () => {
  it("all species have distinct silhouettes even when the codex hides their colors", () => {
    const masks = speciesKeys.map((k) => {
      const mask = new Uint8Array(CELL_W * CELL_H);
      for (const [x, y, width] of fishRuns(k))
        mask.fill(1, y * CELL_W + x, y * CELL_W + x + width);
      return mask.join("");
    });
    expect(new Set(masks).size).toBe(speciesKeys.length);
  });
  it("all 70 forms have five distinct poses in bounds and a stable head", () => {
    for (const species of speciesKeys) {
      const forms = new Set<string>();
      for (const trait of Object.keys(TRAITS) as TraitKey[]) {
        const poses = [0, 1, 2, 3, 4].map((frame) =>
          fishRuns(species, frame, trait),
        );
        expect(new Set(poses.map((p) => JSON.stringify(p))).size).toBe(5);
        expect(
          poses.every((p) =>
            p.every(
              ([x, y, w, c]) =>
                x >= 0 &&
                y >= 0 &&
                x + w <= CELL_W &&
                y < CELL_H &&
                /^#[a-f0-9]{6}$/i.test(c),
            ),
          ),
        ).toBe(true);
        expect(
          new Set(poses.map((p) => JSON.stringify(p.filter(([x]) => x >= 60))))
            .size,
        ).toBe(1);
        forms.add(JSON.stringify(poses[0]));
      }
      expect(forms.size).toBe(7);
    }
  });
});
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
    a.serve("growth");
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
    a.serve("shrimp");
    for (let i = 0; i < 360; i++) a.step(0.033, true);
    expect(a.eaten).toHaveLength(12);
  });
});

describe("G03 fish food drop and impact", () => {
  it("eight unique sprite masks with valid palettes and articulated wing/tail frames", () => {
    const art = foodKeys.map((k) => foodPixels(k));
    expect(
      new Set(
        art.map((sprite) => sprite.map(([x, y]) => x + "," + y).join("|")),
      ).size,
    ).toBe(8);
    for (const key of foodKeys)
      for (const moving of [true, false]) {
        expect(
          foodPixels(key, moving).every(
            ([x, y, c]) =>
              x >= 0 &&
              x < FOOD_SIZE &&
              y >= 0 &&
              y < FOOD_SIZE &&
              /^#[a-f0-9]{6}$/i.test(c),
          ),
        ).toBe(true);
      }
    for (const key of ["fly", "shrimp"] as const)
      expect(foodPixels(key, true)).not.toEqual(foodPixels(key));
  });
  it("each food reaches its designated landing point, then follows a distinct trajectory independent of frame time", () => {
    const samples = foodKeys.map((food) => {
      const p = portion(food, 400, 0, () => 0.5);
      advanceFood(p, p.flight - 0.01, false);
      expect(p.y).toBeLessThan(WATERLINE);
      expect(edible(p)).toBe(false);
      advanceFood(p, 0.01, false);
      expect(p.x).toBeCloseTo(p.hitX);
      expect(p.y).toBeCloseTo(WATERLINE);
      expect(edible(p)).toBe(false);
      const fast = { ...p };
      for (let i = 0; i < 48; i++) advanceFood(p, 1 / 60, false);
      for (let i = 0; i < 16; i++) advanceFood(fast, 1 / 20, false);
      expect(p.y).toBeCloseTo(fast.y);
      expect(p.x).toBeCloseTo(fast.x);
      return Math.round(p.y * 100);
    });
    expect(new Set(samples).size).toBe(8);
    expect(samples[foodKeys.indexOf("shell")]).toBe(Math.max(...samples));
  });
  it("the fly skips twice, jelly bounces once and solid food does not bounce", () => {
    for (const key of foodKeys) {
      const p = portion(key, 400, 0, () => 0.5);
      advanceFood(p, p.flight, false);
      let skips = 0,
        above = false;
      for (let i = 0; i < 130; i++) {
        advanceFood(p, 0.01, false);
        const now = p.y < WATERLINE - 0.1;
        if (now && !above) skips++;
        if (now) expect(edible(p)).toBe(false);
        above = now;
      }
      expect(skips).toBe(key === "fly" ? 2 : key === "prism" ? 1 : 0);
      expect(edible(p)).toBe(true);
    }
  });
  it("each of the eight foods awards exactly twelve bites once with reduced motion on or off", () => {
    for (const key of foodKeys)
      for (const reduced of [false, true]) {
        const school = new Aquarium(() => 0.5);
        school.add("one", 120, 9, 0);
        school.add("two", 135, 12, 1);
        expect(school.serve(key)).toBe(true);
        expect(school.serve(key)).toBe(false);
        let completed = 0;
        for (let i = 0; i < 390; i++) {
          const event = school.step(1 / 30, reduced);
          if (event) {
            completed++;
            expect(event).toHaveLength(12);
          }
          expect(
            school.pellets.every((p) => !p.eaten || p.wetTime >= 0.22),
          ).toBe(true);
          if (reduced)
            expect(school.pellets.every((p) => p.spin === 0)).toBe(true);
        }
        expect(completed).toBe(1);
      }
  });
});
describe("G04 fishing, display room and fish", () => {
  it("uses eight different tap/charge profiles, two retrieval speeds and three trajectories", () => {
    const s = initialState("tester");
    const rods = gearKeys
      .filter((k) => GEAR[k].slot === "rod")
      .map((rod) => rig({ ...s.equipped, rod }));
    expect(new Set(rods.map((r) => r.charge)).size).toBe(8);
    expect(new Set(rods.map((r) => r.bend)).size).toBe(8);
    const a = rig(s.equipped),
      b = rig({ ...s.equipped, reel: "baitcaster" });
    expect(a.target).toBe(3);
    expect(b.target).toBe(2);
    expect(b.speed).toBeLessThan(a.speed);
    expect(
      new Set(
        gearKeys
          .filter((k) => GEAR[k].slot === "lure")
          .map((k) => lurePose(k, 1300, 300, 15).y),
      ).size,
    ).toBe(3);
  });
  it("keeps owned equipment unique and separate from loadout, moves, removes and reloads", () => {
    const s = initialState("tester");
    buyEquip(s, "baitcaster");
    arrange(s, "baitcaster", 4);
    arrange(s, "baitcaster", 5);
    expect(roomState(s).slots.filter((x) => x === "baitcaster")).toHaveLength(
      1,
    );
    expect(roomState(s).slots[4]).toBe("trophy");
    arrange(s, null, 5);
    expect(validateState(s).room!.slots[5]).toBeNull();
    expect(s.equipped.reel).toBe("baitcaster");
    expect(() => arrange(s, "abyssrod", 6)).toThrow();
  });
  it("previews each bite without mutating the pet and persists adult size only once", () => {
    const s = initialState("test"),
      p = s.pets[0];
    p.growth = 200;
    const baseline = lengthOf(p),
      m = beginMeal(s, "growth");
    const changes = Array.from(
      { length: 12 },
      (_, i) => mealGrowth(s, p, "growth", (i + 1) / 12).length,
    );
    expect(new Set(changes).size).toBe(12);
    expect(lengthOf(p)).toBe(baseline);
    finishMeal(s, m);
    expect(finishMeal(s, m)).toBeNull();
    expect(lengthOf(validateState(s).pets[0])).toBeCloseTo(baseline + 1.2);
  });
  it("runs tricks then interrupts them on feeding", () => {
    const school = new Aquarium(() => 0.3);
    const p = school.add("p", 160, 10, 0);
    for (const k of ["loop", "leap", "school", "chase"] as const) {
      school.trick("p", k);
      expect(p.mood).toBe(k);
      for (let n = 0; n < 120; n++) school.step(0.04);
      expect(p.play).toBeUndefined();
    }
    school.trick("p", "loop");
    school.serve("ice");
    expect(p.play).toBeUndefined();
  });
  it("gives all six awakenings new silhouettes", () => {
    for (const species of speciesKeys) {
      const masks = Object.keys(TRAITS).map((t) => {
        const m = new Uint8Array(CELL_W * CELL_H);
        for (const [x, y, w] of fishRuns(species, 0, t as TraitKey))
          m.fill(1, y * CELL_W + x, y * CELL_W + x + w);
        return m.join("");
      });
      expect(new Set(masks).size).toBe(7);
    }
  });
});
