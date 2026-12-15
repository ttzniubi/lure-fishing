// Keep this entry small: it can report a failed app chunk before the app runs.
const params = new URLSearchParams(location.search);
const task = Number(params.get("task"));
const bridge = params.get("bridge");
const embedded =
  params.has("study") &&
  params.has("survey") &&
  window.parent !== window &&
  /^[a-zA-Z0-9-]{8,80}$/.test(bridge || "") &&
  [1, 2, 3, 4].includes(task);
function send(event: string, detail: string) {
  if (embedded)
    window.parent.postMessage(
      { type: "lure-study", bridge, task, event, detail },
      location.origin,
    );
}
function errorMessage(error: unknown) {
  const message =
    error instanceof Error ? error.message : String(error || "未知错误");
  if (/fetch|import|load|network|module|css/i.test(message))
    return "试玩资源未能下载完成，请重试；在聊天软件内打开时，也可从菜单选择在系统浏览器打开。";
  return message.slice(0, 200);
}
function showFailure(error: unknown) {
  const detail = errorMessage(error);
  send("error", detail);
  const app = document.querySelector<HTMLElement>("#app");
  if (app && !app.querySelector(".app-shell")) {
    app.replaceChildren();
    const panel = document.createElement("main"),
      title = document.createElement("h1"),
      text = document.createElement("p"),
      retry = document.createElement("button");
    panel.className = "boot-panel";
    title.textContent = "试玩暂未载入";
    text.textContent = detail;
    retry.textContent = "重新载入";
    retry.onclick = () => location.reload();
    panel.append(title, text, retry);
    app.append(panel);
  }
}
window.addEventListener("error", (e) => {
  if (e.error) showFailure(e.error);
});
window.addEventListener("unhandledrejection", (e) => showFailure(e.reason));
send("progress", "正在下载试玩界面");
void import("./main").catch(showFailure);
