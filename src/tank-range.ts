import { RangeSwim } from "./range-swim";
import type { Aquarium } from "./aquarium";
import type Phaser from "phaser";
import { type State, petStats } from "./domain";
import { playTone } from "./sound";
import { styles } from "./styles-fish";
import { fighter, turn } from "./combat";

type Image = Phaser.GameObjects.Image;
type Point = { x: number; y: number };
type Target = {
  sprite: Image;
  name: string;
  hp: number;
  max: number;
  defense: number;
};
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const attackNames = [
  "破浪突袭",
  "焰刃斩",
  "潮甲震荡",
  "星翼追踪",
  "金冠脉冲",
  "机炮连射",
  "火箭齐射",
  "推进撞击",
  "聚能激光",
];
const impactAt = [380, 410, 470, 470, 480, 345, 595, 345, 385];
const reloadAt = [1050, 1150, 1200, 1120, 1280, 1050, 1510, 1090, 1360];
const inks = [
  0x66ffe1, 0xff7846, 0x69ceff, 0xc9a3ff, 0xffc74c, 0xffb242, 0xff7244,
  0x52f0ff, 0xee76ff,
];

export function practiceDamage(state: State, defense: number) {
  const p = state.pets.find((p) => p.id === state.selected)!;
  const attacker = { ...fighter({ ...p, ...petStats(state, p) }), energy: 4 };
  // Only the final blow changes a saved fish.
  const dummy = fighter({
    species: "perch",
    trait: "normal",
    hp: 1000,
    speed: 10,
    attack: 0,
    defense,
  });
  const [, victim] = turn(attacker, dummy, p.mod === 6 ? 5 : 0, 0);
  return 1000 - victim.hp;
}

export class TankRange {
  private ink: Phaser.GameObjects.Graphics;
  private owner: Image;
  private targets: Target[] = [];
  private cursor = 0;
  private timer = 0;
  private firedAt = -10000;
  private impact = false;
  private score = 0;
  private swim: RangeSwim;
  private fallen = new Set<Image>();
  private death?: Point & { at: number; angle: number };
  private get remaining() {
    return this.targets.filter((t) => t.hp > 0).length;
  }
  private get finished() {
    return this.death && this.timer - this.death.at >= 1440;
  }

  private dummy?: Image;
  private mod: number;
  private motion: boolean;
  private root: HTMLElement;
  private panel: HTMLElement;
  private fireButton: HTMLButtonElement;
  private nextButton: HTMLButtonElement;
  private lastDamage = 0;
  private lockSince = 0;
  private label: HTMLElement;
  private hp: HTMLElement;
  private count: HTMLElement;
  private life: HTMLElement;
  private shotLabel: HTMLElement;
  private lastState = "";
  private get victim() {
    return this.targets[this.cursor];
  }
  constructor(
    private scene: Phaser.Scene,
    private state: State,
    private fish: Image[],
    texture: string,
    private exit: () => void,
    school: Aquarium,
    private onFallen: (id: string) => boolean,
  ) {
    const pet = state.pets.find((p) => p.id === state.selected)!;
    this.mod = pet.mod ?? 0;
    this.motion = !state.settings.reducedMotion;
    this.owner = fish.find((f) => f.getData("petId") === pet.id)!;

    this.root = scene.game.canvas.parentElement!.closest(".reef-screen")!;
    this.panel = this.root.querySelector<HTMLElement>(".range-panel")!;
    this.ink = scene.add.graphics().setDepth(36);
    for (const sprite of fish) {
      if (sprite === this.owner) continue;
      const partner = state.pets.find((p) => p.id === sprite.getData("petId"))!;
      const { hp, defense } = petStats(state, partner);
      this.targets.push({ sprite, name: partner.name, hp, max: hp, defense });
    }
    if (!this.targets.length) {
      this.dummy = scene.add.image(632, 216, texture).setDepth(12);
      this.targets.push({
        sprite: this.dummy,
        name: "陪练鱼",
        hp: 120,
        max: 120,
        defense: 12,
      });
    }
    this.swim = new RangeSwim(
      school,
      this.dummy ? [...fish, this.dummy] : fish,
      this.owner,
      this.motion,
    );
    this.root.classList.add("in-range");
    this.panel.hidden = false;
    this.panel.style.setProperty("--attack", styles[this.mod].color);
    const get = (s: string) => this.panel.querySelector<HTMLElement>(s)!;
    this.label = get(".range-name");
    this.hp = get(".range-hp");
    this.count = get(".range-count");
    this.life = get(".range-health i");
    this.shotLabel = get(".range-damage");
    this.fireButton = get("[data-fire]") as HTMLButtonElement;
    this.nextButton = get("[data-next-fish]") as HTMLButtonElement;
    get("[data-cease]").onclick = exit;
    this.nextButton.onclick = () => this.next();
    this.fireButton.onclick = () => {
      if (!this.finished) return this.launch();
      if (this.remaining) this.next();
      else this.exit();
    };
    get(".range-pilot").textContent = pet.name;
    this.panel.dataset.weapon = String(this.mod);
    this.panel.dataset.hits = "0";
    this.showTarget();
    this.updateHud();
  }
  private showTarget() {
    this.label.textContent = this.victim.name;
    this.hp.textContent = this.victim.hp + " / " + this.victim.max;
    this.life.style.width = (100 * this.victim.hp) / this.victim.max + "%";
    this.count.textContent = "命中 " + String(this.score).padStart(2, "0");
    this.panel.dataset.hits = String(this.score);
  }
  private get elapsed() {
    return this.timer - this.firedAt;
  }
  private get busy() {
    return !!this.death || this.elapsed < reloadAt[this.mod];
  }
  private next() {
    for (let j = 1; j <= this.targets.length; j++) {
      const i = (this.cursor + j) % this.targets.length;
      if (this.targets[i].hp) {
        this.pick(i);
        return;
      }
    }
  }
  private pick(i: number) {
    if (
      (this.busy && !this.finished) ||
      i === this.cursor ||
      !this.targets[i].hp
    )
      return;
    this.death = undefined;
    this.cursor = i;
    this.firedAt = -10000;
    this.lockSince = this.timer;
    this.showTarget();
    this.updateHud();
  }
  private launch() {
    if (this.busy) return;
    this.firedAt = this.timer;
    this.impact = false;
    this.shotLabel.hidden = true;
    playTone(this.state.settings.sound, this.mod === 8 ? "laser" : "click");
    this.updateHud();
  }
  tap(x: number, y: number) {
    if (this.busy) return;
    let distance = Infinity,
      chosen = -1;
    this.targets.forEach(({ sprite: f }, i) => {
      if (!this.targets[i].hp) return;
      const d = Math.hypot(
        (x - f.x) / Math.max(60, f.displayWidth * 0.52 + 15),
        (y - f.y) / Math.max(46, f.displayHeight * 0.55 + 12),
      );
      if (d <= 1 && d < distance) {
        chosen = i;
        distance = d;
      }
    });
    if (chosen >= 0) {
      this.pick(chosen);
      this.launch();
    }
  }
  private updateHud() {
    const left = reloadAt[this.mod] - this.elapsed;
    const phase = this.death
      ? this.finished
        ? "dead"
        : "dying"
      : left <= 0
        ? "ready"
        : !this.impact
          ? "charge"
          : this.elapsed < impactAt[this.mod] + 410
            ? "strike"
            : "reload";
    if (phase !== this.lastState) {
      this.panel.dataset.phase = this.lastState = phase;
      this.panel.dataset.remaining = String(this.remaining);
      this.nextButton.hidden = !!this.death || this.remaining <= 1;
      this.fireButton.disabled = this.nextButton.disabled =
        this.busy && !this.finished;
      this.fireButton.textContent = this.death
        ? this.finished
          ? this.remaining
            ? "锁定下一尾"
            : "结束攻击"
          : "目标已死亡"
        : !this.busy
          ? attackNames[this.mod]
          : !this.impact
            ? this.mod === 8
              ? "棱镜蓄能"
              : "发动攻击"
            : "正在冷却";
      this.panel.querySelector(".range-hint")!.textContent = this.death
        ? this.dummy
          ? "陪练鱼已死亡 · 本场结束"
          : "目标已死亡 · 可在「鱼群」里复活"
        : this.dummy
          ? "点陪练鱼出招"
          : "点鱼攻击 · 生命归零会死亡，可手动复活";
      this.hp.textContent = this.death
        ? "已死亡  ·  0 / " + this.victim.max
        : this.victim.hp + " / " + this.victim.max;
    }
    if (this.busy && !this.finished)
      this.fireButton.style.setProperty(
        "--reload",
        100 *
          clamp(
            this.death
              ? (this.timer - this.death.at) / 1440
              : this.elapsed / reloadAt[this.mod],
          ) +
          "%",
      );
    else this.fireButton.style.removeProperty("--reload");
  }
  update(dt: number, aspect: number) {
    this.timer += Math.min(65, dt);
    const a = this.owner,
      b = this.victim.sprite,
      mod = this.mod;
    const t = this.elapsed,
      hitTime = impactAt[mod],
      age = t - hitTime;
    const g = this.ink.clear().setScale(1, aspect);
    this.swim.step(dt, aspect, b, this.fallen, t < reloadAt[mod]);
    const ax = a.x,
      ay = a.y,
      bx = b.x,
      by = b.y;
    const recoil =
      this.motion && age > 0 && age < 405 ? Math.sin((Math.PI * age) / 405) : 0;
    const rush =
      this.motion && [0, 1, 7].includes(mod) && t < hitTime * 2
        ? Math.pow(Math.sin((Math.PI * t) / (2 * hitTime)), 2)
        : 0;
    a.setPosition(mix(ax, bx - 122, rush), mix(ay, by, rush));
    if (!this.death) {
      b.setAngle(b.angle - 10 * recoil).setPosition(
        bx + Math.min(38, Math.max(0, 721 - bx)) * recoil,
        by - 9 * recoil,
      );
    }
    if (!this.impact && age >= 0 && this.firedAt >= 0) {
      this.impact = true;
      this.lastDamage = Math.min(
        this.victim.hp,
        practiceDamage(this.state, this.victim.defense),
      );
      if (this.lastDamage === this.victim.hp) {
        if (b !== this.dummy && !this.onFallen(b.getData("petId"))) {
          this.exit();
          return;
        }
        this.fallen.add(b);
        this.death = { x: b.x, y: b.y, angle: b.angle, at: this.timer };
      }
      this.victim.hp -= this.lastDamage;
      this.score++;
      this.showTarget();
      this.shotLabel.textContent = "−" + this.lastDamage;
      this.shotLabel.hidden = false;
      playTone(this.state.settings.sound, "hit");
    }
    if (age >= 810) this.shotLabel.hidden = true;
    if (!this.shotLabel.hidden) {
      this.shotLabel.style.left = b.x / 8 + "%";
      this.shotLabel.style.top =
        clamp(
          (b.y - b.displayHeight * 0.57) / 5 - (this.motion ? age / 100 : 0),
          18,
          70,
        ) + "%";
      this.shotLabel.style.opacity = String(clamp((815 - age) / 245));
    }
    if (this.death) {
      const d = this.death,
        u = clamp((this.timer - d.at) / 1440);
      const roll = clamp((u - 0.08) * 2.25),
        fade = clamp((u - 0.58) / 0.42);
      if (this.motion) {
        b.setPosition(
          d.x +
            (1 - Math.pow(1 - u, 5)) * Math.min(42, Math.max(0, 704 - d.x)) -
            20 * u,
          d.y -
            19 * Math.sin(u * Math.PI * 2) +
            Math.min(132, 427 - d.y) * u * u,
        ).setAngle(
          mix(d.angle, b.flipX ? 178 : -178, roll * roll * (3 - 2 * roll)),
        );
      }
      b.setTint(u < 0.12 ? 0xff9582 : 0x8597ab)
        .setAlpha(1 - fade)
        .setVisible(!this.finished);
      if (this.motion)
        for (let i = 0; i < 21; i++) {
          const k = clamp((u - (i % 5) * 0.054) / 0.76);
          const dx = Math.cos(i * 2.4) * (38 + 98 * k);
          const dy = Math.sin(i * 2.4) * 40 - 123 * k;
          if (i % 3)
            g.fillStyle(i % 2 ? 0xaefdf7 : 0xffda92, 1 - k).fillRect(
              d.x + dx,
              d.y / aspect + dy,
              7 - 3 * k,
              7 - 3 * k,
            );
          else
            g.lineStyle(2, 0xd2ffff, 1 - k).strokeCircle(
              d.x + dx,
              d.y / aspect + dy,
              4 + k * 7,
            );
        }
    }
    this.updateHud();
    const x = b.x,
      y = b.y / aspect,
      r =
        b.displayWidth * 0.51 +
        (this.motion
          ? 32 * (1 - clamp((this.timer - this.lockSince) / 310)) ** 2
          : 0);
    const c = inks[mod];
    const line = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      w: number,
      color: number,
      alpha = 1,
    ) => g.lineStyle(w, color, alpha).lineBetween(x0, y0, x1, y1);
    const dot = (
      x: number,
      y: number,
      size: number,
      color: number,
      alpha = 1,
    ) =>
      g
        .fillStyle(color, alpha)
        .fillRect(x - size / 2, y - size / 2, size, size);
    const circle = (
      x: number,
      y: number,
      r: number,
      size: number,
      color: number,
      alpha = 1,
    ) => g.lineStyle(size, color, alpha).strokeCircle(x, y, r);
    const aim = age >= 0 && age < 410 ? c : 0xffab73;
    if (!this.death)
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          const xx = x + i * r,
            yy = y + j * r * 0.48;
          line(xx, yy, xx - i * 22, yy, 4, aim, 0.98);
          line(xx, yy, xx, yy - j * 16, 4, aim, 0.98);
        }
    const baseY = a.y / aspect;
    const above = baseY - a.displayWidth * 0.36;
    g.fillStyle(0x07172b, 0.8).fillTriangle(
      a.x - 15,
      above - 21,
      a.x + 15,
      above - 21,
      a.x,
      above,
    );
    g.fillStyle(0x71ffd9).fillTriangle(
      a.x - 10,
      above - 18,
      a.x + 10,
      above - 18,
      a.x,
      above - 5,
    );
    if (t > reloadAt[mod]) return;
    const mx = a.x + a.displayWidth * (mod === 8 ? 0.31 : 0.32);
    const my =
      baseY -
      a.displayWidth * ([5, 6, 8].includes(mod) ? 0.125 : 0) +
      (Math.sin(a.rotation) * a.displayWidth * 0.31) / aspect;
    const endX = x - b.displayWidth * 0.17;
    if (!this.motion) {
      if (age >= 0 && age < 240) line(mx, my, endX, y, 6, c);
      return;
    }
    if (mod === 8) {
      if (t < 395) {
        const p = t / 395;
        circle(mx, my, 50 * (1 - p) + 10, 3, c, 0.9);
        for (let n = 0; n < 9; n++) {
          const angle = (n * 2 * Math.PI) / 9 + p * 2.6,
            radius = 72 * (1 - p);
          dot(
            mx + Math.cos(angle) * radius,
            my + Math.sin(angle) * radius,
            6,
            n % 2 ? 0xffa8ff : 0x8fffea,
          );
        }
        line(mx, my, endX, y, 2, c, 0.43);
      }
      if (t < 844) {
        const k = clamp(t / 300) * clamp((844 - t) / 123);
        g.fillStyle(0xda4eff, 0.4)
          .fillCircle(mx, my, 34 * k)
          .fillStyle(0xffb2ff)
          .fillCircle(mx, my, 18 * k)
          .fillStyle(0xffffff)
          .fillCircle(mx, my, 10 * k);
      }
      if (t >= 333 && t < 870) {
        const length = clamp((t - 333) / 52),
          power = clamp((870 - t) / 180);
        for (const [w, col, alpha] of [
          [38, 0xbb27ff, 0.28],
          [22, 0xc130ff, 0.76],
          [13, 0xff74ef, 1],
          [6, 0xffffff, 1],
        ]) {
          line(
            mx,
            my,
            mix(mx, endX, length),
            mix(my, y, length),
            w * power,
            col,
            alpha,
          );
        }
        for (let n = 0; n < 19; n++) {
          const p = ((t + n * 34) % 323) / 323;
          dot(
            mix(mx, endX, p),
            mix(my, y, p) + Math.sin(t * 0.012 + p * 12) * 24 * power,
            5,
            0xa0fcff,
            power,
          );
        }
      }
    } else if (mod === 5 || mod === 6 || mod === 3) {
      const rocket = mod === 6;
      for (let i = 0; i < (rocket ? 2 : 3); i++) {
        const p = (t - i * (rocket ? 130 : 94)) / hitTime;
        if (p < 0 || p > 1) continue;
        const height = rocket ? (i ? 86 : -90) : mod === 3 ? (i - 1) * 91 : 0;
        const path = (v: number) => ({
          x: mix(mx, endX, v),
          y: mix(my, y, v) + Math.sin(v * Math.PI) * height,
        });
        const pt = path(p),
          tail = path(clamp(p - 0.16));
        line(tail.x, tail.y, pt.x, pt.y, rocket ? 12 : 6, c, 0.78);
        line(tail.x, tail.y, pt.x, pt.y, 3, 0xfff6b8);
        dot(pt.x, pt.y, rocket ? 16 : 10, 0xfff9c2);
        if (rocket) {
          g.fillStyle(0xe4eafa)
            .fillRect(pt.x - 19, pt.y - 7, 27, 14)
            .fillStyle(c)
            .fillRect(pt.x + 7, pt.y - 7, 9, 14);
        }
      }
    } else if (mod === 2 || mod === 4) {
      if (t < hitTime + 65)
        for (let z = 0; z < 3; z++) {
          const k = clamp((t - z * 50) / hitTime);
          if (k > 0)
            circle(
              a.x,
              baseY,
              Math.hypot(x - a.x, y - baseY) * k,
              6 - z,
              c,
              1 - k * 0.68,
            );
        }
    } else if (t < hitTime * 1.55) {
      for (let n = -2; n <= 2; n++) {
        const u = baseY + n * 15;
        line(
          a.x - 55,
          u,
          a.x - 84 - rush * 157,
          u + Math.sin(n * 6 + t / 56) * 12,
          mod === 7 ? 11 : 5,
          c,
          rush,
        );
        line(a.x - 70, u, a.x - 116 - rush * 80, u, 3, 0xffffff, rush);
      }
      if (mod === 1) line(mx - 27, my + 50, mx + 68, my - 53, 16, c, rush);
    }
    if (age >= 0 && age < 480) {
      const k = age / 480;
      circle(endX, y, 32 + 95 * k, 6 - 4 * k, c, 1 - k);
      circle(endX, y, 12 + 51 * k, 4, 0xfff5ff, 1 - k);
      for (let n = 0; n < 20; n++) {
        const l = ((n % 3) + 2) * 32 * k + 15,
          theta = n * 2.4;
        dot(
          endX + Math.cos(theta) * l,
          y + Math.sin(theta) * l,
          9 - 5 * k,
          n % 2 ? c : 0xfff9cb,
          1 - k,
        );
      }
      g.fillStyle(0xffffff, 0.74 * (1 - k)).fillCircle(endX, y, 25 * (1 - k));
    }
  }
  close() {
    this.ink.destroy();
    this.dummy?.destroy();
    this.swim.finish();
    this.panel.hidden = true;
    this.fireButton.onclick = this.nextButton.onclick = null;
    this.panel.querySelector<HTMLElement>("[data-cease]")!.onclick = null;
    this.root.classList.remove("in-range");
    this.shotLabel.hidden = true;
  }
}
