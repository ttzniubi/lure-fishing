import { test, expect } from "@playwright/test";
test("小屏全部页面布局、钓点新增修改删除、昵称和透明像素资源", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByPlaceholder("例如：苇岸旅人").fill("芦苇");
  await page.getByRole("button", { name: "开启我的水边生活" }).click();
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    for (const route of [
      "home",
      "maps",
      "tank",
      "gear",
      "catalog",
      "journal",
      "profile",
      "fishing",
    ]) {
      await page.goto(`/#/${route}`);
      await expect(page.locator("main h1")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${width}px ${route}`,
      ).toBe(true);
      if (width === 390 && ["maps", "gear", "catalog"].includes(route))
        await page.screenshot({
          path: `test-results/mobile-${route}.png`,
          fullPage: true,
        });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/maps");
  await page.getByRole("tab", { name: "我的真实钓点" }).click();
  await page.getByRole("button", { name: "手动添加" }).click();
  await page.locator("[name=name]").fill("苇岸试钓点");
  await page.locator("[name=lat]").fill("30.248");
  await page.locator("[name=lng]").fill("120.154");
  await page.locator("[name=note]").fill("米诺搜索倒木");
  await page.getByRole("button", { name: "保存钓点" }).click();
  await expect(page.locator(".spot-card")).toHaveCount(1);
  await page
    .locator(".spot-card")
    .getByRole("button", { name: "编辑" })
    .click();
  await page.locator("[name=name]").fill("苇岸新名字");
  await page.getByRole("button", { name: "保存钓点" }).click();
  await expect(page.locator(".spot-card")).toContainText("苇岸新名字");
  await page
    .locator(".spot-card")
    .getByRole("button", { name: "编辑" })
    .click();
  await page.getByRole("button", { name: "删除钓点" }).click();
  await expect(page.locator(".spot-card")).toHaveCount(0);
  await page.goto("/#/tank");
  await page.getByRole("button", { name: "修改伙伴名字" }).click();
  await page.locator("[name=name]").fill("红鳍小伙伴");
  await page.getByRole("button", { name: "保存名字" }).click();
  await expect(page.locator(".pet-details h2")).toHaveText("红鳍小伙伴");
  const alpha = await page.evaluate(async () => {
    const im = new Image();
    im.src = "/assets/bass.png";
    await im.decode();
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 80;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(im, 0, 0);
    return ctx.getImageData(0, 0, 1, 1).data[3];
  });
  expect(alpha).toBe(0);
  expect(errors).toEqual([]);
});
