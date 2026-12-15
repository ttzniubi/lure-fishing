import { assetUrl } from "./paths";
import Phaser from "phaser";
import {
  SPECIES,
  MAPS,
  TRAITS,
  speciesKeys,
  VARIANT_SPRITES,
  spriteKey,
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
    "ready" | "casting" | "waiting" | "bite" | "reeling" | "success" | "failed";
  title: string;
  hint: string;
  hits: number;
  misses: number;
  charge: number;
  marker: number;
  zone: number;
  zoneWidth: number;
}
type Mode = "tank" | "fishing" | "battle";
interface EngineOptions {
  mode: Mode;
  state: () => State;
  onFish?: (id: string) => void;
  onStatus?: (s: FishingStatus) => void;
  onCatch?: (success: boolean, species: SpeciesKey, length: number) => void;
  battle?: Battle;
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
  feed(id: string) {
    this.scene?.feedFx(id);
  }
  destroy() {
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
  constructor(options: EngineOptions) {
    super("water");
    this.options = options;
  }
  preload() {
    this.load.spritesheet("biomes", assetUrl("assets/biome-atlas.png"), {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.image("fishing-scene", assetUrl("assets/fishing-scene.png"));
    for (const k of [...speciesKeys, ...VARIANT_SPRITES])
      this.load.image(k, assetUrl(`assets/${k}.png`));
    this.load.on("loaderror", (file: any) =>
      console.error("游戏素材加载失败", file.key),
    );
  }
  create() {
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
    this.add.rectangle(W / 2, H / 2, W, H, 0x102636, 0.1);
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
    let texture = spriteKey(p.species, p.trait);
    if (p.trait !== "normal" && texture === p.species) {
      texture = `tint-${p.species}-${p.trait}`;
      if (!this.textures.exists(texture)) {
        const c = this.textures.createCanvas(texture, 128, 80)!;
        const ctx = c.context;
        ctx.drawImage(
          this.textures.get(p.species).getSourceImage() as CanvasImageSource,
          0,
          0,
          128,
          80,
        );
        ctx.globalCompositeOperation = "source-atop";
        ctx.fillStyle = TRAITS[p.trait].color + "66";
        ctx.fillRect(0, 0, 128, 80);
        c.refresh();
      }
    }
    const image = this.add.image(x, y, texture);
    const width = fishWidth(lengthOf(p)) * factor;
    image.setDisplaySize(width, (width * 5) / 8);
    if (p.trait !== "normal" && spriteKey(p.species, p.trait) === p.species)
      image.setTint(rgba(TRAITS[p.trait].color));
    image.setData("petId", p.id);
    return image;
  }
  createTank() {
    this.background(this.options.state().activeMap);
    this.refreshTank();
  }
  refreshTank() {
    if (!this.ready || this.options.mode !== "tank") return;
    this.fish.forEach((f) => {
      this.tweens.killTweensOf(f);
      f.destroy();
    });
    this.fish = [];
    const state = this.options.state(),
      pets =
        state.pets.length <= 30
          ? state.pets
          : [
              ...state.pets.filter((p) => p.id !== state.selected).slice(0, 29),
              state.pets.find((p) => p.id === state.selected)!,
            ];
    const factor = Math.min(
      1.45,
      700 / Math.max(...pets.map((p) => fishWidth(lengthOf(p)))),
    );
    pets.forEach((p, i) => {
      const w = fishWidth(lengthOf(p)) * factor;
      const x = 120 + ((i * 173) % 560),
        y = 150 + ((i * 83) % 220);
      const f = this.petSprite(
        p,
        Phaser.Math.Clamp(x, w / 2 + 10, W - w / 2 - 10),
        y,
        factor,
      );
      f.setInteractive({ useHandCursor: true });
      f.on("pointerdown", () => this.options.onFish?.(p.id));
      this.fish.push(f);
      if (p.id === state.selected) this.selected = f;
      if (!state.settings.reducedMotion) {
        this.tweens.add({
          targets: f,
          x: Phaser.Math.Clamp(
            f.x + (i % 2 ? 105 : -105),
            w / 2 + 8,
            W - w / 2 - 8,
          ),
          y: y + 16,
          duration: 4500 + i * 200,
          yoyo: true,
          repeat: -1,
          ease: "Sine.inOut",
        });
        this.tweens.add({
          targets: f,
          angle: { from: -1, to: 1 },
          duration: 800 + i * 30,
          yoyo: true,
          repeat: -1,
        });
      }
    });
  }
  feedFx(id: string) {
    const f = this.fish.find((f) => f.getData("petId") === id);
    if (!f) return;
    for (let i = 0; i < 12; i++) {
      const c = this.add.rectangle(
        f.x + (Math.random() - 0.5) * 100,
        25 + Math.random() * 25,
        5,
        5,
        i % 2 ? 0xf1bd4a : 0xeb7768,
      );
      this.tweens.add({
        targets: c,
        x: f.x,
        y: f.y,
        alpha: 0,
        duration: 800 + i * 25,
        onComplete: () => c.destroy(),
      });
    }
    const t = this.add
      .text(f.x, f.y - 45, "+ 成长", {
        fontFamily: "monospace",
        fontSize: "20px",
        color: "#f1bd4a",
        stroke: "#182438",
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.tweens.add({
      targets: t,
      y: t.y - 40,
      alpha: 0,
      duration: 1200,
      onComplete: () => t.destroy(),
    });
  }
  createFishing() {
    const bg = this.add.image(W / 2, H / 2, "fishing-scene");
    bg.setDisplaySize(W, (W * 2) / 3);
    const map = this.options.state().activeMap;
    if (map !== "reed") bg.setTint(rgba(MAPS[map].color));
    this.add.rectangle(W / 2, H - 30, W, 120, 0x182438, 0.5);
    this.line = this.add.graphics();
    this.lure = this.add.rectangle(250, 205, 8, 4, 0xf1bd4a).setDepth(5);
    this.chargeBar = this.add.rectangle(34, 116, 0, 10, 0xf1bd4a).setOrigin(0);
    this.add.text(34, 80, "CAST / REEL", {
      fontFamily: "monospace",
      fontSize: 14,
      color: "#fff0d5",
    });
    this.bar = this.add.container(80, 432);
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
    this.emit();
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
      this.status.title = "稳住！在薄荷绿区内收线";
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
      else if (this.status.misses >= 3) this.finish(false);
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
    this.tweens.add({
      targets: this.lure,
      x: tx,
      y: ty,
      duration: 700,
      ease: "Quad.out",
      onComplete: () => {
        this.status.phase = "waiting";
        this.status.title = "拟饵入水，等待咬口";
        this.phaseAt = this.elapsed;
        this.biteAt = this.elapsed + 1800 + Math.random() * 2200;
        this.ring = this.add
          .circle(tx, ty, 10, 0x000000, 0)
          .setStrokeStyle(2, 0xa6e3f1, 0.7);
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
  finish(success: boolean) {
    if (this.status.phase === "success" || this.status.phase === "failed")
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
    this.emit();
    this.options.onCatch?.(
      success,
      this.catchInfo?.species ?? "bass",
      this.catchInfo?.length ?? 20,
    );
  }
  update(_time: number, delta: number) {
    this.elapsed += Math.min(delta, 250);
    if (this.options.mode !== "fishing") return;
    if (this.charging) {
      this.status.charge = Math.min(1, (this.elapsed - this.phaseAt) / 1200);
      this.chargeBar?.setSize(this.status.charge * 180, 10);
    }
    if (this.status.phase === "waiting" && this.elapsed >= this.biteAt) {
      this.status.phase = "bite";
      this.phaseAt = this.elapsed;
      this.status.title = "咬口！立刻扬竿";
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
    if (this.line && this.lure) {
      this.line
        .clear()
        .lineStyle(1, 0xfff0d5, 0.65)
        .lineBetween(245, 185, this.lure.x, this.lure.y);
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
