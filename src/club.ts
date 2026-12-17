import { assetUrl } from "./paths";
import { fishSrc } from "./fish-art";
import { speciesKeys, SPECIES } from "./data";
import { getPhoto, optimizePhoto } from "./store";
import type { State } from "./domain";
import { landscapeSrc } from "./landscape";
import "./club.css";

const endpoint =
  "https://rzyxflruqoqoacgekere.supabase.co/functions/v1/lure-club";
const apiKey = "sb_publishable_7ZyFvkPkBw6ILvN4Xverow_oGoPUIKI";
type Entry = {
  id: string;
  body: string;
  nickname: string;
  photo?: string;
  mine: boolean;
  created_at: string;
  count?: number;
};
type Page = { items: Entry[]; more?: boolean };
function device() {
  const name = "lure-club-device-v1";
  let key = localStorage.getItem(name);
  if (!key || !/^[a-f0-9]{64}$/.test(key)) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
      v.toString(16).padStart(2, "0"),
    ).join("");
    localStorage.setItem(name, key);
  }
  return key;
}
async function request(
  op: string,
  data: Record<string, unknown> = {},
): Promise<Page> {
  const abort = new AbortController(),
    timer = setTimeout(() => abort.abort(), 20000);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { apikey: apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ op, key: device(), ...data }),
      signal: abort.signal,
      cache: "no-store",
    });
    const value = await res.json();
    if (!res.ok) throw Error(value.error || "请求没有完成，请稍后再试");
    return value;
  } catch (e) {
    if (e instanceof TypeError || e instanceof DOMException)
      throw Error("未连上钓友圈，请检查网络和浏览器存储，再点刷新");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
async function photoForPost(blob: Blob) {
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement("canvas");
    for (const pixels of [1120, 896, 720, 544]) {
      const factor = Math.min(
        1,
        pixels / Math.max(bitmap.width, bitmap.height),
      );
      canvas.width = Math.max(1, Math.round(bitmap.width * factor));
      canvas.height = Math.max(1, Math.round(bitmap.height * factor));
      canvas
        .getContext("2d")!
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const src = canvas.toDataURL("image/jpeg", 0.8);
      if (src.length < 310000 && src.length > 120) return src;
    }
    throw Error("照片压缩失败，请换一张照片");
  } finally {
    bitmap.close();
  }
}
const topics = [
  {
    tag: "晒鱼获",
    prompt: "今天钓到哪一尾？",
    cover: "reed",
    image: fishSrc("bass"),
    tint: "sun",
    placeholder: "晒晒你的鱼获，聊聊体长和中鱼瞬间…",
  },
  {
    tag: "聊装备",
    prompt: "你的主力钓组是？",
    cover: "city",
    image: assetUrl("assets/baitcaster-g03.png"),
    tint: "pink",
    placeholder: "竿、轮、饵怎么搭？分享你的装备心得…",
  },
  {
    tag: "问钓法",
    prompt: "溪流里怎么选饵？",
    cover: "stream",
    image: fishSrc("trout"),
    tint: "aqua",
    placeholder: "说说遇到的水情、目标鱼和想请教的问题…",
  },
] as const;
const tabs = ["最新", "实拍", "文字", "我的"];
const glyphs = {
  grid: "M1 1h6v6H1zm8 0h6v6H9zM1 9h6v6H1zm8 0h6v6H9z",
  list: "M1 2h3v3H1zm5 0h9v3H6zM1 7h3v3H1zm5 0h9v3H6zM1 12h3v3H1zm5 0h9v3H6z",
  add: "M7 2h2v5h5v2H9v5H7V9H2V7h5z",
  message:
    "M2 2h12v1h1v9h-1v1H7v1H5v1H3v-2H2v-1H1V3h1zm1 2v7h2v1l2-1h6V4zM5 7h1v2H5zm3 0h1v2H8zm3 0h1v2h-1z",
  refresh:
    "M5 1h6v2h2V1h2v6H9V5h2V4H6v1H4v3H2V4h1V3h2zm6 14H5v-2H3v2H1V9h6v2H5v1h5v-1h2V8h2v4h-1v1h-2z",
  expand: "M1 1h6v2H3v4H1zm8 0h6v6h-2V3H9zM1 9h2v4h4v2H1zm12 0h2v6H9v-2h4z",
  pen: "M11 1h2v1h1v1h1v2h-1v1h-1L10 3V2h1zM9 4l3 3-7 7H1v-4zM3 11v1h1z",
  close:
    "M2 2h2v1h1v1h1v1h1v1h2V5h1V4h1V3h1V2h2v2h-1v1h-1v1h-1v1h-1v2h1v1h1v1h1v1h1v2h-2v-1h-1v-1h-1v-1H9v-1H7v1H6v1H5v1H4v1H2v-2h1v-1h1v-1h1V9h1V7H5V6H4V5H3V4H2z",
};
const pixel = (key: keyof typeof glyphs) =>
  `<svg aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges" class="club-glyph"><path fill-rule="evenodd" fill="currentColor" d="${glyphs[key]}"/></svg>`;
const icon = (file: string) =>
  `<img class="club-icon" src="${assetUrl("assets/" + file + ".png")}" alt="">`;
function portrait(name: string) {
  let index = 0;
  for (const c of name) index = (index * 31 + c.charCodeAt(0)) >>> 0;
  return `<span class="club-face" data-hue="${index % 4}" aria-hidden="true"><i style="background-image:url(&quot;${fishSrc(speciesKeys[index % speciesKeys.length])}&quot;)"></i></span>`;
}
function postedAt(time: string) {
  const t = new Date(time),
    minutes = Math.floor((Date.now() - t.getTime()) / 60000);
  if (minutes >= 0 && minutes < 60)
    return minutes === 0 ? "刚刚" : minutes + " 分钟前";
  if (minutes >= 60 && minutes < 1440)
    return Math.floor(minutes / 60) + " 小时前";
  return t.toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export function mountClub(
  root: HTMLElement,
  s: State,
  esc: (v: unknown) => string,
  toast: (msg: string) => void,
) {
  root.style.setProperty(
    "--quiet",
    "url('" + landscapeSrc("astral", "depth") + "')",
  );
  const mine = s.records.filter((r) => r.photoId);
  const gearTips = topics
    .map(
      (
        t,
        i,
      ) => `<button class="pier-topic ${t.tint}" data-topic="${i}" style="--water:url('${landscapeSrc(t.cover)}')">
 <span><b># ${t.tag}</b><strong>${t.prompt}</strong><small>参与话题 <i>↗</i></small></span><img alt="" src="${t.image}"></button>`,
    )
    .join("");
  root.innerHTML = `<header class="pier-cover">
 <img src="${assetUrl("assets/club-pier-g05.webp")}" alt="" fetchpriority="high">
 <div><span><i></i>LURE CLUB</span><h1>钓友圈</h1><a href="#/journal">${icon("book")}鱼获手记 ↗</a></div>
 </header>
 <div class="pier-layout">
 <div class="pier-dock">
 <button class="pier-prompt" data-compose>${portrait(s.profile.name)}<span>今天钓得怎么样？</span></button>
 <button class="pier-snap" data-camera aria-label="拍照晒鱼获">${icon("camera")}</button>
 <button class="pier-publish" data-compose>${pixel("pen")} 发动态</button>
 </div>
 <aside class="pier-side"><div class="pier-side-head"><h2><i></i>话题码头</h2><span>TOPICS</span><button data-cycle aria-label="切换话题">换一组 ${pixel("refresh")}</button></div><div class="pier-reel">${gearTips}</div></aside>
 <section class="pier-main" aria-label="钓友动态">
 <div class="pier-filters">${tabs.map((name, i) => `<button data-tab="${i}" aria-pressed="${i === 0}">${name}</button>`).join("")}<button data-refresh aria-label="刷新动态" title="刷新动态">${pixel("refresh")}</button></div>
 <div class="pier-views" hidden><strong>实拍相册</strong><button data-view="grid" aria-pressed="true">${pixel("grid")}照片墙</button><button data-view="list" aria-pressed="false">${pixel("list")}列表</button></div>
 <div class="club-feed"></div><div class="club-state" role="status" aria-live="polite"></div><button class="pixel-btn indigo wide" data-more hidden>加载更多</button>
 </section>
 </div>
 <dialog class="pier-dialog" aria-labelledby="compose-title">
 <form class="club-editor"><header><span class="pier-kicker">LURE CLUB</span><h2 id="compose-title">发动态</h2><button data-collapse type="button" aria-label="收起编辑器">${pixel("close")}</button></header>
 <div class="pier-author">${portrait(s.profile.name)}<label>发布昵称<input name="nickname" maxlength="16" required value="${esc(s.profile.name)}"></label></div>
 <div class="pier-tags">${topics.map((t, i) => `<button class="${t.tint}" type="button" data-tag="${i}" aria-pressed="false"># ${t.tag}</button>`).join("")}</div>
 <textarea name="body" aria-label="动态正文" placeholder="聊聊今天的鱼获、用饵和水情…" required maxlength="500" rows="4"></textarea>
 <div class="pier-meter"><small>最多一张照片</small><output>0 / 500</output></div>
 <div class="club-preview" hidden><img alt="待发布的鱼获"><button type="button" data-remove-photo>${pixel("close")}移除照片</button></div>
 <div class="club-media"><label>${icon("camera")}拍照<input type="file" capture="environment" accept="image/*" aria-label="拍摄鱼获"></label><label>${icon("image")}相册<input type="file" accept="image/*" aria-label="选择鱼获照片"></label>
 ${mine.length ? `<button type="button" data-local>${icon("book")}手记照片</button>` : ""}</div>
 <div class="club-local" hidden></div>
 <p class="pier-privacy">昵称、文字和所选照片会公开，请避开人脸和具体钓点。仅此浏览器能删除你发布的内容，清除网站数据会丢失删除权限。</p>
 <p role="status" class="club-error"></p>
 <div class="pier-footer"><button type="button" data-collapse>先收起</button><button type="submit" class="pixel-btn gold">公开发布</button></div></form></dialog>`;
  const el = <T extends HTMLElement = HTMLElement>(q: string) =>
    root.querySelector<T>(q)!;
  const editor = el<HTMLDialogElement>(".pier-dialog"),
    form = el<HTMLFormElement>(".club-editor"),
    send = el<HTMLButtonElement>(".club-editor [type=submit]"),
    body = el<HTMLTextAreaElement>("[name=body]"),
    nick = el<HTMLInputElement>("[name=nickname]"),
    feed = el(".club-feed"),
    msg = el(".club-error"),
    state = el(".club-state"),
    more = el<HTMLButtonElement>("[data-more]"),
    preview = el(".club-preview"),
    local = el(".club-local"),
    refresh = el<HTMLButtonElement>("[data-refresh]"),
    prompt = el(".pier-prompt span:last-child");
  let source: string | null = null,
    before: string | undefined,
    seq = 0,
    converting = false,
    posting = false,
    filter = 0,
    album = true,
    tag = -1,
    items: Entry[] = [],
    hasMore = false;
  const prefix = () => (tag < 0 ? "" : "#" + topics[tag].tag + " ");
  const count = () => {
    el("output").textContent = body.value.length + prefix().length + " / 500";
    prompt.textContent =
      body.value || source || tag >= 0 ? "继续编辑草稿…" : "今天钓得怎么样？";
  };
  const setTag = (next: number) => {
    const size = next < 0 ? 0 : topics[next].tag.length + 2;
    if (body.value.length + size > 500) {
      msg.textContent = "文字太长了，删掉几字再加话题。";
      return;
    }
    tag = next;
    body.maxLength = 500 - size;
    body.placeholder =
      tag < 0 ? "聊聊今天的鱼获、用饵和水情…" : topics[tag].placeholder;
    root
      .querySelectorAll<HTMLElement>("[data-tag]")
      .forEach((n, i) => n.setAttribute("aria-pressed", String(i === tag)));
    count();
  };
  function compose(next?: number) {
    if (!editor.open) editor.showModal();
    if (next !== undefined) setTag(next);
    editor.scrollTop = 0;
  }
  body.oninput = count;
  editor.onclose = count;
  editor.oncancel = (e) => {
    if (posting) e.preventDefault();
  };
  function content(p: Entry, reply = false) {
    const pic = p.photo?.startsWith("data:image/jpeg;base64,")
      ? `<button class="club-image" aria-label="放大鱼获"><img loading="lazy" src="${esc(p.photo)}" alt="钓友分享的实拍鱼获"><span>${pixel("expand")}</span><b class="pier-caption"><i>${esc(p.nickname)}</i><small>${pixel("message")}<em>${p.count ?? 0}</em></small></b></button>`
      : "";
    const topic = topics.find((t) => p.body.startsWith("#" + t.tag + " "));
    const text = topic
      ? `<b class="pier-hash ${topic.tint}">#${topic.tag}</b> ${esc(p.body.slice(topic.tag.length + 2))}`
      : esc(p.body);
    return `<article data-entry="${esc(p.id)}" class="${reply ? "club-comment" : "club-post"}">
  <div class="pier-byline">${portrait(p.nickname)}<div><strong>${esc(p.nickname)}${p.mine ? "<em>我</em>" : ""}</strong><time>${postedAt(p.created_at)}</time></div>
  ${p.mine ? '<button class="club-delete" data-delete>删除</button>' : ""}</div>
  <p class="pier-body">${text}</p>${pic}
  ${
    reply
      ? ""
      : `<div class="pier-foot"><span>${pic ? "图片动态" : "钓友交流"}</span>${pic ? "<button data-to-grid>← 照片墙</button>" : ""}<button data-discuss aria-expanded="false">${pixel("message")}<span>讨论 · ${p.count ?? 0}</span></button></div>
  <div class="club-thread" hidden><div class="club-comments"></div><form><textarea required maxlength="500" rows="2" name="comment" aria-label="公开回复" placeholder="一起聊聊吧"></textarea><div><small>以「${esc(nick.value.trim() || s.profile.name)}」公开回复</small><button type="submit" class="pixel-btn mint">发表回复</button></div></form></div>`
  }
  </article>`;
  }
  function empty() {
    const start = filter === 0 && !items.length;
    const words = start
      ? "还没有帖子，来晒第一尾鱼吧"
      : hasMore
        ? "已加载的动态里还没有这一类"
        : ["暂无动态", "还没有实拍鱼获", "还没有文字动态", "你还没有发布动态"][
            filter
          ];
    state.dataset.kind = "empty";
    state.innerHTML = `<div class="pier-quiet"><div class="pier-jump"><img src="${fishSrc("perch")}" alt=""><i></i></div>
    <h3>${words}</h3>
    ${hasMore ? "" : `<button class="pier-start" data-compose>${pixel("add")} ${filter === 1 ? "晒鱼获" : filter === 2 ? "聊钓法" : "发一条动态"}</button>`}</div>`;
  }
  function showAlbum() {
    const grid = filter === 1 && album;
    const tools = el(".pier-views");
    tools.hidden = filter !== 1 || !items.some((p) => p.photo);
    tools
      .querySelector("[data-view=grid]")!
      .setAttribute("aria-pressed", String(album));
    tools
      .querySelector("[data-view=list]")!
      .setAttribute("aria-pressed", String(!album));
    feed.classList.toggle("pier-mosaic", grid);
    feed.classList.toggle("pier-photo-list", filter === 1 && !grid);
    feed.querySelectorAll<HTMLButtonElement>(".club-image").forEach((pic) => {
      pic.setAttribute(
        "aria-label",
        grid
          ? "查看原帖 · " + pic.querySelector(".pier-caption i")!.textContent
          : "放大鱼获",
      );
    });
  }
  function show() {
    root
      .querySelectorAll<HTMLElement>("[data-tab]")
      .forEach((n, i) => n.setAttribute("aria-pressed", String(filter === i)));
    let visible = 0;
    for (const [i, post] of Array.from(feed.children).entries()) {
      const item = items[i];
      const keep =
        filter === 0 ||
        (filter === 1 && !!item.photo) ||
        (filter === 2 && !item.photo) ||
        (filter === 3 && item.mine);
      (post as HTMLElement).hidden = !keep;
      if (keep) visible++;
    }
    showAlbum();
    more.hidden = !hasMore;
    more.textContent = filter ? "查看更多动态" : "加载更多";
    if (refresh.disabled) return;
    state.textContent = "";
    if (!visible) empty();
  }
  async function load(append = false) {
    const n = ++seq;
    refresh.disabled = true;
    more.hidden = true;
    state.dataset.kind = "busy";
    state.textContent = "正在加载钓友动态…";
    try {
      const page = await request("list", append ? { before } : {});
      if (!root.isConnected || n !== seq) return;
      if (!append) {
        items = [];
        feed.replaceChildren();
      }
      items.push(...page.items);
      feed.insertAdjacentHTML(
        "beforeend",
        page.items.map((p) => content(p)).join(""),
      );
      before = page.items.at(-1)?.created_at;
      hasMore = !!page.more;
      refresh.disabled = false;
      show();
    } catch (e) {
      if (n === seq) {
        refresh.disabled = false;
        state.dataset.kind = "error";
        state.textContent = (e as Error).message;
        state.insertAdjacentHTML(
          "beforeend",
          "<button data-retry>重试</button>",
        );
        more.hidden = !hasMore;
      }
    }
  }
  async function thread(post: HTMLElement) {
    const area = post.querySelector<HTMLElement>(".club-comments")!;
    area.textContent = "正在加载讨论…";
    try {
      const replies = await request("thread", { id: post.dataset.entry });
      area.innerHTML =
        replies.items.map((p) => content(p, true)).join("") ||
        "<small>还没有回复，来聊两句吧。</small>";
      const marker = post.querySelector(".pier-caption em");
      if (marker) marker.textContent = String(replies.items.length);
      post.querySelector("[data-discuss] span")!.textContent =
        "讨论 · " + replies.items.length;
    } catch (e) {
      area.textContent = (e as Error).message;
    }
  }
  function clear() {
    source = null;
    preview.hidden = true;
    el<HTMLImageElement>(".club-preview img").removeAttribute("src");
    msg.textContent = "";
    count();
  }
  async function choose(raw: Promise<Blob | undefined>) {
    if (converting || posting) return;
    if (!editor.open) compose();
    converting = true;
    send.disabled = true;
    msg.textContent = "正在本机处理照片…";
    try {
      const b = await raw;
      if (!b) throw Error("这张手记照片已无法读取");
      source = await photoForPost(b);
      el<HTMLImageElement>(".club-preview img").src = source;
      preview.hidden = false;
      local.hidden = true;
      msg.textContent = "仅本机预览，尚未上传。";
      count();
    } catch (e) {
      clear();
      msg.textContent = (e as Error).message;
    } finally {
      converting = false;
      send.disabled = false;
    }
  }
  root.onchange = (e) => {
    const field = e.target as HTMLInputElement;
    if (field.files?.[0] && !posting && !converting) {
      void choose(optimizePhoto(field.files[0]));
      field.value = "";
    }
  };
  root.onclick = async (e) => {
    const control = (e.target as HTMLElement).closest<HTMLElement>("button,a");
    if (!control) return;
    const d = control.dataset,
      post = control.closest<HTMLElement>(".club-post")!;
    try {
      if ("view" in d) {
        album = d.view === "grid";
        showAlbum();
      } else if (
        "toGrid" in d ||
        (control.classList.contains("club-image") && filter === 1 && album)
      ) {
        album = "toGrid" in d;
        showAlbum();
        post.scrollIntoView({ block: album ? "center" : "start" });
        post
          .querySelector<HTMLButtonElement>(".club-image")
          ?.focus({ preventScroll: true });
      } else if (control.classList.contains("club-image")) {
        const dialog = document.createElement("dialog");
        dialog.className = "club-lightbox";
        const pic = control
          .querySelector("img")!
          .cloneNode(true) as HTMLImageElement;
        pic.loading = "eager";
        dialog.append(pic);
        dialog.insertAdjacentHTML(
          "beforeend",
          '<button class="pixel-btn gold">关闭大图</button>',
        );
        dialog.onclick = () => dialog.close();
        dialog.onclose = () => dialog.remove();
        root.append(dialog);
        dialog.showModal();
      } else if ("cycle" in d) {
        const strip = el(".pier-reel");
        strip.scrollTo({
          left: strip.scrollLeft > 12 ? 0 : strip.scrollWidth,
          behavior: s.settings.reducedMotion ? "auto" : "smooth",
        });
      } else if ("camera" in d) {
        compose();
        el<HTMLInputElement>("input[capture]").click();
      } else if ("compose" in d) {
        compose();
        body.focus();
      } else if ("collapse" in d && !posting) editor.close();
      else if ("topic" in d) {
        compose(Number(d.topic));
        body.focus();
      } else if ("tag" in d && !posting)
        setTag(tag === Number(d.tag) ? -1 : Number(d.tag));
      else if ("tab" in d) {
        filter = Number(d.tab);
        show();
      } else if ("refresh" in d || "retry" in d) await load();
      else if ("more" in d) await load(true);
      else if ("removePhoto" in d && !posting && !converting) clear();
      else if ("local" in d) {
        local.hidden = !local.hidden;
        if (!local.childElementCount)
          local.innerHTML = mine
            .map(
              (r, i) =>
                `<button data-record-index="${i}" type="button">${esc(SPECIES[r.species].name)} · ${r.length} cm · ${new Date(r.at).toLocaleDateString()}</button>`,
            )
            .join("");
      } else if ("recordIndex" in d && !posting && !converting)
        await choose(getPhoto(mine[Number(d.recordIndex)].photoId!));
      else if ("discuss" in d) {
        const box = post.querySelector<HTMLElement>(".club-thread")!;
        box.hidden = !box.hidden;
        control.setAttribute("aria-expanded", String(!box.hidden));
        if (!box.hidden) {
          box.querySelector("form small")!.textContent =
            "以「" + (nick.value.trim() || s.profile.name) + "」公开回复";
          await thread(post);
          if (
            !box.hidden &&
            box.getBoundingClientRect().top > innerHeight - 255
          )
            control.scrollIntoView({ block: "center" });
        }
      } else if ("delete" in d) {
        const current = control.closest<HTMLElement>("[data-entry]")!;
        if (
          !confirm(
            current === post
              ? "删除这条帖子、照片和全部回复？"
              : "删除这条回复？",
          )
        )
          return;
        await request("delete", { id: current.dataset.entry });
        current.remove();
        if (current !== post) await thread(post);
        else {
          items = items.filter((p) => p.id !== current.dataset.entry);
          if (!items.length) await load();
          else show();
        }
        toast("已删除");
      }
    } catch (e) {
      toast((e as Error).message);
    }
  };
  root.onsubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const f = e.target as HTMLFormElement;
    const button = f.querySelector<HTMLButtonElement>("[type=submit]")!,
      text = f.querySelector("textarea")!,
      isPost = f === form,
      post = f.closest<HTMLElement>(".club-post");
    if (button.disabled || posting || converting) return;
    if (!text.value.trim() || (isPost && !nick.value.trim())) {
      msg.textContent = "请填写昵称和正文";
      if (!isPost) toast("请输入回复内容");
      return;
    }
    button.disabled = true;
    posting = true;
    text.readOnly = true;
    nick.readOnly = true;
    try {
      await request(isPost ? "post" : "reply", {
        nickname: nick.value.trim() || s.profile.name,
        body: (isPost ? prefix() : "") + text.value.trim(),
        ...(isPost ? { photo: source } : { id: post!.dataset.entry }),
      });
      text.value = "";
      toast(isPost ? "已公开发布" : "已回复");
      if (isPost) {
        clear();
        setTag(-1);
        editor.close();
        filter = 0;
        await load();
        if (root.isConnected)
          el(".pier-filters").scrollIntoView({ block: "start" });
      } else await thread(post!);
    } catch (e) {
      toast((e as Error).message);
      if (isPost)
        msg.textContent =
          (e as Error).message + "。请先刷新动态确认结果，避免重复发布。";
    } finally {
      posting = false;
      button.disabled = false;
      text.readOnly = false;
      nick.readOnly = false;
    }
  };
  void load();
}
