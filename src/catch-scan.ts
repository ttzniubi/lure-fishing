import { assetUrl } from "./paths";
import { SPECIES, speciesKeys, type SpeciesKey } from "./data";
import { fishSrc } from "./fish-art";
import { optimizePhoto } from "./store";

let model: Promise<any> | undefined;
async function load() {
  if (!(window as any).tf)
    await new Promise<void>((ok, fail) => {
      const script = document.createElement("script");
      script.src = assetUrl("vision/tf.min.js");
      script.onload = () => ok();
      script.onerror = fail;
      document.head.append(script);
    });
  const tf = (window as any).tf;
  await tf.setBackend("cpu");
  const net = await tf.loadLayersModel(assetUrl("vision/model.json"));
  return { tf, net };
}
async function detect(blob: Blob) {
  const image = await createImageBitmap(blob);
  const c = document.createElement("canvas");
  c.width = c.height = 224;
  c.getContext("2d")!.drawImage(image, 0, 0, 224, 224);
  image.close();
  const { tf, net } = await (model ??= load().catch((e) => {
    model = undefined;
    throw e;
  }));
  const values: Float32Array = tf.tidy(() =>
    net
      .predict(
        tf.browser.fromPixels(c).toFloat().div(127.5).sub(1).expandDims(),
      )
      .dataSync(),
  );
  // ImageNet fish classes, zero-based. No mapping to the ten local game species.
  const fish = [
    0, 1, 2, 3, 4, 5, 6, 389, 390, 391, 392, 393, 394, 395, 396, 397,
  ];
  const score = fish.reduce((sum, k) => sum + values[k], 0);
  const top = values.indexOf(Math.max(...values));
  return score >= 0.55 && fish.includes(top)
    ? "fish"
    : score > 0.05
      ? "uncertain"
      : "other";
}
const cues: Record<SpeciesKey, string> = {
  bass: "大口，体侧有深色横带",
  topmouth: "下颌上翘，银白细长",
  mandarin: "背高，体侧有不规则斑块",
  snakehead: "头扁，背鳍长且连续",
  yellowcheek: "身长，鳃盖后缘偏黄",
  palechub: "小型溪鱼，嘴角有明显缺刻",
  perch: "深色竖纹，腹鳍偏红",
  trout: "粉红色侧带，尾鳍有黑点",
  pike: "吻像鸭嘴，长身带浅斑",
  zander: "两枚背鳍，嘴里有犬齿",
};
const valid = new WeakMap<File, Blob>();
export const scanned = (file: File) => valid.get(file);
export function mountScan(input: HTMLInputElement) {
  const form = input.form!,
    submit = form.querySelector<HTMLButtonElement>("[type=submit]")!,
    select = form.querySelector<HTMLSelectElement>("[name=species]")!;
  input.removeAttribute("capture");
  const box = document.createElement("div");
  input.parentElement!.after(box);
  box.className = "scan";
  box.innerHTML =
    '<p role="status">拍清鱼头到鱼尾，让鱼身横向占满画面。照片只在本机分析。</p><button type="button" hidden class="text-link">重新检测</button><div hidden></div>';
  const msg = box.querySelector("p")!,
    retry = box.querySelector("button")!,
    list = box.querySelector("div")!;
  const clear = () => {
    submit.disabled = true;
    select.value = "";
    select.disabled = true;
    list.hidden = true;
    retry.hidden = true;
    box.classList.remove("pass");
  };
  clear();
  function update() {
    submit.disabled = !select.value;
    list
      .querySelectorAll("button")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.value === select.value)),
      );
    if (select.value)
      msg.textContent =
        "你选择了" +
        SPECIES[select.value as SpeciesKey].name +
        " · " +
        cues[select.value as SpeciesKey];
  }
  select.addEventListener("change", update);
  let ticket = 0;
  async function check() {
    const run = ++ticket;
    clear();
    const f = input.files?.[0];
    if (!f) {
      msg.textContent = "选择一张清晰的鱼身侧面照";
      return;
    }
    msg.textContent = "正在本机检查鱼体… 首次使用需加载约 18 MB 模型。";
    const current = () =>
      run === ticket && form.isConnected && input.files?.[0] === f;
    let blob: Blob;
    try {
      blob = await optimizePhoto(f);
    } catch (e) {
      if (current()) msg.textContent = (e as Error).message;
      return;
    }
    if (!current()) return;
    try {
      const result = await detect(blob);
      if (!current()) return;
      if (result !== "fish") {
        msg.textContent =
          (result === "other" ? "没有检测到清晰的鱼体。" : "无法确认鱼体。") +
          "请点击照片换图，或裁掉背景后再试。此图不能保存为鱼获。";
        return;
      }
      valid.set(f, blob);
      select.disabled = false;
      box.classList.add("pass");
      msg.textContent = "检测到鱼体 · 请左右滑动对照外形，亲自确认鱼种。";
      list.innerHTML = speciesKeys
        .map(
          (k) =>
            `<button type="button" value="${k}"><img src="${fishSrc(k)}" alt=""><b>${SPECIES[k].name}</b><small>${cues[k]}</small></button>`,
        )
        .join("");
      list.hidden = false;
      list.querySelectorAll("button").forEach(
        (b) =>
          (b.onclick = () => {
            select.value = b.value;
            update();
          }),
      );
    } catch {
      if (current()) {
        msg.textContent = "检测模型未就绪，请检查网络或重新打开应用后重试。";
        retry.hidden = false;
      }
    }
  }
  input.addEventListener("change", check);
  retry.onclick = check;
}
