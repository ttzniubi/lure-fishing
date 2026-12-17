import { test, expect, type Page } from "@playwright/test";
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  serviceWorkers: "block",
});
async function start(page: Page) {
  await page.goto("/");
  await page.locator("[data-action=quick-start]").tap();
  await page.waitForURL(/home/);
  await page.evaluate(() => {
    const k = "lure-fishing-save-v2";
    const s = JSON.parse(localStorage.getItem(k)!);
    s.coins = 2000;
    s.pets[0].points = 2;
    s.pets[0].route = "flame";
    localStorage.setItem(k, JSON.stringify(s));
  });
  await page.reload();
}
test("钓场换竿轮饵再返回、跳底诱鱼与两次快收", async ({ page }) => {
  await start(page);
  await page.goto("/#/fishing");
  const host = page.locator("#game-canvas");
  await expect(host).toHaveAttribute("data-rod", "rod");
  await page
    .locator(".fishing-theatre")
    .screenshot({ path: "test-results/rig-start.png" });
  await page.getByText("调整路亚搭配").tap();
  for (const k of ["abyssrod", "baitcaster", "vib"])
    await page.locator('[data-gear="' + k + '"] button').tap();
  const back = page.getByText("← 返回钓场");
  await expect(back).toBeInViewport();
  await back.tap();
  await expect(host).toHaveAttribute("data-rod", "abyssrod");
  await expect(host).toHaveAttribute("data-reel", "baitcaster");
  await expect(host).toHaveAttribute("data-lure", "vib");
  await expect(page.locator("#fishing-hint")).toContainText("收线 2 次");
  await page.waitForTimeout(420);
  await page.screenshot({ path: "test-results/g04-rig.png" });
  await page
    .locator(".fishing-theatre")
    .screenshot({ path: "test-results/rig-changed.png" });
  const a = page.locator("#fishing-action");
  await page.keyboard.press("Space");
  await expect(page.locator("#fishing-title")).toContainText("已触底");
  await a.tap();
  await expect(page.locator("#fishing-title")).toContainText("诱鱼加成");
  await expect(a).toHaveAttribute("data-phase", "bite");
  await a.tap();
  for (let i = 0; i < 2; i++) {
    await page.waitForFunction(() => {
      const d = document.querySelector<HTMLElement>("#fishing-action")!.dataset;
      return (
        Math.abs(Number(d.marker) - Number(d.zone)) <
        Number(d.zoneWidth) / 2 - 0.03
      );
    });
    await a.dispatchEvent("click");
  }
  await expect(a).toHaveAttribute("data-phase", "success");
});
test("装备陈列可换景、购买、摆放、换位和收起", async ({ page }) => {
  await start(page);
  await page.goto("/#/gear");
  await page.locator("[data-gear=baitcaster] button").tap();
  await page.locator("[data-room-edit]").tap();
  await page.locator("[data-skin=city]").tap();
  await page.locator("[data-pick=baitcaster]").tap();
  await page.locator('[data-slot="4"]').tap();
  await page.locator("[data-pick=radio]").tap();
  await page.locator('[data-slot="7"]').tap();
  await page.locator('[data-slot="4"]').tap();
  await page.locator('[data-slot="5"]').tap();
  await page.locator("[data-room-edit]").tap();
  await page.reload();
  await expect(page.locator(".cabin.city")).toBeVisible();
  await expect(page.locator('[data-slot="5"]')).toHaveAttribute(
    "data-item",
    "baitcaster",
  );
  await expect(page.locator('[data-slot="7"]')).toHaveAttribute(
    "data-item",
    "radio",
  );
  await page.locator("#room").screenshot({ path: "test-results/g04-room.png" });
  await page.locator("[data-room-edit]").tap();
  await page.locator('[data-slot="5"]').dragTo(page.locator('[data-slot="9"]'));
  await expect(page.locator('[data-slot="9"]')).toHaveAttribute(
    "data-item",
    "baitcaster",
  );
  await page.locator("[data-store]").tap();
  await page.locator('[data-slot="9"]').tap();
  await expect(page.locator('[data-slot="9"]')).toHaveAttribute(
    "data-item",
    "",
  );
});
test("四种互动、逐口长大、变异并保留", async ({ page }) => {
  await start(page);
  await page.goto("/#/tank");
  const tank = page.locator("#game-canvas");
  await expect(tank).toHaveAttribute("data-pellets", "0");
  for (const k of ["loop", "leap", "chase", "school"]) {
    await page.locator("[data-action=trick][data-key=" + k + "]").tap();
    await expect(tank).toHaveAttribute("data-fish-mood", k);
  }
  await page.locator("[data-action=food-bag]").first().tap();
  await page.locator("[data-action=feed][data-key=shrimp]").tap();
  await expect(tank).toHaveAttribute("data-live-length", /.+/);
  const first = Number(await tank.getAttribute("data-live-length"));
  await expect(tank).toHaveAttribute("data-feeding", "false", {
    timeout: 18000,
  });
  expect(Number(await tank.getAttribute("data-live-length"))).toBeGreaterThan(
    first,
  );
  await page.waitForTimeout(440);
  await page.screenshot({ path: "test-results/g04-mutation.png" });
  await page.reload();
  await expect(page.locator(".pet-measure")).toContainText("熔鳞");
});
test("模拟隔离的钓友圈发图、回复和删除，不触碰公开动态", async ({ page }) => {
  let posts: any[] = [],
    replies: any[] = [];
  await page.route("**/functions/v1/lure-club", async (route) => {
    const p = route.request().postDataJSON();
    let result: any = { ok: true };
    if (p.op === "list") result = { items: posts, more: false };
    if (p.op === "thread") result = { items: replies };
    if (p.op === "post" || p.op === "reply") {
      const row = {
        id: p.op,
        nickname: p.nickname,
        body: p.body,
        photo: p.photo,
        created_at: new Date().toISOString(),
        mine: true,
      };
      (p.op === "post" ? posts : replies).push(row);
    }
    if (p.op === "delete") {
      if (p.id === "post") posts = [];
      else replies = [];
    }
    await route.fulfill({ json: result });
  });
  await start(page);
  await page.goto("/#/journal");
  await page.locator(".club-entry").tap();
  await expect(page.locator(".club-state")).toContainText("没有帖子");
  await page
    .locator("input[capture]")
    .setInputFiles("public/assets/study-catch.webp");
  await expect(page.locator(".club-preview img")).toBeVisible();
  expect(posts).toHaveLength(0);
  await page.locator("[name=body]").fill("今天的鲈鱼，大家都用什么饵？");
  await page.getByText("公开发布", { exact: true }).tap();
  await expect(page.locator(".club-post img")).toBeVisible();
  expect(posts[0].photo).toMatch(/^data:image\/jpeg;base64,/);
  await page.locator("[data-discuss]").tap();
  await page.locator("[name=comment]").fill("用 <b>米诺</b> 试试");
  await page.getByText("发表回复").tap();
  await expect(page.locator(".club-comment")).toContainText("<b>米诺</b>");
  page.on("dialog", (d) => d.accept());
  await page.locator(".club-comment [data-delete]").tap();
  await expect(page.locator(".club-comment")).toHaveCount(0);
  await page.locator(".club-post [data-delete]").tap();
  await expect(page.locator(".club-post")).toHaveCount(0);
});
