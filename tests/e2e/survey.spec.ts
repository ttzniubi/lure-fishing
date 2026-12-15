import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

test("手机问卷嵌入四项真实任务，重试提交保留快照且只认后台回执", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const payloads: any[] = [];
  let attempt = 0;
  const live = process.env.SURVEY_LIVE_QA === "1";
  if (!live)
    await page.route("**/survey/config.js*", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: `window.LURE_SURVEY_CONFIG={provider:'supabase',enabled:true,url:'https://qa-project.supabase.co',publishableKey:'sb_publishable_QA_ONLY',appVersion:'WEB24.1',questionnaireVersion:'Q01'};`,
      }),
    );
  await page.route("**/rest/v1/rpc/submit_lure_survey", async (r) => {
    if (r.request().method() === "OPTIONS") return r.continue();
    payloads.push(r.request().postDataJSON().p);
    attempt++;
    if (live && attempt === 1) return r.abort("internetdisconnected");
    if (live) return r.continue();
    await r.fulfill({
      status: attempt === 1 ? 503 : 200,
      contentType: "application/json",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify(
        attempt === 1
          ? { message: "QA: temporary failure" }
          : { ok: true, receipt: payloads[0].id },
      ),
    });
  });
  await page.goto(process.env.SURVEY_LIVE_URL || "/survey/?round=pilot", {
    waitUntil: "domcontentloaded",
  });
  await expect(page.locator("#round-badge")).toHaveText("1 人预试");
  await expect(page.locator("h1")).toContainText("先玩一会儿");
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).some((k) => k.startsWith("lure-survey-")),
    ),
  ).toBe(false);
  await page.locator("#next").click();
  await expect(page.locator("#error")).toContainText("自愿参与");
  await page.locator("#consent").check();
  await page.locator("#next").click();
  await page.locator('[name=q1][value="0"]').check();
  await page.locator('[name=q2][value="0"]').check();
  await page.locator('[name=q2][value="4"]').check();
  await expect(page.locator('[name=q2][value="0"]')).not.toBeChecked();
  await page.locator('[name=q3][value="0"]').check();
  await page.locator("#next").click();
  const frame = page.frameLocator("#app-frame");
  for (let n = 1; n <= 4; n++) {
    await page.locator("#start-task").click();
    await expect(page.locator("#finish")).toBeEnabled({
      timeout: live ? 60000 : 5000,
    });
    await expect(page.locator("#loading")).toBeHidden();
    if (n === 1) {
      await frame.getByRole("button", { name: "拍摄这尾鱼" }).click();
      await frame.locator("[name=length]").fill("38.5");
      await frame.locator("[name=weight]").fill("1.20");
      await frame
        .getByRole("button", { name: "保存鱼获记录", exact: true })
        .click();
      await expect(frame.locator(".record-row")).toHaveCount(1);
    } else if (n === 2) {
      await frame
        .getByRole("button", { name: "放入赛博鱼缸", exact: true })
        .click();
      await expect(frame.locator("#game-canvas canvas")).toBeVisible();
    } else if (n === 3) {
      await frame.getByRole("button", { name: "查看原始鱼获记录" }).click();
      await expect(frame.locator("#detail-photo")).toHaveJSProperty(
        "naturalWidth",
        1280,
      );
      await expect(frame.locator(".detail-measures")).toContainText("38.5");
    } else {
      await expect(frame.getByRole("alert")).toContainText("保存失败");
      await frame
        .getByRole("button", { name: "重试保存", exact: true })
        .click();
      await expect(frame.locator(".record-row")).toHaveCount(1);
    }
    await page.locator("#finish").click();
    await page.locator(`[name=outcome${n}][value="0"]`).check();
    if (n === 3) {
      await page.locator("[name=originalLength]").fill("38.5");
      await page.locator("[name=originalWeight]").fill("1.20");
    }
    await page.locator(`[name=seq${n}][value="6"]`).check();
    await page.locator("#next").click();
  }
  await page.locator('[name=ux1][value="6"]').check();
  await page.locator('[name=ux2][value="5"]').check();
  await page.locator("#next").click();
  for (const [name, value] of Object.entries({
    q10: 6,
    q11: 0,
    q12: 0,
    q13: 0,
    q14: 0,
    q15: 4,
  }))
    await page.locator(`[name=${name}][value="${value}"]`).check();
  await page.locator("#next").click();
  for (let i = 1; i <= 6; i++)
    await page.locator(`[name=visual${i}][value="4"]`).check();
  await page.locator('[name=q17][value="5"]').check();
  await page.locator("#next").click();
  await page.locator('[name=q18][value="7"]').check();
  await page.locator("[name=q19]").fill("QA ONLY — not a human respondent.");
  if (!live)
    await page.screenshot({
      path: "test-results/survey-mobile-submit.png",
      fullPage: true,
    });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator("#next").click();
  await expect(page.locator("#error")).toContainText("尚未确认保存成功");
  await expect(page.locator("h1")).not.toContainText("已保存");
  await expect(page.locator("[name=q19]")).toBeDisabled();
  await page.locator("#next").click();
  await expect(page.locator("h1")).toContainText("回答已保存");
  expect(payloads).toHaveLength(2);
  expect(payloads[0]).toEqual(payloads[1]);
  expect(payloads[0]).toMatchObject({
    version: "WEB24.1",
    questionnaire: "Q01",
    round: "pilot",
    consent: true,
  });
  expect(payloads[0].tasks).toHaveLength(4);
  for (const t of payloads[0].tasks)
    expect(t).toMatchObject({
      goalDetected: true,
      timedOut: false,
      attempts: 1,
    });
  expect(JSON.stringify(payloads[0])).not.toMatch(
    /data:image|photoId|userAgent|phone/,
  );
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("h1")).toContainText("回答已保存");
  expect(errors).toEqual([]);
  if (live)
    writeFileSync(
      "test-results/survey-live-qa.json",
      JSON.stringify(
        {
          id: payloads[0].id,
          url: page.url(),
          payload: payloads[0],
          recordType: "QA only, exclude from real participants",
        },
        null,
        2,
      ),
    );
});

test("未连接后台时保留草稿并明确说明尚未提交", async ({ page }) => {
  await page.route("**/survey/config.js*", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: `window.LURE_SURVEY_CONFIG={enabled:false,appVersion:'WEB24.1',questionnaireVersion:'Q01'};`,
    }),
  );
  await page.goto("/survey/");
  await expect(page.locator("#round-badge")).toHaveText("5 人初测");
  await page.locator("#consent").check();
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) =>
      k.startsWith("lure-survey-"),
    )!;
    const d = JSON.parse(localStorage.getItem(key)!);
    d.step = 9;
    d.answers.q18 = "7";
    localStorage.setItem(key, JSON.stringify(d));
  });
  await page.reload();
  await page.locator("#next").click();
  await expect(page.locator("#error")).toContainText("收集后台尚未开放");
  await expect(page.locator("h1")).not.toContainText("已保存");
});
