import { SPECIES } from "./data";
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
export function mountClub(
  root: HTMLElement,
  s: State,
  esc: (x: unknown) => string,
  toast: (msg: string) => void,
) {
  const mine = s.records.filter((r) => r.photoId);
  root.innerHTML = `<div class="club-hero" style="background-image:linear-gradient(90deg,#0e1c35ed,#14263f66),url('${landscapeSrc("stream")}')">
 <div><span class="eyebrow">LURE CLUB / 钓友圈</span><h2>今天，哪一口最难忘？</h2><p>晒真实鱼获，聊用饵、钓组和水情。</p></div></div>
 <div class="club-columns"><section><form class="club-editor">
 <div class="club-name"><label>发布昵称<input name="nickname" maxlength="16" required value="${esc(s.profile.name)}"></label><a href="#/journal" class="text-link">鱼获手记 ↗</a></div>
 <label class="club-copy">分享新鲜事<textarea name="body" placeholder="这条鱼用什么饵钓到的？想和钓友讨论什么？" required maxlength="500" rows="4"></textarea></label>
 <div class="club-preview" hidden><img alt="待发布的鱼获"><button type="button" data-remove-photo>移除照片</button></div>
 <div class="club-media"><label>拍照<input type="file" capture="environment" accept="image/*" aria-label="拍摄鱼获"></label><label>从相册选<input type="file" accept="image/*" aria-label="选择鱼获照片"></label>
 ${mine.length ? `<button type="button" data-local>选手记照片</button>` : ""}</div><div class="club-local" hidden></div>
 <small>发布后所有访客都能看到昵称、文字和所选照片。请避开人脸和具体钓点。仅此浏览器可删除自己发布的内容，清除网站数据会丢失删除权限。</small>
 <p role="status" class="club-error"></p><button type="submit" class="pixel-btn gold wide">公开发布</button></form></section>
 <section><div class="club-line"><h2>钓友动态</h2><button class="text-link" data-refresh>刷新动态</button></div>
 <div class="club-feed"></div><p class="club-state" role="status"></p><button class="pixel-btn indigo wide" data-more hidden>加载更多</button></section></div>`;
  const el = <T extends HTMLElement = HTMLElement>(q: string) =>
    root.querySelector<T>(q)!;
  const form = el<HTMLFormElement>(".club-editor"),
    send = el<HTMLButtonElement>(".club-editor [type=submit]"),
    feed = el(".club-feed"),
    msg = el(".club-error"),
    state = el(".club-state"),
    more = el<HTMLButtonElement>("[data-more]"),
    nick = el<HTMLInputElement>("[name=nickname]"),
    preview = el(".club-preview"),
    local = el(".club-local");
  let source: string | null = null,
    before: string | undefined,
    fetchSeq = 0,
    converting = false,
    posting = false;
  const content = (p: Entry, reply = false) => {
    const date = new Date(p.created_at).toLocaleString("zh-CN", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    const pic = p.photo?.startsWith("data:image/jpeg;base64,")
      ? `<a class="club-image" href="#" aria-label="放大鱼获"><img loading="lazy" src="${esc(p.photo)}" alt="钓友分享的实拍鱼获"></a>`
      : "";
    return `<article data-entry="${esc(p.id)}" class="${reply ? "club-comment" : "club-post"}">
     <div class="club-line"><strong>${esc(p.nickname)}${p.mine ? " · 我" : ""}</strong><time>${date}</time></div>
     <p>${esc(p.body)}</p>${pic}
     <div class="club-line">${reply ? "" : `<button class="text-link" data-discuss aria-expanded="false">讨论 · ${p.count ?? 0}</button>`}${p.mine ? '<button class="club-delete" data-delete>删除</button>' : ""}</div>
     ${reply ? "" : `<div class="club-thread" hidden><div class="club-comments"></div><form><label>公开回复<textarea required maxlength="500" rows="2" name="comment" placeholder="一起聊聊吧"></textarea></label><button type="submit" class="pixel-btn mint">发表回复</button></form></div>`}</article>`;
  };
  async function load(append = false) {
    const n = ++fetchSeq;
    more.hidden = true;
    state.textContent = "正在加载钓友动态…";
    try {
      const page = await request("list", append ? { before } : {});
      if (!root.isConnected || n !== fetchSeq) return;
      if (!append) feed.replaceChildren();
      feed.insertAdjacentHTML(
        "beforeend",
        page.items.map((p) => content(p)).join(""),
      );
      before = page.items.at(-1)?.created_at;
      state.textContent = feed.childElementCount
        ? ""
        : "这里还没有帖子，来分享今天的第一尾鱼吧。";
      more.hidden = !page.more;
    } catch (e) {
      if (n === fetchSeq) state.textContent = (e as Error).message;
    }
  }
  async function thread(post: HTMLElement) {
    const replies = await request("thread", { id: post.dataset.entry });
    post.querySelector(".club-comments")!.innerHTML = replies.items
      .map((p) => content(p, true))
      .join("");
    post.querySelector("[data-discuss]")!.textContent =
      "讨论 · " + replies.items.length;
  }
  function clear() {
    preview.hidden = true;
    source = null;
    el<HTMLImageElement>(".club-preview img").removeAttribute("src");
    msg.textContent = "";
  }
  async function choose(raw: Promise<Blob | undefined>) {
    if (converting || posting) return;
    converting = true;
    send.disabled = true;
    msg.textContent = "正在本机处理照片…";
    try {
      const blob = await raw;
      if (!blob) throw Error("这张手记照片已无法读取");
      source = await photoForPost(blob);
      el<HTMLImageElement>(".club-preview img").src = source;
      preview.hidden = false;
      local.hidden = true;
      msg.textContent = "仅本机预览，尚未上传。";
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
      if (control.classList.contains("club-image")) {
        e.preventDefault();
        const dialog = document.createElement("dialog");
        dialog.className = "club-lightbox";
        const pic = control.querySelector("img")!.cloneNode(true);
        dialog.append(pic);
        dialog.insertAdjacentHTML(
          "beforeend",
          '<button class="pixel-btn gold">关闭大图</button>',
        );
        dialog.onclick = () => dialog.close();
        dialog.onclose = () => dialog.remove();
        root.append(dialog);
        dialog.showModal();
      } else if ("refresh" in d) await load();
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
        if (!box.hidden) await thread(post);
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
        else if (!feed.childElementCount) await load();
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
    const button = f.querySelector<HTMLButtonElement>("[type=submit]")!;
    const body = f.querySelector("textarea")!,
      isPost = f === form,
      post = f.closest<HTMLElement>(".club-post");
    if (button.disabled || posting || converting) return;
    if (!body.value.trim() || !nick.value.trim()) {
      toast("请填写昵称和正文");
      return;
    }
    button.disabled = true;
    posting = true;
    body.readOnly = true;
    try {
      await request(isPost ? "post" : "reply", {
        nickname: nick.value.trim(),
        body: body.value.trim(),
        ...(isPost ? { photo: source } : { id: post!.dataset.entry }),
      });
      body.value = "";
      toast(isPost ? "已公开发布" : "已回复");
      if (isPost) {
        clear();
        await load();
        if (root.isConnected) feed.scrollIntoView({ block: "nearest" });
      } else await thread(post!);
    } catch (e) {
      toast((e as Error).message);
      if (isPost)
        msg.textContent =
          (e as Error).message + "。请先刷新动态确认结果，避免重复发布。";
    } finally {
      posting = false;
      body.readOnly = false;
      button.disabled = false;
    }
  };
  void load();
}
