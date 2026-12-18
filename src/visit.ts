import { type Fighter } from "./combat";
import {
  type Scene,
  type Request,
  type Tool,
  active,
  duration,
  initialScene,
  snapshot,
  transition,
} from "./heist";
import { landscapeSrc } from "./landscape";
import { fishSrc } from "./fish-art";
import { foodSrc } from "./food-art";
import { MAPS, SPECIES } from "./data";
import { playTone } from "./sound";
export const netArt = `<svg class="scoop" viewBox="0 0 36 36" shape-rendering="crispEdges" aria-hidden="true"><path stroke="#132738" stroke-width="6" d="M17 18L34 1"/><path stroke="#f59a57" stroke-width="3" d="M17 18L34 1"/><path fill="#5bc3db85" stroke="#d4faff" stroke-width="2" d="M2 15L7 10H19L26 16V26L20 32H8L2 25Z"/><path fill="none" stroke="#83f6eb" stroke-width="1.5" d="M3 17L16 31M7 11L24 28M15 11L26 22M3 22L14 11M6 29L21 13M12 32L26 18"/></svg>`;
export const baitArt = `<img alt="" src="${foodSrc("growth")}">`;
export function visit(
  root: HTMLElement,
  owner: boolean,
  tank: Fighter,
  training: boolean,
  motion: boolean,
  sound: boolean,
  send: (v: Scene | Request) => void,
  fight: (index: number) => void,
  done: (index: number, won: boolean) => void,
) {
  const stock = tank.stock!,
    count = stock.length,
    k = tank.habitat!;
  const authority = owner || training;
  let s = initialScene(),
    tool: Tool = "bait",
    start = performance.now(),
    closed = false,
    pending = false;
  root.innerHTML = `<div class="sneak" data-role="${owner ? "owner" : "guest"}">
 <div class="v-loc"><b>${training ? "试潜水域" : owner ? "我的鱼缸" : "好友鱼缸"} · ${MAPS[k].name}</b><span>${owner ? "守缸" : "潜入"}</span></div>
 <div class="v-tank" style="background-image:linear-gradient(#0321451c,#04182910),url('${landscapeSrc(k, "depth")}')">
 <div class="v-water"></div>
 ${stock.map((f, i) => `<button type="button" class="v-fish" data-prey="${i}" aria-label="${SPECIES[f.species].name}" style="width:${Math.max(21, Math.min(43 - count * 1.6, 20 + SPECIES[f.species].base * 0.25))}%"><img src="${fishSrc(f.species, f.trait, f.mod, f.dye)}" alt=""><i></i></button>`).join("")}
 <div class="v-tool"></div>
 <span class="v-flag"></span></div>
 <div class="v-progress"><i></i></div>
 <div class="v-message"><b role="status"></b><time></time></div>
 <div class="v-actions"></div>
 <div class="v-note"></div>
 </div>`;
  const get = (q: string) => root.querySelector<HTMLElement>(q)!;
  const area = get(".sneak"),
    fish = Array.from(root.querySelectorAll<HTMLButtonElement>(".v-fish")),
    toolFx = get(".v-tool"),
    bar = get(".v-progress i"),
    status = get(".v-message b"),
    clock = get("time"),
    flag = get(".v-flag"),
    buttons = get(".v-actions"),
    foot = get(".v-note");
  const frames = fish.map(() => -1);
  const resume = performance.now();
  function attempt(r: Request) {
    if (pending || closed) return;
    if (training) act(r);
    else {
      pending = true;
      buttons.querySelectorAll("button").forEach((b) => (b.disabled = true));
      status.textContent = "正在同步水面动静…";
      send(r);
    }
  }
  function render() {
    const { phase, target } = s,
      tr = active(s),
      bait = s.tool === "bait",
      name = tr ? SPECIES[stock[target].species].name : "";
    area.dataset.phase = phase;
    area.dataset.method = s.tool;
    flag.textContent = tr
      ? owner
        ? phase === "escape"
          ? "！ 正在逃离"
          : bait
            ? "！ 发现投饵"
            : "！ 抄网入水"
        : name
      : owner
        ? "有访客潜入"
        : training
          ? "练习 · 不带走鱼苗"
          : "剩余 " + s.tries + " 次";
    for (const [i, b] of fish.entries()) {
      b.disabled = owner || tr;
      b.classList.toggle("marked", i === target);
      b.onclick = () => attempt({ cmd: tool, step: s.step, target: i });
    }
    toolFx.innerHTML = !tr
      ? ""
      : bait
        ? Array.from(
            { length: 12 },
            (_, i) =>
              `<i style="--dx:${Math.sin(i * 7) * 31}px;--dy:${Math.cos(i * 5) * 16}px;--lag:${i * 0.09}s"></i>`,
          ).join("")
        : netArt;
    if (owner) {
      status.textContent = tr
        ? name +
          (phase === "escape"
            ? " 的鱼苗即将被带走"
            : bait
              ? " 正被鱼食引诱"
              : " 正被抄网追捕")
        : s.ward
          ? "访客已进缸，留意鱼群动静"
          : "鱼群已散开，继续留意访客";
      buttons.innerHTML = `<button data-ward ${!tr || !s.ward || phase === "escape" ? "disabled" : ""}>${s.ward ? "敲缸惊鱼 ×1" : "已敲缸"}</button><button data-guard ${!tr ? "disabled" : ""}>出战拦截</button>`;
      get("[data-ward]").onclick = () => act("scatter");
      get("[data-guard]").onclick = () => act("guard");
      foot.textContent = tr
        ? "拦截才开战，守住或打平都能留下鱼苗。"
        : "敲缸可以打断一次诱捕或下网。";
    } else if (!tr) {
      status.textContent = !s.step
        ? "选工具，再点一条游动的鱼"
        : s.ward || s.tries < 3
          ? "鱼跑了，再选一个目标"
          : "缸主敲响了玻璃，重新选鱼";
      buttons.innerHTML = `<button data-tool="bait" aria-pressed="${tool === "bait"}">${baitArt}<span>鱼食诱捕<small>慢速 · 收饵 6 秒</small></span></button><button data-tool="net" aria-pressed="${tool === "net"}">${netArt}<span>抄网追捕<small>快速 · 收网 3.6 秒</small></span></button>`;
      for (const t of ["bait", "net"] as const)
        get("[data-tool=" + t + "]").onclick = () => {
          if (!pending) {
            tool = t;
            render();
          }
        };
      foot.textContent = training
        ? "单人试潜，熟悉工具与收取时机。"
        : "缸主能看到动静。只带走鱼苗，原鱼保留。";
    } else {
      const ready = phase === "ready",
        leaving = phase === "escape";
      status.textContent =
        name +
        " · " +
        (leaving
          ? "正在撤离"
          : ready
            ? "进入范围，快收！"
            : bait
              ? "正在靠近鱼食"
              : "抄网正在下沉");
      buttons.innerHTML = `<button data-pull ${ready ? "" : "disabled"}>${bait ? baitArt : netArt}${leaving ? "带着鱼苗撤离中" : ready ? (bait ? "收饵取苗" : "抬网取苗") : bait ? "等鱼靠近…" : "瞄准中…"}</button>`;
      get("[data-pull]").onclick = () =>
        attempt({ step: s.step, cmd: "pull", target });
      foot.textContent = training
        ? "在倒计时结束前收取。"
        : leaving
          ? "撤离成功前，缸主仍可拦截。"
          : "错过时机会损失一次机会。";
    }
  }
  function apply(next: Scene) {
    if (closed || next.step <= s.step) return;
    pending = false;
    s = next;
    start = performance.now();
    if (owner) send(s);
    if (s.phase === "fight" || s.phase === "caught" || s.phase === "safe") {
      close();
      if (s.phase === "fight") fight(s.target);
      else done(s.target, s.phase === "caught");
      return;
    }
    if (owner && s.phase === "approach") playTone(sound, "hit");
    if (s.phase === "ready") playTone(sound, "catch");
    render();
  }
  function act(ev: Parameters<typeof transition>[1]) {
    if (closed || !authority) return;
    apply(transition(s, ev, count));
  }
  function receive(v: unknown) {
    if (closed || !v || typeof v !== "object") return;
    if (owner) act(v as Request);
    else if (snapshot(v, count)) apply(v);
  }
  let raf = 0;
  function tick(now: number) {
    if (closed) return;
    const dt = now - start,
      span = duration(s),
      t = span ? Math.min(1, dt / span) : 0;
    if (authority && span && dt >= span) {
      act("timeout");
      if (!closed) raf = requestAnimationFrame(tick);
      return;
    }
    const time = Math.max(0, now - resume) * 0.001;
    const columns = count <= 3 ? 1 : 2,
      rows = Math.ceil(count / columns);
    for (let i = 0; i < count; i++) {
      const b = fish[i],
        on = s.target === i,
        theta = time * (0.66 + i * 0.054) + i * 2.6;
      const mid = columns === 1 ? 50 : 27 + 46 * (i % 2);
      const y0 = 14 + (76 * (Math.floor(i / columns) + 0.5)) / rows;
      let x = mid + (motion ? (columns === 1 ? 25 : 9) * Math.sin(theta) : 0),
        y = y0 + (motion ? Math.sin(theta * 1.57) * 5 : 0);
      const blend = s.phase === "approach" ? t : 1;
      if (on) {
        const rise = s.phase === "escape" ? t : 0;
        if (s.tool === "net") {
          x +=
            (mid * 0.55 + 22.5 + (motion ? Math.sin(time * 3) * 7 : 0) - x) *
            blend;
          y +=
            (y0 * 0.62 + 19 + (motion ? 4 * Math.cos(time * 3) : 0) - y) *
            blend;
        } else {
          x += (50 - x) * blend;
          y += (52 - y) * blend;
        }
        y -= (y - 14) * rise;
        toolFx.style.left = x + "%";
        toolFx.style.top = (s.tool === "net" ? y - (1 - blend) * 55 : y) + "%";
        if (s.tool === "bait" && s.phase === "approach") {
          toolFx.style.left = "50%";
          toolFx.style.top = 12 + 40 * blend + "%";
        }
      }
      b.style.left = x + "%";
      b.style.top = y + "%";
      const picture = b.querySelector("img")!;
      const key = motion
        ? [0, 1, 2, 1, 0, 3, 4, 3][(Math.floor(time * (on ? 13 : 8)) + i) % 8]
        : 0;
      if (frames[i] !== key && key !== undefined) {
        const f = stock[i];
        picture.src = fishSrc(f.species, f.trait, f.mod, f.dye, key);
        frames[i] = key;
      }
      picture.style.transform =
        "scaleX(" +
        ((on ? mid > 50 : motion && Math.cos(theta) < 0) ? -1 : 1) +
        ")";
    }
    bar.style.width = 100 * (1 - t) + "%";
    const label = span
      ? Math.max(0, (span - dt) * 0.001).toFixed(1) + " s"
      : "";
    if (label !== clock.textContent) clock.textContent = label;
    raf = requestAnimationFrame(tick);
  }
  function close() {
    closed = true;
    cancelAnimationFrame(raf);
  }
  render();
  tick(performance.now());
  return { receive, close };
}
