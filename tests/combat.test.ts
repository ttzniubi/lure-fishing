import { describe, it, expect } from "vitest";
import { fighter, turn, legal } from "../src/combat";
const f = () =>
  fighter({
    species: "trout",
    trait: "normal",
    attack: 20,
    defense: 11,
    hp: 130,
    speed: 10,
  });
describe("player duels", () => {
  it("reflects, dodges and enforces cooldowns", () => {
    const [a, b] = turn(f(), f(), 0, 1);
    expect(a.hp).toBeLessThan(130);
    expect(b.hp).toBe(130);
    expect(legal(b, 1)).toBe(false);
    expect(turn(f(), f(), 2, 0)[0].hp).toBe(130);
    expect(legal(a, 5)).toBe(false);
  });
  it("spends energy to clear venom and heal", () => {
    const [a, b] = turn(f(), f(), 0, 3);
    expect(a.poison).toBe(2);
    const [c] = turn(a, b, 4, 1);
    expect(c.poison).toBe(0);
    expect(c.hp).toBeGreaterThan(a.hp);
    expect(c.energy).toBe(0);
  });
  it("keeps both clients in sync across every skill pair", () => {
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) {
        const a = { ...f(), energy: 4 },
          b = { ...f(), energy: 4, attack: 26 };
        expect(turn(a, b, i, j)).toEqual(turn(b, a, j, i).reverse());
      }
  });
});
