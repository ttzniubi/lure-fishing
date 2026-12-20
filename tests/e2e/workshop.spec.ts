import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test("马口鱼在切换机械和普通改造时始终可见", async ({ page }) => {
  await page.goto("/");
  await page.locator("#account-guest").click();
  await page.locator('#onboard-form input[name=name]').fill("小溪");
  await page.locator('#onboard-form [type=submit]').click();
  await page.waitForURL("**/#/home");
  await page.evaluate(() => {
    const key = "lure-fishing-save-v2";
    const state = JSON.parse(localStorage[key]);
    Object.assign(state.pets[0], { species: "palechub", name: "马口鱼", mod: 1 });
    localStorage[key] = JSON.stringify(state);
  });
  await page.goto("/#/tank");
  await page.reload();
  await page.locator("[data-action=studio]").click();
  const view = page.locator("#skin23 .hangar");
  await expect(view.locator("strong")).toHaveText("焰刃");
  await expect(view.locator(".mk")).toHaveText("马口鱼");
  for (const mod of [1, 5, 0, 6, 2, 7, 3, 8, 4, 1]) {
    await page.locator('[data-mod="' + mod + '"]').click();
    const target = view.locator(".m-target");
    if (mod < 5) {
      await expect(target).toBeHidden();
      await expect(view.locator(".try-fire")).toBeHidden();
    } else {
      await expect(target).toBeVisible();
      await expect(view.locator(".try-fire")).toBeVisible();
      await expect(target).toHaveCSS("width", "30px");
    }
    // An opaque overlay can leave an otherwise loaded image technically visible.
    expect(await view.locator("img").evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      const rect = img.getBoundingClientRect();
      return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === img;
    })).toBe(true);
  }
});
