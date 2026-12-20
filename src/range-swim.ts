import type Phaser from "phaser";
import type { Aquarium, Swimmer } from "./aquarium";
type Fish = Phaser.GameObjects.Image;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const approach = (a: number, b: number, dt: number, k: number) =>
  a + (b - a) * (1 - Math.exp(-dt * k));

// The reticle follows the school. A change of target never writes to a swimmer's
// position, velocity, orientation or route.
export class RangeSwim {
  private members: ReturnType<RangeSwim["member"]>[];
  private clock = 0;
  private owner: Fish;
  private member(f: Fish, i: number, body?: Swimmer) {
    const w = body?.width ?? 243;
    return {
      f,
      body,
      x: f.x,
      y: f.y,
      vx: body?.vx ?? -50,
      vy: body?.vy ?? 0,
      tx: f.x,
      ty: f.y,
      wait: 0,
      width: w,
      size: w,
      alpha: 1,
      yaw: f.flipX ? -1 : 1,
      tilt: f.angle,
      phase: i * 1.91 + Math.random(),
      beat: i * 2,
      cadence: f.getData("cadence") || 128,
      base: f.getData("textureBase") || f.texture.key,
    };
  }
  constructor(
    school: Aquarium,
    fish: Fish[],
    owner: Fish,
    private motion: boolean,
  ) {
    this.owner = owner;
    this.members = fish.map((f, i) =>
      this.member(
        f,
        i,
        school.fish.find((b) => b.id === f.getData("petId")),
      ),
    );
  }
  step(
    delta: number,
    aspect: number,
    target: Fish,
    dead: Set<Fish>,
    firing: boolean,
  ) {
    const dt = Math.min(0.05, delta / 1000);
    this.clock += dt;
    for (const m of this.members) {
      const f = m.f,
        pilot = f === this.owner,
        locked = f === target;
      if (dead.has(f)) continue;
      const wave = this.clock * 1.9 + m.phase;
      const size = clamp(m.width * (pilot ? 1 : 0.93), 186, 302);
      const depth = pilot ? 16 : locked ? 15 : 10;
      if (f.depth !== depth) f.setDepth(depth);
      m.alpha = approach(m.alpha, locked || pilot ? 1 : 0.73, dt, 6);
      m.size = approach(m.size, size, dt, 4);
      const top = Math.min(
        237,
        Math.max(
          135,
          (500 * 91) / (f.scene.game.canvas.parentElement!.clientHeight || 500),
        ) +
          size * aspect * 0.19,
      );
      const bottom = Math.max(272, 500 - top + 14);
      const lo = pilot ? Math.max(116, size * 0.45) : 365,
        hi = pilot ? 245 : 800 - size * 0.46;
      m.wait -= dt;
      if (m.wait <= 0 || Math.hypot(m.x - m.tx, m.y - m.ty) < 32) {
        // Unequal glides, short bursts of tail beats and alternating turns.
        const right = m.x < (lo + hi) / 2;
        m.tx = lo + (hi - lo) * ((right ? 0.69 : 0) + Math.random() * 0.31);
        m.ty = top + (bottom - top) * (0.07 + 0.86 * Math.random());
        m.wait = 1.55 + Math.random() * 2.2;
      }
      const outside =
        m.x < lo - 28 || m.x > hi + 28 || m.y < top - 35 || m.y > bottom + 35;
      const glide =
        (m.body?.speed ?? 49) *
        1.75 *
        (0.95 + 0.28 * Math.sin(wave * 1.27) + 0.18 * Math.cos(wave * 2.15));
      const speed = outside
        ? clamp(Math.hypot(m.tx - m.x, m.ty - m.y) * 2, 125, 465)
        : glide;
      const dx = m.tx - m.x,
        dy = (pilot ? 0.56 * m.ty + 0.44 * target.y : m.ty) - m.y;
      const dist = Math.max(35, Math.hypot(dx, dy));
      let vx = (speed * dx) / dist,
        vy = (speed * dy) / dist + Math.sin(wave) * 12;
      for (const n of this.members)
        if (m !== n && !dead.has(n.f)) {
          const dx = m.x - n.x,
            dy = m.y - n.y;
          const d = Math.max(1, Math.hypot(dx, dy * 1.8));
          const push = clamp(1 - d / ((m.size + n.size) * 0.39), 0, 1);
          vx += (dx / d) * push * 70;
          vy += (dy / d) * push * 173;
        }
      const fast = outside ? 5.8 : 3.2;
      m.vx = approach(m.vx, clamp(vx, -490, 490), dt, fast);
      m.vy = approach(m.vy, clamp(vy, -230, 230), dt, fast);
      const pace = this.motion ? 1 : outside ? 0.92 : 0.28;
      m.x += m.vx * dt * pace;
      m.y += m.vy * dt * pace;
      if (m.x < lo - 6 || m.x > hi + 6)
        m.x = approach(m.x, clamp(m.x, lo, hi), dt, 1.75);
      if (m.y < top || m.y > bottom)
        m.y = approach(m.y, clamp(m.y, top, bottom), dt, 2.3);
      const direction = pilot
        ? 1
        : Math.abs(m.vx) > 12
          ? Math.sign(m.vx)
          : Math.sign(m.yaw) || 1;
      m.yaw = approach(m.yaw, direction, dt, pilot && firing ? 18 : 7.3);
      const turn = Math.abs(m.yaw);
      const tilt = pilot
        ? clamp((target.y - m.y) * 0.075, -9, 9)
        : clamp(m.vy * 0.15 * Math.sign(m.yaw), -13, 13);
      m.tilt = approach(m.tilt, tilt + Math.sin(wave * 2) * 1.4, dt, 5.6);
      m.beat +=
        (delta / m.cadence) *
        clamp(0.66 + Math.abs(m.vx) / 160 + (1 - turn) * 0.56, 0.72, 2.1);
      const frame = this.motion
        ? [0, 1, 2, 1, 0, 3, 4, 3][Math.floor(m.beat) % 8]
        : 0;
      const texture = m.base + (frame ? "-f" + frame : "");
      if (f.texture.key !== texture) f.setTexture(texture);
      f.setAlpha(m.alpha)
        .setPosition(m.x, m.y)
        .setAngle(this.motion ? m.tilt : 0)
        .setFlipX(m.yaw < 0)
        .setDisplaySize(
          m.size * (this.motion ? 0.54 + 0.46 * turn : 1),
          m.size * 0.5 * aspect,
        );
    }
  }
  finish() {
    for (const { f, body } of this.members) {
      if (!body || !f.active) continue;
      delete body.play;
      body.x = f.x;
      body.y = f.y;
      body.vx = f.flipX ? -30 : 30;
      body.vy = 0;
      body.until = 0;
      body.mood = "cruise";
      f.setAlpha(1).setDepth(10).clearTint().setVisible(true);
    }
  }
}
