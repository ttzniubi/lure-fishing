import { test, expect } from "@playwright/test";
import { mapKeys, MAPS } from "../../src/data";
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
test("岛屿实际触摸、双视角预览、全彩图鉴与收集隔离", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-action="quick-start"]').click();
  await expect(page.locator("#game-canvas")).toHaveAttribute(
    "data-scene-art",
    "G02",
  );
  const snapshot = () =>
    page.evaluate(() => localStorage.getItem("lure-fishing-save-v2"));
  const before = await snapshot();
  await page.goto("/#/maps");
  const locations = new Set<string>();
  for (const k of mapKeys) {
    await page.locator('.world-node[data-key="' + k + '"]').tap();
    const box = page.getByRole("dialog", { name: MAPS[k].name });
    await expect(box).toBeVisible();
    await box.getByRole("button", { name: "水下鱼缸" }).tap();
    await expect(box.locator(".map-detail-art")).toHaveClass(/below/);
    await box.getByRole("button", { name: "岸上钓场" }).tap();
    await expect(box.locator(".map-detail-art")).not.toHaveClass(/below/);
    for (const image of await box.locator(".map-detail-art img").all()) {
      locations.add(
        await image.evaluate(async (e) => {
          const i = e as HTMLImageElement;
          await i.decode();
          return i.src;
        }),
      );
    }
    await box.getByRole("button", { name: "关闭" }).tap();
  }
  expect(locations.size).toBe(16);
  await page.goto("/#/catalog");
  await page.getByRole("button", { name: "全彩预览" }).tap();
  await expect(page.locator(".species-card img:not(.silhouette)")).toHaveCount(
    10,
  );
  await page.getByRole("button", { name: "回到剪影" }).tap();
  await expect(page.locator(".species-card img.silhouette")).toHaveCount(9);
  expect(await snapshot()).toBe(before);
});
