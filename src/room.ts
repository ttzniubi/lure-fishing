import type { GearKey } from "./data";
import { GEAR } from "./data";
import type { State } from "./domain";
import type { MapKey } from "./data";

const decor = {
  lamp: [
    "铜灯",
    [
      "......gggg......",
      ".....g....g.....",
      ".....g....g.....",
      "....gBBBBBBg....",
      "...GggggggggG...",
      "....r.YYYy.r....",
      "....rYYYYYYr....",
      "....ryYWYYyr....",
      "....rgYWWYgr....",
      "....ryYWWYyr....",
      "....rYYYYYYr....",
      "....ggoooogg....",
      "...gBBBBBBBBg...",
      "..GggggggggggG..",
    ],
  ],
  fern: [
    "盆栽",
    [
      "......Hh..H.....",
      ".....HhH.Hh.....",
      "..Hh..h.Hhh..HH.",
      "..hhH.h.h..Hhh..",
      "Hhh.hhh.hHhh....",
      "..hh.hHhh...hH..",
      "....hhH.hhhh....",
      "......h.h.......",
      "...GggggggggG...",
      "...roooooroor...",
      "....rRRRRRRo....",
      "....roRRRRRo....",
      ".....roooor.....",
      ".....rRRRRr.....",
    ],
  ],
  chest: [
    "木柜",
    [
      "................",
      "................",
      "..gggggggggggg..",
      ".gGgGgGgGgGgGgG.",
      "roooooooooooooor",
      "rRRRRRRrrRRRRRRr",
      "rRoGGRRrrRoGGRRr",
      "roooooooooooooor",
      "rRRRRRRrrRRRRRRr",
      "rRoGGRRrrRoGGRRr",
      "rRRRRRRrrRRRRRRr",
      "roooooooooooooor",
      ".rr..........rr.",
      ".rr..........rr.",
    ],
  ],
  stool: [
    "皮凳",
    [
      "................",
      "................",
      "................",
      "....RRRRRRRR....",
      "..RooooooooooR..",
      "..oRRoRRoRRoRo..",
      "..rrrrrrrrrrrr..",
      "...gg......gg...",
      "...gr......gr...",
      "...gr......gr...",
      "..gggggggggggg..",
      "..gr........gr..",
      "..gr........gr..",
      ".rr..........rr.",
    ],
  ],
  radio: [
    "收音机",
    [
      "..............g.",
      ".............g..",
      "....ggggggggg...",
      "...g.......g....",
      "..gggggggggggg..",
      ".BBBBBBBBBBBBBB.",
      ".BbbbbbbBGGGGGB.",
      ".BbbBbBbBggrggB.",
      ".BbBbBbbBBBBBBB.",
      ".BbbBbBbBYYBYYB.",
      ".BbbbbbbBggBggB.",
      ".BBBBBBBBBBBBBB.",
      "..bb........bb..",
    ],
  ],
  tank: [
    "珊瑚缸",
    [
      "................",
      ".gggggggggggggg.",
      ".BBBBBBBBBBBBBB.",
      ".bWCCCCCCCCCWCb.",
      ".bCcccccccccWcb.",
      ".bcccccccYccWcb.",
      ".bchccYoYYXcccb.",
      ".bchccYcYYccRcb.",
      ".bhHcccccccRRcb.",
      ".bhHhcccccRcRcb.",
      ".bgHgGGgggggGgb.",
      ".BBBBBBBBBBBBBB.",
      ".bbbbbbbbbbbbbb.",
    ],
  ],
  trophy: [
    "金杯",
    [
      "....YYYYYYYY....",
      "..ggGYYWWYYGgg..",
      ".g..GYYWWYYG..g.",
      ".g..GYYYYYYG..g.",
      ".g..gGYYYYGg..g.",
      "..ggggGYYGgggg..",
      ".....ggGGgg.....",
      ".......GY.......",
      "......gGYg......",
      ".....gGGGGg.....",
      "....BBBBBBBB....",
      "....bggGGggb....",
      "...BBBBBBBBBB...",
      "...bbbbbbbbbb...",
    ],
  ],
  books: [
    "钓鱼手册",
    [
      "................",
      "................",
      ".........RRR....",
      "...CCC...RWR....",
      "...CWCbbbRRR....",
      "...CCCbbbRRRgg..",
      "...cccbbbRRRGg..",
      "...cCcbbbrrrgg..",
      "...cccBBBrrrgg..",
      "...cccBBBrrrgg..",
      "...CCCbbbRRRGg..",
      "...cccBBBrrrgg..",
      "..gggggggggggg..",
    ],
  ],
} as const;
const colors: Record<string, string> = {
  g: "#ad6940",
  G: "#edaa58",
  R: "#c14a46",
  r: "#632837",
  o: "#f17a49",
  b: "#53648e",
  B: "#222c47",
  c: "#147694",
  C: "#56e2df",
  W: "#fffad8",
  h: "#27856b",
  H: "#8ad451",
  Y: "#ffda5a",
  y: "#ff9529",
  X: "#24273e",
};
const themes = {
  reed: "日落木屋",
  city: "霓虹工坊",
  frost: "雪岭小屋",
  astral: "星夜阁楼",
} as const;
type Item = GearKey | keyof typeof decor;
type Skin = keyof typeof themes;
export type Room = { skin: Skin; slots: (Item | null)[] };
const furniture = Object.keys(decor) as (keyof typeof decor)[];
const skins = Object.keys(themes) as Skin[];
const name = (i: Item) =>
  Object.prototype.hasOwnProperty.call(decor, i)
    ? decor[i as keyof typeof decor][0]
    : GEAR[i as GearKey].name;
const has = (s: State, i: unknown) =>
  s.gear.includes(i as GearKey) || furniture.includes(i as keyof typeof decor);
export function roomState(s: State): Room {
  return (
    s.room ?? {
      skin: "reed",
      slots: [
        "fern",
        "rod",
        "spinning",
        "lamp",
        null,
        "trophy",
        "minnow",
        null,
        "chest",
        null,
        "stool",
        "tank",
      ].map((k) => (has(s, k) ? (k as Item) : null)),
    }
  );
}
export function validateRoom(s: State, r: Room) {
  if (
    !skins.includes(r.skin) ||
    !Array.isArray(r.slots) ||
    r.slots.length !== 12 ||
    r.slots.some((i) => i !== null && !has(s, i))
  )
    throw Error("装备墙布置无效");
  const gear = r.slots.filter((k) => k && s.gear.includes(k as GearKey));
  if (new Set(gear).size !== gear.length) throw Error("同一件装备不能重复摆放");
  return { skin: r.skin, slots: r.slots.slice() };
}
export function arrange(s: State, item: Item | null, index: number, from = -1) {
  if (!Number.isInteger(index) || index < 0 || index >= 12)
    throw Error("请选择墙上的位置");
  const r = roomState(s);
  const origin =
    from >= 0
      ? from
      : item && s.gear.includes(item as GearKey)
        ? r.slots.indexOf(item)
        : -1;
  if (origin >= 0 && origin !== index) r.slots[origin] = r.slots[index];
  r.slots[index] = item;
  s.room = validateRoom(s, r);
}
function icon(i: Item, gearArt: (k: GearKey) => string) {
  if (!Object.prototype.hasOwnProperty.call(decor, i))
    return gearArt(i as GearKey);
  const rows = decor[i as keyof typeof decor][1];
  return `<svg viewBox="0 0 16 14" shape-rendering="crispEdges" aria-hidden="true">${rows.map((row, y) => [...row].map((c, x) => (c === "." ? "" : `<rect x="${x}" y="${y}" width="1" height="1" fill="${colors[c]}"/>`)).join("")).join("")}</svg>`;
}
export function mountRoom(
  root: HTMLElement,
  landscapeSrc: (k: MapKey) => string,
  get: () => State,
  save: (fn: (s: State) => void) => void,
  gearArt: (k: GearKey) => string,
  toast: (msg: string) => void,
) {
  let editing = false,
    selected: Item | null | undefined,
    from = -1;
  const update = (fn: (s: State) => void) => {
    try {
      save(fn);
      selected = undefined;
      from = -1;
      draw();
    } catch (e) {
      toast((e as Error).message);
    }
  };
  function draw() {
    const s = get(),
      r = roomState(s);
    const owned = [...s.gear, ...furniture];
    root.innerHTML = `<header><div><span class="eyebrow">MY TACKLE ROOM</span><h2>我的陈列墙</h2></div><button class="pixel-btn ${editing ? "gold" : "mint"}" data-room-edit>${editing ? "完成布置" : "布置装备墙"}</button></header>
   <div class="cabin ${r.skin}">
   <div class="cabin-window" style="background-image:url('${landscapeSrc(r.skin)}')"><i></i></div>
   <div class="rack ${editing ? "editable" : ""}">${r.slots.map((item, i) => `<button type="button" title="${item ? name(item) : "空位"}" aria-label="第${i + 1}格 · ${item ? name(item) : "空位"}" data-slot="${i}" data-item="${item ?? ""}" ${!editing ? "disabled" : ""} class="${i === from ? "picked" : ""}">${item ? icon(item, gearArt) : editing ? "+" : ""}</button>`).join("")}</div>
   </div>
   ${
     editing
       ? `<div class="room-themes">${skins.map((k) => `<button data-skin="${k}" aria-pressed="${k === r.skin}">${themes[k]}</button>`).join("")}</div>
   <div class="room-prompt" role="status">${selected === undefined ? "选下方物品，再点格子摆放。墙上物品可拖动或点选换位。" : selected === null ? "点选要收起的物品。" : "已选 " + name(selected) + "，点目标格放置。"}<button class="text-link" data-store>收起物品</button></div>
   <div class="room-items">${owned.map((i) => `<button data-pick="${i}" aria-pressed="${i === selected}">${icon(i, gearArt)}<small>${name(i).split("·").at(-1)}</small></button>`).join("")}</div><p>已拥有装备和家具 · 布置自动保存，不影响出钓搭配</p>`
       : `<p>${themes[r.skin]} · 已摆放 ${r.slots.filter(Boolean).length} / 12</p>`
   }`;
  }
  root.onclick = (e) => {
    const el = (e.target as HTMLElement).closest("button");
    if (!el) return;
    const d = el.dataset;
    if ("roomEdit" in d) {
      editing = !editing;
      selected = undefined;
      from = -1;
      draw();
      return;
    }
    if (!editing) return;
    if (d.skin) {
      update((s) => {
        s.room = { ...roomState(s), skin: d.skin as Skin };
      });
      return;
    }
    if ("store" in d) {
      if (from >= 0) update((s) => arrange(s, null, from));
      else {
        selected = null;
        draw();
      }
      return;
    }
    if (d.pick) {
      selected = d.pick as Item;
      from = -1;
      draw();
      return;
    }
    if (d.slot) {
      const idx = Number(d.slot),
        k = roomState(get()).slots[idx];
      if (selected === undefined) {
        if (!k) return;
        from = idx;
        selected = k;
        draw();
      } else update((s) => arrange(s, selected!, idx, from));
    }
  };
  let drag:
    | {
        node: HTMLElement;
        idx: number;
        id: number;
        x: number;
        y: number;
        moved: boolean;
      }
    | undefined;
  root.onpointerdown = (e) => {
    const n = (e.target as HTMLElement).closest<HTMLElement>("[data-slot]");
    if (!editing || !n?.dataset.item || !e.isPrimary) return;
    n.setPointerCapture(e.pointerId);
    drag = {
      node: n,
      idx: Number(n.dataset.slot),
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    };
  };
  root.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 6) drag.moved = true;
    if (drag.moved) {
      drag.node.style.transform = "translate(" + dx + "px," + dy + "px)";
      drag.node.style.zIndex = "4";
    }
  };
  root.onpointercancel = () => {
    if (drag) drag.node.removeAttribute("style");
    drag = undefined;
  };
  root.onpointerup = (e) => {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    drag = undefined;
    d.node.removeAttribute("style");
    if (!d.moved) return;
    const n = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>("[data-slot]");
    if (n && root.contains(n))
      update((s) =>
        arrange(s, roomState(s).slots[d.idx], Number(n.dataset.slot), d.idx),
      );
    else draw();
  };
  draw();
}
