import { test, expect } from "./workspace-fixture.js";
import { MODEL_CATALOG } from "../src/ai-models.js";

const disconnected = {
  sessionStorage: "encrypted-cookie",
  aiAvailable: false,
  models: MODEL_CATALOG.map((m) => ({ ...m, available: false })),
};
const connected = {
  ...disconnected,
  aiAvailable: true,
  models: MODEL_CATALOG.map((m) => ({
    ...m,
    available: m.provider === "openai",
    sessionKey: m.provider === "openai",
  })),
};
async function openChat(page) {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Let’s study together", exact: true })
    .click();
}
async function ask(page, text) {
  await page.getByLabel("Ask S-Bud a question", { exact: true }).fill(text);
  await page.getByRole("button", { name: "Send message", exact: true }).click();
}

test("account discovery works before connection, verifies an exact model, and resumes it after reload", async ({
  page,
}) => {
  let live = false,
    selected,
    discovered;
  await page.route("**/api/status", (route) =>
    route.fulfill({ json: live ? connected : disconnected }),
  );
  await page.route("**/api/free-models", (route) =>
    route.fulfill({ json: { models: [] } }),
  );
  await page.route("**/api/models/discover", async (route) => {
    discovered = route.request().postDataJSON();
    await route.fulfill({
      json: {
        models: [
          { model: "gpt-current-account", name: "My current chat model" },
        ],
        warning: "Not yet inference-tested.",
      },
    });
  });
  await page.route("**/api/connections", async (route) => {
    selected = route.request().postDataJSON();
    live = true;
    await route.fulfill({
      json: {
        ...connected,
        verified: { openai: { model: "gpt-current-account", at: Date.now() } },
      },
    });
  });
  await page.route("**/api/chat", (route) => {
    expect(route.request().postDataJSON().modelId).toBe(
      "native:openai:gpt-current-account",
    );
    return route.fulfill({
      json: { reply: "An answer from the exact account model." },
    });
  });
  await page.goto("/#ai");
  await page.locator("#ai-key").fill("fake-discovery-browser-key");
  await page
    .getByRole("button", { name: "Load my provider models", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "1 account models loaded",
  );
  expect(discovered).toEqual({
    provider: "openai",
    apiKey: "fake-discovery-browser-key",
  });
  await expect(page.locator("#ai-connection-model")).toHaveValue(
    "native:openai:gpt-current-account",
  );
  await page
    .getByRole("button", { name: "Connect securely", exact: true })
    .click();
  expect(selected.modelId).toBe("native:openai:gpt-current-account");
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage })),
  ).not.toContain("fake-discovery-browser-key");
  await page
    .getByRole("button", { name: "Back to my study space", exact: true })
    .click();
  await page.reload();
  await page
    .getByRole("button", { name: "Let’s study together", exact: true })
    .click();
  await ask(page, "Explain this topic.");
  await expect(page.locator(".message-text").last()).toContainText(
    "exact account model",
  );
  await expect(page.locator(".chat-mode")).toContainText("GPT-CURRENT-ACCOUNT");
});

test("failed answers retry without duplicated questions or error text in prompts; conversations survive reopening", async ({
  page,
}) => {
  let count = 0;
  await page.route("**/api/status", (r) => r.fulfill({ json: connected }));
  await page.route("**/api/chat", async (r) => {
    const body = r.request().postDataJSON();
    count++;
    if (count === 1)
      return r.fulfill({
        status: 502,
        json: { error: "Provider quota unavailable." },
      });
    expect(body.messages.filter((m) => m.role === "user")).toHaveLength(1);
    expect(JSON.stringify(body.messages)).not.toContain("quota unavailable");
    await r.fulfill({
      json: {
        reply:
          "## A clear answer\n\n- **First step**: check the leaf.\n- Second step: record the result.\n\n$E=mc^2$",
        latencyMs: 1200,
        model: "GPT test",
        usage: { outputTokens: 30 },
      },
    });
  });
  await openChat(page);
  await ask(page, "Help me understand the leaf.");
  await expect(page.locator(".chat-error")).toContainText(
    "Provider quota unavailable.",
  );
  await page
    .getByRole("button", { name: "Retry last question", exact: true })
    .click();
  await expect(
    page
      .locator(".message-text")
      .last()
      .getByRole("heading", { name: "A clear answer" }),
  ).toBeVisible();
  await expect(
    page.locator(".message-text").last().locator("strong"),
  ).toHaveText("First step");
  await expect(
    page.locator(".message-text").last().locator(".katex"),
  ).toBeVisible();
  await expect(page.locator(".chat-reply-meta")).toContainText(
    "30 output tokens",
  );
  await page.reload();
  await page
    .getByRole("button", { name: "Let’s study together", exact: true })
    .click();
  await expect(page.locator(".message-text").last()).toContainText(
    "record the result",
  );
  expect(count).toBe(2);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export chat", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("sbud-conversation.md");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Clear chat", exact: true }).click();
  await expect(page.locator(".message-text")).toHaveCount(1);
});

test("stop cancels a pending response; unsafe markup and remote images never execute or load", async ({
  page,
}) => {
  let count = 0;
  await page.route("**/api/status", (r) => r.fulfill({ json: connected }));
  await page.route("**/api/chat", async (route) => {
    count++;
    if (count === 1) {
      await new Promise((r) => setTimeout(r, 1800));
      await route
        .fulfill({ json: { reply: "Late answer must not appear." } })
        .catch(() => {});
      return;
    }
    await route.fulfill({
      json: {
        reply:
          "<script>window.badAI=true</script>\n\n[bad](javascript:alert(1))\n\n![tracking](https://tracking.invalid/pixel)\n\nA safe answer.",
      },
    });
  });
  await openChat(page);
  await ask(page, "A slow question.");
  await page
    .getByRole("button", { name: "Stop response", exact: true })
    .click();
  await expect(page.locator(".chat-error")).toContainText("Response stopped");
  await expect(
    page.getByRole("button", { name: "Retry last question", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Retry last question", exact: true })
    .click();
  await expect(page.locator(".message-text").last()).toContainText(
    "A safe answer.",
  );
  await expect(
    page.locator(".message-text").last().locator("img,script"),
  ).toHaveCount(0);
  expect(await page.evaluate(() => window.badAI)).toBeUndefined();
  expect(
    await page
      .locator(".message-text")
      .last()
      .getByRole("link")
      .getAttribute("href"),
  ).not.toMatch(/javascript:/);
  await expect(page.locator(".message-text")).not.toContainText([
    "Late answer must not appear.",
  ]);
});

test("provider-specific disconnect keeps other connected providers and model controls fit mobile", async ({
  page,
}) => {
  let deleted;
  const all = {
    ...connected,
    models: connected.models.map((m) => ({
      ...m,
      available: ["openai", "google"].includes(m.provider),
      sessionKey: ["openai", "google"].includes(m.provider),
    })),
  };
  await page.route("**/api/status", (r) => r.fulfill({ json: all }));
  await page.route("**/api/free-models", (r) =>
    r.fulfill({ json: { models: [] } }),
  );
  await page.route("**/api/connections?provider=*", (r) => {
    deleted = r.request().url();
    return r.fulfill({ json: connected });
  });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/#ai");
  await page
    .getByRole("button", { name: "Disconnect Google Gemini", exact: true })
    .click();
  expect(deleted).toContain("provider=google");
  await expect(
    page.getByRole("button", { name: "Disconnect OpenAI", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Disconnect Google Gemini", exact: true }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
