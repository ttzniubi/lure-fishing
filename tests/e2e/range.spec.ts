import { test, expect, type Page } from "@playwright/test";
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
async function tank(page: Page) {
  await page.goto("/");
  await page.locator("#account-guest").click();
  await page.locator("#onboard-form input[name=name]").fill("小溪");
  await page.locator("#onboard-form [type=submit]").click();
  await page.waitForURL("**#/home");
  await page.goto("/#/tank");
  await page.waitForSelector("#game-canvas[data-scene-art]");
}
const pets = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage["lure-fishing-save-v2"]).pets);
test("试射、装配、触摸陪练鱼、冷却和退出后投喂", async ({ page }) => {
  await tank(page);
  await page.click("[data-action=studio]");
  await page.click('[data-mod="8"]');
  await page.click(".try-fire");
  await expect(page.locator(".m-ray").first()).toBeAttached();
  await page.click("#skin23 [type=submit]");
  const before = await pets(page);
  expect(before[0].mod).toBe(8);
  await page.click(".range-toggle");
  const panel = page.locator(".range-panel");
  await expect(panel).toContainText("陪练鱼");
  await expect(panel).toContainText("聚能激光");
  await page.waitForTimeout(600);
  const rect = (await page.locator("#game-canvas canvas").boundingBox())!;
  await page.touchscreen.tap(
    rect.x + rect.width * 0.745,
    rect.y + rect.height * 0.42,
  );
  await expect(panel).toHaveAttribute("data-hits", "1");
  await expect(panel.locator("[data-fire]")).toBeDisabled();
  await expect(panel.locator("[data-fire]")).toBeEnabled();
  await page.click("[data-fire]");
  await expect(panel).toHaveAttribute("data-hits", "2");
  await page.click("[data-cease]");
  await expect(panel).toBeHidden();
  expect(await pets(page)).toEqual(before);
  await page.click("[data-action=quick-feed]");
  await expect(page.locator("#game-canvas")).toHaveAttribute(
    "data-feeding",
    "true",
  );
});
test("击败后移出鱼群，能换目标，重载后仍死亡，手动复活保留属性", async ({
  page,
}) => {
  await tank(page);
  await page.evaluate(() => {
    const k = "lure-fishing-save-v2",
      s = JSON.parse(localStorage[k]),
      p = s.pets[0];
    p.mod = 6;
    s.pets.push(
      { ...p, id: "fish2", name: "鳜鱼", species: "mandarin", mod: 0 },
      { ...p, id: "fish3", name: "海盐", species: "palechub", mod: 0 },
    );
    localStorage[k] = JSON.stringify(s);
  });
  await page.reload();
  await page.waitForSelector("#game-canvas[data-scene-art]");
  const original = await pets(page);
  await page.click(".range-toggle");
  await expect(page.locator(".range-name")).toHaveText("鳜鱼");
  await page.click("[data-next-fish]");
  await expect(page.locator(".range-name")).toHaveText("海盐");
  const hp = await page.locator(".range-hp").textContent();
  await page.click("[data-fire]");
  await expect(page.locator(".range-hp")).not.toHaveText(hp!);
  await page.click("[data-fire]");
  await expect(page.locator(".range-panel")).toHaveAttribute(
    "data-phase",
    "dead",
  );
  await expect(page.locator(".range-hp")).toContainText("已死亡");
  expect((await pets(page))[2].fallen).toBe(true);
  await page.click("[data-fire]");
  await expect(page.locator(".range-name")).toHaveText("鳜鱼");
  await expect(page.locator("[data-next-fish]")).toBeHidden();
  await page.click("[data-cease]");
  await page.reload();
  await page.waitForSelector("#game-canvas[data-scene-art]");
  await page.click(".range-toggle");
  await expect(page.locator(".range-panel")).toHaveAttribute(
    "data-remaining",
    "1",
  );
  await page.click("[data-cease]");
  await page.click(".side23 [data-action=crew]");
  await expect(page.locator(".lost-pet")).toContainText("海盐");
  await page.click("[data-action=revive-pet]");
  await expect(page.locator(".lost-pet")).toHaveCount(0);
  expect(await pets(page)).toEqual(original);
  await page.click(".pet-card[data-id=fish3]");
  await expect(page.locator("#petbar")).toContainText("海盐");
});
test("主页展示钓场和真实渔获，鱼缸独立运行，小屏底部不被导航遮挡", async ({
  page,
}) => {
  await tank(page);
  await page.goto("/#/home");
  await expect(page.locator(".bay-place")).toContainText("苇光浅湾");
  await expect(page.locator("#game-canvas")).toHaveCount(0);
  await expect(page.locator(".bay-catch")).toHaveCount(3);
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [390, 844],
    [430, 932],
  ]) {
    await page.setViewportSize({ width, height });
    const bottom = (await page.locator(".bay-doors").boundingBox())!;
    expect(bottom.y + bottom.height).toBeLessThanOrEqual(
      (await page.locator(".mobile-nav").boundingBox())!.y,
    );
  }
  await page.click(".bay-rig");
  await expect(page).toHaveURL(/#\/gear/);
  await page.goto("/#/home");
  await page.click(".bay-play button");
  await expect(page).toHaveURL(/#\/fishing/);
  await page.goto("/#/home");
  await page.click(".bay-doors a");
  await expect(page.locator("#game-canvas")).toBeVisible();
  await expect(page.locator(".bay")).toHaveCount(0);
});
