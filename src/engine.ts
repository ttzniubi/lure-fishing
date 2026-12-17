import { landscapeSrc } from "./landscape";
import Phaser from "phaser";
import { Aquarium } from "./aquarium";
import { fishRuns, CELL_W, CELL_H } from "./fish-art";
import { MAP_LOOK, RODS } from "./v2-data";
import { rodReady } from "./domain";
import type { FoodKey } from "./data";
import {
  SPECIES,
  MAPS,
  type TraitKey,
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
    const map = this.options.battle?.map ?? this.options.state().activeMap;
    const layer = this.options.mode === "fishing" ? "shore" : "depth";
    this.load.image("water-scene", landscapeSrc(map, layer));
    this.load.on("loaderror", () =>
      console.warn("水域背景暂未加载，正在使用备用底色"),
    );
  }
  // Only build poses for fish actually visible in the scene. Cards and
  // swimming fish share the same pixel rows, including every mutation.
  textureFor(species: SpeciesKey, trait: TraitKey = "normal", animate = false) {
    const base = species + "-" + trait;
    const count =
      animate && !this.options.state().settings.reducedMotion ? 5 : 1;
    for (let frame = 0; frame < count; frame++) {
      const name = base + (frame ? "-f" + frame : "");
      if (this.textures.exists(name)) continue;
      const texture = this.textures.createCanvas(name, CELL_W * 2, CELL_H * 2)!;
      for (const [x, y, w, c] of fishRuns(species, frame, trait)) {
        texture.context.fillStyle = c;
        texture.context.fillRect(x * 2, y * 2, w * 2, 2);
      }
      texture.refresh();
    }
    return base;
  }
  create() {
    this.game.canvas.parentElement!.dataset.sceneArt = this.textures.exists(
      "water-scene",
    )
      ? "G02"
      : "fallback";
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
  terrain(map: MapKey) {
    const look = MAP_LOOK[map];
    this.add.rectangle(400, 250, W, H, look.deep);
    if (this.textures.exists("water-scene"))
      this.add.image(400, 250, "water-scene").setDisplaySize(W, H);
    else this.add.rectangle(400, 90, W, 180, look.water, 0.6);
  }
  background(map: MapKey) {
    this.terrain(map);
    if (this.options.state().settings.reducedMotion) return;
    const accent = MAP_LOOK[map].accent;
    // Light motes and groups of bubbles move independently of the painted reefs.
    for (let i = 0; i < 26; i++) {
      const x = 24 + ((i * 129) % 752),
        y = 72 + ((i * 103) % 385);
      const mote = this.add.rectangle(
        x,
        y,
        (i % 3) + 2,
        (i % 3) + 2,
        i % 2 ? accent : 0xacefff,
        0.6,
      );
      this.tweens.add({
        targets: mote,
        x: x + 18,
        y: y - 44,
        alpha: 0.08,
        duration: 1800 + i * 88,
        yoyo: true,
        repeat: -1,
      });
    }
    for (let i = 0; i < 12; i++) {
      const x = [100, 670, 205, 570][i % 4] + ((i * 7) % 33);
      const bubble = this.add
        .circle(x, 420, 2 + (i % 4), 0x8fcfff, 0.08)
        .setStrokeStyle(1.5, 0xceffff, 0.55);
      this.tweens.add({
        targets: bubble,
        x: x + (i % 2 ? -18 : 28),
        y: 18,
        alpha: 0,
        duration: 4200 + i * 185,
        repeat: -1,
        delay: (i % 4) * 810 + Math.floor(i / 4) * 420,
      });
    }
    for (let i = 0; i < 7; i++) {
      const beam = this.add
        .graphics()
        .fillStyle(i % 2 ? accent : 0xc4ffff, 0.06);
      const x = 170 + i * 75;
      beam.fillTriangle(
        x,
        0,
        x + 10 + (i % 3) * 14,
        0,
        x - 95,
        280 + (i % 3) * 60,
      );
      this.tweens.add({
        targets: beam,
        x: 16 + i * 2,
        alpha: 0.15,
        duration: 2700 + i * 447,
        yoyo: true,
        repeat: -1,
      });
    }
  }
  petSprite(p: Pet, x: number, y: number, factor = 1.45) {
    const texture = this.textureFor(
      p.species,
      p.trait,
      this.options.mode === "tank",
    );
    const image = this.add.image(x, y, texture);
    const width = fishWidth(lengthOf(p)) * factor;
    image.setDisplaySize(width, width / 2);

    image.setData("petId", p.id);
    return image;
  }
  createTank() {
    this.background(this.options.state().activeMap);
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

    const ids = new Set(pets.map((p) => p.id));
    this.fish = this.fish.filter((f) => {
      if (ids.has(f.getData("petId"))) return true;
      f.destroy();
      return false;
    });
    this.school.fish = this.school.fish.filter((f) => ids.has(f.id));
    pets.forEach((p, i) => {
      // A fixed length scale keeps the same fish recognizable if the school changes.
      const width = 60 + 490 * (1 - Math.exp(-lengthOf(p) / 86));
      let f = this.fish.find((f) => f.getData("petId") === p.id);
      let body = this.school.fish.find((f) => f.id === p.id);
      if (!body) {
        body = this.school.add(p.id, width, SPECIES[p.species].speed, i);
        if (pets.length === 1) {
          body.x = 364;
          body.y = 251;
        }
      }
      body.width = width;
      if (!f) {
        f = this.petSprite(p, body.x, body.y).setDepth(10);
        f.setInteractive({ useHandCursor: true });
        f.on("pointerdown", () => {
          this.teaseFish(p.id);
          this.options.onFish?.(p.id);
        });
        this.fish.push(f);
      }
      f.setDisplaySize(width, width / 2);
      f.setData("textureBase", this.textureFor(p.species, p.trait, true));
      f.setData("cadence", Math.round(169 - SPECIES[p.species].speed * 4));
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
        .rectangle(p.x, p.y, 9, 8, p.color)
        .setStrokeStyle(1.5, 0x391f36)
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
    this.fish.forEach((f, i) => {
      const b = this.school.fish.find((b) => b.id === f.getData("petId"))!;
      f.setPosition(Math.round(b.x), Math.round(b.y));
      if (Math.abs(b.vx) > 3) f.setFlipX(b.vx < 0);
      f.setAngle(
        this.options.state().settings.reducedMotion
          ? 0
          : Phaser.Math.Clamp((b.vy / (Math.abs(b.vx) + 10)) * 10, -12, 12),
      );
      const rate = b.mood === "feeding" || b.mood === "dart" ? 0.56 : 1;
      const frame = this.options.state().settings.reducedMotion
        ? 0
        : [0, 1, 2, 1, 0, 3, 4, 3][
            (i * 3 + Math.floor(this.elapsed / (f.getData("cadence") * rate))) %
              8
          ];
      const name = f.getData("textureBase") + (frame ? "-f" + frame : "");
      if (f.texture.key !== name) f.setTexture(name);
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
    this.lure = this.add
      .rectangle(275, 185, 15, 8, 0xffc146)
      .setStrokeStyle(2, 0x2c1e32)
      .setDepth(20);
    this.actor = this.add.container(180, 265).setDepth(17);
    // Hand-pixelled angler. The rod arm is articulated separately at the shoulder.
    const pose = [
      "      kkkkkk     ",
      "     krrrrrsk    ",
      "    krhhrrrsk    ",
      "    krrrrwwrkkk  ",
      "   ksskkkkkrrrrk ",
      "    kbbppppppk   ",
      "    kbppkkkkkk   ",
      "    kbpptkggkk   ",
      "    kkttpppppk   ",
      "   krrrttttkk    ",
      "  kkkwrrrrrk     ",
      " kkakkyyykwwk    ",
      " kamkkytykttk    ",
      " kmmkkyyykttk    ",
      " kmmkkyyykkwk    ",
      " kakkkeeekkkk    ",
      "  kkkddkkddk     ",
      "    kddkkddk     ",
      "    kcckkcck     ",
      "    kcckkcck     ",
      "   kbbbkktbbk    ",
      "   kwwwkkwwwk    ",
      "   kkkkkkkkkk    ",
    ];
    const colors: Record<string, number> = {
      k: 0x110f26,
      r: 0xe34231,
      s: 0xa02b46,
      h: 0xff8a53,
      w: 0xffebb5,
      b: 0x4c2a35,
      p: 0xffcf87,
      t: 0xc9794f,
      g: 0x42d3d9,
      a: 0x95aa55,
      m: 0x496455,
      y: 0xf69735,
      e: 0x904047,
      d: 0x2e3951,
      c: 0x2e6180,
    };
    const art = this.add.graphics();
    for (const [y, row] of pose.entries())
      for (let x = 0; x < row.length; x++)
        if (row[x] !== " ")
          art.fillStyle(colors[row[x]]).fillRect(x * 4 - 32, y * 4 - 52, 4, 4);
    this.actor.add(art);
    this.arms = this.add.graphics().setDepth(19);
    this.chargeBar = this.add
      .rectangle(34, 73, 0, 8, 0xf1bd4a)
      .setOrigin(0)
      .setDepth(22);
    this.add
      .rectangle(26, 32, 136, 37, 0x0d132a, 0.78)
      .setOrigin(0)
      .setDepth(21);
    this.add
      .text(36, 39, MAP_LOOK[this.options.state().activeMap].weather, {
        fontFamily: "sans-serif",
        fontSize: 20,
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
    this.terrain(map);
    if (!reduced) {
      // Ripples, weather, spray and passing fish are separate gameplay layers.
      for (let i = 0; i < 44; i++) {
        const y = 274 + ((i * 61) % 190);
        const wave = this.add.rectangle(
          35 + ((i * 193) % 707),
          y,
          5 + (i % 7) * 4,
          2 + (i % 2),
          i % 2 ? p.accent : 0xfff9ce,
          0.04,
        );
        this.tweens.add({
          targets: wave,
          x: wave.x + 19,
          scaleX: 1.65,
          alpha: 0.22 + 0.06 * (i % 3),
          duration: 750 + (i % 11) * 108,
          delay: i * 43,
          repeat: -1,
          yoyo: true,
        });
      }
      const snow = map === "frost",
        ember = map === "lava",
        leaf = map === "marsh";
      for (let i = 0; i < (snow ? 47 : 24); i++) {
        const color = ember
          ? 0xffae43
          : snow
            ? 0xebfdff
            : leaf
              ? 0xfa643f
              : map === "city"
                ? 0xf789fa
                : p.accent;
        const x = 12 + ((i * 173) % 772),
          y = 12 + ((i * 43) % 201);
        const dot = this.add.rectangle(
          x,
          y,
          leaf ? 6 : (i % 3) + 2,
          leaf ? 3 : (i % 3) + 2,
          color,
          0.9,
        );
        if (leaf) dot.setAngle(30);
        this.tweens.add({
          targets: dot,
          x: x + (leaf ? 48 : snow ? 30 : 12),
          y: y + (snow || leaf ? 165 : ember ? -115 : -24),
          angle: leaf ? 280 : 0,
          alpha: 0,
          duration: 1650 + (i % 11) * 250,
          delay: i * 68,
          repeat: -1,
          yoyo: !(snow || ember || leaf),
        });
      }
      if (map === "crystal" || map === "stream") {
        const x = map === "crystal" ? 423 : 560;
        for (let i = 0; i < 17; i++) {
          const spray = this.add.rectangle(
            x + ((i * 17) % 88) - 44,
            181 + (i % 5) * 6,
            3,
            10 + (i % 5) * 2,
            0xe4ffff,
            0.6,
          );
          this.tweens.add({
            targets: spray,
            y: 232,
            alpha: 0,
            duration: 520 + i * 16,
            delay: i * 80,
            repeat: -1,
          });
        }
      }
      if (map === "astral" || map === "city") {
        const star = this.add
          .graphics()
          .lineStyle(2, 0xfff3c1, 0.8)
          .lineBetween(0, 0, 54, -21)
          .fillStyle(0xffebb3)
          .fillRect(-2, -2, 5, 5)
          .setPosition(650, 10);
        this.tweens.add({
          targets: star,
          x: 380,
          y: 114,
          alpha: 0,
          duration: 930,
          repeat: -1,
          repeatDelay: 5400,
        });
      }
    }
    MAPS[map].species.forEach((key, i) => {
      const shadow = this.add
        .image(325 + i * 156, 334 + i * 32, this.textureFor(key))
        .setDisplaySize(54 + i * 14, 27 + i * 7)
        .setAlpha(0.29);
      if (!reduced)
        this.tweens.add({
          targets: shadow,
          x: shadow.x + 113,
          y: shadow.y + 10,
          duration: 3700 + i * 830,
          yoyo: true,
          repeat: -1,
          onYoyo: () => shadow.setFlipX(true),
          onRepeat: () => shadow.setFlipX(false),
        });
    });
    // Planks, reflected pilings, rope lashings, tackle box and a lit pier lamp.
    const jetty = this.add.graphics();
    const block = (
      x: number,
      y: number,
      w: number,
      h: number,
      c: number,
      a = 1,
    ) => jetty.fillStyle(c, a).fillRect(x, y, w, h);
    for (const x of [24, 114, 215]) {
      block(x - 3, 312, 17, 59, 0x15162c);
      block(x, 312, 9, 53, 0x694052);
      block(x + 7, 315, 3, 40, 0xa76550);
      block(x - 4, 328, 19, 4, 0x30243e);
      block(x - 3, 330, 17, 2, 0xd7975b);
      for (let i = 0; i < 7; i++)
        block(
          x - 9 + ((i * 3) % 8),
          366 + 5 * i,
          24 - 2 * i,
          3,
          i === 0 ? p.accent : 0x130f2b,
          i === 0 ? 0.6 : 0.4,
        );
    }
    block(0, 303, 243, 22, 0x17132e);
    block(0, 316, 238, 5, 0x62394a);
    for (let i = 0; i < 10; i++) {
      const x = 24 * i;
      block(x, 305, 22, 9, 0xb16340);
      block(x, 305, 22, 3, i % 3 ? 0xffc973 : 0xffad55);
      block(x + (i % 3) * 3, 309, 10, 2, 0xe2944f);
      block(x + 18, 309, 2, 2, 0x603442);
    }
    for (const x of [46, 124]) {
      block(x, 274, 17, 50, 0x1a1734);
      block(x + 3, 277, 10, 35, 0x914c3a);
      block(x + 10, 277, 4, 32, 0xee9858);
      block(x + 1, 275, 15, 4, 0xffbc6d);
      for (let j = 0; j < 3; j++) block(x - 2, 285 + j * 4, 21, 3, 0xffcd80);
    }
    jetty
      .lineStyle(4, 0x674345)
      .lineBetween(63, 288, 92, 298)
      .lineBetween(92, 298, 124, 288);
    block(75, 283, 36, 21, 0x161935);
    block(78, 286, 30, 15, 0xc33f3a);
    block(78, 286, 30, 5, 0xff8147);
    block(91, 290, 6, 6, 0xffdf91);
    block(40, 242, 27, 33, 0x1e1736);
    block(45, 246, 17, 23, 0xff8e37);
    block(48, 250, 11, 15, 0xfff0a6);
    block(45, 237, 17, 6, 0x342339);
    for (let i = 1; i <= 5; i++) {
      const glow = this.add.circle(53, 257, i * 9, 0xffb532, 0.105);
      if (!reduced)
        this.tweens.add({
          targets: glow,
          alpha: 0.36,
          duration: 470 + i * 95,
          yoyo: true,
          repeat: -1,
        });
    }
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
      .lineStyle(14, 0x211b35)
      .lineBetween(185, 253 + bob, base.x, base.y)
      .lineStyle(8, 0xffbb76)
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
          .lineStyle(2, 0xfffce5, 0.95)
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
        if (!this.options.state().settings.reducedMotion)
          this.cameras.main.flash(100, 66, 200, 181, false);
      } else {
        this.status.misses++;
        this.status.title = `张力过高！失误 ${this.status.misses}/3`;
        if (!this.options.state().settings.reducedMotion)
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
      ty = 290 + 66 * charge;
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
        .image(W * 0.65, H * 0.5, this.textureFor(this.catchInfo.species))
        .setDepth(25)
        .setDisplaySize(
          Math.max(168, fishWidth(this.catchInfo.length) * 1.45),
          Math.max(168, fishWidth(this.catchInfo.length) * 1.45) / 2,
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
      if (!this.options.state().settings.reducedMotion)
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
      1.9,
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
