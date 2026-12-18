import {
  type Fighter,
  type Fry,
  legal,
  skills,
  costs,
  fighter,
  turn,
  npc,
  type Unit,
} from "./combat";
import { link, code } from "./duel-link";
import { fishSrc } from "./fish-art";
import { SPECIES, TRAITS, MAPS, type MapKey } from "./data";
import { assetUrl } from "./paths";
import { styles, dyes } from "./styles-fish";
import { playTone } from "./sound";

function skillIcon(k: number) {
  const d = [
    "M0 4h6V2h3V0h2v2h3v2h2v4h-2v2h-2V7H8v2H5v2H1V8h3V6H0zM4 13h6v2H4z",
    "M1 2h4V1h6v1h4v7h-2v3h-2v2H9v2H7v-2H5v-2H3V9H1zM4 4v5h2V4zm3 0v8h2V4zm3 0v5h2V4z",
    "M0 2h4v2h2v2h2v4H6v2H4v2H0v-2h2v-2h2V6H2V4H0zm8 0h4v2h2v2h2v4h-2v2h-2v2H8v-2h2v-2h2V6h-2V4H8z",
    "M3 2h10v2h2v7h-3v3h-2v-2H9v2H7v-2H6v2H4v-3H1V4h2zM4 6v3h3V6zm5 0v3h3V6z",
    "M6 1h4v5h5v4h-5v5H6v-5H1V6h5z",
    "M8 0h6v2h-2v2h-2v2h4v2h-2v2h-2v2H8v2H6v2H3v-2h2v-4H1V8h2V6h2V4h2V2h1z",
  ][k];
  return `<svg viewBox="-2 -2 20 20" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" fill-rule="evenodd" d="${d}"/><path fill="#fff" opacity=".7" d="M6 3h3v2H6z"/></svg>`;
}
export function mountArena(
  root: HTMLElement,
  me: Fighter,
  map: MapKey,
  enemy: Fighter | null,
  sound: boolean,
  motion: boolean,
  reward?: (win: boolean) => number,
  take?: (fry: Fry) => void,
) {
  root.classList.toggle("calm", !motion);
  let channel: ReturnType<typeof link> | undefined,
    finish = false,
    timeout = 0,
    locked = false,
    remote: number[] = [],
    advance = () => {};
  const back =
    '<button type="button" class="text-link" data-action="battle-lobby">返回竞技大厅</button>';
  const native = (
    window as Window & { ReefNFC?: { postMessage: (cmd: string) => void } }
  ).ReefNFC;
  let listen: ((e: Event) => void) | undefined;
  const stop = () => {
    if (listen) window.removeEventListener("reefTap", listen);
    native?.postMessage("off");
  };
  const dispose = () => {
    stop();
    finish = true;
    clearTimeout(timeout);
    channel?.close();
  };
  function info(msg: string) {
    if (finish) return;
    root.querySelector(".wire")!.textContent = msg;
    if (root.querySelector(".pool")) {
      finish = true;
      clearTimeout(timeout);
      root
        .querySelectorAll<HTMLButtonElement>(".moves button")
        .forEach((b) => (b.disabled = true));
    }
  }
  function begin(foe: Fighter) {
    stop();
    const log: string[] = [];
    let [a, b] = [fighter(me), fighter(foe)],
      round = 1,
      selected = -1,
      ai = npc(b, 1);
    const hud = (u: Unit, label: string) =>
      `<div><b>${label} · ${SPECIES[u.species].name}</b><div class="vital"><i style="width:${(100 * u.hp) / u.max}%"></i></div><small>${u.hp}/${u.max}　<span>${"◆".repeat(u.energy)}${"◇".repeat(4 - u.energy)}</span> ${u.poison ? "毒×" + u.poison : ""}</small></div>`;
    const sprite = (u: Unit) =>
      `<div class="fin"><img style="width:${Math.min(100, 60 + u.max * 0.21)}%" src="${fishSrc(u.species, u.trait, u.mod, u.dye)}" alt="${TRAITS[u.trait].name}"><em></em></div>`;
    root.innerHTML = `<div class="duo"></div><div class="pool" style="background-image:linear-gradient(#081e3440,#05122d40),url('${assetUrl("assets/depth-" + map + "-g02.webp")}')">${sprite(a)}${sprite(b)}<strong></strong></div><div role="status" class="wire"></div><div class="moves"></div><div class="last23"></div><details class="review"><summary>回合记录</summary><small>数字为各自的体力变化</small><ol></ol></details><details><summary>技能说明 · 同回合出招</summary>${skills.map((s) => "<p>" + s[0] + "　" + s[2] + "</p>").join("")}<p>潜影后接突袭 +10。对中毒目标释放雷暴 +12。反击可以反弹连招。</p><p>先耗尽体力的一方落败。12 回合后比较剩余体力比例。◆ 代表能量，最多四格。</p></details>${back}`;
    const pool = root.querySelector<HTMLElement>(".pool")!,
      wire = root.querySelector<HTMLElement>(".wire")!,
      buttons = root.querySelector<HTMLElement>(".moves")!;
    const stats = () => {
      root.querySelector(".duo")!.innerHTML =
        hud(a, "我") + hud(b, enemy ? "守卫" : "好友");
    };
    function draw() {
      locked = false;
      stats();
      pool.querySelector("strong")!.textContent =
        "ROUND " + String(round).padStart(2, "0") + " / 12";
      wire.textContent = enemy
        ? "守卫准备使用「" + skills[ai][0] + "」 · 请选择技能"
        : remote.length >= round
          ? "好友已出招 · 请选择技能"
          : take
            ? "偷鱼挑战 · 同时出招"
            : "好友切磋 · 同时出招";
      buttons.innerHTML = skills
        .map(
          ([title, short, desc, color, glyph], k) =>
            `<button type="button" data-move="${k}" style="--ink:${color}" ${legal(a, k) ? "" : "disabled"} title="${desc}">${skillIcon(k)}<b>${title}</b><small>${a.wait[k] ? "冷却 " + a.wait[k] + " 回合" : costs[k] > a.energy ? "还差 " + (costs[k] - a.energy) + " 能量" : k === 0 && a.last === 2 ? "追击 +10" : k === 5 && b.poison ? "引爆 +12" : short}</small></button>`,
        )
        .join("");
      buttons.querySelectorAll("button").forEach(
        (el, k) =>
          (el.onclick = () => {
            if (locked || finish || !legal(a, k)) return;
            selected = k;
            locked = true;
            el.classList.add("chosen");
            buttons
              .querySelectorAll("button")
              .forEach((btn) => (btn.disabled = true));
            if (channel) {
              channel.play(k);
              wire.textContent = "已锁定「" + skills[k][0] + "」 · 等待好友";
            }
            advance();
          }),
      );
    }
    advance = () => {
      const i = selected,
        j = enemy ? ai : remote[round - 1];
      if (finish || i < 0 || j === undefined) return;
      if (!legal(b, j)) {
        info("双方回合不同步，请重开房间。");
        return;
      }
      selected = -1;
      const [x, y] = turn(a, b, i, j);
      const combo =
        i === 0 && a.last === 2 ? "追击" : i === 5 && b.poison ? "引爆" : "";
      const report = (k: number, old: Unit, newer: Unit) =>
        skills[k][0] +
        " " +
        (newer.hp > old.hp ? "+" : "") +
        (newer.hp - old.hp);
      const detail = "我 " + report(i, a, x) + "　/　对方 " + report(j, b, y);
      log.push(detail);
      root.querySelector(".review ol")!.innerHTML = log
        .map((r) => "<li>" + r + "</li>")
        .join("");
      root.querySelector(".last23")!.textContent = combo + " " + detail;
      playTone(sound, i === 4 ? "feed" : "hit");
      wire.textContent = skills[i][0] + "　×　" + skills[j][0];
      pool.querySelectorAll<HTMLElement>(".fin").forEach((el, n) => {
        const k = n ? j : i,
          delta = n ? y.hp - b.hp : x.hp - a.hp;
        const tag = el.querySelector("em")!;
        tag.textContent =
          delta > 0 ? "+" + delta : delta === 0 ? "抵挡" : String(delta);
        tag.style.color = delta < 0 ? "#ff9687" : "#86ffda";
        if (!motion) return;
        const d = n ? -1 : 1;
        const traj = [
          "translateX(" + d * 105 + "%)",
          "scale(1.25)",
          "translate(" + d * 120 + "%,65%) rotate(-15deg)",
          "rotate(-24deg)",
          "translateY(-28%)",
          "translateX(" + d * 50 + "%) scale(1.3)",
        ][k];
        el.animate(
          [
            { transform: "none" },
            { transform: traj, offset: 0.38 },
            { transform: "none" },
          ],
          630,
        );
        tag.animate(
          [
            { transform: "translateY(16px)", opacity: 0 },
            { opacity: 1, offset: 0.32 },
            { transform: "translateY(-6px)" },
          ],
          610,
        );
        const color = skills[k][3];
        const burst = document.createElement("span");
        burst.className = "attack23 fx" + k;
        burst.style.color = color;
        burst.style.left =
          ([1, 4].includes(k) ? (n ? 76 : 24) : n ? 24 : 76) + "%";
        burst.textContent = ["╱╱", "◇", "彡", "✧", "✚", "ϟ"][k];
        pool.append(burst);
        const effect = burst.animate(
          [
            { opacity: 0, transform: "scale(.3)" },
            { opacity: 1, transform: "scale(1.3)", offset: 0.39 },
            { opacity: 0, transform: "scale(1.6) translateY(-14px)" },
          ],
          { duration: 620, delay: 160, fill: "both" },
        );
        effect.onfinish = () => burst.remove();
        if (k === 5)
          pool.animate(
            [
              { filter: "brightness(1)" },
              { filter: "brightness(1.55) saturate(1.6)" },
              { filter: "brightness(1)" },
            ],
            500,
          );
        if ([1, 4, 5].includes(k)) {
          const halo = document.createElement("i");
          halo.className = "halo" + (k === 5 ? " storm" : "");
          halo.style.color = color;
          halo.style.left = ((k === 5 ? !n : n) ? 76 : 24) + "%";
          pool.append(halo);
          halo.animate(
            [
              { transform: "scale(.2)" },
              { transform: "rotate(120deg) scale(1)", opacity: 1, offset: 0.6 },
              { transform: "rotate(200deg) scale(1.2)", opacity: 0 },
            ],
            730,
          ).onfinish = () => halo.remove();
        }
        for (let z = 0; z < 14; z++) {
          const fx = document.createElement("i");
          pool.append(fx);
          const shield = k === 1 || k === 4,
            angle = (z * Math.PI) / 7;
          fx.style.cssText =
            "position:absolute;top:52%;left:" +
            (n ? 76 : 24) +
            "%;width:6px;height:" +
            (k === 5 ? 23 : 6) +
            "px;background:" +
            color +
            ";box-shadow:0 0 8px " +
            color;
          const dx = shield ? 0 : d * pool.offsetWidth * 0.49;
          const anim = fx.animate(
            [
              { transform: "translate(0,0)" },
              { transform: "translate(" + dx + "px,0)", offset: 0.4 },
              {
                transform:
                  "translate(" +
                  (dx + Math.cos(angle) * 58) +
                  "px," +
                  Math.sin(angle) * 52 +
                  "px) rotate(35deg)",
                opacity: 0,
              },
            ],
            { duration: 650, delay: z * 9, fill: "both" },
          );
          anim.onfinish = () => fx.remove();
        }
      });
      a = x;
      b = y;
      stats();
      if (!a.hp || !b.hp || round === 12) {
        finish = true;
        const diff = a.hp * b.max - b.hp * a.max;
        const coins = reward?.(diff > 0);
        buttons.innerHTML =
          "<h3>" +
          (diff > 0 ? "胜利" : diff === 0 ? "平局" : "惜败") +
          " · " +
          round +
          " 回合</h3><p>" +
          (coins
            ? "已领取 " + coins + " 金币"
            : enemy
              ? "练习完成 · 不消耗资源"
              : "好友切磋 · 不计排名") +
          "</p>";
        if (take && foe.stock?.length) {
          buttons.innerHTML +=
            diff > 0
              ? '<button type="button" id="visit23">潜入好友鱼缸 · 偷鱼苗</button>'
              : "<p>原鱼安全留在你的鱼缸</p>";
          const visit = root.querySelector<HTMLButtonElement>("#visit23");
          if (visit)
            visit.onclick = () => {
              const fish = foe.stock!;
              const place = foe.habitat!;
              const layout = fish.length < 4;
              root.innerHTML = `<section class="raid23">
                <div class="raid-title"><b>好友鱼缸 · ${MAPS[place].name}</b><small>任选 1 尾鱼苗</small></div>
                <div class="steal23 ${layout ? "few" : ""}" style="--rows:${Math.ceil(fish.length / (layout ? 1 : 2))};background-image:linear-gradient(#051e3038,#0716273a),url('${assetUrl("assets/depth-" + place + "-g02.webp")}')">
                  ${fish.map((f, i) => `<button type="button" style="--phase:-${i * 1.4}s" aria-pressed="${!i}"><img src="${fishSrc(f.species, f.trait, f.mod, f.dye)}" alt=""><span>${SPECIES[f.species].name}</span></button>`).join("")}
                </div>
                <div class="prize23" aria-live="polite"></div>
                <button type="button" class="pixel-btn mint wide" id="take23">带回这尾鱼苗</button>
                <p role="status">只带走鱼苗，好友保留原鱼。</p>
              </section>${back}`;
              const claim = root.querySelector<HTMLButtonElement>("#take23")!;
              const choices =
                root.querySelectorAll<HTMLButtonElement>(".steal23 button");
              const prize = root.querySelector(".prize23")!;
              let pick = 0,
                taken = false;
              function select(k: number) {
                if (taken) return;
                pick = k;
                choices.forEach((el, n) =>
                  el.setAttribute("aria-pressed", String(n === k)),
                );
                const f = fish[k];
                prize.innerHTML = `<b>${SPECIES[f.species].name}</b><span>${TRAITS[f.trait].name} · ${styles[f.mod ?? 0].name} · ${dyes[f.dye ?? 0]}</span>`;
              }
              select(0);
              choices.forEach((btn, k) => (btn.onclick = () => select(k)));
              claim.onclick = () => {
                if (taken) return;
                try {
                  take(fish[pick]);
                  taken = true;
                  playTone(sound, "catch");
                  choices.forEach((el) => (el.disabled = true));
                  claim.replaceWith(
                    Object.assign(document.createElement("button"), {
                      className: "pixel-btn mint wide",
                      textContent: "去鱼缸看伙伴",
                    }),
                  );
                  root.querySelector<HTMLElement>(
                    ".raid23>.pixel-btn",
                  )!.dataset.action = "go-tank";
                  root.querySelector(".raid23 p")!.textContent =
                    "鱼苗已入缸 · 成长从零开始";
                  root.querySelector(".raid-title small")!.textContent =
                    "领取成功";
                } catch (e) {
                  root.querySelector(".raid23 p")!.textContent = (
                    e as Error
                  ).message;
                }
              };
              root.closest(".modal-body")?.scrollTo(0, 0);
            };
        }
        return;
      }
      timeout = window.setTimeout(
        () => {
          round++;
          ai = npc(b, round, a);
          draw();
        },
        motion ? 900 : 400,
      );
    };
    draw();
  }
  if (enemy) begin(enemy);
  else {
    root.innerHTML = `<div class="invite"><div class="eyebrow">FRIEND MATCH　/　1 VS 1</div><h3>${take ? "偷鱼挑战" : "好友切磋"}</h3><p>${take ? "双方展示最多 6 尾。胜者可偷同款鱼苗，原鱼保留。" : "一人开房，另一人输入房间码。"}</p><button class="pixel-btn mint" id="host">创建房间</button><input placeholder="输入 10 位房间码" aria-label="房间码" maxlength="10" autocapitalize="characters"><button class="pixel-btn coral" id="join">加入好友房间</button>${native ? '<button class="pixel-btn" id="reader23">NFC 碰一碰加入</button>' : ""}</div><p class="wire" role="status"></p>${back}`;
    const mode = take ? "R" : "D";
    let busy = false;
    if (native) {
      listen = (e) => {
        const detail = String((e as CustomEvent).detail);
        if (!/^[DR][0-9A-F]{10}$/.test(detail)) {
          info(detail);
          return;
        }
        if (detail[0] !== mode) {
          info("请和房主选择同一种模式。");
          return;
        }
        if (!busy) {
          root.querySelector("input")!.value = detail.slice(1);
          start(false);
        }
      };
      window.addEventListener("reefTap", listen);
      root.querySelector<HTMLButtonElement>("#reader23")!.onclick = () =>
        native.postMessage("read");
    }
    function start(host: boolean) {
      if (busy) return;
      const room = host
        ? code()
        : root.querySelector("input")!.value.trim().toUpperCase();
      if (!/^[A-F0-9]{10}$/.test(room)) {
        info("请输入完整的 10 位房间码。");
        return;
      }
      busy = true;
      native?.postMessage("off");
      root.querySelector(".invite")!.innerHTML =
        "<p>房间码 · 仅分享给好友</p><h2>" +
        room +
        '</h2><button class="text-link">复制房间码</button>';
      root.querySelector("button")!.onclick = async (e) => {
        const el = e.currentTarget as HTMLElement;
        try {
          await navigator.clipboard.writeText(room);
          el.textContent = "已复制";
        } catch {
          el.textContent = "请长按房间码复制";
        }
      };
      if (host && native) {
        const tap = document.createElement("button");
        tap.className = "pixel-btn mint";
        tap.textContent = "开启 NFC 碰一碰";
        tap.onclick = () => native.postMessage(mode + room);
        root.querySelector(".invite")!.append(tap);
      }
      info("正在连接…");
      channel = link(
        room,
        host,
        me,
        begin,
        (list) => {
          if (list.length > remote.length) {
            remote = list;
            advance();
          }
        },
        info,
      );
    }
    root.querySelector<HTMLElement>("#host")!.onclick = () => start(true);
    root.querySelector<HTMLElement>("#join")!.onclick = () => start(false);
  }
  return dispose;
}
