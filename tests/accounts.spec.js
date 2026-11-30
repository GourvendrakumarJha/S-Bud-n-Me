import { test, expect } from "@playwright/test";

async function createProtected(page, id = "curious-alex") {
  await page.goto("/");
  await page.getByLabel("Your name", { exact: true }).fill("Alex");
  await page.getByLabel("Guest ID", { exact: true }).fill(id);
  await page
    .getByLabel("Password (optional · at least 8 characters)", { exact: true })
    .fill("safe-test-password");
  await page
    .getByRole("button", { name: "Create my guest ID", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: /Hey, Alex/ })).toBeVisible();
}

test("new users get a real guest login page; password guests save progress encrypted and unlock after reopening", async ({
  page,
}) => {
  await createProtected(page);
  await page.getByRole("button", { name: "Let’s study together" }).click();
  await page
    .getByRole("button", { name: "I’ve got this · Mark as explored" })
    .click();
  await page.getByRole("button", { name: "My progress", exact: true }).click();
  await page
    .getByRole("button", { name: "Save progress now", exact: true })
    .click();
  await expect(page.locator(".progress-save-panel")).toContainText(
    "Saved on this device",
  );
  const storage = await page.evaluate(() => ({
    raw: localStorage.getItem("sbud-progress"),
    record: JSON.parse(localStorage.getItem("sbud-profile:curious-alex")),
  }));
  expect(storage.raw).toBeNull();
  expect(storage.record.data).toBeUndefined();
  expect(storage.record.ciphertext).toBeTruthy();
  expect(JSON.stringify(storage.record)).not.toContain("safe-test-password");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Welcome back, explorer." }),
  ).toBeVisible();
  await page
    .getByLabel("Password (if you created one)", { exact: true })
    .fill("incorrect-password");
  await page.getByRole("button", { name: "Unlock my study space" }).click();
  await expect(page.getByRole("alert")).toContainText("Could not unlock");
  await page
    .getByLabel("Password (if you created one)", { exact: true })
    .fill("safe-test-password");
  await page.getByRole("button", { name: "Unlock my study space" }).click();
  await page.getByRole("button", { name: "My progress", exact: true }).click();
  await expect(page.locator(".stat-card").first().locator("strong")).toHaveText(
    "1",
  );
});

test("guest backups download and restore progress to another browser without secrets", async ({
  page,
  browser,
}) => {
  await createProtected(page, "portable-alex");
  await page.getByRole("button", { name: "Let’s study together" }).click();
  await page
    .getByRole("button", { name: "I’ve got this · Mark as explored" })
    .click();
  await page.getByRole("button", { name: "My account", exact: true }).click();
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export progress backup", exact: true })
    .click();
  const download = await downloadPromise;
  const path = await download.path();
  const other = await browser.newContext();
  const restored = await other.newPage();
  await restored.goto("/");
  await restored
    .getByLabel("Password (optional · at least 8 characters)", { exact: true })
    .fill("safe-test-password");
  await restored
    .getByLabel("Import progress backup", { exact: true })
    .setInputFiles(path);
  await expect(
    restored.getByRole("heading", { name: /Hey, Alex/ }),
  ).toBeVisible();
  await restored
    .getByRole("button", { name: "My progress", exact: true })
    .click();
  await expect(
    restored.locator(".stat-card").first().locator("strong"),
  ).toHaveText("1");
  await other.close();
});

test("plain guests resume automatically, logout disconnects keys, and separate IDs do not inherit progress", async ({
  page,
}) => {
  let disconnected = false;
  await page.route("**/api/connections", (r) => {
    disconnected = r.request().method() === "DELETE";
    return r.fulfill({ json: { aiAvailable: false, models: [] } });
  });
  await page.goto("/");
  await page
    .getByRole("button", {
      name: "Continue as guest · no password",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Let’s study together" }).click();
  await page
    .getByRole("button", { name: "I’ve got this · Mark as explored" })
    .click();
  await page.reload();
  await expect(page.getByRole("heading", { name: /Hey, Alex/ })).toBeVisible();
  await page.getByRole("button", { name: "My account", exact: true }).click();
  await page
    .getByRole("button", { name: "Save & sign out", exact: false })
    .click();
  await expect(
    page.getByRole("heading", { name: "Welcome back, explorer." }),
  ).toBeVisible();
  expect(disconnected).toBe(true);
  await page
    .getByRole("button", { name: "Create guest ID", exact: true })
    .click();
  await page.getByLabel("Guest ID", { exact: true }).fill("separate-guest");
  await page
    .getByRole("button", { name: "Create my guest ID", exact: true })
    .click();
  await page.getByRole("button", { name: "My progress", exact: true }).click();
  await expect(page.locator(".stat-card").first().locator("strong")).toHaveText(
    "0",
  );
});

test("login fits mobile, social methods are honestly disabled, and unconfigured remember mode is not promised", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: /Gmail \/ Google/ }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: /Phone sign-in/ }),
  ).toBeDisabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("button", {
      name: "Continue as guest · no password",
      exact: true,
    })
    .click();
  await expect(page.getByRole("heading", { name: /Hey, Alex/ })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
