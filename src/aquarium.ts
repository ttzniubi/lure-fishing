// Frame-rate independent steering. Kept separate from Phaser for save/behaviour tests.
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
  mood: "cruise" | "curious" | "dart" | "feeding" | "munch";
  reacts: number;
}
export interface Pellet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  eaten: boolean;
  color: number;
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
    f.reacts++;
    f.mood = f.reacts % 2 ? "curious" : "dart";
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
  serve(color: number, x = 400) {
    if (this.meal) return false;
    this.meal = true;
    this.mealAge = 0;
    this.eaten = [];
    this.pellets = Array.from({ length: 12 }, (_, i) => ({
      x: x + (this.rng() - 0.5) * 150,
      y: 6 - i * 9,
      vx: (this.rng() - 0.5) * 42,
      vy: 32 + this.rng() * 25,
      age: 0,
      eaten: false,
      color,
    }));
    return true;
  }
  step(delta: number, reduced = false) {
    const dt = Math.min(0.05, Math.max(0, delta));
    this.time += dt;
    if (this.meal) this.mealAge += dt;
    for (const p of this.pellets)
      if (!p.eaten) {
        p.age += dt;
        p.vy = p.y < 92 ? Math.min(190, p.vy + 180 * dt) : 23;
        p.x = clamp(p.x + (p.vx + Math.sin(p.age * 2) * 9) * dt, 35, 765);
        p.y = Math.min(444, p.y + p.vy * dt);
      }
    for (const f of this.fish) {
      const food = this.pellets
        .filter((p) => !p.eaten && p.y > 90)
        .sort(
          (a, b) =>
            Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y),
        )[0];
      if (food) {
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
      const speed =
        f.speed *
        (f.mood === "dart"
          ? 3.5
          : food
            ? 2.5
            : f.mood === "curious"
              ? 1.6
              : 0.8);
      const turn = 1 - Math.exp(-dt * (food || f.mood === "dart" ? 5 : 1.5));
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
      // Mouth is at the front of each fish, not at the centre of its body.
      if (
        food &&
        Math.hypot(food.x - f.x, food.y - f.y) < Math.max(24, f.width * 0.32)
      ) {
        food.eaten = true;
        this.eaten.push(f.id);
        f.mood = "munch";
        f.until = this.time + 0.35;
      }
    }
    // Any remaining food is eaten from the floor by the nearest fish, once only.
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
        }
    }
    if (this.meal && this.pellets.every((p) => p.eaten)) {
      this.meal = false;
      return [...this.eaten];
    }
    return null;
  }
}
