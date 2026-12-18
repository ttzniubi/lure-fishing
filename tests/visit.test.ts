import { describe, it, expect } from "vitest";
import { initialScene, transition, snapshot, duration } from "../src/heist";
import { fighter, turn, moveInfo } from "../src/combat";
import { initialState, validateState } from "../src/domain";
import { fishRuns } from "../src/fish-art";
import { speciesKeys } from "../src/data";

describe("aquarium visits", () => {
  const start = initialScene();
  const net = transition(start, { cmd: "net", target: 1, step: 0 }, 3);
  const food = transition(start, { cmd: "bait", target: 1, step: 0 }, 3);
  const ready = transition(net, "timeout", 3);
  const escape = transition(ready, { cmd: "pull", target: 1, step: 2 }, 3);
  it("permits capture without ever fighting and locks the chosen fish", () => {
    expect(net.phase).toBe("approach");
    expect(transition(net, { cmd: "pull", target: 1, step: 1 }, 3)).toBe(net);
    expect(transition(ready, { cmd: "pull", target: 0, step: 2 }, 3)).toBe(
      ready,
    );
    expect(escape.phase).toBe("escape");
    expect(transition(escape, "scatter", 3)).toBe(escape);
    expect(transition(escape, "timeout", 3)).toMatchObject({
      target: 1,
      phase: "caught",
    });
  });
  it("allows one scare and rejects a replay", () => {
    const ret = transition(net, "scatter", 3);
    expect(ret.ward).toBe(false);
    expect(transition(ret, { cmd: "net", target: 1, step: 0 }, 3)).toBe(ret);
    const second = transition(
      ret,
      { cmd: "bait", target: 2, step: ret.step },
      3,
    );
    expect(transition(second, "scatter", 3)).toBe(second);
    expect(
      transition(second, { cmd: "pull", step: second.step, target: 2 }, 3),
    ).toBe(second);
  });
  it("requires active pursuit before the owner can opt into a battle", () => {
    expect(transition(start, "guard", 3)).toBe(start);
    for (const s of [food, net, ready, escape]) {
      const fight = transition(s, "guard", 3);
      expect(fight.phase).toBe("fight");
      expect(transition(fight, "timeout", 3)).toBe(fight);
    }
  });
  it("keeps distinct capture windows and caps missed attempts", () => {
    expect(duration(net)).toBeLessThan(duration(food));
    expect(duration(ready)).toBeLessThan(
      duration(transition(food, "timeout", 3)),
    );
    let s = start;
    for (let i = 0; i < 3; i++) {
      s = transition(s, { cmd: "bait", target: 2, step: s.step }, 3);
      s = transition(transition(s, "timeout", 3), "timeout", 3);
      expect(snapshot(s, 3)).toBe(true);
    }
    expect(s.phase).toBe("safe");
  });
  it("rejects invalid targets and phases", () => {
    expect(snapshot({ ...food, target: 10 }, 3)).toBe(false);
    expect(snapshot({ ...food, phase: "wow" }, 3)).toBe(false);
    expect(transition(start, { cmd: "bait", target: -1, step: 0 }, 3)).toBe(
      start,
    );
  });
});
describe("mechanical conversions", () => {
  const unit = (mod: number) => ({
    ...fighter({
      species: "pike",
      trait: "normal",
      hp: 160,
      attack: 20,
      speed: 14,
      defense: 10,
      mod,
    }),
    energy: 4,
  });
  it("changes damage, dodge charge and cooldowns with no client asymmetry", () => {
    expect(turn(unit(5), unit(0), 0, 0)[1].hp).toBe(
      turn(unit(0), unit(0), 0, 0)[1].hp - 5,
    );
    expect(turn(unit(6), unit(0), 5, 0)[1].hp).toBe(
      turn(unit(0), unit(0), 5, 0)[1].hp - 16,
    );
    expect(turn(unit(5), unit(7), 0, 2)[1].hp).toBe(160);
    expect(turn({ ...unit(7), energy: 0 }, unit(6), 2, 0)[0].energy).toBe(2);
    for (const i of [0, 2, 5])
      for (const j of [1, 2, 5])
        expect(turn(unit(6), unit(7), i, j)).toEqual(
          turn(unit(7), unit(6), j, i).reverse(),
        );
    expect(moveInfo(6, 5)[0]).toBe("火箭齐射");
  });
  it("preserves the chassis, draws every species in five poses and stays inside the sprite", () => {
    for (const mod of [5, 6, 7]) {
      const s = initialState("访客");
      s.pets[0].mod = mod;
      expect(validateState(JSON.parse(JSON.stringify(s))).pets[0].mod).toBe(
        mod,
      );
      for (const k of speciesKeys)
        for (let frame = 0; frame < 5; frame++) {
          const pixels = fishRuns(k, frame, "normal", mod, 4);
          expect(
            pixels.every(
              ([x, y, w]) => x >= 0 && x + w <= 80 && y >= 0 && y < 40,
            ),
          ).toBe(true);
        }
    }
  });
});
