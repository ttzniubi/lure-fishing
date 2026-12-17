import type Phaser from "phaser";
import type { FoodKey } from "./data";
import { FOOD_EFFECTS, foodPixels, FOOD_SIZE } from "./food-art";
import { DROP_INTERVAL, WATERLINE, type Pellet } from "./food-motion";

const rainbow = [0xff6987, 0xffd463, 0x67f4cf, 0x82beff, 0xc190ff];
const px = (v: number) => Math.round(v * 0.5) * 2;
const tau = Math.PI * 2;

// All short-lived effects share a single graphics layer. A meal allocates
// exactly twelve images; finished frames do not leave tweens in the tank.
export class FoodDisplay {
  private layer: Phaser.GameObjects.Graphics;
  private sprites: Phaser.GameObjects.Image[];
  private key: string;
  private animated: boolean;
  constructor(
    scene: Phaser.Scene,
    private food: FoodKey,
    private pellets: Pellet[],
    private reduced: boolean,
  ) {
    this.layer = scene.add.graphics().setDepth(26);
    this.animated = !reduced && (food === "fly" || food === "shrimp");
    this.key = "meal-" + food;
    for (let frame = 0; frame <= (this.animated ? 1 : 0); frame++) {
      const name = this.key + frame;
      if (scene.textures.exists(name)) continue;
      const tex = scene.textures.createCanvas(
        name,
        FOOD_SIZE * 2,
        FOOD_SIZE * 2,
      )!;
      for (const [x, y, c] of foodPixels(food, frame === 1)) {
        tex.context.fillStyle = c;
        tex.context.fillRect(x * 2, y * 2, 2, 2);
      }
      tex.refresh();
    }
    this.sprites = pellets.map((p) =>
      scene.add
        .image(p.x, p.y, this.key + "0")
        .setDepth(30)
        .setVisible(false),
    );
    this.render();
  }

  private block(x: number, y: number, w: number, h: number, c: number, a = 1) {
    this.layer.fillStyle(c, a).fillRect(px(x), px(y), w, h);
  }
  private streak(
    x: number,
    y: number,
    toX: number,
    toY: number,
    c: number,
    a: number,
    size = 3,
  ) {
    const n = Math.max(
      1,
      Math.ceil(Math.max(Math.abs(toX - x), Math.abs(toY - y)) / size),
    );
    for (let i = 0; i <= n; i++)
      this.block(
        x + ((toX - x) * i) / n,
        y + ((toY - y) * i) / n,
        size,
        size,
        c,
        a,
      );
  }
  private twinkle(x: number, y: number, r: number, c: number, alpha: number) {
    this.block(x - r, y - 1, r * 2, 3, c, alpha);
    this.block(x - 1, y - r - 2, 3, r * 2 + 4, c, alpha);
    this.block(x - 2, y - 2, 5, 5, 0xfffdea, alpha);
  }
  private ripple(x: number, y: number, r: number, c: number, a: number) {
    if (r < 3 || a < 0.02) return;
    // Stepped ellipse with a broken back edge leaves the food legible.
    for (let i = 0; i < 12; i++) {
      if (i === 8 || i === 10) continue;
      const u = (i * tau) / 12,
        v = ((i + 1) * tau) / 12;
      this.streak(
        x + r * Math.cos(u),
        y + r * 0.28 * Math.sin(u),
        x + r * Math.cos(v),
        y + r * 0.28 * Math.sin(v),
        c,
        a,
        3,
      );
    }
  }
  private droplets(
    x: number,
    y: number,
    t: number,
    c: number,
    n: number,
    h: number,
  ) {
    for (let i = 0; i < n; i++) {
      const lift = h * (0.76 + ((i * 7) % 5) * 0.12);
      const tx = x + (i / (n - 1) - 0.5) * t * 88;
      const ty = y - 4 * t * (1 - t) * lift;
      this.block(tx, ty, 5, 7, i % 2 ? c : 0xe6ffff, 1 - t * 0.85);
    }
  }
  private impact(p: Pellet, idx: number) {
    const { food, wetTime: age, hitX: x } = p;
    const { accent, shine } = FOOD_EFFECTS[food],
      y = WATERLINE;
    if (age < 0 || age > 1.3) return;
    if (this.reduced) {
      if (age < 0.28) this.block(x - 14, y, 28, 3, shine, 1 - age / 0.28);
      return;
    }
    const t = age / 0.6,
      a = Math.max(0, 1 - t * t);
    if (t < 1) this.ripple(x, y, 9 + 27 * t, 0xbdfffb, a * 0.8);
    switch (food) {
      case "growth":
        if (t < 0.8) this.droplets(x, y, t / 0.8, 0x6aeafa, 4, 20);
        break;
      case "shrimp":
        if (t >= 1) break;
        for (let j = 0; j < 3; j++) {
          const xx = x + (j - 1) * 36 * t,
            yy = y - 4 * t * (1 - t) * (j === 1 ? 49 : 32);
          this.block(xx - 3, yy - 4, 7, 12, accent, a);
          this.block(xx - 1, yy - 8, 4, 8, shine, a);
          this.block(xx + 2, yy - 13, 3, 3, 0xfffcab, a);
        }
        break;
      case "shell":
        if (t < 1) this.droplets(x, y, t, 0x77e4fc, 7, 40);
        if (age < 0.76) this.ripple(x, y, 12 + age * 55, shine, 1 - age / 0.76);
        if (age > 0.12 && age < 0.84)
          this.ripple(
            x,
            y,
            5 + (age - 0.12) * 45,
            0x91e5ff,
            1 - (age - 0.12) / 0.72,
          );
        break;
      case "fly":
        for (let hop = 0; hop < 3; hop++) {
          const ht = (age - 0.46 * hop) / 0.34;
          if (ht < 0 || ht >= 1) continue;
          const landingX =
            x +
            14 * (Math.sin(p.phase + hop * 2.3) - Math.sin(p.phase)) +
            4.6 * hop * Math.sin(p.phase);
          this.ripple(landingX, y, 7 + 20 * ht, shine, 1 - ht);
          this.droplets(landingX, y, ht, accent, 2, 13);
        }
        break;
      case "algae":
        if (age < 0.38) {
          for (const sign of [1, -1]) {
            const dx = sign * 21,
              dy = (idx % 2 ? 1 : -1) * sign * (12 + Math.floor(age * 9) * 4);
            this.streak(x, y, x + dx, y + dy, shine, a, 4);
            this.streak(x + dx, y + dy, x + 0.68 * dx, y, 0xffffd4, a, 3);
            this.streak(
              x + 0.68 * dx,
              y,
              x + 2 * dx,
              y + 0.82 * dy,
              accent,
              a,
              3,
            );
          }
        }
        break;
      case "ice":
        if (t >= 1) break;
        for (let i = 0; i < 6; i++) {
          const angle = (tau * i) / 6 + Math.PI / 6;
          const dx = Math.cos(angle),
            dy = Math.sin(angle),
            r = 16 + t * 34;
          this.streak(
            x + dx * 10,
            y + dy * 10,
            x + dx * r,
            y + dy * r,
            shine,
            a,
          );
          this.block(x + dx * r - 2, y + dy * r - 2, 5, 5, accent, a);
          if (idx % 2 === 0)
            this.streak(
              x + dx * r * 0.72,
              y + dy * r * 0.72,
              x + dx * r * 0.79 + dy * 5,
              y + dy * r * 0.79 - dx * 5,
              accent,
              a,
              2,
            );
        }
        break;
      case "star":
        if (t < 1)
          for (const sign of [1, -1])
            this.twinkle(
              x + sign * (13 + 15 * t),
              y - 7 - (sign > 0 ? 26 : 13) * Math.sin(t * Math.PI),
              5 + Math.round(4 * a),
              sign > 0 ? shine : accent,
              a,
            );
        break;
      case "prism":
        for (let j = 0; j < 3; j++) {
          const u = (age - 0.064 * j) / 0.6;
          if (u >= 0 && u < 1)
            this.ripple(
              x,
              y + j * 2,
              13 + 48 * u,
              rainbow[(idx + j) % rainbow.length],
              1 - u,
            );
        }
        if (age >= 0.42 && age < 0.76)
          this.droplets(x, y, (age - 0.42) / 0.34, shine, 4, 20);
        break;
    }
  }
  private surface(time: number) {
    const lastDrop = (this.pellets.length - 1) * DROP_INTERVAL;
    if (time > lastDrop + 2) return;
    const strength = Math.min(
      1,
      time * 6,
      Math.max(0, (lastDrop + 2 - time) * 1.8),
    );
    for (let i = 0; i < 24; i++) {
      const s = this.reduced ? 0 : Math.sin(time * 4 + i * 0.78);
      const x = 205 + i * 16;
      const y = WATERLINE + 2 * s;
      const a = (1 - Math.abs(12 - i) / 13) * strength;
      this.block(x, y - 2, 18, 6, 0x5ce7ee, a * 0.22);
      this.block(x, y, 14, 2, 0xc6fff9, a * 0.66);
      if (i % 3 === 0) this.block(x + 8, y + 6, 8, 2, 0xccfff4, a * 0.56);
    }
    if (time > lastDrop + 0.4) return;
    // Small open scoop at the origin of the cascade.
    const fx = FOOD_EFFECTS[this.food];
    const x = 400 + (this.reduced ? 0 : Math.sin(time * 8) * 10),
      y = 14 - Math.max(0, time - lastDrop) * 80;
    this.block(x - 84, y - 5, 68, 9, 0x101832);
    this.block(x - 80, y - 4, 60, 5, 0xf3b558);
    this.block(x - 30, y - 11, 58, 21, 0x14203d);
    this.block(x - 26, y - 9, 50, 15, 0x6583a6);
    this.block(x - 22, y - 5, 42, 10, 0xbfe7eb);
    this.block(x - 17, y + 1, 30, 9, 0x18243c);
    this.block(x - 13, y + 4, 22, 5, fx.accent);
    this.block(x - 13, y + 4, 8, 2, fx.shine);
  }
  render() {
    this.layer.clear();
    this.surface(this.pellets[0].age);
    const { accent, shine, size } = FOOD_EFFECTS[this.food];
    this.sprites.forEach((sprite, i) => {
      const p = this.pellets[i];
      this.impact(p, i);
      const visible = p.age >= 0 && !p.eaten;
      sprite.setVisible(visible);
      if (!visible) return;
      const { x, y, wetTime: t } = p;
      const d = size * (0.94 + 0.08 * (i % 3));
      let squeeze = 1;
      if (!this.reduced) {
        if (this.food === "prism" && t > 0 && t < 0.76) {
          squeeze =
            1 +
            0.35 * Math.exp(-6 * Math.abs(t - 0.42)) +
            0.4 * Math.exp(-13 * t);
        }
        if (this.food === "star")
          this.twinkle(x + 8 * Math.sin(i + t * 4), y - 18, 3, shine, 0.76);
        if (this.food === "ice" && t > 0.06)
          this.block(x - 2, y - 19, 4, 5, 0xcdffff, 0.67);
        if (this.food === "shrimp" && t > 0)
          this.block(x - 4, y - 19, 5, 7, accent, 0.7);
        if (this.food === "shell" && t > 0.12)
          this.layer
            .lineStyle(2, 0xc5faff, 0.65)
            .strokeCircle(px(x + 5 * Math.sin(6 * t)), px(y - 24), 4);
        if (this.food === "prism" && t > 0.5)
          for (let j = 0; j < 3; j++)
            this.block(x - 5 + j * 5, y - 19 - j * 3, 4, 6, rainbow[j], 0.8);
      }
      const pose =
        this.animated && Math.floor(p.age * (p.food === "fly" ? 14 : 7)) % 2
          ? 1
          : 0;
      if (sprite.texture.key !== this.key + pose)
        sprite.setTexture(this.key + pose);
      sprite
        .setPosition(Math.round(x), Math.round(y))
        .setAngle(p.spin)
        .setDisplaySize(d * squeeze, d / squeeze);
    });
  }
  destroy() {
    this.layer.destroy();
    for (const sprite of this.sprites) sprite.destroy();
  }
}
