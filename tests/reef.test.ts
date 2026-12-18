import { it, expect } from "vitest";
import {
  initialState,
  validateState,
  petStats,
  settleCast,
} from "../src/domain";
import { mapKeys } from "../src/data";
import { fishRuns } from "../src/fish-art";
import { inWater, tides } from "../src/waters";
import { turn, fighter, legal } from "../src/combat";
it("keeps small game fish weights at gram precision", () => {
  const s = initialState("小溪");
  const c = settleCast(s, "demo", true, "palechub", 8.7);
  expect(c?.record.weight).toBe(0.009);
  expect(validateState(JSON.parse(JSON.stringify(s))).records[0].weight).toBe(
    0.009,
  );
});
it("keeps names, skin, growth, dye and stats through save and restore", () => {
  const s = initialState("溪流");
  const pet = s.pets[0];
  const before = petStats(s, pet);
  Object.assign(pet, { name: "冰河", mod: 2, dye: 4 });
  const v = validateState(JSON.parse(JSON.stringify(s))).pets[0];
  expect(v.name).toBe("冰河");
  expect(v.mod).toBe(2);
  expect(v.dye).toBe(4);
  expect(petStats(s, v).defense).toBe(before.defense + 5);
  expect(fishRuns(v.species, 1, v.trait, 2, 4)).not.toEqual(
    fishRuns(v.species, 1, v.trait),
  );
});
it("all eight waters have distinct reachable reeling rules", () => {
  const paths = mapKeys.map((map) => {
    const path = Array.from({ length: 200 }, (_, i) =>
      tides(map, i * 50, 400, 0.46, 0.22, 1, i * 50),
    );
    expect(path.some((p) => inWater(map, p.marker, p.zone, p.zoneWidth))).toBe(
      true,
    );
    expect(
      path.every((p) => p.zoneWidth >= 0.12 && p.marker <= 1 && p.marker >= 0),
    ).toBe(true);
    return JSON.stringify(path);
  });
  expect(new Set(paths).size).toBe(8);
  expect(inWater("crystal", 0.75, 0.25, 0.2)).toBe(true);
  expect(inWater("reed", 0.75, 0.25, 0.2)).toBe(false);
});
it("pays for special attacks and applies finisher bonuses symmetrically", () => {
  const a = {
    ...fighter({
      species: "bass",
      trait: "normal",
      attack: 18,
      defense: 8,
      speed: 9,
      hp: 140,
    }),
    energy: 4,
  };
  const x = turn(a, a, 0, 0)[1],
    y = turn({ ...a, last: 2 }, a, 0, 0)[1];
  expect(x.hp - y.hp).toBe(10);
  const [user, target] = turn(a, { ...a, poison: 1 }, 5, 0);
  expect(turn(a, a, 5, 0)[1].hp - target.hp).toBe(19);
  expect(legal(user, 5)).toBe(false);
  expect(turn({ ...a, poison: 1 }, a, 0, 5).reverse()).toEqual([user, target]);
});
