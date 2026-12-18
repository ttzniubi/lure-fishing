import { MAPS, SPECIES, type MapKey, type SpeciesKey } from "./data";
import { localDay, type CatchRecord, type State } from "./domain";
import { landscapeSrc } from "./landscape";
import { fishSrc } from "./fish-art";
import { assetUrl } from "./paths";
import { RARITY } from "./v2-data";

type Source = "all" | CatchRecord["source"];
const tabs = [
  ["all", "全部记录", "book"],
  ["photo", "实拍鱼获", "camera"],
  ["game", "像素钓场", "anchor"],
] as const;
const pad = (n: number) => String(n).padStart(2, "0");
const icon = (key: string) =>
  `<img class="jl-icon" alt="" src="${assetUrl("assets/" + key + ".png")}">`;
const fish = (k: SpeciesKey) =>
  `<img class="jl-sprite" alt="" src="${fishSrc(k)}">`;
const art = (k: MapKey, under = false) =>
  `style="--scene:url('${landscapeSrc(k, under ? "depth" : "shore")}')"`;
const best = (list: CatchRecord[]) =>
  list.reduce<CatchRecord | undefined>(
    (b, r) => (!b || b.length < r.length ? r : b),
    undefined,
  );
const variety = (list: CatchRecord[]) =>
  new Set(list.map((r) => r.species)).size;

// Use local calendar dates so catches around midnight stay in the right day's log.
export function journalIndex(records: CatchRecord[]) {
  const all = records.slice().sort((a, b) => b.at - a.at);
  const photo: CatchRecord[] = [],
    game: CatchRecord[] = [];
  const days = new Map<string, CatchRecord[]>(),
    waters = new Map<MapKey, CatchRecord[]>();
  for (const r of all) {
    const date = localDay(r.at);
    if (!days.has(date)) days.set(date, []);
    days.get(date)!.push(r);
    if (r.source === "photo") photo.push(r);
    else if (r.source === "game") {
      game.push(r);
      if (!waters.has(r.map)) waters.set(r.map, []);
      waters.get(r.map)!.push(r);
    }
  }
  return { all, photo, game, days, waters };
}
function dayName(at: number) {
  const now = new Date(),
    d = new Date(at);
  if (localDay(at) === localDay()) return "今天";
  now.setDate(now.getDate() - 1);
  if (localDay(at) === localDay(+now)) return "昨天";
  return (
    (d.getFullYear() === new Date().getFullYear()
      ? ""
      : d.getFullYear() + " 年 ") +
    (d.getMonth() + 1) +
    " 月 " +
    d.getDate() +
    " 日"
  );
}
export function journalView(
  s: State,
  filter: string,
  weight: (r: CatchRecord) => string,
  esc: (v: unknown) => string,
) {
  const mode: Source = filter === "game" || filter === "photo" ? filter : "all";
  const idx = journalIndex(s.records),
    list = idx[mode],
    king = best(list);
  const game = mode === "game",
    album = mode === "photo",
    water = s.activeMap;
  const ttl = game ? "钓场战绩" : album ? "实拍相册" : "鱼获手记";
  const caption = game ? "PIXEL FISHERY" : album ? "PHOTO ALBUM" : "CATCH LOG";
  const action = game ? "go-fishing" : "record-photo";
  const actionLabel = game ? "去抛竿" : "拍一笔";
  const mark = game ? "anchor" : "camera";
  const medal = (r: CatchRecord) =>
    king === r ? `<span class="jl-best">${icon("trophy")}最长</span>` : "";
  const open = (r: CatchRecord) =>
    `data-action="record-detail" data-id="${esc(r.id)}"`;
  function image(r: CatchRecord) {
    return r.photoId
      ? `<img class="jl-photo" data-photo="${esc(r.photoId)}" alt="${SPECIES[r.species].name}照片">`
      : fish(r.species);
  }
  const top = `<header class="jl-cover" ${art(game ? (king?.map ?? water) : album ? "stream" : "reed", album || game)}>
 <div class="jl-title"><small>${caption}</small><h1>${ttl}</h1>
 <button class="jl-cta" data-action="${action}">${icon(mark)}${actionLabel}</button></div>
 <div class="jl-prize" aria-hidden="true"><i></i>${fish(king?.species ?? (game ? MAPS[water].species[0] : album ? "trout" : "bass"))}<b></b></div>
 ${king ? `<button class="jl-pb" ${open(king)}>${icon("trophy")} ${SPECIES[king.species].name} · ${king.length} cm ↗</button>` : ""}
 <div class="jl-kpis">
 <span><b>${list.length}</b>${album ? "张实拍" : game ? "尾上钩" : "条记录"}</span>
 <span><b>${variety(list)}</b>种鱼</span>
 <span><b>${game ? idx.waters.size : album ? new Set(list.map((r) => localDay(r.at))).size : idx.days.size}</b>${game ? "处水域" : "天打卡"}</span>
 </div></header>
 <nav class="jl-tabs" aria-label="鱼获来源">${tabs.map(([k, t, i]) => `<button data-action="journal-tab" data-key="${k}" aria-pressed="${mode === k}">${icon(i)}${t}<em>${idx[k].length}</em></button>`).join("")}</nav>`;
  function targets(k: MapKey) {
    return `<a href="#/catalog" class="jl-targets" ${art(k, true)}><strong>${MAPS[k].name} · 可钓鱼种 <span>图鉴 ↗</span></strong><div>${MAPS[k].species.map((f) => `<span>${fish(f)}${SPECIES[f].name}</span>`).join("")}</div></a>`;
  }
  function blank() {
    if (game)
      return `<div class="jl-section">首钓挑战 <a href="#/maps">切换水域 ↗</a></div>${targets(water)}
   <button class="jl-cast" data-action="go-fishing" ${art(water)}>${icon("rod")}<strong>出发去${MAPS[water].name}</strong><span>钓到的鱼会按水域归档　›</span></button>`;
    if (album)
      return `<div class="jl-section">我的照片 <a href="#/club">钓友圈 ↗</a></div>
  <button class="jl-focus" data-action="record-photo" ${art("stream")}><span>${icon("camera")}</span><b>拍摄或导入第一张鱼获</b><small>确认鱼种、体长和重量后保存</small></button>`;
    return `<div class="jl-section">第一条鱼获</div>
  <div class="jl-start">
  <button data-action="record-photo" ${art("city", true)}>${icon("camera")}<b>记录实拍</b><span>拍照或导入　›</span></button>
  <button data-action="go-fishing" ${art("astral")}>${icon("anchor")}<b>像素垂钓</b><span>去钓一尾　›</span></button></div>
  ${targets(water)}`;
  }
  function log(r: CatchRecord) {
    const d = new Date(r.at),
      real = r.source === "photo";
    return `<button class="jl-row ${real ? "is-real" : ""}" ${open(r)}>
   <span class="jl-time">${pad(d.getHours())}:${pad(d.getMinutes())}</span>
   <span class="jl-thumb" ${art(r.map, true)}>${image(r)}</span>
   <span class="jl-info"><small>${real ? "实拍" : "钓场 · " + MAPS[r.map].name}</small><b>${SPECIES[r.species].name}</b><span>${r.length} cm　${weight(r)}</span></span>
   <span class="jl-flag">${medal(r)}<span>${r.added ? "已入缸" : "详情"} ›</span></span></button>`;
  }
  function daily() {
    return Array.from(
      idx.days.values(),
      (rows) =>
        `<section class="jl-day"><div class="jl-section">${dayName(rows[0].at)}<small>${rows.length} 条鱼获</small></div>${rows.map(log).join("")}</section>`,
    ).join("");
  }
  function photos() {
    return `<div class="jl-section">相机胶卷 <a href="#/club">钓友圈 ↗</a></div><div class="jl-grid">${idx.photo
      .map(
        (r) => `<button class="jl-print" ${open(r)}>
  <span class="jl-film">${image(r)}${medal(r)}</span><b>${SPECIES[r.species].name} <span>${r.length} cm</span></b>
  <small>${dayName(r.at)} · ${r.added ? "已入缸" : weight(r)}</small></button>`,
      )
      .join("")}</div>`;
  }
  function trophies() {
    return (
      `<div class="jl-section">水域战利品 <a href="#/maps">切换水域 ↗</a></div>` +
      Array.from(
        idx.waters,
        ([
          map,
          rows,
        ]) => `<section class="jl-water"><div class="jl-banner" ${art(map)}><b>${MAPS[map].name}</b><small>${variety(rows)} 种 · ${rows.length} 尾</small></div>
  <div class="jl-grid">${rows
    .map(
      (r) => `<button class="jl-specimen" ${open(r)} ${art(map, true)}>
   <span class="jl-stars" aria-label="${RARITY[r.species].label}">${"★".repeat(RARITY[r.species].stars)}</span>${medal(r)}
   ${fish(r.species)}<b>${SPECIES[r.species].name} <span>${r.length} cm</span></b>
   <small>${weight(r)} · ${r.added ? "已入缸" : dayName(r.at)}</small></button>`,
    )
    .join("")}</div></section>`,
      ).join("")
    );
  }
  return `<div class="jl jl-${mode}">${top}${!list.length ? blank() : game ? trophies() : album ? photos() : daily()}</div>`;
}
