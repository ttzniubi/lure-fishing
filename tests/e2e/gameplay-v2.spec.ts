import { test, expect, type Page } from "@playwright/test";
const KEY = "lure-fishing-save-v2";
const read = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY);
async function onboard(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "免登录，直接试玩" }).click();
  await expect(page.locator("#game-canvas canvas")).toBeVisible();
  await expect(page.locator("#game-canvas")).toHaveAttribute(
    "data-pellets",
    "0",
  );
}
test("mobile: taps keep the same live canvas, food visibly falls and actual eaters grow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await onboard(page);
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key)!);
    for (let i = 1; i < 4; i++)
      s.pets.push({
        ...s.pets[0],
        id: "school-" + i,
        species: ["perch", "trout", "palechub"][i - 1],
        name: ["金鳍", "虹尾", "溪影"][i - 1],
        baseLength: 16 + i * 3,
        growth: 0,
      });
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  await page.goto("/#/tank");
  await page.reload();
  const host = page.locator("#game-canvas"),
    canvas = host.locator("canvas");
  await expect(host).toHaveAttribute("data-pellets", "0");
  await canvas.evaluate((el) => el.setAttribute("data-instance", "original"));
  await page.getByRole("button", { name: "逗逗伙伴" }).click();
  await expect(host).toHaveAttribute("data-fish-mood", "curious");
  await page.getByRole("button", { name: "逗逗伙伴" }).click();
  await expect(host).toHaveAttribute("data-fish-mood", "dart");
  await expect(canvas).toHaveAttribute("data-instance", "original");
  const before = await read(page);
  await page.getByRole("button", { name: /投喂 · 成长颗粒/ }).click();
  await expect(host).toHaveAttribute("data-feeding", "true");
  expect((await read(page)).food.growth).toBe(before.food.growth - 1);
  await page.waitForTimeout(850);
  await page.screenshot({
    path: "test-results/v2-mobile-feeding.png",
    fullPage: true,
  });
  await expect(host).toHaveAttribute("data-feeding", "false", {
    timeout: 16000,
  });
  await expect(host).toHaveAttribute("data-eaten", "12");
  const after = await read(page);
  expect(after.pets.filter((p: any) => p.growth > 0).length).toBeGreaterThan(1);
  expect(after.stats.feeds).toBe(before.stats.feeds + 1);
  expect(after.meal).toBeUndefined();
  await page.reload();
  await expect(host).toHaveAttribute("data-pellets", "0");
  expect((await read(page)).stats.feeds).toBe(after.stats.feeds);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
test("cast arc, giant overload failure, broken rod reload, purchase and return to fishing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await onboard(page);
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key)!);
    s.maps.push("marsh");
    s.activeMap = "marsh";
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  await page.goto("/#/fishing");
  await page.reload();
  const action = page.locator("#fishing-action");
  await expect(action).toHaveAttribute("data-phase", "ready");
  const idle = await page.locator("canvas").screenshot();
  await page.waitForTimeout(300);
  expect(
    Buffer.compare(idle, await page.locator("canvas").screenshot()),
  ).not.toBe(0);
  // Fix only the two catch-roll draws, after Phaser has booted. A global fixed
  // RNG also breaks Phaser's internal unique-ID generation.
  await action.evaluate((el) => {
    const original = Math.random;
    let draws = 0;
    Math.random = () => (draws++ < 2 ? 0.99 : original());
    try {
      el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    } finally {
      Math.random = original;
    }
  });
  await expect(action).toHaveAttribute("data-phase", "casting");
  await page.waitForTimeout(250);
  await page.screenshot({
    path: "test-results/v2-cast-arc.png",
    fullPage: true,
  });
  await expect(action).toHaveAttribute("data-phase", "bite", {
    timeout: 10000,
  });
  await action.click();
  await expect(page.locator("#fishing-title")).toContainText("巨物");
  for (let i = 0; i < 3; i++) {
    await page.waitForFunction(() => {
      const b = document.querySelector<HTMLElement>("#fishing-action")!;
      const bad =
        b.dataset.phase === "reeling" &&
        Math.abs(Number(b.dataset.marker) - Number(b.dataset.zone)) >
          Number(b.dataset.zoneWidth) / 2 + 0.22;
      if (bad) b.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      return bad;
    });
  }
  await expect(action).toHaveAttribute("data-phase", "broken");
  expect((await read(page)).brokenRods).toEqual(["rod"]);
  expect((await read(page)).records).toHaveLength(0);
  await page.screenshot({
    path: "test-results/v2-broken-rod.png",
    fullPage: true,
  });
  await page.reload();
  await expect(action).toHaveAttribute("data-phase", "broken");
  await action.click();
  await expect(page).toHaveURL(/gear/);
  await page.screenshot({
    path: "test-results/v2-gear-wall.png",
    fullPage: true,
  });
  const coins = (await read(page)).coins;
  await page
    .locator('[data-gear="rod"]')
    .getByRole("button", { name: "补购新竿" })
    .click();
  expect((await read(page)).coins).toBe(coins - 20);
  expect((await read(page)).brokenRods).toEqual([]);
  await page.goto("/#/fishing");
  await expect(action).toHaveAttribute("data-phase", "ready");
  expect(errors).toEqual([]);
});
test("ten-species codex, eight regions and new map load without overflow or missing art", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await onboard(page);
  await page.goto("/#/catalog");
  await expect(page.locator(".species-card")).toHaveCount(10);
  await expect(page.locator(".silhouette")).not.toHaveCount(0);
  await page.screenshot({ path: "test-results/v2-codex.png", fullPage: true });
  await page.locator('.species-card[data-key="trout"]').click();
  await expect(page.locator(".habitat-link")).toHaveCount(3);
  await page.getByRole("button", { name: "关闭", exact: true }).click();
  await page.goto("/#/maps");
  await expect(page.locator(".map-card")).toHaveCount(8);
  await page.screenshot({
    path: "test-results/v2-world-map.png",
    fullPage: true,
  });
  await page
    .locator(".map-card")
    .filter({ hasText: "萤森溪谷" })
    .getByRole("button", { name: "解锁水域" })
    .click();
  expect((await read(page)).activeMap).toBe("stream");
  await page.goto("/#/fishing");
  await expect(page.locator("#fishing-action")).toHaveAttribute(
    "data-phase",
    "ready",
  );
  await page.screenshot({
    path: "test-results/v2-stream-scene.png",
    fullPage: true,
  });
  for (const route of ["gear", "catalog", "maps", "tank"]) {
    await page.goto(`/#/${route}`);
    await expect(page.locator("main h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      await page
        .locator("main img")
        .evaluateAll((imgs) =>
          imgs.every(
            (img) =>
              !(img instanceof HTMLImageElement) ||
              (img.complete && img.naturalWidth > 0),
          ),
        ),
    ).toBe(true);
  }
  expect(errors).toEqual([]);
});
test("V1 progress imports by copy into a separate V2 save; unfinished feed recovers once", async ({
  page,
}) => {
  await onboard(page);
  const original = await read(page);
  await page.evaluate(
    ({ key, s }) => {
      delete s.collection;
      delete s.brokenRods;
      s.profile.name = "旧存档旅人";
      localStorage.setItem("lure-fishing-save-v1", JSON.stringify(s));
      localStorage.removeItem(key);
    },
    { key: KEY, s: original },
  );
  await page.reload();
  await expect(page.locator("#game-canvas canvas")).toBeVisible();
  const v1 = await page.evaluate(() =>
    localStorage.getItem("lure-fishing-save-v1"),
  );
  expect((await read(page)).profile.name).toBe("旧存档旅人");
  await page.goto("/#/tank");
  await expect(page.locator("#game-canvas")).toHaveAttribute(
    "data-pellets",
    "0",
  );
  await page.getByRole("button", { name: /投喂 · 成长颗粒/ }).click();
  await page.reload();
  await expect(page.locator("#game-canvas canvas")).toBeVisible();
  expect((await read(page)).food.growth).toBe(4);
  expect((await read(page)).stats.feeds).toBe(1);
  expect(
    await page.evaluate(() => localStorage.getItem("lure-fishing-save-v1")),
  ).toBe(v1);
  await page.reload();
  expect((await read(page)).stats.feeds).toBe(1);
});

test("legacy photo is copied to V2; deleting V2 journal leaves the original save and photo intact", async ({
  page,
}) => {
  await onboard(page);
  await page.evaluate(async (key) => {
    const s = JSON.parse(localStorage.getItem(key)!);
    const blob = await (await fetch("/assets/study-catch.webp")).blob();
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("lure-fishing-photos", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("photos");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result,
          tx = db.transaction("photos", "readwrite");
        tx.objectStore("photos").put(blob, "legacy-photo");
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
      };
    });
    s.records = [
      {
        id: "legacy-record",
        species: "bass",
        length: 38.5,
        weight: 1.2,
        at: Date.now(),
        source: "photo",
        photoId: "legacy-photo",
        note: "旧照片",
        added: false,
        map: "reed",
      },
    ];
    localStorage.setItem("lure-fishing-save-v1", JSON.stringify(s));
    localStorage.removeItem(key);
  }, KEY);
  await page.reload();
  await page.goto("/#/journal");
  await page.locator(".record-row").click();
  await expect(page.locator("#detail-photo")).toHaveJSProperty(
    "naturalWidth",
    1280,
  );
  await page.getByRole("button", { name: "删除这条记录" }).click();
  await page.getByRole("button", { name: "删除这条记录", exact: true }).click();
  await expect(page.locator(".record-row")).toHaveCount(0);
  expect((await read(page)).collection.bass.ids).toContain("legacy-record");
  const legacy = await page.evaluate(async () => {
    const photo = await new Promise<boolean>((resolve) => {
      const req = indexedDB.open("lure-fishing-photos", 1);
      req.onsuccess = () => {
        const db = req.result,
          r = db
            .transaction("photos")
            .objectStore("photos")
            .get("legacy-photo");
        r.onsuccess = () => {
          db.close();
          resolve(r.result instanceof Blob);
        };
      };
    });
    return {
      photo,
      records: JSON.parse(localStorage.getItem("lure-fishing-save-v1")!).records
        .length,
    };
  });
  expect(legacy).toEqual({ photo: true, records: 1 });
});
