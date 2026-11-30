import { test, expect } from "./workspace-fixture.js";
import { MODEL_CATALOG, openRouterModel } from "../src/ai-models.js";

const dynamic = openRouterModel(
  "openrouter:org/live-model:free",
  "Live model · free",
);
const makeStatus = (provider) => ({
  aiAvailable: Boolean(provider),
  models: MODEL_CATALOG.map((m) => ({
    ...m,
    available: m.provider === provider,
    sessionKey: m.provider === provider,
  })),
});

test("free models are discoverable, filterable and connect with an exact free-only model selection", async ({
  page,
}) => {
  let connected = false,
    connection,
    chat;
  await page.route("**/api/status", (r) =>
    r.fulfill({ json: makeStatus(connected ? "openrouter" : null) }),
  );
  await page.route("**/api/free-models", (r) =>
    r.fulfill({
      json: { models: [dynamic], stale: false, updatedAt: Date.now() },
    }),
  );
  await page.route("**/api/connections", async (r) => {
    connection = r.request().postDataJSON();
    connected = true;
    await r.fulfill({ json: makeStatus("openrouter") });
  });
  await page.route("**/api/chat", async (r) => {
    chat = r.request().postDataJSON();
    await r.fulfill({ json: { reply: "A free-model response." } });
  });
  await page.goto("/#ai");
  await expect(
    page.getByText("1 free OpenRouter variants discovered.", { exact: false }),
  ).toBeVisible();
  await page.getByLabel("Filter AI access").selectOption("free");
  await page.getByLabel("Search AI models").fill("Live model");
  await expect(page.locator(".model-list .model-option")).toHaveCount(2); // local mode + match
  await page
    .locator(".model-option")
    .filter({ hasText: "Live model · free" })
    .click();
  await expect(page.getByLabel("AI provider", { exact: true })).toHaveValue(
    "openrouter",
  );
  await expect(page.getByLabel("Model to verify and select")).toHaveValue(
    dynamic.id,
  );
  await page.getByLabel(/API key · never/).fill("fake-openrouter-ui-test-key");
  await page
    .getByRole("button", { name: "Connect securely", exact: true })
    .click();
  expect(connection.provider).toBe("openrouter");
  expect(connection.modelId).toBe(dynamic.id);
  await page.getByRole("button", { name: "Back to my study space" }).click();
  await page.getByRole("button", { name: "Let’s study together" }).click();
  await page
    .getByRole("button", { name: "Break it down", exact: true })
    .click();
  await expect(page.locator(".message-text").last()).toContainText(
    "free-model response",
  );
  expect(chat.modelId).toBe(dynamic.id);
  await page.reload();
  // Closing the AI panel clears its deep link; reload returns to the dashboard.
  await page.getByRole("button", { name: "Let’s study together" }).click();
  await expect(page.locator(".session-model")).toContainText(
    "org/live-model:free",
  );
  const storage = await page.evaluate(() => JSON.stringify(localStorage));
  expect(storage).not.toContain("fake-openrouter-ui-test-key");
});

test("Cloudflare requires an account, clears its token on account changes and sends no endpoint supplied by the browser", async ({
  page,
}) => {
  let connection;
  await page.route("**/api/status", (r) =>
    r.fulfill({ json: makeStatus(null) }),
  );
  await page.route("**/api/free-models", (r) =>
    r.fulfill({ json: { models: [], stale: false } }),
  );
  await page.route("**/api/connections", async (r) => {
    connection = r.request().postDataJSON();
    await r.fulfill({ json: makeStatus("cloudflare") });
  });
  await page.goto("/#ai");
  await page
    .getByLabel("AI provider", { exact: true })
    .selectOption("cloudflare");
  await expect(page.locator(".provider-access-info")).toContainText(
    "10,000-Neuron",
  );
  const key = page.getByLabel(/API key · never/);
  await key.fill("fake-cloudflare-ui-token");
  await expect(
    page.getByRole("button", { name: "Connect securely", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Cloudflare account ID").fill("a".repeat(32));
  await expect(key).toHaveValue("");
  await key.fill("fake-cloudflare-ui-token");
  await page.getByLabel("Model to verify and select").selectOption("cf-qwen");
  await page
    .getByRole("button", { name: "Connect securely", exact: true })
    .click();
  expect(connection.accountId).toBe("a".repeat(32));
  expect(connection.modelId).toBe("cf-qwen");
  expect(connection.baseUrl).toBeUndefined();
  await expect(key).toHaveValue("");
  await page.getByLabel("AI provider", { exact: true }).selectOption("groq");
  await expect(key).toHaveValue("");
  await expect(page.locator(".provider-access-info")).toContainText(
    "Free Plan",
  );
});

test("trial and paid options are not mislabeled as unlimited free; discovery failures leave the free router available", async ({
  page,
}) => {
  await page.route("**/api/status", (r) =>
    r.fulfill({ json: makeStatus(null) }),
  );
  await page.route("**/api/free-models", (r) =>
    r.fulfill({
      json: {
        models: [],
        stale: true,
        warning: "Live discovery is unavailable; retry later.",
      },
    }),
  );
  await page.goto("/#ai");
  await expect(
    page.getByText("Live discovery is unavailable; retry later."),
  ).toBeVisible();
  await page.getByLabel("Filter AI access").selectOption("free");
  await page.getByLabel("Search AI models").fill("Cerebras");
  await expect(page.locator(".model-list .model-option")).toHaveCount(1); // local only
  await page.getByLabel("Filter AI access").selectOption("trial");
  await expect(page.locator(".model-list .model-option")).toHaveCount(3);
  await page
    .getByLabel("AI provider", { exact: true })
    .selectOption("cerebras");
  await expect(page.locator(".provider-access-info")).toContainText(
    "verified payment method",
  );
  await page.getByLabel("AI provider", { exact: true }).selectOption("cohere");
  await expect(page.locator(".provider-access-info")).toContainText(
    "not production",
  );
  await page
    .getByLabel("AI provider", { exact: true })
    .selectOption("openrouter");
  await expect(page.getByLabel("Model to verify and select")).toHaveValue(
    "openrouter-free",
  );
});

test("expanded model picker fits a small screen", async ({ page }) => {
  await page.route("**/api/free-models", (r) =>
    r.fulfill({ json: { models: [dynamic], stale: false } }),
  );
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/#ai");
  await expect(page.getByLabel("Search AI models")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByLabel("AI provider", { exact: true })
    .selectOption("cloudflare");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
