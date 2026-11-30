import { test, expect } from "./workspace-fixture.js";

test("production app precaches study tools and reopens offline without caching API traffic", async ({
  page,
  context,
  request,
}) => {
  test.skip(
    !process.env.PWA_TEST,
    "Run against npm start with PWA_TEST=1 to verify the production service worker.",
  );
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  const data = await manifest.json();
  expect(data.display).toBe("standalone");
  expect(data.icons.some((i) => i.purpose === "maskable")).toBe(true);
  for (const icon of data.icons) {
    const r = await request.get(icon.src);
    expect(r.ok()).toBe(true);
    expect(r.headers()["content-type"]).toContain("image/png");
  }
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    const cache = await caches.open(
      keys.find((k) => k.startsWith("sbud-app-")),
    );
    return (await cache.keys()).map((r) => new URL(r.url).pathname);
  });
  expect(cached.some((p) => p.endsWith(".mjs"))).toBe(true);
  expect(cached.some((p) => p.includes("three.module"))).toBe(true);
  expect(cached.some((p) => p.startsWith("/api/"))).toBe(false);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: /Hey, Alex/ })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("You’re offline");
  await page.getByRole("button", { name: "Let’s study together" }).click();
  await expect(page.locator(".lesson-points")).toContainText("chloroplasts");
  await page
    .getByRole("button", { name: "Break it down", exact: true })
    .click();
  await expect(page.locator(".message-text").last()).toContainText(
    "light energy",
  );
  await context.setOffline(false);
});
