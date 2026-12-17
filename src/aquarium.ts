import type { FoodKey } from "./data";
import { advanceFood, edible, portion, type Pellet } from "./food-motion";
// Frame-rate independent steering. Kept separate from Phaser for save/behaviour tests.
export type Trick = "loop" | "leap" | "chase" | "school";
export interface Swimmer {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  width: number;
  speed: number;
  until: number;
  mood: "cruise" | "curious" | "dart" | "feeding" | "munch" | Trick;
  reacts: number;
  play?: {
    kind: Trick;
    start: number;
    end: number;
    cx: number;
    cy: number;
    index: number;
  };
  bites?: number;
}
const clamp = (n: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, n));
export class Aquarium {
  fish: Swimmer[] = [];
  pellets: Pellet[] = [];
  eaten: string[] = [];
  time = 0;
  meal = false;
  mealAge = 0;
  constructor(public rng = Math.random) {}
  add(id: string, width: number, speed: number, i: number) {
    const f: Swimmer = {
      id,
      x: 120 + ((i * 173) % 550),
      y: 165 + ((i * 79) % 220),
      vx: 12,
      vy: 0,
      tx: 0,
      ty: 0,
      width,
      speed: 30 + speed * 2,
      until: 0,
      mood: "cruise",
      reacts: 0,
    };
    this.fish.push(f);
    this.wander(f);
    return f;
  }
  wander(f: Swimmer) {
    const edge = Math.min(340, f.width / 2 + 20);
    f.tx = edge + this.rng() * (800 - edge * 2);
    const halfHeight = f.width * 0.22;
    f.ty = 126 + halfHeight + this.rng() * (298 - 2 * halfHeight);
    f.until = this.time + 2 + this.rng() * 4;
  }
  tease(id: string, x?: number, y?: number) {
    const f = this.fish.find((f) => f.id === id);
    if (!f) return;
    delete f.play;
    f.reacts++;
    if (f.reacts % 5 >= 3 || f.reacts % 5 === 0) {
      const k =
        f.reacts % 5 === 3 ? "loop" : f.reacts % 5 === 4 ? "leap" : "chase";
      this.trick(id, k);
      return f.mood;
    }
    f.mood = f.reacts % 5 === 1 ? "curious" : "dart";
    const edge = Math.min(340, f.width / 2 + 20);
    f.tx = clamp(
      f.mood === "curious" ? (x ?? f.x + 80) : f.x + (f.vx >= 0 ? -190 : 190),
      edge,
      800 - edge,
    );
    f.ty = clamp((y ?? f.y) + (f.mood === "dart" ? -75 : 25), 110, 430);
    f.until = this.time + 1.5;
    return f.mood;
  }
  trick(id: string, kind: Trick, x = 400, y = 254) {
    if (this.meal) return;
    for (const [i, f] of this.fish.entries()) {
      if (f.id !== id && kind !== "school") continue;
      const span = kind === "leap" ? 1.65 : kind === "chase" ? 3.8 : 3.25;
      f.play = {
        kind,
        start: this.time,
        end: this.time + span,
        cx: kind === "leap" ? f.x : x,
        cy: kind === "leap" ? f.y : y,
        index: i,
      };
      f.mood = kind;
      f.until = this.time + span;
    }
  }
  serve(food: FoodKey, x = 400) {
    if (this.meal) return false;
    for (const fish of this.fish) {
      delete fish.play;
      fish.bites = 0;
    }
    this.meal = true;
    this.mealAge = 0;
    this.eaten = [];
    this.pellets = Array.from({ length: 12 }, (_, i) =>
      portion(food, x, i, this.rng),
    );
    return true;
  }
  step(delta: number, reduced = false) {
    const dt = Math.min(0.05, Math.max(0, delta));
    this.time += dt;
    if (this.meal) this.mealAge += dt;
    for (const p of this.pellets) advanceFood(p, dt, reduced);
    for (const f of this.fish) {
      const food = this.pellets
        .filter(edible)
        .sort(
          (a, b) =>
            Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y),
        )[0];
      const act = f.play;
      if (act && this.time >= act.end) {
        delete f.play;
      }
      if (act && this.time < act.end && !this.meal) {
        const t = (this.time - act.start) / (act.end - act.start),
          a = t * Math.PI * 2;
        const amp = reduced ? 0.34 : 1;
        if (act.kind === "leap") {
          f.tx = act.cx + (act.cx > 400 ? -128 : 128) * t * amp;
          f.ty = act.cy - (act.cy - 75) * Math.sin(Math.PI * t) * amp;
        } else if (act.kind === "chase") {
          f.tx = act.cx + Math.sin(a * 1.5) * 170 * amp;
          f.ty = act.cy + Math.sin(a * 3) * 69 * amp;
        } else {
          const theta =
            a +
            (act.kind === "school"
              ? (act.index * 2 * Math.PI) / this.fish.length
              : 0);
          f.tx =
            act.cx +
            Math.cos(theta) * (act.kind === "school" ? 188 : 110) * amp;
          f.ty = act.cy + Math.sin(theta) * 86 * amp;
        }
        f.tx = clamp(f.tx, 80, 720);
        f.ty = clamp(f.ty, 90, 420);
      } else if (food) {
        f.tx = food.x;
        f.ty = food.y;
        f.mood = "feeding";
      } else if (
        this.time > f.until ||
        Math.hypot(f.tx - f.x, f.ty - f.y) < 12
      ) {
        f.mood = "cruise";
        this.wander(f);
      }
      const dx = f.tx - f.x,
        dy = f.ty - f.y,
        distance = Math.max(1, Math.hypot(dx, dy));
      const speed = f.play
        ? Math.min(reduced ? 135 : 520, distance * 7)
        : f.speed *
          (f.mood === "dart"
            ? 3.5
            : food
              ? 2.5
              : f.mood === "curious"
                ? 1.6
                : 0.8);
      const turn =
        1 - Math.exp(-dt * (f.play ? 12 : food || f.mood === "dart" ? 5 : 1.5));
      f.vx += ((dx / distance) * speed - f.vx) * turn;
      f.vy += ((dy / distance) * speed * 0.7 - f.vy) * turn;
      // Small separation force prevents a school collapsing into a single sprite.
      for (const other of this.fish)
        if (other !== f) {
          const d = Math.hypot(f.x - other.x, f.y - other.y);
          if (d > 0 && d < 32) {
            f.vx += ((f.x - other.x) / d) * dt * 12;
            f.vy += ((f.y - other.y) / d) * dt * 12;
          }
        }
      if (!reduced || food || f.mood !== "cruise") {
        const edge = Math.min(340, f.width / 2 + 12);
        f.x = clamp(f.x + f.vx * dt, edge, 800 - edge);
        const halfHeight = f.width * 0.22;
        f.y = clamp(
          f.y + f.vy * dt,
          Math.max(108, halfHeight + 8),
          Math.min(434, 492 - halfHeight),
        );
      }
      // A fish entering the feeding radius claims this piece exactly once.
      if (
        food &&
        Math.hypot(food.x - f.x, food.y - f.y) < Math.max(24, f.width * 0.32)
      ) {
        food.eaten = true;
        this.eaten.push(f.id);
        f.bites = (f.bites ?? 0) + 1;
        f.mood = "munch";
        f.until = this.time + 0.35;
      }
    }
    // Resolve stragglers once to prevent stalled feedings at the edges.
    if (this.meal && this.mealAge > 11) {
      for (const p of this.pellets)
        if (!p.eaten && this.fish.length) {
          const closest = [...this.fish].sort(
            (a, b) =>
              Math.hypot(a.x - p.x, a.y - p.y) -
              Math.hypot(b.x - p.x, b.y - p.y),
          )[0];
          p.eaten = true;
          this.eaten.push(closest.id);
          closest.bites = (closest.bites ?? 0) + 1;
        }
    }
    if (this.meal && this.pellets.every((p) => p.eaten)) {
      this.meal = false;
      return [...this.eaten];
    }
    return null;
  }
}
