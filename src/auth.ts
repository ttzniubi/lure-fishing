import { assetUrl } from "./paths";
const base = "https://rzyxflruqoqoacgekere.supabase.co/auth/v1";
const key = "sb_publishable_7ZyFvkPkBw6ILvN4Xverow_oGoPUIKI";
export const realtimeURL =
  base.replace("https:", "wss:").replace("/auth/v1", "/realtime/v1/websocket") +
  "?apikey=" +
  key +
  "&vsn=1.0.0";
type Session = {
  access_token: string;
  expires_at: number;
  user: { email: string };
};
let session: Session | null = null;
try {
  const s = JSON.parse(sessionStorage.getItem("lure-account") || "null");
  if (s?.expires_at > Date.now()) session = s;
} catch {}
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function accountEntry() {
  return `<button class="pixel-btn mint" type="button" id="account-open">${session ? "账户与登录" : "邮箱登录 / 注册"}</button><p class="fineprint">${session ? esc(session.user.email) : "游客进度保存在本机，可随时导出备份。"}</p>`;
}
export function openAccount() {
  const el = document.createElement("section");
  if (document.getElementById("account-screen")) return;
  el.id = "account-screen";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", "邮箱账户");
  const request = new AbortController();
  const previous = document.activeElement as HTMLElement;
  el.innerHTML = `<div class="account-art" style="background-image:linear-gradient(180deg,#09162732,#08172030 36%,#09191f 100%),url('${assetUrl("assets/shore-reed-g02.webp")}')"><div><img src="${assetUrl("icon-192.png")}" alt=""><span>LURE FISHING</span></div><h1>把今天的鱼获，<br>养在口袋里。</h1></div><div class="account-panel"><button class="account-close" type="button" aria-label="关闭登录">×</button><h2>${session ? "路亚账号" : "欢迎回来"}</h2>${session ? `<p>${esc(session.user.email)}</p><button id="account-out" class="pixel-btn">退出登录</button>` : `<nav aria-label="账户操作"><button id="account-login" aria-pressed="true">登录</button><button id="account-register" aria-pressed="false">注册</button></nav><form id="email-form" novalidate><label>邮箱地址<input name="email" type="email" placeholder="you@example.com" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="254"></label><label>密码<span class="password-line"><input name="password" type="password" placeholder="请输入密码" maxlength="128" autocomplete="current-password" required><button id="show-password" type="button" aria-label="显示密码">显示</button></span></label><label hidden>确认密码<input name="confirm" type="password" placeholder="再输入一次密码" maxlength="128" autocomplete="new-password" disabled></label><p class="account-error" role="status" aria-live="polite"></p><button class="pixel-btn mint" type="submit">登录并进入</button></form>`}<button class="account-text" id="account-guest" type="button">${session ? "回到水域" : "先以游客身份体验　→"}</button><small>课程版使用邮箱作为账号名，无需收取验证码。鱼获和进度仅保存在本机，切换账号共用本机存档。</small></div>`;
  document.body.append(el);
  const get = <T extends HTMLElement = HTMLButtonElement>(q: string) =>
    el.querySelector<T>(q)!;
  const app = document.querySelector<HTMLElement>("#app")!;
  app.inert = true;
  const close = () => {
    request.abort();
    app.inert = false;
    el.remove();
    window.dispatchEvent(new Event("lure-account-change"));
    previous?.focus();
  };
  get(".account-close").onclick = close;
  get("#account-guest").onclick = () => {
    if (!session) sessionStorage.setItem("lure-guest", "1");
    close();
  };
  el.onkeydown = (e) => {
    if (e.key === "Escape") close();
    if (e.key === "Tab") {
      const a = [
        ...el.querySelectorAll<HTMLElement>("button:enabled,input:enabled"),
      ];
      if (!e.shiftKey && document.activeElement === a.at(-1)) {
        e.preventDefault();
        a[0]?.focus();
      } else if (e.shiftKey && document.activeElement === a[0]) {
        e.preventDefault();
        a.at(-1)?.focus();
      }
    }
  };
  if (session) {
    get("#account-out").onclick = () => {
      const token = session?.access_token;
      session = null;
      sessionStorage.removeItem("lure-account");
      sessionStorage.removeItem("lure-guest");
      void fetch(base + "/logout", {
        method: "POST",
        headers: { apikey: key, Authorization: "Bearer " + token },
      }).catch(() => {});
      close();
      openAccount();
    };
    return;
  }
  const form = get<HTMLFormElement>("form"),
    email = get<HTMLInputElement>("[name=email]"),
    pw = get<HTMLInputElement>("[name=password]"),
    again = get<HTMLInputElement>("[name=confirm]"),
    msg = get<HTMLElement>(".account-error"),
    submit = get("[type=submit]"),
    toggle = get("#show-password");
  let register = false,
    busy = false;
  function show(v: boolean) {
    pw.type = again.type = v ? "text" : "password";
    toggle.textContent = v ? "隐藏" : "显示";
    toggle.setAttribute("aria-label", toggle.textContent + "密码");
  }
  function switchMode(sign: boolean) {
    if (busy || sign === register) return;
    register = sign;
    msg.textContent = "";
    again.disabled = !sign;
    again.parentElement!.hidden = !sign;
    pw.value = again.value = "";
    show(false);
    pw.autocomplete = sign ? "new-password" : "current-password";
    pw.placeholder = sign ? "8 至 128 位，请使用独立密码" : "请输入密码";
    get("h2").textContent = sign ? "创建路亚账号" : "欢迎回来";
    get("#account-login").setAttribute("aria-pressed", String(!sign));
    get("#account-register").setAttribute("aria-pressed", String(sign));
    submit.textContent = sign ? "注册并进入" : "登录并进入";
  }
  get("#account-login").onclick = () => switchMode(false);
  get("#account-register").onclick = () => switchMode(true);
  toggle.onclick = () => show(pw.type === "password");
  form.oninput = () => {
    if (!busy) msg.textContent = "";
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    function warn(s: string, field: HTMLInputElement) {
      msg.textContent = s;
      field.focus();
    }
    const address = email.value.trim();
    if (!/^\S+@[^@\s]+\.\S+$/.test(address) || !email.validity.valid)
      return warn("请填写完整的邮箱地址。", email);
    if (pw.value.length < 8) return warn("密码至少需要 8 位。", pw);
    if (register && pw.value !== again.value)
      return warn("两次输入不一致，请核对密码。", again);
    busy = true;
    show(false);
    const label = submit.textContent;
    const controls = el.querySelectorAll<HTMLButtonElement | HTMLInputElement>(
      "nav button,form button,form input",
    );
    controls.forEach((x) => (x.disabled = true));
    submit.textContent = register ? "正在创建…" : "正在登录…";
    msg.textContent = "";
    const timer = setTimeout(() => controller.abort(), 18000),
      controller = new AbortController();
    request.signal.addEventListener("abort", () => controller.abort(), {
      once: true,
    });
    try {
      const r = await fetch(
        register
          ? base.replace("/auth/v1", "/functions/v1/lure-course-register")
          : base + "/token?grant_type=password",
        {
          method: "POST",
          headers: { apikey: key, "Content-Type": "application/json" },
          body: JSON.stringify({ email: address, password: pw.value }),
          signal: controller.signal,
        },
      );
      const result = await r.json();
      if (!el.isConnected) return;
      if (!r.ok || !result.access_token) {
        msg.textContent =
          r.status === 429
            ? "尝试次数较多，请稍后再试。"
            : r.status >= 500
              ? "服务暂不可用，请稍后重试。"
              : result.error === "retry_login"
                ? "账号已创建，请切换到登录。"
                : register
                  ? "注册未完成。若已有账号，请切换到登录。"
                  : "邮箱或密码有误，请核对后重试。";
        return;
      }
      session = {
        access_token: result.access_token,
        expires_at: Date.now() + result.expires_in * 1000,
        user: { email: result.user.email },
      };
      sessionStorage.setItem("lure-account", JSON.stringify(session));
      sessionStorage.removeItem("lure-guest");
      form.reset();
      close();
    } catch {
      msg.textContent = "无法连接，请检查网络或先以游客身份体验。";
    } finally {
      clearTimeout(timer);
      busy = false;
      controls.forEach((x) => (x.disabled = false));
      again.disabled = !register;
      submit.textContent = label;
    }
  };
}

document.addEventListener("click", (e) => {
  if ((e.target as Element).closest("#account-open")) openAccount();
});
export function startAccount() {
  if (
    !new URLSearchParams(location.search).has("study") &&
    !session &&
    !sessionStorage.getItem("lure-guest")
  )
    openAccount();
}
