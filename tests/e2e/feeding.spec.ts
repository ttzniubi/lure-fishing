import { test, expect } from "@playwright/test";
import { foodKeys } from "../../src/data";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
test("装备墙和搭配栏共用水滴轮美术，装备后重载保留", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-action="quick-start"]').click();
  await page.goto("/#/gear");
  await page.locator('[data-action="gear-tab"][data-key="reel"]').tap();
  const card = page.locator('.gear-card[data-gear="baitcaster"]');
  await expect(card.locator("img")).toHaveAttribute(
    "src",
    /baitcaster-g03\.png$/,
  );
  await card.locator("img").evaluate((e) => (e as HTMLImageElement).decode());
  await page
    .locator(".gear-grid")
    .screenshot({
      path: "test-results/reels.png",
      style: ".mobile-nav{visibility:hidden}",
    });
  await card.getByRole("button", { name: /购买装备/ }).tap();
  await page.reload();
  const slot = page.locator('.equipped-slots img[alt="赤隼·水滴轮"]');
  await expect(slot).toBeVisible();
  await expect(slot).toHaveAttribute("src", /baitcaster-g03\.png$/);
  await page
    .locator(".equipped-slots")
    .screenshot({ path: "test-results/equipped.png" });
});
test("八种鱼食按真实库存依次投喂，入水后才被吃掉，每份只结算一次", async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.locator('[data-action="quick-start"]').tap();
  await page.goto("/#/tank");
  const host = page.locator("#game-canvas");
  await expect(host).toHaveAttribute("data-pellets", "0");
  const read = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("lure-fishing-save-v2")!),
    );
  for (const food of foodKeys) {
    await page.getByRole("button", { name: "鱼食背包" }).tap();
    const before = await read();
    const action = page.locator(
      '[data-action="feed"][data-key="' + food + '"]',
    );
    if (food === "growth") {
      await expect(page.locator(".food-select img")).toHaveCount(8);
      await page.locator("dialog").screenshot({ path: "test-results/bag.png" });
    }
    await action.tap();
    await expect(host).toHaveAttribute("data-food", food);
    await expect(host).toHaveAttribute("data-feeding", "true");
    await expect(page.locator('[data-action="quick-feed"]')).toBeDisabled();
    await page.waitForFunction(
      () =>
        Number(
          document.querySelector<HTMLElement>("#game-canvas")?.dataset
            .surfaceHits,
        ) >= 6,
      undefined,
      { polling: "raf", timeout: 5500 },
    );
    await page
      .locator(".theatre")
      .screenshot({ path: "test-results/feed-" + food + ".png" });
    await expect(host).toHaveAttribute("data-feeding", "false", {
      timeout: 18000,
    });
    await expect(host).toHaveAttribute("data-surface-hits", "12");
    await expect(host).toHaveAttribute("data-eaten", "12");
    const after = await read();
    expect(after.stats.feeds).toBe(before.stats.feeds + 1);
    expect(after.food).toEqual({
      ...before.food,
      [food]: before.food[food] - 1,
    });
    expect(after.meal).toBeUndefined();
  }
  await page.reload();
  await expect(host).toHaveAttribute("data-pellets", "0");
  expect((await read()).stats.feeds).toBe(8);
  await page.getByRole("button", { name: "鱼食背包" }).tap();
  const dialog = page.locator("dialog");
  const jelly = dialog.locator('[data-key="prism"][data-action="feed"]');
  await expect(jelly).toBeDisabled();
  await dialog.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  const scrolled = await dialog.evaluate((el) => el.scrollTop);
  await dialog.locator('.food-select[data-key="prism"]').tap();
  await dialog.locator('[data-action="buy-food"][data-key="prism"]').tap();
  await expect(jelly).toBeEnabled();
  expect(await dialog.evaluate((el) => el.scrollTop)).toBeCloseTo(scrolled, 0);
  expect(errors).toEqual([]);
});
