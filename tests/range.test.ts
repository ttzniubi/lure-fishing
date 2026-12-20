import { it, expect } from "vitest";
import { initialState, validateState } from "../src/domain";
import { speciesKeys } from "../src/data";
import { styles } from "../src/styles-fish";
import { moveInfo, turn, fighter } from "../src/combat";
import { fishRuns } from "../src/fish-art";
import { practiceDamage } from "../src/tank-range";
it("persists prism equipment and renders all five swimming poses for every species", () => {
  const state = initialState("小溪");
  Object.assign(state.pets[0], { mod: 8, dye: 3 });
  expect(validateState(JSON.parse(JSON.stringify(state))).pets[0].mod).toBe(8);
  for (const species of speciesKeys)
    for (let frame = 0; frame < 5; frame++) {
      const pixels = fishRuns(species, frame, "normal", 8, 3);
      expect(pixels.some(([_x, _y, _w, c]) => c === "#c94afc")).toBe(true);
      expect(
        pixels.every(([x, y, w]) => x >= 0 && x + w <= 80 && y >= 0 && y < 40),
      ).toBe(true);
    }
});
it("gives the laser a 40% armor bypass, respecting dodge and counter", () => {
  const basic = fighter({
    species: "pike",
    attack: 25,
    speed: 14,
    hp: 140,
    defense: 20,
    trait: "normal",
  });
  const laser = { ...basic, mod: 8 };
  expect(moveInfo(8, 0)[0]).toBe("聚能激光");
  expect(turn(laser, basic, 0, 0)[1].hp).toEqual(
    turn(basic, { ...basic, defense: 12 }, 0, 0)[1].hp,
  );
  expect(turn(laser, basic, 0, 2)[1].hp).toEqual(140);
  expect(turn(laser, basic, 0, 1)[1].hp).toEqual(140);
  expect(turn(laser, basic, 0, 1)[0].hp).toBeLessThan(140);
  expect(turn(laser, basic, 0, 0)).toEqual(turn(basic, laser, 0, 0).reverse());
});
it("keeps all practice hits off the saved pets and inventory", () => {
  const s = initialState("小溪");
  for (let mod = 0; mod < styles.length; mod++) {
    s.pets[0].mod = mod;
    const before = JSON.stringify(s);
    expect(practiceDamage(s, 10)).toBeGreaterThan(0);
    expect(JSON.stringify(s)).toEqual(before);
  }
});
