import { test, expect } from "@playwright/test";

test("匿名手机试玩与四个独立评估任务，不依赖 Figma 或账号", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  const external: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      !new URL(r.url()).hostname.match(/127\.0\.0\.1|localhost/)
    )
      external.push(r.url());
  });
  await page.goto("/");
  await page.getByRole("button", { name: "免登录，直接试玩" }).click();
  await expect(page.locator("#game-canvas canvas")).toBeVisible();
  const playSave = await page.evaluate(() =>
    localStorage.getItem("lure-fishing-save-v2"),
  );

  const read = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("lure-fishing-study-v2-g01")!),
    );
  const launch = async (number: number) => {
    await page.goto("/?study=1#/study");
    await page.locator("#study-participant").fill("P01");
    await page
      .locator(`[data-action="study-start"][data-key="${number}"]`)
      .click();
    await expect(
      page
        .locator(
          `[data-action="${["study-capture", "add-fish", "record-detail", "study-retry"][number - 1]}"]`,
        )
        .last(),
    ).toBeVisible();
  };
  await launch(1);
  await page.getByRole("button", { name: "拍摄这尾鱼" }).click();
  await expect(page.locator("#photo-preview")).toBeVisible();
  await page.locator('[name="length"]').fill("38.5");
  await page.locator('[name="weight"]').fill("1.20");
  await page.getByRole("button", { name: "保存鱼获记录", exact: true }).click();
  await expect(page.locator(".record-row")).toHaveCount(1);
  expect((await read()).records[0]).toMatchObject({
    length: 38.5,
    weight: 1.2,
    added: false,
  });
  await page.locator(".record-row").click();
  await expect(page.locator("#detail-photo")).toHaveJSProperty(
    "naturalWidth",
    1280,
  );
  await page.getByRole("button", { name: "放入赛博鱼缸", exact: true }).click();
  await expect(page).toHaveURL(/tank/);
  expect((await read()).pets).toHaveLength(2);

  // T02 is seeded independently, not dependent on T01 success.
  await launch(2);
  expect((await read()).pets).toHaveLength(1);
  await page.getByRole("button", { name: "放入赛博鱼缸", exact: true }).click();
  await expect(page.locator("#game-canvas canvas")).toBeVisible();
  expect((await read()).records[0].added).toBe(true);
  await page.reload();
  expect((await read()).pets).toHaveLength(2);

  await launch(3);
  await expect(page.locator(".pet-measure")).toContainText("45.5");
  await page.getByRole("button", { name: "查看原始鱼获记录" }).click();
  await expect(page.locator("#detail-photo")).toHaveJSProperty(
    "naturalWidth",
    1280,
  );
  await expect(page.locator(".detail-measures")).toContainText("38.5");
  await expect(page.locator(".detail-measures")).toContainText("1.20");
  await page.screenshot({
    path: "test-results/study-original-record.png",
    fullPage: true,
  });

  await launch(4);
  await expect(page.getByRole("alert")).toContainText("保存失败，内容已保留");
  await expect(page.locator('[name="length"]')).toHaveValue("38.5");
  await expect(page.locator('[name="weight"]')).toHaveValue("1.20");
  await expect(page.locator('[name="note"]')).toHaveValue(
    "湖岸路亚 · 测试示例鱼获",
  );
  expect((await read()).records).toHaveLength(0);
  await page.screenshot({
    path: "test-results/study-save-retry.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "重试保存", exact: true }).click();
  await expect(page.locator(".record-row")).toHaveCount(1);
  const result = (await read()).records[0];
  expect(result).toMatchObject({
    length: 38.5,
    weight: 1.2,
    note: "湖岸路亚 · 测试示例鱼获",
  });
  await page.locator(".record-row").click();
  await expect(page.locator("#detail-photo")).toHaveJSProperty(
    "naturalWidth",
    1280,
  );
  expect(
    await page.evaluate(() => localStorage.getItem("lure-fishing-save-v2")),
  ).toBe(playSave);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});
