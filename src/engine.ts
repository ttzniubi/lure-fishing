import { assetUrl } from "./paths";
import Phaser from "phaser";
import { Aquarium } from "./aquarium";
import { fishPixels } from "./pixel-art";
import { MAP_LOOK, RODS } from "./v2-data";
import { rodReady } from "./domain";
import type { FoodKey } from "./data";
import {
  SPECIES,
  MAPS,
  TRAITS,
  speciesKeys,
  type MapKey,
  type SpeciesKey,
} from "./data";
import {
  fishWidth,
  lengthOf,
  gearBonus,
  rollCatch,
  type State,
  type Pet,
  type Battle,
} from "./domain";
const W = 800,
  H = 500;
const rgba = (hex: string) => parseInt(hex.slice(1), 16);
export interface FishingStatus {
  phase:
    | "ready"
    | "casting"
    | "waiting"
    | "bite"
    | "reeling"
    | "success"
    | "failed"
    | "broken";
  title: string;
  hint: string;
  hits: number;
  misses: number;
  charge: number;
  marker: number;
  zone: number;
  zoneWidth: number;
  overload?: boolean;
}
type Mode = "tank" | "fishing" | "battle";
interface EngineOptions {
  mode: Mode;
  state: () => State;
  onFish?: (id: string) => void;
  onStatus?: (s: FishingStatus) => void;
  onCatch?: (
    success: boolean,
    species: SpeciesKey,
    length: number,
    overload: boolean,
  ) => void;
  battle?: Battle;
  onMeal?: (id: string, eaters: string[]) => void;
  onBattleEnd?: () => void;
  onHit?: () => void;
}
export class WaterEngine {
  game: Phaser.Game;
  scene?: WaterScene;
  constructor(parent: HTMLElement, options: EngineOptions) {
    const scene = new WaterScene(options);
    this.game = new Phaser.Game({
      type: Phaser.CANVAS,
      parent,
      width: W,
      height: H,
      backgroundColor: "#122b3b",
      pixelArt: true,
      roundPixels: true,
      antialias: false,
      scene: [scene],
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      audio: { noAudio: true },
      render: { transparent: false },
      fps: { target: 30, smoothStep: false },
    });
    this.scene = scene;
  }
  action() {
    this.scene?.action();
  }
  refresh() {
    if (this.scene?.sys.isActive()) this.scene.refreshTank();
  }
  feed(id: string, food: FoodKey) {
    this.scene?.feedFx(id, food);
  }
  tease(id: string) {
    this.scene?.teaseFish(id);
  }
  destroy() {
    this.scene?.flushMeal();
    this.game.destroy(true);
  }
}
class WaterScene extends Phaser.Scene {
  options: EngineOptions;
  fish: Phaser.GameObjects.Image[] = [];
  selected?: Phaser.GameObjects.Image;
  status: FishingStatus = {
    phase: "ready",
    title: "水面安静，准备抛投",
    hint: "按住抛投，再松开。绿区里收线 3 次。",
    hits: 0,
    misses: 0,
    charge: 0,
    marker: 0,
    zone: 0.5,
    zoneWidth: 0.24,
  };
  elapsed = 0;
  phaseAt = 0;
  biteAt = 0;
  charging = false;
  lure?: Phaser.GameObjects.Rectangle;
  line?: Phaser.GameObjects.Graphics;
  ring?: Phaser.GameObjects.Arc;
  chargeBar?: Phaser.GameObjects.Rectangle;
  zoneRect?: Phaser.GameObjects.Rectangle;
  markerRect?: Phaser.GameObjects.Rectangle;
  bar?: Phaser.GameObjects.Container;
  catchInfo?: { species: SpeciesKey; length: number };
  playerFish?: Phaser.GameObjects.Image;
  enemyFish?: Phaser.GameObjects.Image;
  playerBar?: Phaser.GameObjects.Rectangle;
  enemyBar?: Phaser.GameObjects.Rectangle;
  roundText?: Phaser.GameObjects.Text;
  ready = false;
  lastEmit = 0;
  school = new Aquarium();
  pelletSprites: Phaser.GameObjects.Rectangle[] = [];
  mealId = "";
  actor?: Phaser.GameObjects.Container;
  arms?: Phaser.GameObjects.Graphics;
  rodArt?: Phaser.GameObjects.Graphics;
  trail?: Phaser.GameObjects.Graphics;
  tip = { x: 280, y: 180 };
  castProgress = { value: 0 };
  wasCharging = false;
  constructor(options: EngineOptions) {
    super("water");
    this.options = options;
  }
  preload() {
    this.load.spritesheet("biomes", assetUrl("assets/biome-atlas.png"), {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.on("loaderror", (file: any) =>
      console.error("游戏素材加载失败", file.key),
    );
  }
  create() {
    // Generate tiny original sprite sheets locally; no extra image/CDN downloads.
    for (const species of speciesKeys)
      for (const trait of Object.keys(TRAITS) as (keyof typeof TRAITS)[])
        for (let frame = 0; frame < 3; frame++) {
          const key = `${species}${trait === "normal" ? "" : "-" + trait}${frame ? "-f" + frame : ""}`;
          const texture = this.textures.createCanvas(key, 128, 64)!;
          for (const match of fishPixels(species, frame, trait).matchAll(
            /x="(\d+)" y="(\d+)" width="1" height="1" fill="([^"]+)"/g,
          )) {
            texture.context.fillStyle = match[3];
            texture.context.fillRect(
              Number(match[1]) * 2,
              Number(match[2]) * 2,
              2,
              2,
            );
          }
          texture.refresh();
        }
    this.ready = true;
    this.options.mode === "fishing"
      ? this.createFishing()
      : this.options.mode === "battle"
        ? this.createBattle()
        : this.createTank();
    this.input.keyboard?.on("keydown-SPACE", (e: KeyboardEvent) => {
      e.preventDefault();
      this.action();
    });
    this.game.events.on("blur", () => {
      if (this.charging) this.releaseCast();
    });
    this.events.once("shutdown", () =>
      this.game.events.removeAllListeners("blur"),
    );
  }
  background(map: MapKey) {
    const b = this.add.image(W / 2, H / 2, "biomes", MAPS[map].index);
    b.setDisplaySize(W, W);
    if (map === "stream") b.setTint(0x9de0c7);
    if (map === "marsh") b.setTint(0xce9aba);
    this.add.rectangle(W / 2, H / 2, W, H, 0x102636, 0.1);
    if (map === "stream")
      for (let i = 0; i < 5; i++) {
        this.add.rectangle(530 + i * 21, 270 + i * 30, 13, 250, 0x6cd5d2, 0.12);
        this.add.rectangle(470 + i * 55, 466, 40, 18, 0x376970);
      }
    if (map === "marsh")
      for (let i = 0; i < 4; i++) {
        this.add
          .rectangle(90 + i * 205, 425 + (i % 2) * 25, 150, 14, 0x493b50)
          .setAngle(-14 + i * 8);
        this.add
          .rectangle(65 + i * 205, 407 + (i % 2) * 25, 5, 32, 0x937b84)
          .setAngle(-20 + i * 12);
      }
    const reduced = this.options.state().settings.reducedMotion;
    for (let i = 0; i < 18; i++) {
      const dot = this.add.rectangle(
        25 + Math.random() * 750,
        Math.random() * H,
        2 + Math.random() * 3,
        3,
        0xa5e2d5,
        0.35,
      );
      if (!reduced)
        this.tweens.add({
          targets: dot,
          y: -15,
          x: dot.x + 20,
          duration: 5000 + Math.random() * 6000,
          delay: Math.random() * 4000,
          repeat: -1,
          onRepeat: () => {
            dot.y = H + 10;
          },
        });
    }
    return b;
  }
  petSprite(p: Pet, x: number, y: number, factor = 1.45) {
    const texture =
      p.trait === "normal" ? p.species : `${p.species}-${p.trait}`;
    const image = this.add.image(x, y, texture);
    const width = fishWidth(lengthOf(p)) * factor;
    image.setDisplaySize(width, width / 2);

    image.setData("petId", p.id);
    return image;
  }
  createTank() {
    this.background(this.options.state().activeMap);
    const look = MAP_LOOK[this.options.state().activeMap];
    this.add.rectangle(400, 45, 800, 90, look.water, 0.24);
    this.add.rectangle(400, 92, 800, 3, look.accent, 0.35);
    for (let i = 0; i < 12; i++) {
      const plant = this.add.container(30 + i * 67, 480);
      for (let j = 0; j < 4; j++)
        plant.add(
          this.add
            .rectangle(j * 4, -j * 6 - 18, 4, 36 + j * 12, look.foliage)
            .setOrigin(0.5, 1),
        );
      if (!this.options.state().settings.reducedMotion)
        this.tweens.add({
          targets: plant,
          angle: i % 2 ? 3 : -3,
          duration: 1600 + i * 80,
          yoyo: true,
          repeat: -1,
        });
    }
    this.refreshTank();
  }
  refreshTank() {
    if (!this.ready || this.options.mode !== "tank") return;
    const state = this.options.state();
    const pets =
      state.pets.length <= 30
        ? state.pets
        : [
            ...state.pets.filter((p) => p.id !== state.selected).slice(0, 29),
            state.pets.find((p) => p.id === state.selected)!,
          ];
    const factor = Math.min(
      1.45,
      650 / Math.max(...pets.map((p) => fishWidth(lengthOf(p)))),
    );
    const ids = new Set(pets.map((p) => p.id));
    this.fish = this.fish.filter((f) => {
      if (ids.has(f.getData("petId"))) return true;
      f.destroy();
      return false;
    });
    this.school.fish = this.school.fish.filter((f) => ids.has(f.id));
    pets.forEach((p, i) => {
      const width = fishWidth(lengthOf(p)) * factor;
      let f = this.fish.find((f) => f.getData("petId") === p.id);
      let body = this.school.fish.find((f) => f.id === p.id);
      if (!body)
        body = this.school.add(p.id, width, SPECIES[p.species].speed, i);
      body.width = width;
      if (!f) {
        f = this.petSprite(p, body.x, body.y, factor).setDepth(10);
        f.setInteractive({ useHandCursor: true });
        f.on("pointerdown", () => {
          this.teaseFish(p.id);
          this.options.onFish?.(p.id);
        });
        this.fish.push(f);
      }
      f.setDisplaySize(width, width / 2);
      f.setData(
        "textureBase",
        p.trait === "normal" ? p.species : `${p.species}-${p.trait}`,
      );
      if (p.id === state.selected) this.selected = f;
    });
  }
  teaseFish(id: string) {
    if (this.options.mode !== "tank") return;
    const f = this.school.fish.find((f) => f.id === id);
    if (!f) return;
    const mood = this.school.tease(id);
    this.floatText(
      f.x,
      f.y - 40,
      mood === "dart" ? "!" : "?",
      mood === "dart" ? 0xf38c80 : 0xf1d584,
    );
    this.game.canvas.parentElement!.dataset.fishMood = mood ?? "";
    this.splash(f.x, f.y, 0xa6e3f1, 7);
  }
  feedFx(id: string, food: FoodKey) {
    if (this.options.mode !== "tank" || this.mealId) return;
    this.mealId = id;
    const colors: Record<FoodKey, number> = {
      growth: 0xe8bb66,
      shrimp: 0xef8275,
      shell: 0xd1b48a,
      fly: 0xa7df78,
      algae: 0xffdf7a,
      ice: 0x9de3ef,
      star: 0xc5a1ee,
      prism: 0xf3a7cd,
    };
    this.school.serve(colors[food], 400);
    this.pelletSprites = this.school.pellets.map((p) =>
      this.add
        .rectangle(p.x, p.y, 6, 5, p.color)
        .setStrokeStyle(1, 0x604e53)
        .setDepth(30),
    );
    const scoop = this.add
      .rectangle(400, 8, 64, 20, 0xe8d29d)
      .setStrokeStyle(3, 0x27394e)
      .setDepth(40)
      .setAngle(-18);
    this.tweens.add({
      targets: scoop,
      x: 425,
      y: -30,
      angle: 30,
      alpha: 0,
      duration: 900,
      onComplete: () => scoop.destroy(),
    });
    this.game.canvas.parentElement!.dataset.feeding = "true";
  }
  flushMeal() {
    if (!this.mealId) return;
    const meal = this.mealId;
    this.mealId = "";
    this.options.onMeal?.(meal, [...this.school.eaten]);
  }
  updateTank(delta: number) {
    const result = this.school.step(
      delta / 1000,
      this.options.state().settings.reducedMotion,
    );
    const frame = this.options.state().settings.reducedMotion
      ? 0
      : Math.floor(this.elapsed / 160) % 3;
    this.fish.forEach((f) => {
      const b = this.school.fish.find((b) => b.id === f.getData("petId"))!;
      f.setPosition(Math.round(b.x), Math.round(b.y));
      if (Math.abs(b.vx) > 3) f.setFlipX(b.vx < 0);
      f.setAngle(
        this.options.state().settings.reducedMotion
          ? 0
          : Phaser.Math.Clamp((b.vy / (Math.abs(b.vx) + 10)) * 10, -12, 12),
      );
      f.setTexture(f.getData("textureBase") + (frame ? "-f" + frame : ""));
      if (
        b.mood === "munch" &&
        f.getData("lastMunch") !== this.school.eaten.length
      ) {
        f.setData("lastMunch", this.school.eaten.length);
        this.splash(
          f.x + (f.flipX ? -1 : 1) * f.displayWidth * 0.3,
          f.y,
          0xf3d68d,
          5,
        );
      }
    });
    this.pelletSprites.forEach((sprite, i) => {
      const p = this.school.pellets[i];
      if (p) {
        sprite.setPosition(p.x, p.y);
        sprite.setVisible(!p.eaten);
      }
    });
    const host = this.game.canvas.parentElement!;
    host.dataset.pellets = String(
      this.school.pellets.filter((p) => !p.eaten).length,
    );
    host.dataset.eaten = String(this.school.eaten.length);
    if (result) {
      this.flushMeal();
      host.dataset.feeding = "false";
      this.pelletSprites.forEach((p) => p.destroy());
      this.pelletSprites = [];
      this.refreshTank();
    }
  }
  splash(x: number, y: number, color: number, count = 14) {
    if (this.options.state().settings.reducedMotion) count = 3;
    for (let i = 0; i < count; i++) {
      const drop = this.add
        .rectangle(x, y, 3 + (i % 3), 3 + (i % 2), color)
        .setDepth(45);
      this.tweens.add({
        targets: drop,
        x: x + (Math.random() - 0.5) * 85,
        y: y - 15 - Math.random() * 42,
        alpha: 0,
        duration: 400 + Math.random() * 350,
        onComplete: () => drop.destroy(),
      });
    }
  }
  createFishing() {
    this.landscape();
    this.line = this.add.graphics().setDepth(15);
    this.trail = this.add.graphics().setDepth(16);
    this.rodArt = this.add.graphics().setDepth(18);
    this.lure = this.add.rectangle(275, 185, 9, 4, 0xf4d48b).setDepth(20);
    this.actor = this.add.container(180, 265).setDepth(17);
    const rect = (x: number, y: number, w: number, h: number, c: number) =>
      this.actor!.add(this.add.rectangle(x, y, w, h, c));
    rect(-4, 24, 9, 26, 0x24324c);
    rect(9, 24, 8, 26, 0x35435c);
    rect(-5, 38, 15, 6, 0x182639);
    rect(11, 38, 14, 6, 0x182639);
    rect(1, 2, 29, 34, 0x283d50);
    rect(-3, -2, 24, 25, 0xc58376);
    rect(2, -29, 22, 24, 0xf1c99d);
    rect(0, -42, 28, 9, 0x384f61);
    rect(9, -36, 45, 6, 0xd2b988);
    rect(8, -29, 9, 5, 0x29354d);
    rect(1, -2, 5, 25, 0xf2ca98);
    rect(-14, 8, 9, 20, 0x576857);
    this.arms = this.add.graphics().setDepth(19);
    this.chargeBar = this.add
      .rectangle(34, 73, 0, 8, 0xf1bd4a)
      .setOrigin(0)
      .setDepth(22);
    this.add
      .text(34, 43, MAP_LOOK[this.options.state().activeMap].weather, {
        fontFamily: "sans-serif",
        fontSize: 16,
        color: "#fff0d5",
      })
      .setDepth(22);
    this.bar = this.add.container(80, 432).setDepth(30);
    this.bar.add(this.add.rectangle(0, 0, 640, 28, 0x121e30).setOrigin(0));
    this.zoneRect = this.add.rectangle(0, 2, 150, 24, 0x42c8b5).setOrigin(0);
    this.markerRect = this.add.rectangle(0, -8, 8, 44, 0xf1bd4a).setOrigin(0);
    this.bar.add([this.zoneRect, this.markerRect]);
    this.bar.setVisible(false);
    this.input.on("pointerdown", () => {
      if (this.status.phase === "ready") {
        this.charging = true;
        this.phaseAt = this.elapsed;
      } else this.action();
    });
    this.input.on("pointerup", () => {
      if (this.charging) this.releaseCast();
    });
    this.input.on("gameout", () => {
      if (this.charging) this.releaseCast();
    });
    if (!rodReady(this.options.state())) {
      this.status.phase = "broken";
      this.status.title = "鱼竿已断，需要补购";
      this.status.hint = "去装备墙补购，或换上另一根完好鱼竿。";
    }
    this.emit();
  }
  landscape() {
    const map = this.options.state().activeMap,
      p = MAP_LOOK[map],
      reduced = this.options.state().settings.reducedMotion;
    this.add.rectangle(400, 250, 800, 500, p.deep);
    for (let i = 0; i < 12; i++)
      this.add
        .rectangle(
          400,
          i * 18,
          800,
          20,
          Phaser.Display.Color.Interpolate.ColorWithColor(
            Phaser.Display.Color.ValueToColor(p.sky),
            Phaser.Display.Color.ValueToColor(p.horizon),
            12,
            i,
          ).color,
        )
        .setOrigin(0.5, 0);
    this.add.rectangle(620, 94, 50, 48, p.accent, 0.8);
    for (let layer = 0; layer < 3; layer++) {
      const g = this.add
        .graphics()
        .fillStyle(
          layer === 0 ? p.foliage : layer === 1 ? p.sky : p.deep,
          layer === 0 ? 0.55 : 0.8,
        );
      g.beginPath();
      g.moveTo(0, 260);
      for (let x = 0; x <= 840; x += 40)
        g.lineTo(
          x,
          190 -
            layer * 25 -
            Math.sin(x / 140 + layer) * 48 -
            ((x / 40) % 3) * 10,
        );
      g.lineTo(800, 300);
      g.lineTo(0, 300);
      g.closePath();
      g.fillPath();
    }
    // A stepped distant forest, with individual trunks and lit canopy pixels.
    if (!["city", "crystal", "lava"].includes(map))
      for (let i = 0; i < 38; i++) {
        const x = 12 + i * 23,
          h = 26 + ((i * 31) % 48),
          y = 223;
        this.add.rectangle(x, y - h / 2, 4, h, p.deep, 0.7);
        for (let j = 0; j < 4; j++)
          this.add.rectangle(
            x,
            y - h + j * 9,
            10 + j * 7,
            10,
            p.foliage,
            0.55 + j * 0.08,
          );
      }
    this.add.rectangle(400, 365, 800, 280, p.water);
    for (let i = 0; i < 7; i++)
      this.add.rectangle(
        620,
        235 + i * 13,
        58 + i * 9,
        6,
        p.accent,
        0.15 - i * 0.015,
      );
    const details = this.add.graphics();
    for (let i = 0; i < 360; i++) {
      const x = (i * 173 + 37) % 800,
        y = 242 + ((i * 83) % 245);
      details.fillStyle(
        i % 3 === 0 ? p.accent : p.deep,
        i % 3 === 0 ? 0.1 : 0.13,
      );
      details.fillRect(x, y, 2 + (i % 7) * 3, 1 + (i % 2));
    }
    for (let i = 0; i < 35; i++) {
      const y = 240 + i * 6,
        wave = this.add.rectangle(
          (i * 137) % 800,
          y,
          18 + (i % 6) * 12,
          2,
          p.accent,
          0.12 + (i % 3) * 0.06,
        );
      if (!reduced)
        this.tweens.add({
          targets: wave,
          x: wave.x + 40,
          alpha: 0.06,
          duration: 1500 + i * 60,
          yoyo: true,
          repeat: -1,
        });
    }
    for (let i = 0; i < 4; i++) {
      const cloud = this.add.container(80 + i * 215, 40 + (i % 2) * 38);
      cloud.add([
        this.add.rectangle(0, 0, 70, 10, p.horizon, 0.35),
        this.add.rectangle(15, -8, 35, 8, p.horizon, 0.35),
      ]);
      if (!reduced)
        this.tweens.add({
          targets: cloud,
          x: cloud.x + 30,
          duration: 7000 + i * 600,
          yoyo: true,
          repeat: -1,
        });
    }
    if (map === "city")
      for (let i = 0; i < 10; i++) {
        const x = 310 + i * 48,
          h = 45 + ((i * 37) % 90);
        this.add.rectangle(x, 225 - h / 2, 35, h, p.foliage);
        for (let j = 0; j < 6; j++)
          this.add.rectangle(
            x - 8 + (j % 3) * 8,
            205 - Math.floor(j / 3) * 14,
            3,
            6,
            p.accent,
            0.5,
          );
      }
    if (["crystal", "frost", "astral", "lava"].includes(map))
      for (let i = 0; i < 7; i++) {
        const crystal = this.add.graphics().fillStyle(p.accent, 0.4);
        crystal.fillTriangle(
          330 + i * 65,
          234,
          345 + i * 65,
          145 + (i % 3) * 20,
          360 + i * 65,
          234,
        );
      }
    if (map === "stream") {
      this.add.rectangle(660, 210, 65, 110, 0x8bd1d3, 0.5);
      for (let i = 0; i < 10; i++) {
        const spray = this.add.rectangle(
          638 + i * 5,
          170 + i * 8,
          3,
          20,
          0xd4f1df,
          0.55,
        );
        if (!reduced)
          this.tweens.add({
            targets: spray,
            y: 260,
            duration: 650 + i * 40,
            repeat: -1,
          });
      }
    }
    if (map === "marsh")
      for (let i = 0; i < 3; i++)
        this.add
          .rectangle(520 + i * 70, 270 + i * 24, 110, 12, 0x403c4d)
          .setAngle(-8 + i * 9);
    // Slow silhouettes beneath the surface add depth without distracting from the lure.
    for (let i = 0; i < 4; i++) {
      const key = MAPS[map].species[i % MAPS[map].species.length];
      const shadow = this.add
        .image(330 + i * 120, 345 + (i % 2) * 38, key)
        .setDisplaySize(45 + i * 8, 23 + i * 4)
        .setTint(p.deep)
        .setAlpha(0.28);
      if (!reduced)
        this.tweens.add({
          targets: shadow,
          x: shadow.x + 75,
          y: shadow.y + 12,
          duration: 4500 + i * 800,
          yoyo: true,
          repeat: -1,
          onYoyo: () => shadow.setFlipX(!shadow.flipX),
          onRepeat: () => shadow.setFlipX(!shadow.flipX),
        });
    }
    // Shore rocks, moss and close vegetation frame the playable water.
    for (let side = 0; side < 2; side++)
      for (let i = 0; i < 22; i++) {
        const x = side ? 800 - ((i * 13) % 85) : (i * 13) % 65,
          y = 270 + i * 10;
        this.add.rectangle(x, y, 20 + (i % 4) * 7, 10 + (i % 3) * 4, p.deep);
        this.add.rectangle(x - 3, y - 5, 14 + (i % 3) * 5, 4, p.foliage);
        if (i % 3 === 0) this.add.rectangle(x + 5, y - 7, 5, 3, p.accent, 0.5);
      }
    if (!["city", "crystal", "lava", "frost"].includes(map))
      for (const x of [12, 790]) {
        this.add.rectangle(x, 187, 14, 200, p.deep);
        for (let i = 0; i < 9; i++) {
          const foliage = this.add.container(
            x + (x > 400 ? -1 : 1) * ((i * 17) % 40),
            75 + i * 12,
          );
          foliage.add(
            this.add.rectangle(0, 0, 50 + (i % 3) * 16, 20, p.foliage),
          );
          foliage.add(this.add.rectangle(4, -8, 35, 8, p.foliage));
          foliage.add(this.add.rectangle(-7, -8, 16, 3, p.accent, 0.18));
          if (!reduced)
            this.tweens.add({
              targets: foliage,
              x: foliage.x + 3,
              duration: 1800 + i * 120,
              yoyo: true,
              repeat: -1,
            });
        }
      }
    for (let i = 0; i < 24; i++) {
      const leaf = this.add.container(i % 2 ? 790 : 15, 310 + (i % 8) * 23);
      leaf.add(
        this.add
          .rectangle(0, 0, 4, 42 + (i % 5) * 8, p.foliage)
          .setOrigin(0.5, 1),
      );
      leaf.add(this.add.rectangle(7, -32, 16, 5, p.accent, 0.55).setAngle(-30));
      if (!reduced)
        this.tweens.add({
          targets: leaf,
          angle: i % 2 ? 4 : -4,
          duration: 1300 + i * 50,
          yoyo: true,
          repeat: -1,
        });
    }
    for (let i = 0; i < 18; i++) {
      const dot = this.add.rectangle(
        300 + i * 27,
        100 + ((i * 37) % 210),
        3,
        3,
        p.accent,
        0.5,
      );
      if (!reduced)
        this.tweens.add({
          targets: dot,
          y: dot.y + (map === "frost" ? 90 : -30),
          alpha: 0.1,
          duration: 2500 + i * 90,
          yoyo: true,
          repeat: -1,
        });
    }
    // Jetty, supports and foreground stones.
    for (let i = 0; i < 10; i++)
      this.add
        .rectangle(12 + i * 24, 311, 22, 12, 0xc49a71)
        .setStrokeStyle(1, 0x655367);
    for (let i = 0; i < 3; i++)
      this.add.rectangle(45 + i * 65, 345, 9, 58, 0x4d4856);
    this.add.rectangle(115, 322, 240, 5, 0x554557);
    this.add.rectangle(400, 485, 800, 30, p.deep, 0.7);
  }
  animateAngler() {
    const moving = !this.options.state().settings.reducedMotion;
    const phase = this.status.phase;
    const bob = moving
      ? Math.sin(this.elapsed / 400) * (phase === "reeling" ? 2 : 0.6)
      : 0;
    this.actor?.setY(265 + bob);
    this.actor?.setAngle(
      moving
        ? phase === "casting"
          ? -6 + this.castProgress.value * 10
          : phase === "reeling"
            ? -2 + Math.sin(this.elapsed / 230) * 2
            : 0
        : 0,
    );
    let angle = -0.65;
    if (this.charging) angle = -0.65 - this.status.charge * 0.9;
    if (phase === "casting") angle = -1.55 + this.castProgress.value * 1.4;
    if (phase === "reeling") angle = -0.9 + Math.sin(this.elapsed / 150) * 0.05;
    const rod = RODS[this.options.state().equipped.rod]!;
    const broken = phase === "broken",
      base = {
        x: 207 + Math.cos(angle) * 5,
        y: 257 + Math.sin(angle) * 6 + bob,
      };
    this.arms
      ?.clear()
      .lineStyle(7, 0xf1c99d)
      .lineBetween(185, 253 + bob, base.x, base.y);
    const art = this.rodArt!.clear().lineStyle(4, rgba(rod.color));
    art.beginPath();
    art.moveTo(base.x, base.y);
    for (let i = 1; i <= (broken ? 5 : 12); i++) {
      const bend =
        phase === "reeling"
          ? Math.pow(i / 12, 3) * (16 + this.status.misses * 8)
          : 0;
      this.tip = {
        x: base.x + Math.cos(angle) * i * 9,
        y: base.y + Math.sin(angle) * i * 9 + bend,
      };
      art.lineTo(this.tip.x, this.tip.y);
    }
    art.strokePath();
    art
      .lineStyle(6, rgba(rod.handle))
      .lineBetween(199, 264 + bob, 216, 253 + bob);
    if (this.line && this.lure) {
      this.line.clear();
      if (!broken) {
        const sag = phase === "waiting" ? 22 : phase === "reeling" ? 2 : 12;
        this.line
          .lineStyle(1, 0xfff0d5, 0.7)
          .beginPath()
          .moveTo(this.tip.x, this.tip.y);
        for (let i = 1; i <= 16; i++) {
          const t = i / 16;
          this.line.lineTo(
            this.tip.x + (this.lure.x - this.tip.x) * t,
            this.tip.y +
              (this.lure.y - this.tip.y) * t +
              Math.sin(t * Math.PI) * sag,
          );
        }
        this.line.strokePath();
      }
    }
  }
  emit() {
    this.options.onStatus?.({ ...this.status });
  }
  action() {
    if (!this.ready || this.options.mode !== "fishing") return;
    const phase = this.status.phase;
    if (phase === "ready") {
      if (this.charging) this.releaseCast();
      else this.cast(0.65);
    } else if (phase === "bite") {
      this.status.phase = "reeling";
      this.status.title = this.status.overload
        ? "巨物上钩！张力失控可能断竿"
        : "稳住！在薄荷绿区内收线";
      this.status.hint = "点击收线，或按空格；连续命中 3 次。";
      this.phaseAt = this.elapsed;
      this.status.zoneWidth = 0.19 + gearBonus(this.options.state()).control;
      this.status.zone = 0.3 + Math.random() * 0.4;
      this.bar?.setVisible(true);
      this.emit();
    } else if (phase === "reeling") {
      const good =
        Math.abs(this.status.marker - this.status.zone) <
        this.status.zoneWidth / 2;
      if (good) {
        this.status.hits++;
        this.status.title = `漂亮！收线 ${this.status.hits}/3`;
        this.options.onHit?.();
        this.cameras.main.flash(100, 66, 200, 181, false);
      } else {
        this.status.misses++;
        this.status.title = `张力过高！失误 ${this.status.misses}/3`;
        this.cameras.main.shake(100, 0.004);
        this.options.onHit?.();
      }
      if (this.status.hits >= 3) this.finish(true);
      else if (this.status.misses >= 3) this.finish(false, true);
      else {
        this.status.zone = 0.25 + Math.random() * 0.5;
        this.emit();
      }
    }
  }
  releaseCast() {
    this.charging = false;
    this.cast(this.status.charge);
  }
  cast(charge: number) {
    if (this.status.phase !== "ready") return;
    this.status.phase = "casting";
    this.status.title = "拟饵划过水面…";
    this.status.hint = "等待咬口提示，再及时扬竿。";
    this.phaseAt = this.elapsed;
    this.catchInfo = rollCatch(this.options.state().activeMap);
    const tx = 370 + 220 * charge,
      ty = 245 + 60 * charge;
    this.status.overload =
      this.catchInfo.length >
      (RODS[this.options.state().equipped.rod]?.capacity ?? 999);
    this.castProgress.value = 0;
    const sx = this.tip.x,
      sy = this.tip.y;
    this.tweens.add({
      targets: this.castProgress,
      value: 1,
      duration: 800,
      onUpdate: () => {
        const t = this.castProgress.value;
        this.lure?.setPosition(
          sx + (tx - sx) * t,
          sy + (ty - sy) * t - Math.sin(t * Math.PI) * 115,
        );
        this.trail
          ?.clear()
          .lineStyle(2, 0xf7d99c, 0.45)
          .lineBetween(
            this.lure!.x - 14,
            this.lure!.y - 3,
            this.lure!.x,
            this.lure!.y,
          );
      },
      onComplete: () => {
        this.trail?.clear();
        this.splash(tx, ty, 0xb3e4de, 20);
        this.status.phase = "waiting";
        this.status.title = "拟饵入水，等待咬口";
        this.phaseAt = this.elapsed;
        this.biteAt = this.elapsed + 1800 + Math.random() * 2200;
        this.ring = this.add
          .circle(tx, ty, 10, 0x000000, 0)
          .setStrokeStyle(2, 0xa6e3f1, 0.7)
          .setDepth(10);
        if (!this.options.state().settings.reducedMotion)
          this.tweens.add({
            targets: this.ring,
            scale: 3,
            alpha: 0,
            duration: 1300,
            repeat: -1,
          });
        this.emit();
      },
    });
    this.emit();
  }
  finish(success: boolean, overload = false) {
    if (
      this.status.phase === "success" ||
      this.status.phase === "failed" ||
      this.status.phase === "broken"
    )
      return;
    this.status.phase = success ? "success" : "failed";
    this.status.title = success ? "鱼获到手！" : "这尾鱼游走了";
    this.status.hint = success
      ? "保存鱼获，带它回到你的水域。"
      : "换个节奏，下次再来。";
    this.bar?.setVisible(false);
    this.ring?.destroy();
    if (success && this.catchInfo) {
      const f = this.add
        .image(W * 0.65, H * 0.5, this.catchInfo.species)
        .setDisplaySize(
          fishWidth(this.catchInfo.length) * 1.35,
          (fishWidth(this.catchInfo.length) * 1.35 * 5) / 8,
        );
      this.tweens.add({
        targets: f,
        y: f.y - 40,
        duration: 600,
        yoyo: true,
        repeat: -1,
        ease: "Sine.inOut",
      });
    }
    if (!success && overload && this.status.overload) {
      this.status.phase = "broken";
      this.status.title = "巨物冲击！鱼竿断裂了";
      this.status.hint = "鱼获未计入；去装备墙补购或换竿。";
      this.splash(this.tip.x, this.tip.y, 0xf28b75, 18);
      const tip = this.add
        .rectangle(this.tip.x, this.tip.y, 45, 3, 0xe8c885)
        .setAngle(-45);
      this.tweens.add({
        targets: tip,
        y: 410,
        x: tip.x + 70,
        angle: 140,
        alpha: 0,
        duration: 950,
        onComplete: () => tip.destroy(),
      });
    }
    this.emit();
    this.options.onCatch?.(
      success,
      this.catchInfo?.species ?? "bass",
      this.catchInfo?.length ?? 20,
      overload,
    );
  }
  update(_time: number, delta: number) {
    this.elapsed += Math.min(delta, 250);
    if (this.options.mode === "tank") {
      this.updateTank(Math.min(delta, 50));
      return;
    }
    if (this.options.mode !== "fishing") return;
    this.animateAngler();
    if (this.charging) {
      this.status.charge = Math.min(1, (this.elapsed - this.phaseAt) / 1200);
      this.chargeBar?.setSize(this.status.charge * 180, 10);
    }
    if (this.status.phase === "waiting" && this.elapsed >= this.biteAt) {
      this.status.phase = "bite";
      this.phaseAt = this.elapsed;
      this.status.title = this.status.overload
        ? "巨物咬口！立刻扬竿"
        : "咬口！立刻扬竿";
      this.splash(this.lure!.x, this.lure!.y, 0xd8efe1, 20);
      this.status.hint = "2.2 秒内点击扬竿";
      this.options.onHit?.();
      this.cameras.main.flash(140, 241, 189, 74, false);
      this.emit();
    }
    if (this.status.phase === "bite" && this.elapsed - this.phaseAt > 2200)
      this.finish(false);
    if (this.status.phase === "reeling") {
      this.status.marker =
        0.5 + 0.48 * Math.sin((this.elapsed - this.phaseAt) / 440);
      this.zoneRect
        ?.setPosition((this.status.zone - this.status.zoneWidth / 2) * 640, 2)
        .setSize(this.status.zoneWidth * 640, 24);
      this.markerRect?.setX(this.status.marker * 632);
      if (this.elapsed - this.phaseAt > 30000) this.finish(false);
    }
    if (
      this.elapsed - this.lastEmit > 60 &&
      (this.charging || this.status.phase === "reeling")
    ) {
      this.lastEmit = this.elapsed;
      this.emit();
    }
  }
  createBattle() {
    const b = this.options.battle!;
    this.background(b.map);
    const p = this.options.state().pets.find((p) => p.id === b.petId)!;
    const factor = Math.min(
      1.1,
      300 / Math.max(fishWidth(lengthOf(p)), fishWidth(lengthOf(b.enemy))),
    );
    this.playerFish = this.petSprite(p, 190, 265, factor);
    this.enemyFish = this.petSprite(b.enemy, 610, 265, factor).setFlipX(true);
    this.add.rectangle(30, 53, 300, 15, 0x122b3b).setOrigin(0);
    this.add.rectangle(470, 53, 300, 15, 0x122b3b).setOrigin(0);
    this.playerBar = this.add.rectangle(30, 53, 300, 15, 0x42c8b5).setOrigin(0);
    this.enemyBar = this.add.rectangle(470, 53, 300, 15, 0xeb7768).setOrigin(0);
    this.add.text(30, 23, p.name, {
      fontFamily: "sans-serif",
      fontSize: 18,
      color: "#fff0d5",
    });
    this.add
      .text(770, 23, "水域守卫", {
        fontFamily: "sans-serif",
        fontSize: 18,
        color: "#fff0d5",
      })
      .setOrigin(1, 0);
    this.roundText = this.add
      .text(W / 2, 440, "搭配已锁定 · 自动对战开始", {
        fontFamily: "sans-serif",
        fontSize: 23,
        color: "#f1bd4a",
        stroke: "#182438",
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    const pace = this.options.state().settings.reducedMotion ? 650 : 1800;
    b.rounds.forEach((r, i) => {
      this.time.delayedCall(900 + i * pace, () => {
        this.roundText?.setText(`ROUND ${r.round} / ${r.effect}`);
        if (!this.options.state().settings.reducedMotion) {
          this.tweens.add({
            targets: this.playerFish,
            x: 465,
            duration: 220,
            yoyo: true,
            ease: "Quad.inOut",
          });
          this.tweens.add({
            targets: this.enemyFish,
            x: 335,
            duration: 220,
            yoyo: true,
            delay: 350,
            ease: "Quad.inOut",
          });
        }
        this.time.delayedCall(580, () => {
          this.playerBar?.setSize((300 * r.playerHp) / b.maxHp, 15);
          this.enemyBar?.setSize((300 * r.enemyHp) / b.enemyMaxHp, 15);
          this.floatText(605, 205, `−${r.playerDamage}`, 0xf1bd4a);
          this.floatText(190, 205, `−${r.enemyDamage}`, 0xeb7768);
          if (r.heal) this.floatText(160, 155, `+${r.heal}`, 0x42c8b5);
          this.options.onHit?.();
        });
      });
    });
    this.time.delayedCall(1300 + b.rounds.length * pace, () => {
      this.roundText?.setText(
        b.win ? "VICTORY / 水域新星" : "再接再厉 / 继续成长",
      );
      this.options.onBattleEnd?.();
    });
  }
  floatText(x: number, y: number, text: string, color: number) {
    const t = this.add
      .text(x, y, text, {
        fontFamily: "monospace",
        fontSize: 28,
        color: `#${color.toString(16).padStart(6, "0")}`,
        stroke: "#182438",
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.tweens.add({
      targets: t,
      y: y - 55,
      alpha: 0,
      duration: 1000,
      onComplete: () => t.destroy(),
    });
  }
}
