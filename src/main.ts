import {mountScan,scanned} from './catch-scan'
import {machineEffect,testFire} from './machinery'
import {mountArena} from './arena'
import './duel.css'
let leaveArena:(()=>void)|undefined
import {accountEntry,startAccount} from "./auth";
import { mountClub } from "./club";
import { mountRoom } from "./room";
import "./room.css";
import { rig } from "./rig";

import { APP_BASE, assetUrl } from "./paths";
import "./style.css";
import "./harbor.css";
import {styles,dyes} from './styles-fish'
import {waters} from './waters'
import './reef.css'
import {journalView} from './journal'
import './journal.css'
import './dock.css'
import './range.css'
import './bay.css'
import { fishSrc } from "./fish-art";
import { foodSrc, FOOD_EFFECTS } from "./food-art";
import { rodSrc } from "./pixel-art";
import { landscapeSrc } from "./landscape";
import { RODS, RARITY, GAME_BUILD } from "./v2-data";
import {
  fallInTank, reviveInTank,
  beginMeal,
  finishMeal,
  settleFishing,
  rodReady,
  salvageRod,
} from "./domain";
import "leaflet/dist/leaflet.css";
import {
  SPECIES,
  FOODS,
  TRAITS,
  MAPS,
  GEAR,
  speciesKeys,
  foodKeys,
  mapKeys,
  gearKeys,
  type SpeciesKey,
  type FoodKey,
  type MapKey,
  type GearKey,
  type GearSlot,
} from "./data";
import {
  makePet,
  initialState,
  id,
  lengthOf,
  stageOf,
  sizeGroup,
  fishWidth,
  petStats,
  gearBonus,
  feed,
  buyFood,
  unlockMap,
  buyEquip,
  addToTank,
  settleCast,
  matchGuardian,
  claimBattle,
  dailyReward,
  localDay,
  MISSIONS,
  claimMission,
  type State,
  type Pet,
  type CatchRecord,
  type Battle,
  type Spot,
} from "./domain";
import {
  SaveStore,
  SAVE_KEY,
  optimizePhoto,
  savePhoto,
  getPhoto,
  deletePhoto,
  createBackup,
  restoreBackup,
  downloadJson,
} from "./store";
import type { WaterEngine, FishingStatus } from "./engine";
import { playTone } from "./sound";
import {
  IS_STUDY,
  STUDY_PHOTO,
  STUDY_RECORD,
  STUDY_VERSION,
  STUDY_CLIENT_BUILD,
  taskState,
} from "./study";
const store = new SaveStore();
const app = document.querySelector<HTMLDivElement>("#app")!;
const modalRoot = document.querySelector<HTMLDivElement>("#modal-root")!;
let engine: WaterEngine | undefined,
  modalEngine: WaterEngine | undefined,
  mapCleanup: (() => void) | undefined;
let tankReady: Promise<void> = Promise.resolve();
let engineLoadRevision = 0;
let toastTimer: ReturnType<typeof setTimeout>,
  modalUrls: string[] = [];
let route = "",
  mapTab: "world" | "spots" = "world",
  shop23=false,
  gearFilter: "all" | GearSlot = "all",
  journalFilter = "all",
  catalogFilter = "all";
let fullColor = false;
let firstSpecies = false;
let castId = "",
  fishingStatus: FishingStatus | undefined,
  lastCatch: { record: CatchRecord; reward: number } | null = null,
  catchSettled = false;
let selectedFood: FoodKey = "growth",
  battleReady = false,
  modalDirty = false;
let studyPhotoBlob: Blob | undefined;
const surveyParams = new URLSearchParams(location.search);
const surveyTask = Number(surveyParams.get("task"));
const surveyBridge =
  IS_STUDY &&
  surveyParams.has("survey") &&
  window.parent !== window &&
  /^[a-zA-Z0-9-]{8,80}$/.test(surveyParams.get("bridge") || "") &&
  [1, 2, 3, 4].includes(surveyTask);
function surveyEvent(
  event: "ready" | "goal" | "error" | "progress",
  detail = "",
) {
  if (surveyBridge)
    window.parent.postMessage(
      {
        type: "lure-study",
        bridge: surveyParams.get("bridge"),
        task: surveyTask,
        event,
        detail,
        build: STUDY_CLIENT_BUILD,
      },
      location.origin,
    );
}
const esc = (v: unknown) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const S = () => store.state!;
const pet = () => S().pets.find((p) => p.id === S().selected)!;
const fmt = (n: number) => n.toLocaleString("zh-CN");
const date = (n: number) =>
  new Date(n).toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" });
const icon = (key: string, cls = "") =>
  `<img class="icon ${cls}" src="${APP_BASE}assets/${key}.png" alt="" width="24" height="24">`;
const btn = (label: string, action: string, tone = "indigo", attrs = "") =>
  `<button class="pixel-btn ${tone}" data-action="${action}" ${attrs}>${label}</button>`;
const badge = (label: string, color = "mint") =>
  `<span class="badge ${color}">${label}</span>`;
function fishImage(
  p: Pet | { species: SpeciesKey; trait?: keyof typeof TRAITS },
  cls = "",
) {
  const trait = p.trait ?? "normal";
  return `<img class="fish-art ${cls}" src="${fishSrc(p.species, trait,"mod" in p?p.mod:0,"dye" in p?p.dye:0)}" alt="${esc(SPECIES[p.species].name)}${trait !== "normal" ? " · " + TRAITS[trait].name : ""}" width="160" height="80">`;
}
const biome = (k: MapKey, cls = "") =>
  `<div class="biome v2-biome ${cls}" data-biome="${k}" aria-hidden="true"><img src="${landscapeSrc(k)}" alt=""><i class="biome-glimmer"></i><i class="biome-glimmer two"></i></div>`;
const gearArt = (k: GearKey) =>
  `<img src="${RODS[k] ? rodSrc(k, S().brokenRods.includes(k)) : assetUrl("assets/" + (k === "baitcaster" ? "baitcaster-g03" : GEAR[k].icon) + ".png")}" alt="${GEAR[k].name}" width="112" height="80">`;
const sectionHead = (over: string, title: string, action = "") =>
  `<div class="section-heading"><div><span class="eyebrow">${over}</span><h2>${title}</h2></div>${action}</div>`;
const empty = (title: string, desc: string, action = "") =>
  `<div class="empty">${icon("fish")}<h3>${title}</h3><p>${desc}</p>${action}</div>`;
function toast(message: string) {
  const t = document.querySelector("#toast")!;
  t.textContent = message;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3400);
}
function go(next: string) {
  if (location.hash === `#/${next}`) render();
  else location.hash = `/${next}`;
}
function dispose() {
  engineLoadRevision++;
  engine?.destroy();
  engine = undefined;
  mapCleanup?.();
  mapCleanup = undefined;
}
function closeModal() {
  leaveArena?.();leaveArena=undefined;
  modalEngine?.destroy();
  modalEngine = undefined;
  modalUrls.forEach((u) => URL.revokeObjectURL(u));
  modalUrls = [];
  const d = modalRoot.querySelector("dialog");
  if (d) {
    d.close();
    d.remove();
  }
}
function modal(title: string, body: string, cls = "") {
  closeModal();
  modalRoot.innerHTML = `<dialog class="modal ${cls}" aria-label="${esc(title)}"><div class="modal-header"><div><span class="eyebrow">LURE / FIELD NOTES</span><h2>${title}</h2></div><button class="icon-btn" data-action="close-modal" aria-label="关闭">×</button></div><div class="modal-body">${body}</div></dialog>`;
  const d = modalRoot.querySelector("dialog")!;
  if (typeof d.showModal !== "function")
    throw Error("当前浏览器不支持试玩对话框，请更新系统浏览器后重试。");
  d.addEventListener("cancel", (e) => {
    e.preventDefault();
    userCloseModal();
  });
  d.addEventListener("click", (e) => {
    if (e.target === d) {
      const r = d.getBoundingClientRect();
      if (
        (e as MouseEvent).clientX < r.left ||
        (e as MouseEvent).clientX > r.right ||
        (e as MouseEvent).clientY < r.top ||
        (e as MouseEvent).clientY > r.bottom
      )
        userCloseModal();
    }
  });
  d.showModal();
}
function userCloseModal() {
  if (modalDirty || (!engine && ["home", "tank"].includes(route))) {
    modalDirty = false;
    render();
  } else closeModal();
}
function mutate<T>(fn: (s: State) => T, rerender = true) {
  const result = store.update(fn);
  if (rerender) render();
  return result;
}
function render() {
  modalDirty = false;
  dispose();
  closeModal();
  if (
    IS_STUDY &&
    (!location.hash || location.hash === "#/study" || !store.state)
  ) {
    renderStudyLauncher();
    return;
  }
  if (!store.state) {
    renderOnboarding();
    return;
  }
  document.documentElement.classList.toggle(
    "reduced-motion",
    S().settings.reducedMotion,
  );
  const wanted = location.hash.replace("#/", "");
  if (!IS_STUDY && wanted === "journal" && route !== "journal") journalFilter = "all";
  route = [
    "home",
    "tank",
    "fishing",
    "maps",
    "journal",
    "gear",
    "profile",
    "catalog",
    ...(IS_STUDY ? [] : ["club"]),
  ].includes(wanted)
    ? wanted
    : "home";
  const s = S();
  if(route!=="gear")shop23=false
  const nav = [
    ["home", "home", IS_STUDY?"发现":"主页"],
    ["maps", "map", "水域地图"],
    ["fishing", "anchor", "像素钓场"],
    ["tank", "fish", "赛博鱼缸"],
    ["journal", "camera", "鱼获手记"],
    ["gear", "book", "装备墙"],
    ["catalog", "image", "鱼种图鉴"],
    ...(IS_STUDY ? [] : [["club", "camera", "钓友圈"]]),
    ["profile", "user", "我的"],
  ];
  app.dataset.route=route;app.classList.toggle("game23",!IS_STUDY)
  app.innerHTML = `<div class="app-shell"><aside class="sidebar"><a href="#/home" class="wordmark"><span class="brand-pixels">▪<br>▪▪</span><span>LURE<span class="wordmark-small">FISHING CLUB</span></span></a><div class="sidebar-caption">在水边，收集一点快乐。</div><nav aria-label="主导航">${nav.map(([key, ico, label]) => `<a href="#/${key}" class="nav-link ${route === key ? "active" : ""}" ${route === key ? 'aria-current="page"' : ""}>${icon(ico)}<span>${label}</span>${route === key ? "<i></i>" : ""}</a>`).join("")}</nav><div class="sidebar-bottom"><span class="online-dot"></span> 本机存档 · 自动保存<span class="version">${GAME_BUILD} / COURSE EDITION</span></div></aside><div class="main-column"><header class="topbar"><a class="mobile-wordmark" href="#/home">${IS_STUDY?'':icon("fish")} LURE<span>FISHING</span></a>${IS_STUDY?'':'<a class="community23" href="#/club">钓友圈 ↗</a>'}<div class="breadcrumb">我的水边生活 <span>/</span> ${nav.find((n) => n[0] === route)?.[2]}</div><div class="topbar-tools">${IS_STUDY ? `<a class="study-return" href="#/study">任务台</a>` : ""}<span class="coin-count"><i class="coin"></i><strong id="coins">${fmt(s.coins)}</strong><small>金币</small></span><button class="avatar" data-action="go-profile" aria-label="我的角色">${icon("user")}</button></div></header><main id="main" class="${route === "gear" ? "gear-screen" : route === "fishing" ? "cast-screen" : ""}" tabindex="-1">${{ home: homePage, tank: tankPage, fishing: fishingPage, maps: mapsPage, journal: journalPage, gear: gearPage, profile: profilePage, catalog: catalogPage, club: () => `<div id="club"></div>` }[route]!()}</main><footer class="page-footer">LURE FISHING <span>·</span> 让每一尾鱼，都有自己的故事。</footer></div></div><nav class="mobile-nav" aria-label="手机导航">${(IS_STUDY?[
    ["home", "home", "发现"],
    ["maps", "map", "地图"],
    ["journal", "camera", "记录"],
    ["tank", "fish", "鱼缸"],
    ["profile", "user", "我的"],
  ]:[["home","home","主页"],["tank","fish","鱼缸"],["snap","camera","拍鱼"],["journal","book","鱼获"],["profile","user","我的"]])
    .map(
      ([k, i, t]) =>
        `<a href="#/${k==='snap'?route:k}" ${k==='snap'?'data-action="record-photo" aria-label="拍照记鱼获"':""} class="${route === k ? "active" : ""}" ${route === k ? 'aria-current="page"' : ""}>${icon(i)}<span>${t}</span></a>`,
    )
    .join("")}</nav>`;
  if ((IS_STUDY && route === "home") || route === "tank") {
    tankReady = mountTank();
    void tankReady.catch(() => {});
  }
  if (route === "fishing") void mountFishing();
  if (route === "maps" && mapTab === "spots") void mountSpots();
  if (route === "journal" || route === "home") void loadThumbnails();
  if (route === "club")
    mountClub(document.getElementById("club")!, s, esc, toast);
  if (route === "gear")
    mountRoom(
      document.getElementById("room")!,
      landscapeSrc,
      S,
      (fn) => mutate(fn, false),
      gearArt,
      toast,
    );
}
function renderOnboarding() {
  app.innerHTML = `<main class="welcome"><div class="welcome-landscape"><img src="${landscapeSrc("reed")}" alt="像素风落日湖畔"><div class="welcome-copy"><span class="eyebrow">ONE CAST. A NEW STORY.</span><h1>把水边的日常，<br>养成一片星海。</h1><p>路亚 · 鱼获手记 · 像素水域</p></div></div><div class="welcome-panel"><a class="wordmark" href="#/home">LURE <span class="wordmark-small">FISHING CLUB</span></a><span class="eyebrow">COURSE EDITION / ${GAME_BUILD}</span><h2>欢迎来到你的水域</h2><p>从一尾幼鱼开始。钓鱼、喂养、探索，长出属于你的水下故事。</p>${store.error ? `<div class="notice coral">${esc(store.error)}${btn("导出原始存档", "export-raw")}${btn("导入备份恢复", "import-save")}</div>` : ""}<button type="button" class="pixel-btn coral wide" data-action="quick-start">免登录，直接试玩</button><p class="fineprint">或自定义本机角色：</p><form id="onboard-form"><label>给自己取个名字<input name="name" placeholder="例如：苇岸旅人" maxlength="16" required autocomplete="nickname"></label><fieldset><legend>选择你的第一尾伙伴</legend><div class="starter-grid">${speciesKeys.map((k, i) => `<label class="starter-option"><input type="radio" name="starter" value="${k}" ${i === 0 ? "checked" : ""}>${fishImage({ species: k })}<span>${SPECIES[k].name}</span><small>${(SPECIES[k].base * 0.55).toFixed(1)} cm · 幼鱼</small></label>`).join("")}</div></fieldset><button class="pixel-btn gold wide" type="submit">开启我的水边生活 </button></form><p class="fineprint">无需 Figma · 无需注册 · 本机角色<br>进度保存在当前浏览器，换设备前可在「我的」导出备份。</p></div></main><input id="import-file" type="file" accept="application/json,.json" hidden>`;
}
function heading(eyebrow: string, title: string, desc: string, actions = "") {
  return `<div class="page-heading"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1><p>${desc}</p></div>${actions ? `<div class="heading-actions">${actions}</div>` : ""}</div>`;
}
function renderStudyLauncher() {
  const participant = sessionStorage.getItem("study-participant") || "P01";
  app.innerHTML = `<main class="study-launcher"><span class="eyebrow">LURE FISHING / ${STUDY_VERSION}</span><h1>主持人任务台</h1><p>每项独立复位。先载入起点，再把手机交给参与者；不要展示本页的成功条件。</p><div class="notice sky">这是基于 V2.4 设计的网页评估版，与 Figma 原型的界面和实现不同。请在记录表填写 ${STUDY_VERSION}，同一轮所有人使用本入口。</div><label>参与者编号<input id="study-participant" value="${esc(participant)}" maxlength="12" autocomplete="off" placeholder="P01"></label><div class="study-task-grid">${[
    ["记录鱼获", "从模拟相机开始；记录大口黑鲈 38.5 cm、1.20 kg。180 秒。"],
    ["放入鱼缸", "从已保存的鱼获档案开始，放入赛博鱼缸。60 秒。"],
    [
      "回看原始记录",
      "从养成鱼缸开始，找回原始照片与 38.5 cm、1.20 kg。90 秒。",
    ],
    ["失败后重试", "从已填表单与模拟保存失败提示开始，保留内容并重试。90 秒。"],
  ]
    .map(
      ([title, desc], i) =>
        `<article class="study-task"><h2>T0${i + 1} · ${title}</h2><p>${desc}</p>${btn("载入任务起点", "study-start", ["coral", "mint", "indigo", "gold"][i], `data-key="${i + 1}"`)}</article>`,
    )
    .join(
      "",
    )}</div><p class="fineprint">这里只重置本机评估进度，不影响普通试玩存档。没有上传问卷或操作数据；计时与观察由主持人按 Word 问卷记录。</p><a class="text-link" href="${APP_BASE}">打开普通试玩</a></main>`;
}
async function useStudyPhoto() {
  const input = modalRoot.querySelector<HTMLInputElement>("#photo-input");
  const preview = modalRoot.querySelector<HTMLImageElement>("#photo-preview");
  if (!input || !preview) throw Error("拍照表单已关闭，请重新载入任务");
  const submit = input.form?.querySelector<HTMLButtonElement>(
    'button[type="submit"]',
  );
  if (submit) {
    submit.disabled = true;
    submit.textContent = "示例照片准备中…";
  }
  // The task seed already stored this image. Do not fetch it again after timing starts.
  let blob = await getPhoto(STUDY_PHOTO);
  if (!blob) {
    const response = await fetch(assetUrl("assets/study-catch.webp"));
    if (!response.ok) throw Error("示例照片加载失败，请重新载入任务");
    blob = await response.blob();
  }
  if (!input.isConnected) return;
  studyPhotoBlob = blob;
  input.required = false;
  const url = URL.createObjectURL(blob);
  modalUrls.push(url);
  preview.src = url;
  preview.hidden = false;
  await preview.decode();
  const caption = input.parentElement?.querySelector("span");
  if (caption) caption.textContent = "已使用测试示例照片，也可以重新拍摄";
  if (submit) {
    submit.disabled = false;
    submit.textContent = "保存鱼获记录";
  }
}
async function startStudyTask(task: number) {
  if (![1, 2, 3, 4].includes(task)) throw Error("任务不存在");
  const control = app.querySelector<HTMLInputElement>("#study-participant");
  const participant = surveyBridge
    ? "匿名试玩"
    : control?.value.trim() || "P01";
  const buttons = app.querySelectorAll<HTMLButtonElement>(
    '[data-action="study-start"]',
  );
  buttons.forEach((b) => (b.disabled = true));
  try {
    sessionStorage.setItem("study-participant", participant);
    surveyEvent("progress", "正在准备示例照片");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);
    let blob: Blob;
    try {
      const response = await fetch(assetUrl("assets/study-catch.webp"), {
        signal: controller.signal,
      });
      if (!response.ok) throw Error("示例照片下载失败，请重新载入。");
      blob = await response.blob();
    } catch (error) {
      if ((error as Error).name === "AbortError")
        throw Error("示例照片下载超时，请重试或改用系统浏览器打开。");
      throw error;
    } finally {
      clearTimeout(timeout);
    }
    surveyEvent("progress", "正在准备本机照片存储");
    await savePhoto(STUDY_PHOTO, blob);
    store.replace(taskState(task, participant));
    studyPhotoBlob = undefined;
    journalFilter = "all";
    history.replaceState(null, "", task === 3 ? "#/tank" : "#/journal");
    render();
    if (task === 3) {
      surveyEvent("progress", "正在载入像素水域");
      await tankReady;
    }
    if (task === 1) {
      modal(
        "记录今天的鱼获",
        `<div class="study-camera"><img src="${APP_BASE}assets/study-catch.webp" alt="待拍摄的大口黑鲈"><span class="badge gold">模拟相机</span></div><p>测试使用这尾示例鱼获，无需开启系统相机。</p>${btn("拍摄这尾鱼", "study-capture", "coral")}`,
      );
    } else if (task === 2) {
      await recordDetail(STUDY_RECORD);
    } else if (task === 4) {
      recordForm();
      await useStudyPhoto();
      const form = modalRoot.querySelector<HTMLFormElement>("#record-form")!;
      form.querySelector<HTMLInputElement>('[name="length"]')!.value = "38.5";
      form.querySelector<HTMLInputElement>('[name="weight"]')!.value = "1.20";
      form.querySelector<HTMLTextAreaElement>('[name="note"]')!.value =
        "湖岸路亚 · 测试示例鱼获";
      form.insertAdjacentHTML(
        "afterbegin",
        `<div class="notice coral study-error" role="alert"><strong>保存失败，内容已保留</strong><p>本次连接中断，鱼获还没写入手记。照片、鱼种和尺寸都在，可以直接重试。</p>${btn("重试保存", "study-retry", "coral", 'type="button"')}</div>`,
      );
    }
    const dialog = modalRoot.querySelector<HTMLDialogElement>("dialog");
    if (!surveyBridge)
      dialog?.insertAdjacentHTML(
        "beforeend",
        '<a class="study-return" href="#/study">返回主持台</a>',
      );
    window.scrollTo(0, 0);
    if (surveyBridge) {
      document.querySelectorAll('a[href="#/study"]').forEach((a) => a.remove());
      // Exclude asset loading from task timing. Parent starts its clock on ready.
      // Embedded WebViews may throttle animation callbacks behind the loading layer.
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      surveyEvent("ready");
    }
  } catch (error) {
    surveyEvent("error", (error as Error).message || "任务未能载入，请重试。");
    buttons.forEach((b) => (b.disabled = false));
    throw error;
  }
}
function statsRow() {
  const s = S();
  return `<div class="stats-row"><div class="stat mint"><span>我的伙伴</span><strong>${s.pets.length}<small> 尾</small></strong><span>独立成长，各有不同</span></div><div class="stat gold"><span>已探索水域</span><strong>${String(s.maps.length).padStart(2, "0")}<small> / 06</small></strong><span>下一段故事，在水下</span></div><div class="stat violet"><span>觉醒变异</span><strong>${s.pets.filter((p) => p.trait !== "normal").length}<small> 尾</small></strong><span>鱼食，决定进化路线</span></div><div class="stat coral"><span>竞技胜场</span><strong>${s.stats.wins}<small> 场</small></strong><span>与水域守卫切磋</span></div></div>`;
}
function theatre(extra = "") {
  const s = S();
  return `<div class="theatre ${extra}"><div id="game-canvas" class="game-canvas" role="img" aria-label="${MAPS[s.activeMap].name}中的像素鱼群"></div><div class="theatre-top"><span class="habitat-label"><i class="online-dot"></i>${MAPS[s.activeMap].name}<small>${MAPS[s.activeMap].en}</small></span>${btn("⛶ 全屏观赏", "fullscreen", "glass")}</div><div class="theatre-bottom"><span class="meal-tracker">${s.pets.length} 尾伙伴 <i>·</i> 点鱼互动，点水面召集</span><span class="live-pill">PIXEL LIFE</span></div><button class="fullscreen-exit pixel-btn gold" data-action="exit-fullscreen">退出全屏 ×</button></div>`;
}
function badge23(p:Pet){
 return `<div class="pet-id"><button aria-label="选择鱼群与查看属性" data-action="crew">${fishImage(p)}<div><strong>${esc(p.name)}</strong><small>${lengthOf(p)} cm · ${stageOf(p)} · ${styles[p.mod??0].name}</small><i><b style="width:${Math.max(2,p.growth/2)}%"></b></i></div></button><button data-action="studio">${icon("prism")}改造</button><button data-action="food-bag"><img src="${foodSrc(selectedFood)}" alt="">鱼食</button><button data-action="quick-feed" ${S().meal?'disabled':''}>投喂 ×${S().food[selectedFood]}</button></div>`
}
function bayPage(){
 const s=S(), map=MAPS[s.activeMap], daily=s.stats.daily===localDay()
 const latest=s.records.slice(0,3)
 const cards=latest.length?latest.map(r=>`<button class="bay-catch" data-action="record-detail" data-id="${esc(r.id)}">
   ${r.photoId?`<img class="bay-photo" data-photo="${esc(r.photoId)}" alt="${SPECIES[r.species].name}">`:fishImage({species:r.species})}
   <span>${SPECIES[r.species].name}</span><b>${r.length} <small>cm</small></b>
   </button>`).join(""):map.species.slice(0,3).map(k=>`<button class="bay-catch" data-action="species-detail" data-key="${k}">${fishImage({species:k})}<span>${SPECIES[k].name}</span></button>`).join("")
 return `<div class="bay${s.settings.reducedMotion?' calm':''}">
   <section class="bay-shore" style="--shore:url('${landscapeSrc(s.activeMap)}')">
     <a class="bay-place" href="#/maps"><small><i></i> ${map.en}　/　0${map.index+1}</small><h1>${map.name}<b>⌄</b></h1></a>
     <button class="bay-gift" data-action="daily" ${daily?"disabled":""}>${icon(daily?"check":"sun")}${daily?"已领":"补给"}</button>
     <div class="bay-light"></div><img class="bay-pier" src="${assetUrl('assets/bay-pier.svg')}" alt="">
     <div class="bay-play"><span>${waters[s.activeMap][0]} · ${rig(s.equipped).motion.label}</span>
     <button data-action="go-fishing">进入钓场 <b>▶</b></button></div>
   </section>
   <div class="bay-deck">
    <a class="bay-rig" href="#/gear"><div><small>路亚搭配</small><strong>${GEAR[s.equipped.rod].name}</strong></div>
    <div>${(['rod','reel','lure'] as const).map(slot=>gearArt(s.equipped[slot])).join('')}</div><b>›</b></a>
    <section class="bay-log">
     <header><h2>${latest.length?"最近渔获":"本水域鱼种"}</h2><a href="#/${latest.length?'journal':'catalog'}">${latest.length?'全部记录':'鱼种图鉴'} ›</a></header>
     <div class="bay-haul">${cards}${latest.length>0&&latest.length<3?`<button class="bay-snap" data-action="record-photo">${icon("camera")}记录渔获</button>`:''}</div>
    </section>
    <div class="bay-doors">
    <a href="#/tank" style="--door:url('${landscapeSrc(s.activeMap,'depth')}')">${fishImage(pet())}<strong>赛博鱼缸</strong><small>${s.pets.filter(p=>!p.fallen).length} 尾在养　›</small></a>
    <button data-action="battle-lobby" style="--door:url('${landscapeSrc('lava','depth')}')">${fishImage({species:"pike",trait:"flame"})}<strong>水域对战</strong><small>好友 · 守卫　›</small></button>
    </div>
   </div>
 </div>`
}
function reefPage(){
 const s=S(),p=pet()
 return `<div class="reef">
 <div class="theatre reef-screen">
 <div id="game-canvas" class="game-canvas" role="img" aria-label="赛博鱼缸"></div>
 <div class="hud23"><a href="#/maps">${icon("map")}<b>${MAPS[s.activeMap].name}</b> ▸</a><button data-action="fullscreen" aria-label="全屏观赏">⛶</button></div>
 <div class="side23">${[['plus','逗鱼','tease-fish'],['fish','鱼群','crew'],['star','变异','mutations']].map(([i,t,a])=>`<button data-action="${a}">${icon(i)}${t}</button>`).join('')}</div>
 <button class="raid-dock" data-action="raid23">${icon("anchor")}好友偷鱼 ›</button>
 <button class="duel-dock" data-action="battle-lobby">${icon("trophy")}水域对战 ›</button>
 <button class="range-toggle" data-action="tank-attack"><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" shape-rendering="crispEdges"><path d="M2 7V2H7M13 2H18V7M18 13V18H13M7 18H2V13"/><path d="M10 5V15M5 10H15" stroke="#fff8c6"/></svg>攻击</button>
 <section hidden class="range-panel" aria-label="鱼缸攻击">
  <div class="range-top"><div><span>鱼缸攻击</span><b class="range-pilot"></b></div><button data-cease>退出 ×</button></div>
  <div class="range-meter"><b class="range-name"></b><span class="range-health"><i></i></span><strong class="range-hp"></strong></div>
  <strong class="range-damage" hidden></strong>
  <div class="range-pad"><small class="range-hint"></small><div><b class="range-count" role="status"></b><button data-next-fish>换目标</button><button data-fire></button></div></div>
 </section>
 <div class="tide-info"><span id="tank-feedback"></span><span class="meal-tracker"></span></div>
 <button class="fullscreen-exit pixel-btn gold" data-action="exit-fullscreen">退出全屏 ×</button>
 </div>
 <div id="petbar">${badge23(p)}</div>
 <div class="trick23">${Object.entries(tricks).map(([k,v],i)=>`<button data-action="trick" data-key="${k}">${icon(['shell','fish','star','fly'][i])}${v[0]}</button>`).join('')}</div></div>`
}
function studio(){
 const p=pet()
 let mod=p.mod??0,dye=p.dye??0
 const presets=(ids:number[])=>ids.map(i=>`<button type="button" data-mod="${i}" style="--paint:${styles[i].color}">${i>=5?`<img src="${fishSrc(p.species,p.trait,i,dye)}" alt="">`:''}${styles[i].name}</button>`).join('')
 modal('鱼身改造工坊',`<form id="skin23">
 <div class="skinView hangar" style="background-image:linear-gradient(90deg,#06172e69,#051c3177),url('${landscapeSrc(S().activeMap,'depth')}')">
 <strong></strong><span class="mk"></span><img alt="外观预览"><i class="m-target"></i>
 <button type="button" class="try-fire"></button></div>
 <div class="skinrow mechs">${presets([5,6,7,8])}</div>
 <div class="skinrow organic">${presets([0,1,2,3,4])}</div>
 <div class="skinNote"></div><div class="mini-stats"></div>
 <div class="skinrow coatings">${dyes.map((v,i)=>`<button type="button" data-dye="${i}" style="--paint:${styles[i].color}"><i></i>${v}</button>`).join('')}</div>
 <div class="skin-save"><input aria-label="伙伴名字" required name="nickname" placeholder="给鱼起名" maxlength="14" value="${esc(p.name)}">
 <button class="pixel-btn mint" type="submit">保存改造</button></div></form>`,'workshop')
 const f=modalRoot.querySelector<HTMLFormElement>('#skin23')!
 const view=f.querySelector<HTMLElement>('.hangar')!,sprite=view.querySelector('img')!,test=view.querySelector<HTMLButtonElement>('.try-fire')!
 const fire=()=>{
   if(mod<5)return
   view.querySelectorAll('.m-particle').forEach(el=>el.remove())
   machineEffect(view,sprite,mod,false,true,S().settings.sound,!S().settings.reducedMotion)
 }
 test.onclick=fire
 const paint=()=>{
   sprite.src=fishSrc(p.species,p.trait,mod,dye)
   view.classList.toggle('armed',mod>=5)
   view.style.setProperty('--paint',styles[mod].color)
   view.querySelector('strong')!.textContent=styles[mod].name
   view.querySelector('.mk')!.textContent=mod>=5?'MK / 0'+(mod-4):SPECIES[p.species].name
   test.hidden=mod<5
   test.textContent=testFire[mod]??""
   f.querySelectorAll<HTMLButtonElement>('.skinrow button').forEach(b=>{
     b.setAttribute('aria-pressed',String(b.dataset.mod===String(mod)||b.dataset.dye===String(dye)))
     const preview=b.querySelector('img')
     if(preview)preview.src=fishSrc(p.species,p.trait,Number(b.dataset.mod),dye)
   })
   f.querySelector('.skinNote')!.textContent=styles[mod].note
   const stats=petStats(S(),{...p,mod}), base=Object.values(petStats(S(),{...p,mod:0}))
   f.querySelector('.mini-stats')!.innerHTML=Object.values(stats).map((n,i)=>{
     const d=n-base[i]
     return `<div><strong>${n}${d?`<em class="${d>0?'plus':'minus'}">${d>0?'+':''}${d}</em>`:''}</strong><span>${['体力','攻击','防御','速度'][i]}</span></div>`
   }).join('')
 }
 f.querySelectorAll<HTMLButtonElement>('.skinrow button').forEach(b=>b.onclick=()=>{
   view.querySelectorAll('.m-particle').forEach(el=>el.remove())
   sprite.getAnimations().forEach(a=>a.cancel())
   if(b.dataset.mod)mod=Number(b.dataset.mod);else dye=Number(b.dataset.dye)
   paint()
   if(b.dataset.mod&&mod>=5)requestAnimationFrame(fire)
 })
 paint()
 f.onsubmit=e=>{
 e.preventDefault();e.stopPropagation()
 const name=f.querySelector('input')!.value.trim()
 if(!name){f.querySelector('input')!.focus();return}
 try{mutate(s=>{Object.assign(s.pets.find(x=>x.id===p.id)!,{name,mod,dye})},false);closeModal();engine?.refresh();refreshPetUI();engine?.tease(p.id);toast('已保存 · '+name)}catch(e){toast((e as Error).message)}
 }
}
function crew(){
 modal("我的鱼群",`<div class="pet-grid">${S().pets.map(petCard).join("")}</div>${petDetails(pet())}${btn('鱼获入缸','go-journal','gold')}`,'crew23')
}

function homePage() {
  if(!IS_STUDY)return bayPage()
  const s = S(),
    p = pet();
  return `${heading("A LITTLE ESCAPE BY THE WATER", `${esc(s.profile.name)}，<br class="mobile-break">今天也去水边吧。`, "一竿、一尾、一片属于你的像素水域。", btn(`${icon("camera")} 拍照记鱼获`, "record-photo", "coral"))}<div class="home-main"><section class="home-water">${sectionHead("YOUR LITTLE OCEAN", "把这一尾，养成你的传说。", `<a href="#/tank" class="text-link">进入鱼缸</a>`)}${theatre()}<div class="water-caption"><div>${badge(TRAITS[p.trait].name)} <strong>${esc(p.name)}</strong><span>${lengthOf(p)} cm · ${stageOf(p)}</span></div>${btn("喂它一点好吃的", "food-bag", "mint")}</div></section><aside class="home-aside"><article class="expedition"><img src="${landscapeSrc(s.activeMap)}" alt="${MAPS[s.activeMap].name}钓场"><div><span class="eyebrow">${MAPS[s.activeMap].en}</span><h2>下一竿，<br>会有什么惊喜？</h2><p>真实操控抛投与收线，钓到的鱼可以带回水域。</p>${btn("去像素钓场", "go-fishing", "gold")}</div></article><div class="daily-card">${icon("sun")}<div><h3>今日水边补给</h3><p>40 金币 + 成长颗粒 ×2</p></div>${btn(s.stats.daily === localDay() ? "已领取" : "领取", "daily", "mint", s.stats.daily === localDay() ? "disabled" : "")}</div></aside></div>${statsRow()}<div class="dashboard-bottom"><section>${sectionHead("PACK LIGHT. PLAY MORE.", "带上装备，出发。", `<a href="#/gear" class="text-link">装备墙</a>`)}<div class="quick-grid">${[
    ["map", "水域探索", "八片水域，各有风景。", "go-maps", "sky"],
    ["trophy", "水域竞技", "手动出招，邀好友切磋。", "battle-lobby", "coral"],
    ["book", "路亚图鉴", "认识你的水下伙伴。", "go-catalog", "violet"],
    ...(IS_STUDY
      ? []
      : [["camera", "钓友圈", "晒鱼获，聊路亚搭配。", "go-club", "sky"]]),
  ]
    .map(
      ([i, t, d, a, c]) =>
        `<button class="quick-card ${c}" data-action="${a}">${icon(i)}<div><h3>${t}</h3><p>${d}</p></div><span>↗</span></button>`,
    )
    .join(
      "",
    )}</div></section><section>${sectionHead("FIELD NOTES", "最近的鱼获", `<a class="text-link" href="#/journal">全部</a>`)}${s.records.length ? recordRow(s.records[0]) : `<div class="first-record">${icon("camera")}<p>第一尾值得纪念的鱼，<br>等你来记录。</p>${btn("记一笔", "record-photo", "indigo")}</div>`}</section></div>`;
}
function petCard(p: Pet) {
  if(p.fallen)return `<button class="pet-card lost-pet" data-action="revive-pet" data-id="${esc(p.id)}"><div class="pet-image">${fishImage(p)}</div><strong>${esc(p.name)}</strong><span>已死亡</span><b>复活 ↻</b></button>`

  return `<button class="pet-card ${p.id === S().selected ? "selected" : ""}" data-action="select-pet" data-id="${p.id}" aria-pressed="${p.id === S().selected}"><div class="pet-image" style="--accent:${TRAITS[p.trait].color};--fish-size:${Math.max(90, fishWidth(lengthOf(p)) * 1.38)}px">${fishImage(p)}</div><div class="pet-card-copy"><strong>${esc(p.name)}</strong><span>${lengthOf(p)} <small>cm</small></span></div><div class="pet-meta">${badge(TRAITS[p.trait].name, p.trait === "normal" ? "muted" : "violet")}<small>${stageOf(p)}</small></div><div class="progress"><i style="width:${p.growth / 2}%"></i></div></button>`;
}
function petDetails(p: Pet) {
  const st = petStats(S(), p),
    routeInfo =
      p.route === "normal"
        ? "还没选定培养路线"
        : `${TRAITS[p.route].name}研究 ${p.points}/3`;
  return `<section class="pet-details"><div class="pet-details-head"><div><span class="eyebrow">YOUR COMPANION</span><h2>${esc(p.name)}</h2><p>${SPECIES[p.species].name} · ${sizeGroup(p)} · ${p.source}</p></div><button class="icon-btn" data-action="rename-pet" aria-label="修改伙伴名字">✎</button></div><div class="pet-measure"><strong>${lengthOf(p)}<small> cm</small></strong>${badge(stageOf(p), "gold")}${badge(TRAITS[p.trait].name, "violet")}</div>${p.sourceRecordId && S().records.some((r) => r.id === p.sourceRecordId) ? '<p class="fineprint">上方是养成体长，实拍照片和钓获时的尺寸单独保存。</p>' + btn("查看原始鱼获记录", "record-detail", "gold", `data-id="${p.sourceRecordId}"`) : ""}<div class="growth-label"><span>成长 ${p.growth} / 200</span><span>${p.growth < 100 ? "100 解锁守卫奖励" : "已可参加竞技"}</span></div><div class="progress large"><i style="width:${p.growth / 2}%"></i></div><div class="mini-stats"><div><strong>${st.attack}</strong><span>攻击</span></div><div><strong>${st.defense}</strong><span>防御</span></div><div><strong>${st.speed}</strong><span>速度</span></div><div><strong>${st.hp}</strong><span>体力</span></div></div><div class="route-info"><span class="route-dots">${[1, 2, 3].map((i) => `<i class="${p.points >= i ? "filled" : ""}" style="--accent:${TRAITS[p.route].color}"></i>`).join("")}</span><div><strong>${routeInfo}</strong><p>同路线 3 点觉醒，换路线从 1 点开始。${p.growth >= 200 ? ((p.adultCm ?? 0) >= 60 ? "体长已达上限。" : "满级后继续投喂，额外体长 " + (p.adultCm ?? 0) + " / 60 cm。") : ""}</p></div></div><div class="button-row">${btn(`${icon("fish")} 喂养伙伴`, "food-bag", "mint")}${btn("变异研究", "mutations", "indigo")}</div>${btn("与水域守卫切磋", "battle-lobby", "coral")}<p class="fineprint">${TRAITS[p.trait].desc} 原始记录尺寸不会被养成改写。</p></section>`;
}
const tricks = {
  loop: ["绕圈", "正在穿越泡泡圈。"],
  leap: ["跃水", "冲向水面，甩出一串水花！"],
  chase: ["追光", "正在追逐金色光点。"],
  school: ["集结", "召来了鱼群，一起环游。"],
};
function tankPage() {
  if(!IS_STUDY)return reefPage()
  return `${heading("A WORLD THAT GROWS WITH YOU", "我的赛博鱼缸", "从实拍鱼获到像素伙伴，每一尾都有自己的大小与成长。", btn("切换水域", "go-maps", "indigo"))}<div class="tank-layout"><div>${theatre("large-theatre")}<div class="tank-interaction"><span id="tank-feedback" role="status">点鱼试试五种反应，点水面让鱼群靠过来。</span><div class="button-row">${btn("逗逗伙伴", "tease-fish", "indigo")}${btn(`投喂 · ${FOODS[selectedFood].name}`, "quick-feed", "gold", S().meal ? "disabled" : "")}</div><div class="tricks">${Object.entries(
    tricks,
  )
    .map(
      ([k, v]) =>
        `<button data-action="trick" data-key="${k}">${v[0]}</button>`,
    )
    .join(
      "",
    )}</div><small>每吃一粒就长大。单次吃到 3 粒可推进变异，同路线 3 点觉醒。</small></div><div class="tank-actions">${btn("鱼食背包", "food-bag", "mint")}${btn("拍鱼入缸", "record-photo", "coral")}${btn("前往钓场", "go-fishing", "gold")}</div></div>${petDetails(pet())}</div>${sectionHead("MEET YOUR CREW", `我的鱼群 <small>${S().pets.length} 尾</small>`, btn("鱼获入缸", "go-journal", "indigo"))}<div class="pet-grid">${S().pets.map(petCard).join("")}</div>`;
}
async function engineClass(host: HTMLElement) {
  host.textContent = "正在载入像素水域…";
  try {
    const { WaterEngine: Engine } = await import("./engine");
    if (!host.isConnected) return null;
    host.textContent = "";
    return Engine;
  } catch {
    if (host.isConnected)
      host.textContent = "水域资源载入失败，请重新打开本页后重试。";
    throw Error("像素水域资源未能下载完成，请重新载入。");
  }
}
async function mountTank() {
  const revision = engineLoadRevision;
  const host = document.querySelector<HTMLElement>("#game-canvas");
  if (!host) return;
  const Engine = await engineClass(host);
  if (!Engine || revision !== engineLoadRevision) return;
  engine = new Engine(host, {
    mode: "tank",
    state: S,
    onFallen: (id) => {
      try { mutate(s=>fallInTank(s,id),false); return true }
      catch(e){ toast((e as Error).message);return false }
    },
    onFish: (id) => {
      mutate((s) => (s.selected = id), false);
      refreshPetUI();
      showMood();
    },
    onMeal: (id, eaters) => {
      try {
        const message = mutate((s) => finishMeal(s, id, eaters), false);
        refreshPetUI();
        if (message) toast(message);
      } catch (e) {
        toast((e as Error).message);
      }
    },
  });
}
function showMood() {
  const m = document.getElementById("game-canvas")?.dataset.fishMood ?? "";
  const feedback = document.getElementById("tank-feedback");
  if (feedback && !S().meal)
    feedback.textContent =
      pet().name +
      (m === "dart"
        ? "甩尾转身，躲开了！"
        : (tricks[m as keyof typeof tricks]?.[1] ?? "好奇地游了过来。"));
}
function refreshPetUI() {
  const bar=document.querySelector('#petbar');if(bar)bar.innerHTML=badge23(pet())
  const detail = document.querySelector(".pet-details");
  if (detail) detail.outerHTML = petDetails(pet());
  const grid = document.querySelector(".pet-grid");
  if (grid) grid.innerHTML = S().pets.map(petCard).join("");
  const meal = S().meal;
  const feedback = document.querySelector("#tank-feedback");
  if (feedback)
    feedback.textContent = meal
      ? `${FOODS[meal.food].name} · ${FOOD_EFFECTS[meal.food].caption}`
      : "";
  // The bag can be reopened during a feeding. Update it in place so that
  // finishing a meal, selecting or restocking doesn't reset scroll or focus.
  for (const selector of modalRoot.querySelectorAll<HTMLButtonElement>(
    ".food-select",
  )) {
    const food = selector.dataset.key as FoodKey;
    const card = selector.closest<HTMLElement>(".food-card")!;
    const active = selectedFood === food;
    selector.setAttribute("aria-pressed", String(active));
    card.classList.toggle("selected", active);
    selector.querySelector("span")!.textContent =
      `成长 +${FOODS[food].growth} · 持有 ${S().food[food]}`;
    card.querySelector<HTMLButtonElement>('[data-action="feed"]')!.disabled =
      !!meal || !S().food[food];
  }
  const quick = document.querySelector<HTMLButtonElement>(
    '[data-action="quick-feed"]',
  );
  if (quick) {
    quick.disabled = !!meal;
    quick.textContent = `投喂 ×${S().food[selectedFood]}`;
  }
}
async function serve(food: FoodKey) {
  await tankReady;
  if (!engine?.scene?.ready || engine.scene.options.mode !== "tank")
    throw Error("先回鱼缸，等水域载入后再投喂");
  selectedFood = food;
  const meal = mutate((s) => beginMeal(s, food), false);
  closeModal();
  modalDirty = false;
  // A feed can also start from below the fold or from the home screen.
  const tank = document.getElementById("game-canvas");
  const rect = tank?.getBoundingClientRect();
  if (rect && (rect.top < 62 || rect.bottom > window.innerHeight - 76))
    tank?.scrollIntoView({ block: "center", behavior: "instant" });
  engine.feed(meal, food);
  refreshPetUI();
  playTone(S().settings.sound, "feed");
}
function foodBag() {
  const p = pet(),
    bonus =
      gearBonus(S()).growth +
      (S().activeMap === "reed"
        ? 2
        : ["stream", "marsh"].includes(S().activeMap)
          ? 1
          : 0);
  modal(
    "鱼食背包",
    `<div class="feeding-pet">${fishImage(p)}<div><h3>${esc(p.name)}</h3><p>${lengthOf(p)} cm · ${TRAITS[p.trait].name}</p><span>水域与装备额外成长 +${bonus}</span></div></div><div class="food-grid">${foodKeys
      .map((k) => {
        const f = FOODS[k];
        return `<article class="food-card ${selectedFood === k ? "selected" : ""}"><button class="food-select" data-action="select-food" data-key="${k}" aria-pressed="${selectedFood === k}"><img src="${foodSrc(k)}" alt="" width="56" height="56"><strong>${f.name}</strong><span>成长 +${f.growth} · 持有 ${S().food[k]}</span></button><div class="food-motion" style="--feed:#${FOOD_EFFECTS[k].accent.toString(16).padStart(6, "0")}">${FOOD_EFFECTS[k].caption}</div><p>${f.desc}</p><div class="button-row">${btn("喂一份", "feed", "mint", `data-key="${k}" ${S().food[k] === 0 || S().meal ? "disabled" : ""}`)}${btn(`<i class="coin"></i>${f.price} 补充`, "buy-food", "indigo", `data-key="${k}"`)}</div></article>`;
      })
      .join(
        "",
      )}</div><p class="fineprint">吃到 3 粒推进变异，成长按吃到的颗粒分配。</p>`,
    "wide-modal bag23",
  );
}
function mutations() {
  const p = pet();
  modal(
    "变异研究室",
    `<div class="notice violet">当前伙伴：${esc(p.name)} · ${TRAITS[p.trait].name}<br>同一路线达到 3 点后觉醒。再次培养可切换变异。</div><div class="mutation-grid">${Object.entries(
      TRAITS,
    )
      .filter(([k]) => k !== "normal")
      .map(
        ([k, t]) =>
          `<article class="mutation-card" style="--accent:${t.color}">${fishImage({ species: p.species, trait: k as keyof typeof TRAITS })}<h3>${t.name}</h3><p>${t.desc}</p><span>${p.trait === k ? "已觉醒" : p.route === k ? `研究中 ${p.points}/3` : "待研究"}</span></article>`,
      )
      .join("")}</div>${btn("选择鱼食，开始培养", "food-bag", "mint")}`,
    "wide-modal",
  );
}
function mapsPage() {
  return `${heading("FIND YOUR NEXT HORIZON", "水域地图", "从浅湾到星海，点选岛屿，查看这里生活着哪些鱼。")}<div class="tabs" role="tablist" aria-label="地图类型"><button data-action="map-tab" data-key="world" role="tab" aria-selected="${mapTab === "world"}">像素水域</button><button data-action="map-tab" data-key="spots" role="tab" aria-selected="${mapTab === "spots"}">我的真实钓点</button></div>${
    mapTab === "world"
      ? `<div class="atlas-panel">
        <div class="world-map" role="group" aria-label="选择水域"><img src="${APP_BASE}assets/islands-g02.webp" alt="八座像素岛屿的水域地图">
        ${mapKeys.map((k) => `<button class="world-node ${S().maps.includes(k) ? "unlocked" : "locked"} ${S().activeMap === k ? "current" : ""}" style="left:${MAPS[k].x}%;top:${MAPS[k].y}%;--accent:${MAPS[k].color}" data-action="map-detail" data-key="${k}" aria-label="${MAPS[k].name}${S().maps.includes(k) ? "已解锁" : "未解锁"}" aria-current="${S().activeMap === k}"><strong><i aria-hidden="true"></i>${MAPS[k].name}</strong></button>`).join("")}
        <div class="atlas-caption"><span>已探索 ${S().maps.length} / 8</span><span>点岛屿查看鱼种</span></div></div>
        <aside class="atlas-active"><div class="atlas-horizon">${biome(S().activeMap)}<div><span class="eyebrow">当前水域</span><h2>${MAPS[S().activeMap].name}</h2></div></div>
        <div class="atlas-info"><p>${MAPS[S().activeMap].desc}</p><div class="map-fishes">${MAPS[S().activeMap].species.map((k) => `<div>${fishImage({ species: k })}<span>${SPECIES[k].name}</span></div>`).join("")}</div><div class="atlas-links"><a class="pixel-btn gold" href="#/fishing">去钓场</a><a class="pixel-btn indigo" href="#/tank">看鱼缸</a></div></div></aside>
        </div><div class="water-rule atlas23">${waters[S().activeMap].join(" · ")}<div>${MAPS[S().activeMap].species.map(k=>`<button data-action="species-detail" data-key="${k}">${fishImage({species:k})}${SPECIES[k].name}</button>`).join("")}</div></div>`
      : `<div class="notice sky"><div><strong>属于你的私藏钓点</strong><p>点击地图标记位置，或手动输入坐标。钓点与备注保存在本机。</p></div><div class="button-row">${btn("定位到我", "locate", "mint")}${btn("+ 手动添加", "add-spot", "indigo")}</div></div><div id="spot-map" class="spot-map" aria-label="真实钓点地图"></div><p class="fineprint">底图需要联网。地图标注不代表可以垂钓，请查看当地水域规定。</p><div class="spot-list">${
          S()
            .spots.map(
              (p) =>
                `<article class="spot-card">${icon("pin")}<div><h3>${esc(p.name)}</h3><p>${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</p><p>${esc(p.note)}</p></div><div>${btn("查看", "focus-spot", "indigo", `data-id="${p.id}"`)}${btn("编辑", "edit-spot", "indigo", `data-id="${p.id}"`)}</div></article>`,
            )
            .join("") ||
          empty("还没有收藏钓点", "点一下地图，把下一次出发的位置记下来。")
        }</div>`
  }`;
}
function mapCard(k: MapKey) {
  const m = MAPS[k],
    unlocked = S().maps.includes(k);
  return `<article class="map-card" style="--accent:${m.color}"><button class="map-preview" data-action="map-detail" data-key="${k}">${biome(k)}${badge(S().activeMap === k ? "当前水域" : unlocked ? "已解锁" : `${m.price} 金币解锁`, S().activeMap === k ? "mint" : "muted")}<span class="map-number">${String(mapKeys.indexOf(k) + 1).padStart(2, "0")}</span></button><div class="map-copy"><span class="eyebrow">${m.en}</span><h3>${m.name}</h3><p>${m.desc}</p><div class="map-bonus">✦ ${m.bonus}</div>${btn(S().activeMap === k ? "正在探索" : unlocked ? "进入水域" : `解锁水域 · ${m.price}`, "use-map", unlocked ? "indigo" : "gold", `data-key="${k}" ${S().activeMap === k ? "disabled" : ""}`)}</div></article>`;
}
function mapDetail(k: MapKey) {
  const m = MAPS[k];
  modal(
    m.name,
    `<div class="map-detail-art">${biome(k)}<img class="underwater-view" src="${landscapeSrc(k, "depth")}" alt="${m.name}水下景观"></div><div class="depth-switch"><button data-action="switch-depth" data-key="shore" aria-pressed="true">岸上钓场</button><button data-action="switch-depth" data-key="depth" aria-pressed="false">水下鱼缸</button></div><p>${waters[k].join(" · ")}</p><div class="notice sky">水域共鸣：${m.bonus}</div><h3>这里可能遇见</h3><div class="map-fishes">${m.species.map((species) => `<div>${fishImage({ species })}<span>${SPECIES[species].name}</span></div>`).join("")}</div>${btn(S().maps.includes(k) ? "进入这片水域" : `解锁水域 · ${m.price} 金币`, "use-map", "gold", `data-key="${k}"`)}<p class="fineprint">切换水域会同时改变鱼缸背景、钓场鱼种池与竞技共鸣。</p>`,
  );
}
let leafletMap: import("leaflet").Map | undefined;
async function mountSpots() {
  const host = document.querySelector<HTMLElement>("#spot-map");
  const L = await import("leaflet");
  if (!host?.isConnected || route !== "maps" || mapTab !== "spots") return;
  const last = S().spots[0];
  const map = L.map(host, { zoomControl: true }).setView(
    last ? [last.lat, last.lng] : [30.248, 120.154],
    12,
  );
  leafletMap = map;
  let errors = 0;
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  })
    .on("tileerror", () => {
      if (++errors === 3) toast("底图暂时无法加载，已存钓点和手动添加仍可使用");
    })
    .addTo(map);
  for (const p of S().spots) {
    const marker = L.marker([p.lat, p.lng], {
      icon: L.divIcon({
        className: "map-marker",
        html: "◆",
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      }),
    }).addTo(map);
    const popup = document.createElement("div");
    popup.textContent = p.name;
    marker.bindPopup(popup);
  }
  map.on("click", (e) => spotForm({ lat: e.latlng.lat, lng: e.latlng.lng }));
  const sizeTimer = setTimeout(() => map.invalidateSize(), 100);
  mapCleanup = () => {
    clearTimeout(sizeTimer);
    map.remove();
    leafletMap = undefined;
  };
}
function spotForm(p: Partial<Spot> = {}) {
  modal(
    p.id ? "编辑钓点" : "收藏一个钓点",
    `<form id="spot-form" data-id="${p.id ?? ""}"><label>钓点名称<input name="name" maxlength="40" required value="${esc(p.name ?? "")}" placeholder="例如：桥下的芦苇湾"></label><div class="form-row"><label>纬度<input name="lat" type="number" step="any" min="-90" max="90" required value="${p.lat ?? ""}"></label><label>经度<input name="lng" type="number" step="any" min="-180" max="180" required value="${p.lng ?? ""}"></label></div><label>水深、结构与备注<textarea name="note" maxlength="200" rows="3">${esc(p.note ?? "")}</textarea></label><div class="button-row"><button class="pixel-btn mint" type="submit">保存钓点</button>${p.id ? btn("删除钓点", "delete-spot", "coral", `data-id="${p.id}"`) : btn("取消", "close-modal")}</div></form>`,
  );
}
function rigBand(s: State) {
  const t = rig(s.equipped);
  return `<section class="rig-band"><div>${Object.values(s.equipped)
    .map(
      (k) =>
        `<span>${gearArt(k)}<small>${GEAR[k].name.split("·").at(-1)}</small></span>`,
    )
    .join("")}</div>
  <a href="#/gear" class="pixel-btn mint">换装备</a>
  <p>${t.charge / 1000}s 满蓄力 · ${t.fast ? "水滴轮快收" : "纺车轮稳收"} ${t.target} 次 · ${t.motion.label}诱鱼</p></section>`;
}
function fishingPage() {
  const s = S(),
    b = gearBonus(s);
  const tackle = rig(s.equipped);
  castId = id();
  lastCatch = null;
  catchSettled = false;
  fishingStatus = undefined;
  return `${heading("CAST A LINE. CATCH A MOMENT.", "像素钓场", `${MAPS[s.activeMap].name} · ${waters[s.activeMap][0]}`, btn("换个水域", "go-maps", "indigo"))}<div class="fishing-layout"><section>${rigBand(s)}<div class="fishing-theatre"><div id="game-canvas" class="game-canvas" role="img" aria-label="可操控的像素钓鱼游戏"></div><span class="game-engine-badge">${MAPS[s.activeMap].en}</span></div><div class="water-rule">${waters[s.activeMap][0]}　${waters[s.activeMap][1]}</div><div class="fishing-controls" aria-live="polite"><div><h2 id="fishing-title">水面安静，准备抛投</h2><p id="fishing-hint">按住抛投，再松开。或按空格快速抛投。</p></div><div class="reel-score"><span id="hit-count">◆ 0 / ${tackle.target}</span><span id="miss-count">张力 0 / 3</span></div><button id="fishing-action" class="pixel-btn gold wide" data-action="fish-action">按住抛投 · 松开出竿</button><div id="catch-result"></div></div></section><details class="game-guide"><summary>装备效果与玩法</summary><span class="eyebrow">FIELD GUIDE / 01</span><h2>把握每一次咬口。</h2><ol><li><span>01</span><div><strong>抛投入水</strong><p>按住蓄力，松开出竿。${tackle.motion.hint}。</p></div></li><li><span>02</span><div><strong>及时扬竿</strong><p>出现咬口提示后，在 ${tackle.windowMs / 1000} 秒内扬竿。</p></div></li><li><span>03</span><div><strong>绿区收线</strong><p>金色游标进入薄荷绿区时点击，成功 ${tackle.target} 次即可钓获。</p></div></li></ol><div class="guide-gear"><h3>${GEAR[s.equipped.rod].name}</h3><p>游戏承载 ${RODS[s.equipped.rod]?.capacity} cm · ${rodReady(s) ? "完好" : "已断裂"}</p><p>绿区宽度 +${Math.round(b.control * 100)}%</p><p>奖励金币 +${b.coins}</p><p>${GEAR[s.equipped.reel].name} · ${GEAR[s.equipped.lure].name}</p></div><div class="possible-fish"><h3>可能遇见</h3>${MAPS[s.activeMap].species.map((k) => `<div>${fishImage({ species: k })}<span>${SPECIES[k].name}</span></div>`).join("")}</div><p class="fineprint">失误3次或超时会脱钩。鱼大于鱼竿承载且收线失误3次，会断竿；普通脱钩不损坏鱼竿。承载为游戏平衡值。</p></details></div>`;
}
async function mountFishing() {
  const revision = engineLoadRevision;
  const host = document.querySelector<HTMLElement>("#game-canvas")!;
  let Engine;
  try {
    Engine = await engineClass(host);
  } catch {
    return;
  }
  if (!Engine || revision !== engineLoadRevision) return;
  engine = new Engine(host, {
    mode: "fishing",
    state: S,
    onStatus: (status) => {
      fishingStatus = status;
      updateFishingUI(status);
    },
    onHit: () => playTone(S().settings.sound, "hit"),
    onCatch: (success, species, length, overload) => {
      if (catchSettled) return;
      catchSettled = true;
      try {
        firstSpecies = success && !S().collection[species]?.ids.length;
        const outcome = mutate(
          (s) => settleFishing(s, castId, success, species, length, overload),
          false,
        );
        lastCatch = outcome.catch;
        updateCoins();
        if (success) playTone(S().settings.sound, "catch");
        showCatch();
      } catch (e) {
        toast((e as Error).message);
      }
    },
  });
  const action = document.querySelector<HTMLButtonElement>("#fishing-action")!;
  let held = false;
  action.addEventListener("pointerdown", (e) => {
    if (fishingStatus?.phase !== "ready") return;
    e.preventDefault();
    held = true;
    action.setPointerCapture(e.pointerId);
    engine?.scene?.input.emit("pointerdown");
  });
  action.addEventListener("pointerup", (e) => {
    if (!held) return;
    held = false;
    e.preventDefault();
    engine?.scene?.input.emit("pointerup");
  });
  action.addEventListener("pointercancel", () => {
    if (held) {
      held = false;
      engine?.scene?.input.emit("pointerup");
    }
  });
}
function updateFishingUI(s: FishingStatus) {
  const title = document.querySelector("#fishing-title"),
    hint = document.querySelector("#fishing-hint"),
    action = document.querySelector<HTMLButtonElement>("#fishing-action");
  if (!title || !hint || !action) return;
  title.textContent = s.title;
  hint.textContent = s.hint;
  document.querySelector("#hit-count")!.textContent =
    `◆ ${s.hits} / ${rig(S().equipped).target}`;
  document.querySelector("#miss-count")!.textContent = `张力 ${s.misses} / 3`;
  action.textContent = {
    ready:
      s.charge > 0
        ? `蓄力 ${Math.round(s.charge * 100)}% · 松开出竿`
        : "按住抛投 · 松开出竿",
    casting: "抛投中…",
    waiting: rig(S().equipped).motion.action + " · 诱鱼",
    bite: "咬口！立即扬竿",
    reeling: "绿区收线",
    success: "再来一竿",
    failed: "重新抛投",
    broken: "鱼竿已断 · 前往装备墙",
  }[s.phase];
  action.disabled = s.phase === "casting";
  action.classList.toggle("mint", s.phase === "reeling");
  action.classList.toggle("coral", s.phase === "bite");
  action.dataset.phase = s.phase;
  action.dataset.marker = s.marker.toFixed(3);
  action.dataset.zone = s.zone.toFixed(3);
  action.dataset.zoneWidth = s.zoneWidth.toFixed(3);
}
function showCatch() {
  const host = document.querySelector("#catch-result");
  if (!host) return;
  if (lastCatch) {
    const r = lastCatch.record;
    host.innerHTML = `<div class="catch-success">${fishImage({ species: r.species })}<div><span class="eyebrow">${firstSpecies ? "NEW ENTRY / 图鉴点亮" : "A GOOD CATCH"}</span><h3>${SPECIES[r.species].name}</h3><p>${r.length} cm · ${showWeight(r)}</p><strong>+ ${lastCatch.reward} 金币</strong></div></div><div class="button-row">${btn("带回我的鱼缸", "add-fish", "mint", `data-id="${r.id}"`)}${btn("查看鱼获手记", "go-journal", "indigo")}</div>`;
  } else
    host.innerHTML =
      fishingStatus?.phase === "broken"
        ? `<div class="notice coral">这根鱼竿已损坏。补购后才能继续使用，已有其他完好鱼竿也可直接切换。</div>${btn("去装备墙补购", "go-gear", "coral")}`
        : `<p class="fineprint">换个收线节奏，下一尾就在前方。</p>`;
}
function updateCoins() {
  const c = document.querySelector("#coins");
  if (c) c.textContent = fmt(S().coins);
}
function gearPage() {
  const s = S(),
    b = gearBonus(s);
  return `<div class="gear-return ${shop23?"browsing":""}"><a class="pixel-btn gold" href="#/fishing">← 返回钓场</a><button type="button" data-action="jump-shop" class="text-link">${shop23?"看装备墙":"选竿轮饵 →"}</button><a class="text-link" href="#/home">主页</a></div>${heading("YOUR TOOLS. YOUR STYLE.", "像素装备墙", "八款路亚竿、纺车轮、水滴轮与拟饵。竿型、握把和承载各有区别；品牌为游戏原创设定。")}<section id="room"></section><section class="loadout"><div><span class="eyebrow">CURRENT LOADOUT</span><h2>今天，用这套。</h2><p>完好装备可以随时切换；断竿后需花金币补购。</p></div><div class="equipped-slots">${(
    ["rod", "reel", "lure"] as GearSlot[]
  )
    .map((slot) => {
      const k = s.equipped[slot],
        g = GEAR[k];
      return `<div>${gearArt(k)}<small>${{ rod: "路亚竿", reel: "渔轮", lure: "拟饵" }[slot]}</small><strong>${g.name}</strong><span>${g.spec}${s.brokenRods.includes(k) ? " · 已断裂" : ""}</span></div>`;
    })
    .join(
      "",
    )}</div><div class="loadout-bonuses"><span>收线绿区 <strong>+${Math.round(b.control * 100)}%</strong></span><span>成长 <strong>+${b.growth}</strong></span><span>攻击 <strong>+${b.attack}</strong></span><span>防御 <strong>+${b.defense}</strong></span></div></section>${s.coins < 20 && !s.gear.some((k) => GEAR[k].slot === "rod" && !s.brokenRods.includes(k)) ? `<div class="notice coral">所有鱼竿都断了且金币不足。可以用碎片和剩余 ${s.coins} 金币重制入门竿。${btn("应急重制入门竿", "salvage-rod", "gold")}</div>` : ""}<div class="tabs" aria-label="装备类别">${(
    [
      ["all", "全部装备"],
      ["rod", "路亚竿"],
      ["reel", "纺车 / 水滴轮"],
      ["lure", "拟饵"],
    ] as const
  )
    .map(
      ([k, t]) =>
        `<button data-action="gear-tab" data-key="${k}" aria-pressed="${gearFilter === k}">${t}</button>`,
    )
    .join("")}</div><div class="gear-grid scroll23">${gearKeys
    .filter((k) => gearFilter === "all" || GEAR[k].slot === gearFilter)
    .map((k) => {
      const g = GEAR[k],
        equipped = Object.values(s.equipped).includes(k);
      const rod = RODS[k],
        broken = s.brokenRods.includes(k);
      return `<article class="gear-card" data-gear="${k}"><div class="gear-art ${g.slot}">${gearArt(k)}${badge(broken ? "已断裂" : equipped ? "已装备" : s.gear.includes(k) ? "已拥有" : "商店", broken ? "coral" : equipped ? "mint" : "muted")}</div><div class="gear-copy">${rod ? `<span class="gear-brand" style="color:${rod.color}">${rod.brand}</span>` : ""}<h3>${g.name}</h3><span>${g.spec}</span><p>${g.desc}</p>${rod ? `<p class="capacity">游戏承载 <strong>${rod.capacity} cm</strong> · ${rod.style === "split" ? "分体握把" : "软木握把"}</p>` : ""}${btn(broken ? `${rod!.replace} 金币 · 补购新竿` : equipped ? "当前搭配" : s.gear.includes(k) ? "装备并共鸣" : `${g.price} 金币 · 购买装备`, "equip", broken ? "coral" : s.gear.includes(k) ? "indigo" : "gold", `data-key="${k}" ${equipped && !broken ? "disabled" : ""}`)}</div></article>`;
    })
    .join("")}</div>`;
}
function showWeight(r:CatchRecord, detail=false){
  if (r.source==="game" && !r.weight) return "未称重"
  if (r.source==="game" && r.weight<1) return Math.round(r.weight*1000)+" g"
  return (detail && r.source==="photo" ? r.weight.toFixed(2) : r.weight)+" kg"
}
function recordRow(r: CatchRecord) {
  return `<button class="record-row" data-action="record-detail" data-id="${r.id}"><div class="record-thumb">${r.photoId ? `<img data-photo="${r.photoId}" alt="${SPECIES[r.species].name}实拍照片">` : fishImage({ species: r.species })}</div><div><span>${r.source === "photo" ? "实拍记录" : "像素钓场"} <i>·</i> ${date(r.at)}</span><h3>${SPECIES[r.species].name}</h3><p>${r.length} cm · ${showWeight(r)}</p></div><div class="record-arrow">${r.added ? badge("已入缸", "mint") : "↗"}</div></button>`;
}
function journalPage() {
  if (!IS_STUDY) return journalView(S(),journalFilter,showWeight,esc);
  const list = S().records.filter(
    (r) => journalFilter === "all" || r.source === journalFilter,
  );
  return `${heading("EVERY CATCH HAS A STORY", "鱼获手记", "用相机留住真实鱼获，也把像素钓场的惊喜带回来。", btn(`${icon("camera")} 拍照记一笔`, "record-photo", "coral"))}${IS_STUDY ? "" : `<a class="club-entry" href="#/club">${icon("camera")} 钓友圈 · 晒实拍鱼获，聊钓法 <span>↗</span></a>`}<div class="journal-summary"><div><strong>${S().records.length}</strong><span>累计鱼获</span></div><div><strong>${S().records.filter((r) => r.source === "photo").length}</strong><span>实拍记录</span></div><div><strong>${Object.keys(S().collection).length} / ${speciesKeys.length}</strong><span>记录鱼种</span></div></div><div class="tabs" aria-label="鱼获来源">${[
    ["all", "全部记录"],
    ["photo", "实拍鱼获"],
    ["game", "像素钓场"],
  ]
    .map(
      ([k, t]) =>
        `<button data-action="journal-tab" data-key="${k}" aria-pressed="${journalFilter === k}">${t}</button>`,
    )
    .join(
      "",
    )}</div>${list.length ? `<div class="record-grid">${list.map(recordRow).join("")}</div>` : `<div class="log23"><button data-action="record-photo">${icon('camera')}<b>实拍鱼获</b><span>拍照，确认鱼种和尺寸 ›</span></button><button data-action="go-fishing">${icon('anchor')}<b>去钓一尾</b><span>${MAPS[S().activeMap].name}　›</span></button></div>`}`;
}
async function loadThumbnails() {
  for (const img of document.querySelectorAll<HTMLImageElement>(
    "img[data-photo]",
  )) {
    try {
      const blob = await getPhoto(img.dataset.photo!);
      if (blob && img.isConnected) {
        const url = URL.createObjectURL(blob);
        img.src = url;
        img.onload = () => URL.revokeObjectURL(url);
      }
    } catch {
      img.alt = "照片暂时无法读取";
    }
  }
}
async function recordDetail(recordId: string) {
  const r = S().records.find((r) => r.id === recordId);
  if (!r) return;
  modal(
    `${SPECIES[r.species].name} · 鱼获档案`,
    `<div class="record-detail-art">${r.photoId ? `<img id="detail-photo" alt="${SPECIES[r.species].name}实拍照片">` : fishImage({ species: r.species })}</div><div class="detail-measures"><div><strong>${r.length}<small> cm</small></strong><span>原始记录体长</span></div><div><strong>${showWeight(r,true)}</strong><span>原始记录重量</span></div></div><p>${new Date(r.at).toLocaleString("zh-CN")} · ${r.source === "photo" ? "相机 / 相册记录" : MAPS[r.map].name}</p>${r.spotId ? `<p>钓点：${esc(S().spots.find((p) => p.id === r.spotId)?.name ?? "已移除钓点")}</p>` : ""}<p class="record-note">${esc(r.note) || "今天，又多了一个水边的故事。"}</p><div class="button-row">${btn(r.added ? "已放入赛博鱼缸" : "放入赛博鱼缸", "add-fish", "mint", `data-id="${r.id}" ${r.added ? "disabled" : ""}`)}${btn("编辑手记", "edit-record", "indigo", `data-id="${r.id}"`)}</div>${btn("删除这条记录", "delete-record-confirm", "text-danger", `data-id="${r.id}"`)}<p class="fineprint">入缸后会创建一尾独立的像素鱼，养成不会改动实拍的原始尺寸。</p>`,
  );
  if (r.photoId) {
    try {
      const blob = await getPhoto(r.photoId);
      const img = modalRoot.querySelector<HTMLImageElement>("#detail-photo");
      if (blob && img) {
        const url = URL.createObjectURL(blob);
        modalUrls.push(url);
        if (surveyTask === 3 && r.id === STUDY_RECORD)
          img.addEventListener("load", () => surveyEvent("goal"), {
            once: true,
          });
        img.src = url;
      }
    } catch (e) {
      toast((e as Error).message);
    }
  }
}
function recordForm(r?: CatchRecord) {
  studyPhotoBlob = undefined;
  modal(
    r ? "编辑鱼获手记" : "拍一尾，留住这个瞬间",
    `<form id="record-form" data-id="${r?.id ?? ""}">${!r ? `<label class="photo-upload">${icon("camera")}<strong>拍照 / 从相册选择</strong><span>相机照片仅保存在你的设备</span><input name="photo" id="photo-input" type="file" accept="image/*" capture="environment" required><img id="photo-preview" alt="待记录的鱼获照片" hidden></label>` : ""}<label>路亚鱼种<select name="species" required ${r?.added ? "disabled" : ""}>${!r&&!IS_STUDY?'<option value="">请对照照片选择鱼种</option>':""}${speciesKeys.map((k) => `<option value="${k}" ${r?.species === k ? "selected" : ""}>${SPECIES[k].name}</option>`).join("")}</select></label><div class="form-row"><label>体长 / cm<input name="length" type="number" step="0.1" min="1" max="300" required value="${r?.length ?? ""}" ${r?.added ? "disabled" : ""} placeholder="38.5"></label><label>重量 / kg<input name="weight" type="number" step="${r?.source==="game"?"0.001":"0.01"}" min="0" max="500" required value="${r?.weight ?? ""}" placeholder="1.20"></label></div><label>记录日期<input name="at" type="datetime-local" value="${toLocalInput(r?.at ?? Date.now())}" required></label><label>关联钓点<select name="spot"><option value="">不关联钓点</option>${S()
      .spots.map(
        (p) =>
          `<option value="${p.id}" ${r?.spotId === p.id ? "selected" : ""}>${esc(p.name)}</option>`,
      )
      .join(
        "",
      )}</select></label><label>鱼获备注<textarea name="note" maxlength="500" rows="3" placeholder="拟饵、天气，或今天的小故事。">${esc(r?.note ?? "")}</textarea></label><div class="notice sky">请手动确认鱼种和实测尺寸。${r?.added ? "鱼已入缸，原始鱼种和体长已锁定。" : "实拍记录会保留原始测量值。"}</div><button class="pixel-btn coral wide" type="submit">${r ? "保存修改" : "保存鱼获记录"}</button></form>`,
  );
  const input = document.querySelector<HTMLInputElement>("#photo-input");
  if(input&&!IS_STUDY)mountScan(input);
  input?.addEventListener("change", () => {
    const f = input.files?.[0],
      img = document.querySelector<HTMLImageElement>("#photo-preview");
    if (f && img) {
      const url = URL.createObjectURL(f);
      modalUrls.push(url);
      img.src = url;
      img.hidden = false;
    }
  });
}
function toLocalInput(at: number) {
  const d = new Date(at);
  return new Date(at - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
function catalogPage() {
  const caught = new Set(
    speciesKeys.filter((k) => S().collection[k]?.ids.length),
  );
  const seen = new Set([...S().pets.map((p) => p.species), ...caught]);
  return `${heading("THE LURE FIELD CODEX", "路亚鱼种图鉴", "发现、记录、养成。点亮十种路亚对象鱼，收藏每一种变异形态。")}
  <section class="codex-summary"><div><span class="eyebrow">COLLECTION LOG</span><h2>${caught.size} <small>/ ${speciesKeys.length} 种已记录</small></h2><p>已遇见 ${seen.size} 种 · 变异形态 ${Object.values(S().collection).reduce((n, e) => n + (e?.traits.length ?? 0), 0)} 个</p></div><div class="codex-stamps">${[1, 5, 10].map((n, i) => `<span class="stamp ${caught.size >= n ? "earned" : ""}">${["初遇", "探索者", "全图鉴"][i]}<small>${n} 种</small></span>`).join("")}</div><div class="progress"><i style="width:${(caught.size / speciesKeys.length) * 100}%"></i></div></section>
  <div class="tabs"><button data-action="catalog-tab" data-key="all" aria-pressed="${catalogFilter === "all"}">全部 ${speciesKeys.length} 种</button><button data-action="catalog-tab" data-key="caught" aria-pressed="${catalogFilter === "caught"}">已记录 ${caught.size} 种</button><button data-action="catalog-tab" data-key="unknown" aria-pressed="${catalogFilter === "unknown"}">待发现 ${speciesKeys.length - caught.size} 种</button></div>
  <div class="guide-switch"><span>${fullColor ? "仅预览原生外观，不改变收集进度" : "未遇见的鱼以剪影显示"}</span><button class="text-link" data-action="guide-color" aria-pressed="${fullColor}">${fullColor ? "回到剪影" : "全彩预览"}</button></div>
  <div class="species-grid">${
    speciesKeys
      .filter(
        (k) =>
          catalogFilter === "all" ||
          (catalogFilter === "caught" ? caught.has(k) : !caught.has(k)),
      )
      .map((k) => {
        const entry = S().collection[k],
          rarity = RARITY[k],
          known = seen.has(k);
        return `<button class="species-card ${known ? "known" : "undiscovered"}" data-action="species-detail" data-key="${k}" style="--accent:${SPECIES[k].color}"><span class="species-no">No. ${String(speciesKeys.indexOf(k) + 1).padStart(3, "0")}</span><span class="rarity">${"✦".repeat(rarity.stars)} ${rarity.label}</span><div class="fish-portrait" style="--scene:url('${landscapeSrc(mapKeys.find((m) => (MAPS[m].species as readonly SpeciesKey[]).includes(k)) ?? "reed", "depth")}')">${fishImage({ species: k }, known || fullColor ? "" : "silhouette")}</div><span class="eyebrow">${known ? SPECIES[k].latin : "UNSEEN / 未遇见"}</span><h2>${SPECIES[k].name}</h2><p>${SPECIES[k].habitat}</p><div class="codex-record"><span>${entry ? `记录 ${entry.ids.length} 尾` : "等待第一尾"}</span><strong>${entry ? entry.best + " cm" : "—"}</strong></div>${badge(caught.has(k) ? "已点亮" : known ? "已遇见 · 待记录" : fullColor ? "预览 · 未遇见" : "未解锁形象", caught.has(k) ? "mint" : "muted")}<span class="species-link">查看分布与变异</span></button>`;
      })
      .join("") ||
    empty(
      "这页还在等你点亮",
      "去不同水域探索，鱼获记录会自动点亮图鉴。",
      btn("去水域地图", "go-maps", "gold"),
    )
  }</div>`;
}
function speciesDetail(k: SpeciesKey) {
  const sp = SPECIES[k],
    entry = S().collection[k],
    known = !!entry || S().pets.some((p) => p.species === k);
  const habitats = mapKeys.filter((m) =>
    (MAPS[m].species as readonly string[]).includes(k),
  );
  modal(
    sp.name,
    `<div class="species-hero" style="--accent:${sp.color}">${fishImage({ species: k }, known || fullColor ? "" : "silhouette")}</div><span class="eyebrow">${sp.latin} / ${RARITY[k].label}</span><p>${sp.habitat}</p><div class="notice sky">累计记录 ${entry?.ids.length ?? 0} 尾 · 最大原始体长 ${entry?.best ?? "—"} cm</div><h3>去这些水域寻找</h3><div class="habitat-links">${habitats.map((m) => `<button class="habitat-link" data-action="map-detail" data-key="${m}">${biome(m)}<span>${MAPS[m].name}<small>${S().maps.includes(m) ? "已解锁" : "尚未解锁"}</small></span></button>`).join("")}</div><h3>变异收藏 ${entry?.traits.length ?? 0} / 6</h3><div class="map-fishes mutation-collection">${(
      Object.keys(TRAITS) as (keyof typeof TRAITS)[]
    )
      .filter((t) => t !== "normal")
      .map(
        (t) =>
          `<div>${fishImage({ species: k, trait: t }, entry?.traits.includes(t) ? "" : "silhouette")}<span>${TRAITS[t].name}${entry?.traits.includes(t) ? " ✓" : ""}</span></div>`,
      )
      .join(
        "",
      )}</div><p>${sp.tip}</p><p class="fineprint">图鉴保留曾经记录的鱼种与变异；删掉手记不会抹去发现。地图为幻想关卡，分布不代表现实地理。</p>`,
  );
}
function profilePage() {
  const s = S();
  return `${heading("THIS IS YOUR WATER STORY", "我的水边档案", "本机角色、任务进度和存档，都在这里。")}<div class="account23">${accountEntry()}</div><div class="profile-links"><a href="#/gear">${icon('spinning')}装备</a><a href="#/maps">${icon('map')}水域</a><a href="#/catalog">${icon('image')}图鉴</a><button data-action="battle-lobby">${icon('trophy')}对战</button></div><div class="profile-layout"><section class="profile-card" style="background:linear-gradient(90deg,#091a30d9,#0f233789),url(\'${landscapeSrc(S().activeMap)}\') center/cover">${icon("user")}<span class="eyebrow">LURE FISHING CLUB</span><h2>${esc(s.profile.name)}</h2><p>第 ${Math.max(1, Math.floor((Date.now() - s.profile.created) / 86400000) + 1)} 天的水边生活</p><div class="profile-score"><strong>${fmt(s.coins)}</strong><span>共同金币</span></div>${btn("修改昵称", "rename-profile", "indigo")}<div class="profile-data"><span>总抛投 <b>${s.stats.casts}</b></span><span>总钓获 <b>${s.stats.catches}</b></span><span>总喂养 <b>${s.stats.feeds}</b></span><span>竞技胜场 <b>${s.stats.wins}</b></span></div></section><div><section><details class="fold23"><summary>成长任务 · 领取奖励</summary><div class="mission-list">${MISSIONS.map(
    (m) => {
      const progress = m.progress(s),
        done = s.stats.missions.includes(m.key);
      return `<article class="mission"><div class="mission-icon">${icon(done ? "check" : "trophy")}</div><div><h3>${m.name}</h3><p>${m.desc} · ${Math.min(progress, m.target)}/${m.target}</p><div class="progress"><i style="width:${Math.min(100, (progress / m.target) * 100)}%"></i></div></div>${btn(done ? "已领取" : `+${m.reward} 领取`, "claim-mission", progress >= m.target ? "gold" : "indigo", `data-key="${m.key}" ${done || progress < m.target ? "disabled" : ""}`)}</article>`;
    },
  ).join(
    "",
  )}</div></details></section><section class="settings-panel"><details class="fold23"><summary>偏好设置与存档</summary><label class="switch-row"><div><strong>像素提示音</strong><p>点击、喂养、钓获和对战的短音效</p></div><input type="checkbox" id="sound-setting" ${s.settings.sound ? "checked" : ""} role="switch" aria-label="像素提示音"></label><label class="switch-row"><div><strong>减少动态效果</strong><p>减少鱼群游动与冲刺，保留必要游戏反馈</p></div><input type="checkbox" id="motion-setting" ${s.settings.reducedMotion ? "checked" : ""} role="switch" aria-label="减少动态效果"></label><div class="save-actions">${btn("导出存档（含照片）", "export-save", "mint")}${btn("导入存档", "import-save", "indigo")}${btn("玩法说明", "help", "indigo")}</div><p class="fineprint">存档保存在当前浏览器。清除浏览器数据会移除进度，建议定期导出备份。定位与安装到主屏幕需要 HTTPS 或 localhost。</p><div class="about-brand"><img src="${APP_BASE}assets/brand-logo.png" alt="LURE FISHING 品牌标志"><span>像素水域 ${GAME_BUILD}<br>PHASER 4 · LOCAL SAVE · PWA</span></div></details></section></div></div><input id="import-file" type="file" accept="application/json,.json" hidden>`;
}
function battleLobby() {
  const s = S(),
    pending = s.battles.find((b) => !b.claimed && !b.abandoned),
    p = pet();
  const stats=petStats(s,p)
  modal("水域对战",`<div class="challenge23">
   <div class="hero23" style="background-image:linear-gradient(90deg,#0a1629aa,transparent),url('${landscapeSrc(s.activeMap,'depth')}')"><div><b>${esc(p.name)}</b><small>${styles[p.mod??0].name} · ${TRAITS[p.trait].name}</small><small>${lengthOf(p)} cm</small></div>${fishImage(p)}</div>
   <div class="mini-stats">${Object.values(stats).map((v,i)=>'<div><strong>'+v+'</strong><span>'+['体力','攻击','防御','速度'][i]+'</span></div>').join('')}</div>
   ${pending?btn('继续未完成的对战','resume-battle','coral',`data-id="${pending.id}"`):`<button data-action="start-battle">${icon('trophy')}<div>${p.growth<100?'守卫练习':'守卫挑战'}<small>${p.growth<100?'成长满 100 开启奖励':'胜利 +60 金币 · 其他 +20'}</small></div>›</button>`}
   <button data-action="friend-battle">${icon('star')}<div>好友切磋<small>房间码 · 安卓支持 NFC 邀请</small></div>›</button>
   <button data-action="raid23">${icon('fish')}<div>好友偷鱼<small>诱捕 · 抄网 · 守缸拦截</small></div>›</button>
   <div class="button-row">${btn('鱼身工坊','studio','mint')}${btn('调整装备','go-gear','indigo')}</div></div>`,'lobby23')
}
async function playBattle(b: Battle) {
  engineLoadRevision++;
  engine?.destroy();
  engine = undefined;
  battleReady = false;
  const p = S().pets.find((p) => p.id === b.petId)!;
  modal(
    `${MAPS[b.map].name} · 水域竞技`,
    `<div class="battle-theatre"><div id="battle-canvas" class="game-canvas" role="img" aria-label="${esc(p.name)}与水域守卫自动对战"></div></div><div id="battle-summary" class="battle-summary" aria-live="polite"><h3>对战进行中…</h3><p>成长、变异与装备正在发挥作用。</p></div><div class="button-row"><button id="battle-claim" class="pixel-btn gold" data-action="claim-battle" data-id="${b.id}" disabled>结算中…</button>${btn("退出本场", "abandon-battle", "indigo", `data-id="${b.id}"`)}</div><details class="battle-log"><summary>查看回合记录</summary>${b.rounds.map((r) => `<p>第 ${r.round} 回合：造成 ${r.playerDamage} / 受到 ${r.enemyDamage}${r.heal ? ` / 恢复 ${r.heal}` : ""}</p>`).join("")}</details>`,
    "battle-modal",
  );
  const host = document.querySelector<HTMLElement>("#battle-canvas")!;
  let Engine;
  try {
    Engine = await engineClass(host);
  } catch {
    return;
  }
  if (!Engine) return;
  modalEngine = new Engine(host, {
    mode: "battle",
    state: S,
    battle: b,
    onHit: () => playTone(S().settings.sound, "hit"),
    onBattleEnd: () => {
      battleReady = true;
      const summary = document.querySelector("#battle-summary"),
        claim = document.querySelector<HTMLButtonElement>("#battle-claim");
      if (summary)
        summary.innerHTML = `<h3>${b.win ? "胜利！你的伙伴闪闪发光。" : "这一次，守卫更胜一筹。"}</h3><p>${b.win ? "培养的每一步，都在水下得到了回响。" : "继续搭配鱼食、装备与水域共鸣，再来挑战。"}</p>`;
      if (claim) {
        claim.disabled = false;
        claim.textContent = `领取 ${b.reward} 金币`;
      }
      playTone(S().settings.sound, b.win ? "catch" : "click");
    },
  });
}
async function handleAction(el: HTMLElement) {
  const a = el.dataset.action!,
    key = el.dataset.key ?? "",
    recordId = el.dataset.id ?? "";
  if(a==="tank-attack"){
    if(S().meal){toast("等鱼群吃完再攻击");return}
    if(!engine?.scene?.ready){toast("鱼缸正在载入，请稍后重试");return}
    engine.scene.beginRange()
    return
  }
  if(engine?.scene?.range)engine.scene.endRange()
  if (a.startsWith("go-")) {
    go(a.slice(3));
    return;
  }
  switch (a) {
    case "quick-start":
      store.replace(initialState("苇岸旅人"));
      go("home");
      render();
      break;
    case "study-start":
      await startStudyTask(Number(key));
      break;
    case "study-capture":
      recordForm();
      await useStudyPhoto();
      break;
    case "study-retry": {
      const form = modalRoot.querySelector<HTMLFormElement>("#record-form");
      if (!form) throw Error("任务表单已关闭，请重新载入任务");
      form.querySelector(".study-error")?.remove();
      form.requestSubmit();
      break;
    }
    case "close-modal":
      userCloseModal();
      break;
    case "daily":
      mutate((s) => dailyReward(s));
      toast("补给到手：40 金币，成长颗粒 ×2");
      break;
    case "studio":studio();break
    case "crew":crew();break
    case "revive-pet":{
      mutate(s=>reviveInTank(s,recordId),false)
      engine?.refresh()
      refreshPetUI()
      toast("复活成功，已回到鱼缸")
      break
    }
    case "select-pet":
      if(modalRoot.querySelector('.crew23'))closeModal()
      mutate((s) => (s.selected = recordId), false);
      engine?.refresh();
      engine?.tease(recordId);
      refreshPetUI();
      break;
    case "food-bag":
      foodBag();
      break;
    case "select-food":
      selectedFood = key as FoodKey;
      refreshPetUI();
      break;
    case "trick":
    case "tease-fish": {
      if (S().meal) {
        toast("鱼群正在抢食，等它们吃完吧");
        break;
      }
      if (a === "trick") engine?.scene?.trick(key as keyof typeof tricks);
      else engine?.tease(S().selected);
      showMood();
      const canvas = document.getElementById("game-canvas");
      if (canvas && canvas.getBoundingClientRect().top < 0)
        canvas.scrollIntoView({ block: "center" });
      break;
    }
    case "quick-feed":
      if(!S().food[selectedFood])foodBag();else await serve(selectedFood);
      break;
    case "feed":
      await serve(key as FoodKey);
      break;
    case "buy-food":
      mutate((s) => buyFood(s, key as FoodKey), false);
      refreshPetUI();
      updateCoins();
      toast(`补充了 1 份${FOODS[key as FoodKey].name}`);
      break;
    case "mutations":
      mutations();
      break;
    case "rename-pet":
      modal(
        "给伙伴一个名字",
        `<form id="rename-pet-form"><label>伙伴名字<input name="name" required maxlength="24" value="${esc(pet().name)}"></label><button class="pixel-btn mint" type="submit">保存名字</button></form>`,
      );
      break;
    case "fullscreen": {
      const t = document.querySelector<HTMLElement>(".theatre")!;
      t.classList.add("immersive");
      try {
        if (t.requestFullscreen) await t.requestFullscreen();
      } catch {
        /* CSS fullscreen remains available. */
      }
      break;
    }
    case "exit-fullscreen":
      document.querySelector(".theatre")?.classList.remove("immersive");
      if (document.fullscreenElement) await document.exitFullscreen();
      break;
    case "map-tab":
      mapTab = key as typeof mapTab;
      render();
      break;
    case "switch-depth":
      modalRoot
        .querySelector(".map-detail-art")
        ?.classList.toggle("below", key === "depth");
      modalRoot
        .querySelectorAll<HTMLButtonElement>(".depth-switch button")
        .forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.key === key)),
        );
      break;
    case "map-detail":
      mapDetail(key as MapKey);
      break;
    case "use-map":
      mutate((s) => {
        const k = key as MapKey;
        unlockMap(s, k);
        s.activeMap = k;
      });
      toast(`已经来到${MAPS[key as MapKey].name}`);
      break;
    case "add-spot":
      spotForm();
      break;
    case "edit-spot":
      spotForm(S().spots.find((p) => p.id === recordId));
      break;
    case "delete-spot":
      mutate((s) => {
        s.spots = s.spots.filter((p) => p.id !== recordId);
        s.records.forEach((r) => {
          if (r.spotId === recordId) delete r.spotId;
        });
      });
      toast("钓点已删除");
      break;
    case "focus-spot": {
      const p = S().spots.find((p) => p.id === recordId);
      if (p) {
        leafletMap?.setView([p.lat, p.lng], 15);
        document
          .querySelector("#spot-map")
          ?.scrollIntoView({ behavior: "smooth" });
      }
      break;
    }
    case "locate":
      if (!navigator.geolocation)
        throw Error("当前浏览器不支持定位，可手动添加坐标");
      toast("正在请求当前位置…");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (route === "maps" && mapTab === "spots") {
            leafletMap?.setView(
              [pos.coords.latitude, pos.coords.longitude],
              15,
            );
            spotForm({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          }
        },
        () => toast("未能获取位置。可以点击地图或手动添加钓点。"),
        { enableHighAccuracy: true, timeout: 12000 },
      );
      break;
    case "fish-action":
      if (fishingStatus?.phase === "broken") {
        go("gear");
        break;
      }
      if (["success", "failed"].includes(fishingStatus?.phase ?? "")) {
        render();
        break;
      }
      engine?.action();
      break;
    case "add-fish": {
      mutate((s) => addToTank(s, recordId));
      if (
        surveyTask === 2 &&
        recordId === STUDY_RECORD &&
        S().records.find((r) => r.id === recordId)?.added
      )
        surveyEvent("goal");
      toast("新伙伴已经游进鱼缸");
      go("tank");
      break;
    }
    case "jump-shop":
      if(IS_STUDY)document.querySelector('.tabs[aria-label="装备类别"]')?.scrollIntoView({block:"start"})
      else{shop23=!shop23;render();window.scrollTo(0,0)}
      break;
    case "gear-tab":
      gearFilter = key as typeof gearFilter;
      render();
      break;
    case "salvage-rod":
      mutate((s) => salvageRod(s));
      toast("用碎片重制了入门竿，已花费当前剩余金币");
      break;
    case "equip":
      mutate((s) => buyEquip(s, key as GearKey));
      toast("已装备 · 可返回钓场");
      break;
    case "record-photo":
      recordForm();
      break;
    case "record-detail":
      await recordDetail(recordId);
      break;
    case "edit-record":
      recordForm(S().records.find((r) => r.id === recordId));
      break;
    case "delete-record-confirm":
      modal(
        "删除这条手记？",
        `<p>删除鱼获记录和本机照片。已经入缸的伙伴会继续留在鱼缸。</p><div class="button-row">${btn("保留记录", "close-modal", "indigo")}${btn("删除这条记录", "delete-record", "coral", `data-id="${recordId}"`)}</div>`,
      );
      break;
    case "delete-record": {
      const r = S().records.find((r) => r.id === recordId);
      mutate((s) => (s.records = s.records.filter((r) => r.id !== recordId)));
      if (r?.photoId && !S().records.some((v) => v.photoId === r.photoId))
        await deletePhoto(r.photoId);
      toast("鱼获记录已删除");
      break;
    }
    case "journal-tab":
      journalFilter = key;
      render();
      if (!IS_STUDY) window.scrollTo(0,0);
      break;
    case "guide-color":
      fullColor = !fullColor;
      render();
      break;
    case "catalog-tab":
      catalogFilter = key;
      render();
      break;
    case "species-detail":
      speciesDetail(key as SpeciesKey);
      break;
    case "claim-mission":
      mutate((s) => claimMission(s, key));
      toast("任务奖励已领取");
      break;
    case "rename-profile":
      modal(
        "修改昵称",
        `<form id="profile-form"><label>我的昵称<input name="name" maxlength="16" required value="${esc(S().profile.name)}"></label><button class="pixel-btn mint" type="submit">保存</button></form>`,
      );
      break;
    case "export-save": {
      el.setAttribute("disabled", "");
      toast("正在整理进度和照片…");
      try {
        downloadJson(
          `LURE-FISHING-${new Date().toISOString().slice(0, 10)}.json`,
          await createBackup(S()),
        );
        toast("存档已导出，照片也在备份里");
      } finally {
        el.removeAttribute("disabled");
      }
      break;
    }
    case "export-raw":
      downloadJson("LURE-FISHING-原始存档.json", { raw: store.raw() });
      break;
    case "import-save": {
      let input = document.querySelector<HTMLInputElement>("#import-file");
      if (!input) {
        input = document.createElement("input");
        input.type = "file";
        input.id = "import-file";
        input.accept = ".json,application/json";
        input.hidden = true;
        app.appendChild(input);
      }
      input.click();
      break;
    }
    case "help":
      modal(
        "欢迎来到像素水域",
        `<div class="help-steps"><h3>01 / 去钓一尾</h3><p>像素钓场中抛投、等口、扬竿，在绿区收线 3 次。钓获会自动写入手记并获得金币。</p><h3>02 / 把伙伴养大</h3><p>手记里选择「放入鱼缸」，每一尾独立养成。成长每增加 10，体长增加 1 cm；100 成鱼，200 传说。</p><h3>03 / 培养变异</h3><p>相同特殊鱼食 3 点觉醒。成长颗粒不改变路线，虹晶营养冻为现有路线增加 2 点。</p><h3>04 / 装备与地图</h3><p>在装备墙购买并装备，直接影响收线、成长和战斗。八个水域有不同鱼种与变异加成。</p><h3>05 / 手动竞技</h3><p>每回合选择一招，最多 12 回合。成鱼挑战守卫可得金币，好友切磋通过房间码加入。</p><h3>06 / 留住真实鱼获</h3><p>本机先检查鱼体，再对照图鉴选择鱼种，填入实测尺寸。照片在本机，导出备份可一并保存。</p></div>`,
      );
      break;
    case "battle-lobby":
      battleLobby();
      break;
    case "raid23":
    case "friend-battle":
    case "start-battle": {
      const state=S(),p=pet(),online=a!=="start-battle",raid=a==="raid23"
      const duel=online?null:matchGuardian(state,p.id)
      const look=(x:Pet)=>({species:x.species,trait:x.trait,mod:x.mod??0,dye:x.dye??0})
      const me={...look(p),...petStats(state,p),habitat:state.activeMap,stock:raid?[p,...state.pets.filter(x=>x.id!==p.id&&!x.fallen)].slice(0,6).map(look):undefined}
      const rival=duel?{species:duel.enemy.species,trait:duel.enemy.trait,...duel.b}:null
      modal(raid?"好友偷鱼":online?"好友切磋":p.growth<100?"守卫练习":"守卫挑战",'<div id="arena"></div>',"tide")
      leaveArena=mountArena(modalRoot.querySelector("#arena")!,me,state.activeMap,rival,state.settings.sound,!state.settings.reducedMotion,
      !online&&p.growth>=100?(win)=>{
        modalDirty=true
        return mutate(s=>{const amount=win?60:20;s.coins+=amount;if(win)s.stats.wins++;return amount},false)
      }:undefined,raid?f=>{
        mutate(s=>{
          if(s.pets.length>=100)throw Error("鱼缸已满")
          const baby=makePet(f.species,Math.max(5,SPECIES[f.species].base*.28),"好友鱼苗")
          baby.trait=f.trait;baby.mod=f.mod;baby.dye=f.dye
          s.pets.push(baby);s.selected=baby.id
        },false)
        modalDirty=true
      }:undefined,state.pets.length>=100)
      break;
    }
    case "resume-battle": {
      const b = S().battles.find(
        (b) => b.id === recordId && !b.claimed && !b.abandoned,
      );
      if (b) playBattle(b);
      break;
    }
    case "claim-battle":
      if (!battleReady) break;
      {
        const reward = mutate((s) => claimBattle(s, recordId));
        toast(`竞技结算完成，获得 ${reward} 金币`);
        break;
      }
    case "abandon-battle":
      mutate((s) => {
        const b = s.battles.find((b) => b.id === recordId);
        if (b && !b.claimed) b.abandoned = true;
      });
      toast("已退出本场对战");
      break;
  }
}
document.addEventListener("click", (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>("[data-action]");
  if (!el || (el instanceof HTMLButtonElement && el.disabled)) return;
  if(el.matches('a[data-action]'))e.preventDefault();
  playTone(store.state?.settings.sound ?? false);
  void handleAction(el).catch((e) =>
    toast(e instanceof Error ? e.message : "操作未完成，请重试"),
  );
});
document.addEventListener("submit", (e) => {
  const form = e.target as HTMLFormElement;
  if (!form.id) return;
  e.preventDefault();
  void submitForm(form).catch((error) => {
    toast(error instanceof Error ? error.message : "保存失败");
    const button = form.querySelector<HTMLButtonElement>("[type=submit]");
    if (button?.dataset.idleText) button.textContent = button.dataset.idleText;
    form
      .querySelector<HTMLButtonElement>("[type=submit]")
      ?.removeAttribute("disabled");
  });
});
async function submitForm(form: HTMLFormElement) {
  const data = new FormData(form);
  const val = (k: string) => String(data.get(k) ?? "").trim();
  const submit = form.querySelector<HTMLButtonElement>("[type=submit]");
  if (submit?.disabled) return;
  if (form.id === "onboard-form") {
    if (store.error) {
      modal(
        "恢复还是新建？",
        `<p>当前存档读取失败。先导出原始存档，再导入备份恢复。</p>${btn("导出原始存档", "export-raw")}${btn("导入备份", "import-save")}`,
      );
      return;
    }
    store.replace(initialState(val("name"), val("starter") as SpeciesKey));
    go("home");
    render();
    if(IS_STUDY)toast("第一尾伙伴，已经在水域等你了");
  }
  if (form.id === "rename-pet-form") {
    if (!val("name")) throw Error("请输入伙伴名字");
    mutate((s) => {
      s.pets.find((p) => p.id === s.selected)!.name = val("name");
    });
  }
  if (form.id === "profile-form") {
    if (!val("name")) throw Error("请输入昵称");
    mutate((s) => (s.profile.name = val("name")));
  }
  if (form.id === "spot-form") {
    const p: Spot = {
      id: form.dataset.id || id(),
      name: val("name"),
      lat: Number(val("lat")),
      lng: Number(val("lng")),
      note: val("note"),
    };
    if (
      !p.name ||
      !Number.isFinite(p.lat) ||
      p.lat < -90 ||
      p.lat > 90 ||
      !Number.isFinite(p.lng) ||
      p.lng < -180 ||
      p.lng > 180
    )
      throw Error("请输入正确的名称与经纬度");
    mutate((s) => {
      if (s.spots.length >= 1000 && !form.dataset.id)
        throw Error("钓点数量已达上限");
      const i = s.spots.findIndex((v) => v.id === p.id);
      if (i >= 0) s.spots[i] = p;
      else s.spots.unshift(p);
    });
    toast("钓点已收藏");
  }
  if (form.id === "record-form") {
    submit?.setAttribute("disabled", "");
    if (submit) {
      submit.dataset.idleText = submit.textContent || "保存鱼获记录";
      submit.textContent = "正在保存…";
    }
    const old = S().records.find((r) => r.id === form.dataset.id);
    const species = old?.added ? old.species : (val("species") as SpeciesKey);
    const length = old?.added ? old.length : Number(val("length")),
      weight = Number(val("weight")),
      at = new Date(val("at")).getTime();
    if (
      !speciesKeys.includes(species) ||
      !Number.isFinite(length) ||
      length < 1 ||
      length > 300 ||
      !Number.isFinite(weight) ||
      weight < 0 ||
      weight > 500 ||
      !Number.isFinite(at)
    )
      throw Error("请检查鱼种、尺寸与日期");
    let photoId = old?.photoId;
    if (!old) {
      const file = data.get("photo");
      if ((!(file instanceof File) || !file.size) && !studyPhotoBlob)
        throw Error("请先选择一张鱼获照片");
      const blob =
        file instanceof File && file.size
          ? IS_STUDY ? await optimizePhoto(file) : scanned(file)
          : IS_STUDY ? studyPhotoBlob : undefined;
      if(!blob)throw Error("请先选择通过鱼体检查的照片");
      photoId = id();
      await savePhoto(photoId, blob);
    }
    const record: CatchRecord = {
      id: old?.id ?? id(),
      species,
      length,
      weight,
      at,
      source: old?.source ?? "photo",
      ...(photoId ? { photoId } : {}),
      note: val("note"),
      ...(val("spot") ? { spotId: val("spot") } : {}),
      added: old?.added ?? false,
      map: old?.map ?? S().activeMap,
    };
    try {
      mutate((s) => {
        const i = s.records.findIndex((r) => r.id === record.id);
        if (i >= 0) s.records[i] = record;
        else s.records.unshift(record);
      });
    } catch (error) {
      if (!old && photoId) await deletePhoto(photoId);
      throw error;
    }
    if (!IS_STUDY && !old && journalFilter==="game") journalFilter="photo";
    go("journal");
    if (!IS_STUDY && !old) window.scrollTo(0,0);
    studyPhotoBlob = undefined;
    toast(old ? "手记已更新" : "鱼获已保存，点开记录就可以入缸");
    if (
      [1, 4].includes(surveyTask) &&
      !old &&
      record.species === "bass" &&
      record.length === 38.5 &&
      record.weight === 1.2 &&
      record.photoId
    )
      surveyEvent("goal");
  }
}
document.addEventListener("change", (e) => {
  const input = e.target as HTMLInputElement;
  if (input.id === "sound-setting") {
    mutate((s) => (s.settings.sound = input.checked), false);
    playTone(input.checked, "catch");
  }
  if (input.id === "motion-setting") {
    mutate((s) => (s.settings.reducedMotion = input.checked));
  }
  if (input.id === "import-file") {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) {
      toast("备份文件超过 100 MB，无法导入");
      return;
    }
    void file
      .text()
      .then((raw) => {
        const parsed = JSON.parse(raw);
        modal(
          "导入这个存档？",
          `<p>导入后会使用备份中的角色、鱼群、装备和照片。当前进度建议先导出保留。</p><div class="button-row">${store.state ? btn("先导出当前存档", "export-save", "mint") : ""}<button class="pixel-btn coral" id="confirm-import">导入并恢复</button></div>`,
        );
        document
          .querySelector("#confirm-import")
          ?.addEventListener("click", async () => {
            const b =
              document.querySelector<HTMLButtonElement>("#confirm-import")!;
            b.disabled = true;
            try {
              await restoreBackup(parsed, store);
              go("home");
              render();
              toast("角色与鱼群已经恢复");
            } catch (error) {
              b.disabled = false;
              toast((error as Error).message);
            }
          });
      })
      .catch(() => toast("无法读取备份，请选择本 App 导出的 JSON 文件"));
  }
});
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement)
    document.querySelector(".theatre")?.classList.remove("immersive");
});
window.addEventListener("hashchange", () => {
  const from = route;
  render();
  if (from === "gear" && route === "fishing")
    document.querySelector("#toast")!.classList.remove("show");
  if (!IS_STUDY || ["gear", "fishing", "club"].includes(route)) window.scrollTo(0, 0);
});
window.addEventListener("storage", (e) => {
  if (e.key === SAVE_KEY) {
    toast("另一个标签页更新了存档，请刷新后继续，避免覆盖进度");
  }
});
window.addEventListener("online", () => toast("已连接网络"));
window.addEventListener("offline", () =>
  toast("已离线，钓场与养成可以继续使用"),
);
render();
if (surveyBridge) {
  document.documentElement.classList.add("survey-embedded");
  void startStudyTask(surveyTask).catch(() => {
    app.innerHTML =
      '<main class="welcome-panel"><h1>任务载入失败</h1><p>请使用上方的“重新载入”按钮重试。</p></main>';
  });
}
if ("serviceWorker" in navigator && import.meta.env.PROD && !IS_STUDY) {
  const registerOffline = () => {
    void navigator.serviceWorker
      .register(assetUrl("sw.js"), { scope: APP_BASE })
      .catch(() => {
        /* The app also works without installation. */
      });
  };
  if (document.readyState === "complete") registerOffline();
  else window.addEventListener("load", registerOffline, { once: true });
}

window.addEventListener("lure-account-change",()=>render());
if(!IS_STUDY) startAccount();
