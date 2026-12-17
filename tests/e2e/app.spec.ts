import { test, expect, type Page } from "@playwright/test";
const read = (page: Page) =>
  page.evaluate(() =>
    JSON.parse(localStorage.getItem("lure-fishing-save-v2")!),
  );
async function onboard(page: Page) {
  await page.goto("/");
  await page.getByPlaceholder("例如：苇岸旅人").fill("苇岸测试员");
  await page.getByRole("button", { name: "开启我的水边生活" }).click();
  await expect(page.locator("#game-canvas canvas")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}
test("手机养成、变异、地图、装备、刷新和全屏", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await onboard(page);
  await page.screenshot({
    path: "test-results/mobile-home.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "喂它一点好吃的" }).click();
  for (let i = 0; i < 3; i++) {
    if (i === 2)
      await page
        .locator(".food-card")
        .filter({ hasText: "赤焰磷虾" })
        .getByRole("button", { name: "补充" })
        .click();
    await page
      .locator(".food-card")
      .filter({ hasText: "赤焰磷虾" })
      .getByRole("button", { name: "喂一份" })
      .click();
    await page.waitForFunction(
      () => !JSON.parse(localStorage.getItem("lure-fishing-save-v2")!).meal,
    );
    if (i < 2)
      await page.getByRole("button", { name: "喂它一点好吃的" }).click();
  }
  expect((await read(page)).pets[0].trait).toBe("flame");
  await page.locator(".mobile-nav").getByRole("link", { name: "鱼缸" }).click();
  await expect(
    page.getByRole("heading", { name: "我的赛博鱼缸" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/mobile-tank.png",
    fullPage: true,
  });
  const length = (await read(page)).pets[0].growth;
  await page.reload();
  await expect(page.locator("#game-canvas canvas")).toBeVisible();
  expect((await read(page)).pets[0].growth).toBe(length);
  await page.getByRole("button", { name: "全屏观赏" }).click();
  await expect(page.locator(".theatre")).toHaveClass(/immersive/);
  await page.getByRole("button", { name: "退出全屏" }).click();
  await page.locator(".mobile-nav").getByRole("link", { name: "地图" }).click();
  await page
    .locator(".map-card")
    .filter({ hasText: "霓虹沉城" })
    .getByRole("button", { name: "解锁水域" })
    .click();
  expect((await read(page)).activeMap).toBe("city");
  await page.goto("/#/gear");
  await page
    .locator(".gear-card")
    .filter({ hasText: "赤隼·水滴轮" })
    .getByRole("button", { name: "购买装备" })
    .click();
  await expect(page.locator("#toast")).toContainText("金币不足");
  expect((await read(page)).coins).toBeGreaterThanOrEqual(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
test("真实钓鱼操作可成功、记录与入缸，所有主页面可打开", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await onboard(page);
  await page.screenshot({
    path: "test-results/desktop-home.png",
    fullPage: true,
  });
  await page.goto("/#/fishing");
  const action = page.locator("#fishing-action");
  await expect(action).toHaveAttribute("data-phase", "ready");
  await action.dispatchEvent("click");
  await expect(action).toHaveAttribute("data-phase", "bite", {
    timeout: 10000,
  });
  await action.click();
  for (let i = 0; i < 3; i++) {
    await page.waitForFunction(() => {
      const b = document.querySelector<HTMLElement>("#fishing-action")!;
      return (
        b.dataset.phase === "reeling" &&
        Math.abs(Number(b.dataset.marker) - Number(b.dataset.zone)) <
          Number(b.dataset.zoneWidth) / 2 - 0.04
      );
    });
    await action.dispatchEvent("click");
  }
  await expect(action).toHaveAttribute("data-phase", "success");
  await page.screenshot({
    path: "test-results/fishing-catch.png",
    fullPage: true,
  });
  const s = await read(page);
  expect(s.stats.catches).toBe(1);
  await page.getByRole("button", { name: "带回我的鱼缸" }).click();
  await expect(page).toHaveURL(/tank/);
  expect((await read(page)).pets).toHaveLength(2);
  for (const route of ["maps", "gear", "catalog", "journal", "profile"]) {
    await page.goto(`/#/${route}`);
    await expect(page.locator("main h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.screenshot({
    path: "test-results/desktop-profile.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test("照片记录、修改、入缸、导出和导入", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await onboard(page);
  await page.goto("/#/journal");
  await page.getByRole("button", { name: "拍照记一笔" }).click();
  await page
    .locator("#photo-input")
    .setInputFiles("public/assets/fishing-scene.png");
  await page.locator("[name=length]").fill("48.5");
  await page.locator("[name=weight]").fill("1.8");
  await page.locator("[name=note]").fill("晴天，米诺停顿时中鱼");
  await page.getByRole("button", { name: "保存鱼获记录" }).click();
  await expect(page.locator(".record-row")).toHaveCount(1);
  await page.locator(".record-row").click();
  await expect(page.locator("#detail-photo")).toBeVisible();
  await page.getByRole("button", { name: "放入赛博鱼缸", exact: true }).click();
  expect((await read(page)).pets).toHaveLength(2);
  await page.goto("/#/profile");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出存档（含照片）" }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  await page.locator("#import-file").setInputFiles(path!);
  await page.getByRole("button", { name: "导入并恢复" }).click();
  await expect(page).toHaveURL(/home/);
  expect((await read(page)).records[0].added).toBe(true);
});
test("真实养成为成鱼，自动对战结算仅一次", async ({ page }) => {
  test.setTimeout(90000);
  await onboard(page);
  for (let i = 0; i < 5; i++) {
    await page.getByRole("button", { name: "喂它一点好吃的" }).click();
    await page
      .locator(".food-card")
      .filter({ hasText: "成长颗粒" })
      .getByRole("button", { name: "喂一份" })
      .click();
    await page.waitForFunction(
      () => !JSON.parse(localStorage.getItem("lure-fishing-save-v2")!).meal,
    );
  }
  await page.getByRole("button", { name: "水域竞技" }).click();
  await page.getByRole("button", { name: "进入竞技 · 自动开战" }).click();
  await expect(page.locator("#battle-canvas canvas")).toBeVisible();
  await expect(page.locator("#battle-claim")).toBeEnabled({ timeout: 12000 });
  const before = (await read(page)).coins;
  await page.screenshot({
    path: "test-results/auto-battle.png",
    fullPage: true,
  });
  await page.locator("#battle-claim").click();
  const s = await read(page);
  expect(s.coins - before).toBe(s.battles[0].reward);
  expect(s.battles[0].claimed).toBe(true);
  await page.reload();
  expect((await read(page)).coins).toBe(s.coins);
});
test("生产版离线恢复与 PWA 资源完整", async ({ page, context }) => {
  await onboard(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#game-canvas canvas")).toBeVisible();
  await page.goto("/#/maps");
  await expect(
    page.getByRole("heading", { name: "水域地图", exact: true }),
  ).toBeVisible();
  await page.goto("/#/fishing");
  await expect(page.locator("#fishing-action")).toHaveAttribute(
    "data-phase",
    "ready",
  );
  await expect(page.locator("#game-canvas")).toHaveAttribute(
    "data-scene-art",
    "G02",
  );
  await page.goto("/survey/?cache-check=1");
  await expect(page.locator("h1")).toContainText("先玩一会儿");
  await context.setOffline(false);
});
