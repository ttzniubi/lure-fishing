import { test, expect, type Page } from "@playwright/test";
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
async function firstTask(page: Page) {
  await page.goto("/survey/");
  await page.locator("#consent").check();
  await page.locator("#next").click();
  await page.locator('[name=q1][value="0"]').check();
  await page.locator('[name=q2][value="4"]').check();
  await page.locator('[name=q3][value="0"]').check();
  await page.locator("#next").click();
}
test("游戏引擎被阻断时，照片记录任务仍能打开和保存", async ({ page }) => {
  const engineRequests: string[] = [];
  await page.route(/\/assets\/(phaser|engine)-.*\.js$/, (r) => {
    engineRequests.push(r.request().url());
    return r.abort("failed");
  });
  await firstTask(page);
  await page.locator("#start-task").click();
  await expect(page.locator("#finish")).toBeEnabled();
  const frame = page.frameLocator("#app-frame");
  await frame.getByRole("button", { name: "拍摄这尾鱼" }).click();
  await frame.locator("[name=length]").fill("38.5");
  await frame.locator("[name=weight]").fill("1.20");
  await frame
    .getByRole("button", { name: "保存鱼获记录", exact: true })
    .click();
  await expect(frame.locator(".record-row")).toHaveCount(1);
  expect(engineRequests).toEqual([]);
});
test("试玩程序下载失败给出原因，30秒提示不会覆盖错误，能返回并重试", async ({
  page,
}) => {
  await firstTask(page);
  await page.clock.install();
  await page.route(/\/assets\/main-.*\.js$/, (r) => r.abort("failed"));
  await page.locator("#start-task").click();
  await expect(page.locator("#loading-status")).toContainText(
    "试玩资源未能下载完成",
  );
  await page.clock.fastForward(35000);
  await expect(page.locator("#loading-status")).toContainText(
    "试玩资源未能下载完成",
  );
  await expect(page.locator("#finish")).toBeDisabled();
  await page.locator("#leave-loading").click();
  await expect(page.locator("#start-task")).toBeVisible();
  await page.unroute(/\/assets\/main-.*\.js$/);
  await page.locator("#start-task").click();
  await expect(page.locator("#finish")).toBeEnabled();
});
test("照片存储一直没有响应时会提示存储原因，不会无限转圈或记录完成", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (new URLSearchParams(location.search).has("survey"))
      Object.defineProperty(window, "indexedDB", {
        configurable: true,
        value: { open: () => ({}) },
      });
  });
  await firstTask(page);
  await page.locator("#start-task").click();
  await expect(page.locator("#loading-status")).toContainText(
    "设备未能打开照片存储",
    { timeout: 15000 },
  );
  await expect(page.locator("#finish")).toBeDisabled();
  await page.locator("#leave-loading").click();
  await page.locator("#next").click();
  await expect(page.locator("#error")).toContainText("先点击");
});
