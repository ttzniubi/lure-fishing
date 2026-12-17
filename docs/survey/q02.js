const C = window.LURE_SURVEY_CONFIG;
const round = "retest";
const roundName = "V2 复测";
const KEY = `lure-survey-${C.appVersion}-${C.questionnaireVersion}-${round}`;
const $ = (s) => document.querySelector(s);
const escape = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (x) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        x
      ],
  );
const blank = () => ({
  id: crypto.randomUUID(),
  createdAt: new Date().toISOString(),
  version: C.appVersion,
  questionnaire: C.questionnaireVersion,
  round,
  consent: false,
  step: 0,
  answers: {},
  tasks: {},
  attempts: {},
});
let d;
try {
  d = JSON.parse(localStorage.getItem(KEY)) || blank();
} catch {
  d = blank();
}
if (
  !d.id ||
  d.version !== C.appVersion ||
  d.questionnaire !== C.questionnaireVersion ||
  !d.answers ||
  !d.tasks
)
  d = blank();
d.attempts ||= {};
let timer,
  loadingTimer,
  active = null,
  submitting = false;
const taskInfo = [
  {
    title: "记录一尾鱼获",
    goal: "你刚钓到一尾大口黑鲈，体长 38.5 cm、重量 1.20 kg。请使用提供的示例照片，留下一条完整的鱼获记录。",
    limit: 180,
  },
  {
    title: "把鱼带进鱼缸",
    goal: "这尾大口黑鲈已经记录好了。你希望把它养在自己的赛博鱼缸里，请完成这个愿望。",
    limit: 60,
  },
  {
    title: "找回最初的记录",
    goal: "鱼缸里的这尾大口黑鲈已经长大了。请找回它刚被记录时的实拍照片、体长和重量。",
    limit: 90,
  },
  {
    title: "处理保存失败",
    goal: "你刚填写了一条鱼获记录，但保存时失败了。请让这条鱼获成功留下来，并保留之前填写的照片和数据。",
    limit: 90,
  },
];
function save() {
  if (!d.consent) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
    $("#saved-note").textContent = d.receipt
      ? "回答已提交"
      : "草稿已保存在本机";
  } catch {
    $("#saved-note").textContent = "本机无法保存草稿，请勿关闭页面";
  }
}
function fail(text) {
  $("#error").textContent = text;
  $("#error").hidden = false;
  $("#error").scrollIntoView({ block: "center", behavior: "smooth" });
}
function heading(eyebrow, title, desc = "") {
  return `<span class="eyebrow">${eyebrow}</span><h1>${title}</h1>${desc ? `<p class="lead">${desc}</p>` : ""}`;
}
function options(name, items, multi = false, hint = "") {
  const value = d.answers[name];
  return `${hint ? `<p class="hint">${hint}</p>` : ""}<div class="options">${items.map((t, i) => `<label class="option"><input type="${multi ? "checkbox" : "radio"}" name="${name}" value="${i}" ${multi ? ((value || []).includes(String(i)) ? "checked" : "") : value === String(i) ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>`;
}
function q(name, title, items, multi = false, hint = "") {
  return `<fieldset class="question"><legend>${title}</legend>${options(name, items, multi, hint)}</fieldset>`;
}
function text(name, title, placeholder = "", required = false) {
  return `<div class="question"><label for="${name}">${title}</label><textarea id="${name}" name="${name}" maxlength="1500" placeholder="${placeholder}" ${required ? "required" : ""}>${escape(d.answers[name] || "")}</textarea></div>`;
}
function scale(name, title, n = 7, left = "非常不同意", right = "非常同意") {
  return `<fieldset class="question"><legend>${title}</legend><div class="scale">${Array.from({ length: n }, (_, i) => `<label class="option"><input type="radio" name="${name}" value="${i + 1}" ${d.answers[name] === String(i + 1) ? "checked" : ""}><span>${i + 1}</span></label>`).join("")}</div><div class="scale-labels"><span>1 · ${left}</span><span>${n} · ${right}</span></div><label class="skip"><input type="radio" name="${name}" value="na" ${d.answers[name] === "na" ? "checked" : ""}>跳过 / 无法判断</label></fieldset>`;
}
function taskPage(n) {
  const t = taskInfo[n - 1],
    r = d.tasks[n];
  return (
    heading(
      `TASK 0${n} / 04`,
      t.title,
      `每项任务有独立的起点，不依赖上一项是否完成。`,
    ) +
    `<article class="task-card"><h3>请完成这个目标</h3><p class="target">${t.goal}</p><p class="fine">本项上限 ${t.limit} 秒；载入过程不计时。不需要注册或上传自己的照片。完成或无法继续时，点试玩页顶部的「结束本项」。</p><button id="start-task" data-task="${n}" type="button">${r ? "重新体验本项" : "开始本项试玩"}</button>${r ? `<p class="fine">本项已体验，用时 ${r.elapsedSec} 秒${r.timedOut ? "（达到上限）" : ""}。重新体验会记录次数，以最后一次为准。</p>` : ""}</article>` +
    (r
      ? q(
          `outcome${n}`,
          "刚才这项任务，你的实际完成情况是？",
          [
            "独立完成了",
            "在别人提示或帮助后完成",
            "未完成 / 中途停止",
            "无法判断",
          ],
          false,
          "这是你自己的报告；系统记录的目标动作会另外保存。",
        ) +
        (n === 3
          ? `<div class="question"><label for="original-length">请填刚才找到的原始体长与重量；没找到可留空。</label><div class="measure-row"><input id="original-length" name="originalLength" type="text" inputmode="decimal" maxlength="12" placeholder="原始体长 / cm" value="${escape(d.answers.originalLength || "")}"><input name="originalWeight" type="text" inputmode="decimal" maxlength="12" placeholder="原始重量 / kg" value="${escape(d.answers.originalWeight || "")}"></div></div>`
          : "") +
        scale(
          `seq${n}`,
          `${n + 3}．总体而言，完成刚才这项任务有多容易？`,
          7,
          "非常困难",
          "非常容易",
        )
      : `<p class="notice">请先实际体验本项，再填写任务感受。</p>`)
  );
}
function render() {
  $("#error").hidden = true;
  $("#round-badge").textContent = roundName;
  $("#back").hidden =
    d.step === 0 || Boolean(d.receipt) || Boolean(d.submission);
  $("#clear").hidden = Boolean(d.receipt);
  $("#next").hidden = false;
  $("#next").disabled = false;
  $("#next").textContent = d.step === 9 ? "提交匿名问卷" : "继续";
  $("#step-label").textContent = `${Math.min(d.step + 1, 10)} / 10`;
  $("#progress").value = Math.min(d.step + 1, 10);
  let html = "";
  if (d.receipt) {
    html =
      heading(
        "THANK YOU / 已收到",
        "谢谢，回答已保存。",
        "你可以把页面关闭。你的反馈会用于改进鱼获记录和赛博鱼缸。",
      ) +
      `<div class="receipt">提交回执<br>${escape(d.receipt)}</div><p class="fine">阶段：${roundName} · 版本：${C.appVersion} · 问卷：${C.questionnaireVersion}<br>该回执仅确认保存，不会公开你的回答。</p><p><a href="../">继续自由试玩 App →</a></p>`;
    $("#next").hidden = true;
  } else if (d.step === 0) {
    html =
      heading(
        "LURE FISHING / V2 · Q02",
        "路亚 App 复测，<br>先试玩，再评价。",
        "约 15–20 分钟。仅邀请未操作过本项目、未参与过设计或测试的新用户，每人填写一次。",
      ) +
      `<div class="hero"><strong>4 项试玩 · 19 题反馈</strong><small>鱼获记录 → 赛博鱼缸 → 回看照片 → 保存恢复</small></div><p>你将直接操作手机浏览器版 <strong>${C.clientBuild}</strong>。每项任务结束后评价难度，最后填写整体感受。请独立尝试，遇到困难也可以结束本项。请勿在回答中填写个人信息。</p><div class="notice"><h3>自愿、匿名，可以随时停止</h3><p>不收集真实姓名、电话或你的鱼获照片。只提交问卷回答、匿名编号、任务用时与目标动作、是否重复体验、浏览器语言和屏幕尺寸，用于课程研究。回答由项目负责人在 Supabase 后台查看，参与者之间不可查看。</p></div><p class="fine">试验使用示例照片与独立测试存档。任务计时从界面准备好开始，包括思考和切换到后台的时间，不代表手机性能跑分。若微信内无法打开，建议使用手机自带浏览器。</p><label class="option"><input id="consent" type="checkbox" ${d.consent ? "checked" : ""}><span>我已了解上述说明，自愿参与，并同意匿名汇总本次结果。</span></label>`;
  } else if (d.step === 1) {
    html =
      heading("ABOUT YOU", "先了解一点背景", "不需要填写身份信息。") +
      q("q1", "1．你接触路亚钓鱼多久了？", [
        "没有实钓过，但有兴趣了解",
        "不满半年",
        "半年至一年",
        "一年以上",
        "跳过",
      ]) +
      q(
        "q2",
        "2．你以前怎样记录鱼获？",
        [
          "手机拍照，保存在相册",
          "发朋友圈、小红书等社交平台",
          "使用钓鱼类 App",
          "用文字或表格记录",
          "通常不记录",
          "其他",
          "跳过",
        ],
        true,
        "可多选；“通常不记录”和“跳过”不能与其他项同时选择。",
      ) +
      text("q2other", "其他记录方式（选填）") +
      q("q3", "3．你以前是否看过或使用过这个项目？", [
        "完全没有",
        "看过截图或演示，没有操作过",
        "操作过",
        "参与过设计或测试",
        "跳过",
      ]);
  } else if (d.step >= 2 && d.step <= 5) html = taskPage(d.step - 1);
  else if (d.step === 6)
    html =
      heading(
        "OVERALL EXPERIENCE",
        "整体感受",
        "请基于刚才四项试玩，凭第一感受作答。",
      ) +
      scale("ux1", "8．这个应用的功能能满足我记录鱼获、回看收藏的需要。") +
      scale("ux2", "9．这个应用容易使用。");
  else if (d.step === 7)
    html =
      heading(
        "LOOKING CLOSER",
        "哪里还不够清楚？",
        "没遇到的情况可以选“未体验 / 无法判断”。",
      ) +
      q(
        "q10",
        "10．记录鱼获时，哪些地方让你不确定？",
        [
          "不知道从哪里开始",
          "不知道怎样使用照片",
          "鱼种选择不清楚",
          "体长、重量或单位不清楚",
          "不知道怎样保存",
          "保存后不知道是否成功",
          "没有不清楚的地方",
          "其他",
          "未体验 / 无法判断",
        ],
        true,
      ) +
      q("q11", "11．你主要根据什么判断鱼已进入鱼缸？", [
        "在鱼缸里看到了这尾鱼",
        "看到了成功提示",
        "记录状态或鱼的数量变了",
        "只是猜测成功",
        "没有确认 / 没完成",
        "其他",
        "未体验 / 无法判断",
      ]) +
      q("q12", "12．刚才寻找原始鱼获记录时，最接近哪种情况？", [
        "很快找到了照片和原始数据",
        "来回切换页面后才找到",
        "只找到照片，没有找到原始数据",
        "只看到像素鱼或成长后的数据",
        "没有找到",
        "未体验 / 无法判断",
      ]) +
      q("q13", "13．你如何理解实拍记录和像素鱼的关系？", [
        "知道两者关联，也知道如何回看",
        "知道有关联，但不知道如何回看",
        "以为像素鱼替代了原照片",
        "以为养大后会改动原始鱼获尺寸",
        "其他",
        "无法判断",
      ]) +
      q("q14", "14．保存失败后，之前填写的内容是什么状态？", [
        "照片和数据都保留了",
        "部分保留了",
        "都没有保留",
        "没注意 / 无法判断",
        "未体验",
      ]) +
      q(
        "q15",
        "15．保存失败时，哪些地方不清楚？",
        [
          "不知道失败原因",
          "不知道之前的内容是否保留",
          "不知道下一步怎么做",
          "担心重试后重复保存",
          "没有不清楚的地方",
          "其他",
          "未体验 / 无法判断",
        ],
        true,
      ) +
      text("q10to15other", "上述“其他”情况补充（选填）", "请注明对应题号。");
  else if (d.step === 8)
    html =
      heading(
        "CLARITY & FEEDBACK",
        "阅读和操作是否顺畅？",
        "以下六项：1 非常不同意，5 非常同意。",
      ) +
      [
        "鱼种名称、体长、重量和单位容易看清。",
        "主操作与次要操作容易区分。",
        "点击后，我能知道操作是否生效。",
        "我知道怎样回到之前的页面。",
        "不同大小的鱼能看出区别。",
        "像素画风没有妨碍我阅读文字和寻找功能。",
      ]
        .map((s, i) => scale(`visual${i + 1}`, `16.${i + 1}．${s}`, 5))
        .join("") +
      q(
        "q17",
        "17．刚才操作时，你遇到了哪些情况？",
        [
          "点击后没有反应",
          "打开了和预期不同的页面",
          "文字被遮挡、错位或重叠",
          "明显卡顿或等待很久",
          "需要反复点击才能成功",
          "没有遇到以上问题",
          "其他",
          "无法判断",
        ],
        true,
      ) +
      text(
        "q17detail",
        "在哪项任务、哪个页面？你点了什么，后来发生了什么？（选填）",
        "哪一项任务 / 哪个位置？你点了什么，实际发生了什么？",
      );
  else if (d.step === 9)
    html =
      heading(
        "ONE LAST THING",
        "最想改进什么？",
        "具体的经历比“还行”“不好用”更有帮助；不想写也可以留空。",
      ) +
      q("q18", "18．如果只能改一项，你最希望先改什么？", [
        "记录鱼获的过程",
        "把鱼放进鱼缸",
        "回看原照片和原始数据",
        "保存失败后的恢复",
        "文字、按钮和页面清晰度",
        "响应速度与稳定性",
        "其他",
        "暂时没有",
      ]) +
      text(
        "q18reason",
        "为什么希望先改这一项？（选填）",
        "请说说它怎样影响了你。",
      ) +
      text(
        "q19",
        "19．还有哪次操作和你预期不一样？（选填）",
        "我当时想……；我做了……；我以为会……；实际却……",
      ) +
      `<div class="notice"><strong>提交前确认</strong><p>将提交四项任务的用时、完成自述、目标动作记录和以上回答，不含照片。未提交前仅为本机草稿。</p><p class="fine">当前为 ${roundName} · ${C.appVersion}。提交后显示保存回执才代表后台已收到。</p></div>`;
  $("#content").innerHTML = html;
  if (!C.enabled && !d.receipt)
    $("#content").insertAdjacentHTML(
      "afterbegin",
      '<div class="notice warn"><strong>问卷预览 · 暂未开放收集</strong><p>后台尚未接通。可以预览内容，请先不要用于正式真人测试。</p></div>',
    );
  if (d.submission)
    $("#content")
      .querySelectorAll("input,textarea")
      .forEach((e) => (e.disabled = true));
  $("#start-task")?.addEventListener("click", () =>
    startTask(Number($("#start-task").dataset.task)),
  );
  $("#consent")?.addEventListener("change", (e) => {
    d.consent = e.target.checked;
    if (d.consent) save();
    else localStorage.removeItem(KEY);
  });
  save();
}
function collect() {
  const groups = new Set(
    [...$("#content").querySelectorAll("input[name],textarea[name]")].map(
      (e) => e.name,
    ),
  );
  for (const name of groups) {
    const els = [...$("#content").querySelectorAll(`[name="${name}"]`)];
    if (els[0].type === "radio") {
      const checked = els.find((e) => e.checked);
      if (checked) d.answers[name] = checked.value;
    } else if (els[0].type === "checkbox")
      d.answers[name] = els.filter((e) => e.checked).map((e) => e.value);
    else d.answers[name] = els[0].value.trim();
  }
  save();
}
function validate() {
  const need = (names) =>
    names.every((n) =>
      Array.isArray(d.answers[n])
        ? d.answers[n].length > 0
        : d.answers[n] !== undefined && d.answers[n] !== "",
    );
  if (d.step === 0 && !d.consent)
    return "请先阅读并勾选自愿参与说明；不同意可以直接关闭页面。";
  if (d.step === 1 && !need(["q1", "q2", "q3"]))
    return "请完成三道背景题；不想回答的题可以选择“跳过”。";
  if (d.step === 1 && !["0", "1"].includes(d.answers.q3))
    return "谢谢你的时间。这轮仅收集从未操作过本项目的新用户反馈。已操作、参与过设计或测试，或不便确认时，请退出并清除草稿。";
  if (d.step >= 2 && d.step <= 5) {
    const n = d.step - 1;
    if (!d.tasks[n]) return "请先点击“开始本项试玩”，实际体验这项任务。";
    if (!need([`outcome${n}`, `seq${n}`]))
      return "请选择本项的完成情况与难度；难度可以选择“无法判断”。";
  }
  if (d.step === 6 && !need(["ux1", "ux2"]))
    return "请对两条整体感受作答，或选择“无法判断”。";
  if (d.step === 7 && !need(["q10", "q11", "q12", "q13", "q14", "q15"]))
    return "请完成第 10–15 题；未体验的项目可以选择“无法判断”。";
  if (
    d.step === 8 &&
    !need([
      "visual1",
      "visual2",
      "visual3",
      "visual4",
      "visual5",
      "visual6",
      "q17",
    ])
  )
    return "请完成六项阅读评价和第 17 题，或选择“无法判断”。";
  if (d.step === 9 && !need(["q18"]))
    return "请选择最希望优先改进的项目，或选择“暂时没有”。";
}
$("#content").addEventListener("change", (e) => {
  const x = e.target;
  const exclusive = {
    q2: ["4", "6"],
    q10: ["6", "8"],
    q15: ["4", "6"],
    q17: ["5", "7"],
  }[x.name];
  if (x.type === "checkbox" && x.checked && exclusive) {
    $("#content")
      .querySelectorAll(`[name="${x.name}"]`)
      .forEach((i) => {
        if (
          i !== x &&
          (exclusive.includes(x.value) || exclusive.includes(i.value))
        )
          i.checked = false;
      });
  }
  collect();
});
$("#content").addEventListener("input", collect);
$("#back").addEventListener("click", () => {
  collect();
  d.step = Math.max(0, d.step - 1);
  render();
  scrollTo(0, 0);
});
$("#next").addEventListener("click", async () => {
  collect();
  const error = validate();
  if (error) return fail(error);
  if (d.step === 9) return submit();
  d.step++;
  render();
  scrollTo(0, 0);
  $("#content h1")?.setAttribute("tabindex", "-1");
  $("#content h1")?.focus({ preventScroll: true });
});
$("#clear").addEventListener("click", () => {
  if (
    !confirm(
      d.submission
        ? `这份答卷可能已经保存。清除草稿不会删除后台回答，需要撤回时请向项目负责人提供编号 ${d.id}。仍要清除本机草稿吗？`
        : "退出并删除这台设备上的问卷草稿？尚未提交的内容不会进入后台。",
    )
  )
    return;
  localStorage.removeItem(KEY);
  d = blank();
  render();
  scrollTo(0, 0);
});
function startTask(n) {
  collect();
  if (
    d.tasks[n] &&
    !confirm("重新体验会增加体验次数，并用本次用时替换上次用时。继续吗？")
  )
    return;
  d.attempts[n] = (d.attempts[n] || 0) + 1;
  save();
  active = {
    task: n,
    bridge: crypto.randomUUID(),
    start: null,
    goal: false,
    hiddenSec: 0,
    hiddenStart: null,
    timedOut: false,
    loadStage: "正在下载试玩界面",
    loadFailed: false,
  };
  $("#questionnaire").hidden = true;
  $(".site-head").hidden = true;
  $("#player").hidden = false;
  $("#task-title").textContent = `T0${n} · ${taskInfo[n - 1].title}`;
  $("#task-goal").textContent = taskInfo[n - 1].goal;
  $("#goal-details").open = true;
  $("#finish").disabled = true;
  $("#clock").textContent = "正在载入";
  $("#loading-status").textContent = "正在准备本项任务…";
  $("#loading").hidden = false;
  const url = new URL("../", location.href);
  url.search = new URLSearchParams({
    study: "1",
    survey: "1",
    task: String(n),
    bridge: active.bridge,
  });
  url.hash = "/study";
  $("#app-frame").src = url.href;
  clearTimeout(loadingTimer);
  loadingTimer = setTimeout(() => {
    if (active && active.start === null && !active.loadFailed)
      $("#loading-status").textContent =
        `${active.loadStage}，等待时间较长。可以重试或返回问卷，再从系统浏览器打开。`;
  }, 30000);
}
window.addEventListener("message", (e) => {
  if (
    !active ||
    e.origin !== location.origin ||
    e.source !== $("#app-frame").contentWindow
  )
    return;
  const m = e.data;
  if (
    m?.type !== "lure-study" ||
    m.bridge !== active.bridge ||
    m.task !== active.task
  )
    return;
  if (m.event === "ready" && active.start === null) {
    clearTimeout(loadingTimer);
    if (m.build !== C.clientBuild) {
      active.loadFailed = true;
      $("#loading-status").textContent = "试玩版本未更新，请刷新问卷或用系统浏览器重试。";
      return;
    }
    active.start = performance.now();
    active.clientBuild = m.build;
    active.startedAt = new Date().toISOString();
    $("#loading").hidden = true;
    $("#finish").disabled = false;
    $("#goal-details").open = false;
    tick();
    timer = setInterval(tick, 250);
  } else if (m.event === "goal" && active.start !== null) {
    active.goal = true;
    active.goalElapsedSec = Math.round(
      (performance.now() - active.start) / 1000,
    );
  } else if (
    m.event === "progress" &&
    active.start === null &&
    !active.loadFailed
  ) {
    active.loadStage =
      typeof m.detail === "string" ? m.detail.slice(0, 200) : "正在准备任务";
    $("#loading-status").textContent = active.loadStage + "…";
  } else if (m.event === "error" && active.start === null) {
    clearTimeout(loadingTimer);
    active.loadFailed = true;
    $("#loading-status").textContent =
      typeof m.detail === "string" && m.detail
        ? m.detail.slice(0, 200)
        : "任务未能载入，请重试或改用系统浏览器打开。";
  }
});
function tick() {
  if (!active?.start) return;
  const elapsed = Math.floor((performance.now() - active.start) / 1000),
    limit = taskInfo[active.task - 1].limit;
  $("#clock").textContent = `${elapsed} 秒 / 上限 ${limit} 秒`;
  if (elapsed >= limit) {
    active.timedOut = true;
    finishTask();
  }
}
function finishTask() {
  if (!active || active.start === null) return;
  clearInterval(timer);
  clearTimeout(loadingTimer);
  if (active.hiddenStart !== null)
    active.hiddenSec += (performance.now() - active.hiddenStart) / 1000;
  const n = active.task;
  const elapsedSec = Math.min(
    taskInfo[n - 1].limit,
    Math.round((performance.now() - active.start) / 1000),
  );
  d.tasks[n] = {
    elapsedSec,
    startedAt: active.startedAt,
    endedAt: new Date().toISOString(),
    goalDetected: active.goal,
    goalElapsedSec: active.goalElapsedSec ?? null,
    timedOut: active.timedOut,
    hiddenSec: Math.min(elapsedSec, Math.round(active.hiddenSec)),
    attempts: d.attempts[n],
    clientBuild: active.clientBuild,
  };
  if (n === 3) {
    delete d.answers.originalLength;
    delete d.answers.originalWeight;
  }
  delete d.answers[`seq${n}`];
  delete d.answers[`outcome${n}`];
  active = null;
  $("#app-frame").src = "about:blank";
  $("#player").hidden = true;
  $("#questionnaire").hidden = false;
  $(".site-head").hidden = false;
  render();
  scrollTo(0, 0);
  if (d.tasks[n].timedOut)
    fail(
      "本项已达到时间上限，已结束计时。没有完成也没关系，请如实选择完成情况。",
    );
  else
    document
      .querySelector(`[name="outcome${n}"]`)
      ?.focus({ preventScroll: true });
}
$("#finish").addEventListener("click", finishTask);
$("#reload").addEventListener("click", () => {
  if (!active) return;
  if (!confirm("重新载入将重置本项起点和计时，并记录一次重复体验。继续吗？"))
    return;
  const n = active.task;
  clearInterval(timer);
  clearTimeout(loadingTimer);
  active = null;
  startTask(n);
});
$("#retry-loading").addEventListener("click", () => $("#reload").click());
function leaveTask() {
  if (!active) return;
  if (
    active.start !== null &&
    !confirm("返回后本次操作不会记为完成，可以重新开始这项任务。继续吗？")
  )
    return;
  clearInterval(timer);
  clearTimeout(loadingTimer);
  active = null;
  $("#app-frame").src = "about:blank";
  $("#player").hidden = true;
  $("#questionnaire").hidden = false;
  $(".site-head").hidden = false;
  render();
  scrollTo(0, 0);
}
$("#leave-loading").addEventListener("click", leaveTask);
$("#leave-task").addEventListener("click", leaveTask);
document.addEventListener("visibilitychange", () => {
  if (!active || active.start === null) return;
  if (document.hidden) active.hiddenStart = performance.now();
  else if (active.hiddenStart !== null) {
    active.hiddenSec += (performance.now() - active.hiddenStart) / 1000;
    active.hiddenStart = null;
    tick();
  }
});
window.addEventListener("beforeunload", (e) => {
  if (active || submitting) {
    e.preventDefault();
    e.returnValue = "";
  }
});
async function submit() {
  if (submitting) return;
  if (!C.enabled)
    return fail(
      "收集后台尚未开放。你的回答已保存为本机草稿，尚未提交，请等项目负责人开放后再点提交。",
    );
  const tasks = Object.keys(d.tasks).map((key) => ({
    task: Number(key),
    ...d.tasks[key],
  }));
  if (tasks.length !== 4 || !d.consent)
    return fail("缺少试玩任务记录或参与同意，请返回检查。");
  submitting = true;
  $("#next").disabled = true;
  $("#next").textContent = "正在保存…";
  $("#error").hidden = true;
  try {
    if (!d.submission) {
      d.submission = JSON.parse(
        JSON.stringify({
          id: d.id,
          version: d.version,
          questionnaire: d.questionnaire,
          round: d.round,
          consent: true,
          createdAt: d.createdAt,
          answers: d.answers,
          tasks,
          context: {
            clientBuild: C.clientBuild,
            language: navigator.language,
            viewport: [innerWidth, innerHeight],
            mode: "self-guided",
          },
        }),
      );
      save();
    }
    $("#back").hidden = true;
    $("#content")
      .querySelectorAll("input,textarea")
      .forEach((e) => (e.disabled = true));
    const { submitSurvey } = await import("./q02-submit.js");
    const result = await submitSurvey(d.submission);
    if (!result?.ok || result.receipt !== d.id)
      throw Error(result?.message || "后台没有返回有效回执");
    d.receipt = result.receipt;
    save();
    render();
    scrollTo(0, 0);
  } catch (e) {
    fail(
      `本次尚未确认保存成功：${e.message || "网络异常"}。草稿已保留，请联网后重试；重复提交不会增加一份回答。`,
    );
    $("#next").disabled = false;
    $("#next").textContent = "重试提交";
  } finally {
    submitting = false;
  }
}
render();
