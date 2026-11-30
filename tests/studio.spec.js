import { test, expect } from "./workspace-fixture.js";
import { MODEL_CATALOG } from "../src/ai-models.js";

const models = MODEL_CATALOG.map((m) => ({ ...m, available: true }));

// Provider workflow tests must not depend on the changing public discovery
// catalog. Discovery itself is exercised with explicit fixtures in free-models.
test.beforeEach(async ({ page }) => {
  await page.route("**/api/free-models", (route) =>
    route.fulfill({ json: { models: [], stale: false } }),
  );
});

test("selecting a tutor persists the character, theme, teaching voice and local method", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".tutor-card")).toHaveCount(4);
  await page
    .getByRole("button", { name: "Choose Blaze", exact: true })
    .first()
    .click();
  await expect(page.locator(".showcase-hero")).toHaveClass(/showcase-blaze/);
  await expect(page.locator(".tutor-blaze .tutor-choose")).toContainText(
    "Your current tutor",
  );
  await page.reload();
  await expect(page.locator(".showcase-hero")).toHaveClass(/showcase-blaze/);
  await page.getByRole("button", { name: "Let’s study together" }).click();
  await expect(page.locator(".chat-buddy-header")).toContainText(
    "Your tutor, Blaze",
  );
  await page
    .getByRole("button", { name: "Break it down", exact: true })
    .click();
  await expect(page.locator(".message-text").last()).toContainText(
    "NO-FLUFF BREAKDOWN",
  );
  await expect(page.locator(".message-text").last()).toContainText(
    "YOUR DRILL",
  );
});

test("switching tutors starts a fresh conversation without losing lesson progress", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Let’s study together" }).click();
  await page
    .getByRole("button", { name: "I’ve got this · Mark as explored" })
    .click();
  await page.locator(".session-tutor").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Choose Nova", exact: true })
    .first()
    .click();
  await expect(page.locator(".chat-buddy-header")).toContainText("Nova");
  await expect(page.locator(".message-text")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Another little discovery, made." }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Break it down", exact: true })
    .click();
  await expect(page.locator(".message-text").last()).toContainText(
    "THE BIG REVEAL",
  );
});

test("personality lab shows a teaching recipe and starts the selected tutor", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Meet your tutors/ }).click();
  await page
    .getByRole("button", { name: "Choose Pixel", exact: true })
    .first()
    .click();
  await expect(page.locator(".teaching-recipe")).toContainText("Funny analogy");
  await page
    .getByRole("button", { name: "Study with Pixel", exact: true })
    .click();
  await expect(page.locator(".message-text").first()).toContainText(
    "brain gym",
  );
});

test("AI chooser switches between real model IDs, keeps the tutor, and supports local mode", async ({
  page,
}) => {
  const payloads = [];
  await page.route("**/api/status", (r) =>
    r.fulfill({ json: { aiAvailable: true, models } }),
  );
  await page.route("**/api/chat", async (r) => {
    payloads.push(r.request().postDataJSON());
    await r.fulfill({
      json: { reply: "Model-backed answer. [Starter lesson]" },
    });
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Choose Blaze", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Choose AI model", exact: true })
    .click();
  await page
    .getByRole("button", { name: /Claude Sonnet 4\.5\s*KEY CONNECTED/ })
    .click();
  await page.getByRole("button", { name: "Back to my study space" }).click();
  await page.getByRole("button", { name: "Let’s study together" }).click();
  await page
    .getByRole("button", { name: "Break it down", exact: true })
    .click();
  await expect(page.locator(".message-text").last()).toContainText(
    "Model-backed answer",
  );
  expect(payloads[0].modelId).toBe("claude-sonnet");
  expect(payloads[0].tutorId).toBe("blaze");
  await page.locator(".session-model").click();
  await page
    .getByRole("button", { name: /Gemini 2\.5 Flash\s*KEY CONNECTED/ })
    .click();
  await page.getByRole("button", { name: "Back to my study space" }).click();
  await expect(page.locator(".chat-mode")).toContainText("GEMINI 2.5 FLASH");
  await page.locator(".session-model").click();
  await page.getByRole("button", { name: /Local study mode\s*NO KEY/ }).click();
  await page.getByRole("button", { name: "Back to my study space" }).click();
  await expect(page.locator(".chat-mode")).toContainText("LOCAL STUDY MODE");
});

test("session key UI verifies through the server and never saves the key to localStorage", async ({
  page,
}) => {
  let keySent;
  await page.route("**/api/status", (r) =>
    r.fulfill({
      json: {
        aiAvailable: false,
        models: MODEL_CATALOG.map((m) => ({ ...m, available: false })),
      },
    }),
  );
  await page.route("**/api/connections", async (r) => {
    keySent = r.request().postDataJSON().apiKey;
    await r.fulfill({
      json: {
        aiAvailable: true,
        models: models.map((m) => ({
          ...m,
          sessionKey: m.provider === "google",
        })),
      },
    });
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Choose AI model", exact: true })
    .click();
  await page.getByLabel("AI provider", { exact: true }).selectOption("google");
  await page
    .getByLabel("API key · never stored in plaintext on your device", {
      exact: true,
    })
    .fill("fake-ui-test-key-not-a-real-credential");
  await expect(
    page.getByLabel("API key · never stored in plaintext on your device", {
      exact: true,
    }),
  ).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Connect securely" }).click();
  await expect(
    page.getByLabel("API key · never stored in plaintext on your device", {
      exact: true,
    }),
  ).toHaveValue("");
  expect(keySent).toBe("fake-ui-test-key-not-a-real-credential");
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage })),
  ).not.toContain(keySent);
  await expect(page.locator(".model-option.selected")).toContainText("Gemini");
});

test("invalid API setup shows a clear error instead of faking a connection", async ({
  page,
}) => {
  await page.route("**/api/connections", (r) =>
    r.fulfill({
      status: 502,
      json: {
        error:
          "This server could not reach OpenAI. Check server internet access and try again.",
      },
    }),
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "Choose AI model", exact: true })
    .click();
  await page
    .getByLabel("API key · never stored in plaintext on your device", {
      exact: true,
    })
    .fill("fake-test-rejected-key");
  await page.getByRole("button", { name: "Connect securely" }).click();
  await expect(page.getByRole("alert")).toContainText("could not reach OpenAI");
  await expect(page.locator(".model-option.selected")).toContainText(
    "Local study mode",
  );
});

test("installation panel has honest, device-specific instructions", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Install app", exact: true }).click();
  await expect(page.locator(".install-panel")).toContainText("not an APK");
  await page
    .getByRole("button", { name: "iPhone / iPad", exact: true })
    .click();
  await expect(page.locator(".install-steps")).toContainText("Safari");
  await page.getByRole("button", { name: "Android", exact: true }).click();
  await expect(page.locator(".install-steps")).toContainText("Chrome");
  await page.getByRole("button", { name: "Desktop", exact: true }).click();
  await expect(page.locator(".install-steps")).toContainText("Chrome or Edge");
});

test("installable browser event invokes the actual install prompt", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    event.prompt = async () => {
      window.__installPromptUsed = true;
    };
    event.userChoice = Promise.resolve({ outcome: "accepted" });
    window.dispatchEvent(event);
  });
  await page.getByRole("button", { name: "Install app", exact: true }).click();
  await page
    .getByRole("button", { name: "Install S-Bud", exact: true })
    .click();
  expect(await page.evaluate(() => window.__installPromptUsed)).toBe(true);
  await expect(page.locator(".installed-status")).toContainText("installed");
});

test("character and model APIs validate input and expose no secrets", async ({
  request,
}) => {
  const status = await request.get("/api/status");
  expect(status.ok()).toBe(true);
  const data = await status.json();
  expect(data.models.length).toBeGreaterThanOrEqual(31);
  expect(JSON.stringify(data)).not.toMatch(/sk-|apiKey/);
  const invalid = await request.post("/api/connections", {
    headers: { "x-sbud-client": "web" },
    data: { provider: "__proto__", apiKey: "fake-key-not-real-at-all" },
  });
  expect(invalid.status()).toBe(400);
  const csrf = await request.post("/api/connections", {
    data: { provider: "openai", apiKey: "fake-key-not-real-at-all" },
  });
  expect(csrf.status()).toBe(400);
  const badModel = await request.post("/api/chat", {
    data: {
      modelId: "arbitrary-model",
      messages: [{ role: "user", content: "Hi" }],
      context: "",
    },
  });
  expect(badModel.status()).toBe(400);
});

test("new cast and controls fit on small screens", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("button", { name: "Choose Blaze", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Let’s study together" }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator(".session-tutor").click();
  expect(
    await page.evaluate(
      () =>
        document.querySelector(".cast-picker-modal").scrollWidth <=
        document.querySelector(".cast-picker-modal").clientWidth,
    ),
  ).toBe(true);
});

test("switching provider clears and re-masks a key entered for another provider", async ({
  page,
}) => {
  await page.route("**/api/status", (r) =>
    r.fulfill({
      json: {
        aiAvailable: false,
        models: MODEL_CATALOG.map((m) => ({ ...m, available: false })),
      },
    }),
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "Choose AI model", exact: true })
    .click();
  const key = page.getByLabel(
    "API key · never stored in plaintext on your device",
    {
      exact: true,
    },
  );
  await key.fill("fake-openai-key-never-send-to-another-provider");
  await page.getByRole("button", { name: "Show API key", exact: true }).click();
  await expect(key).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: /Claude Sonnet 4\.5/ }).click();
  await expect(page.getByLabel("AI provider", { exact: true })).toHaveValue(
    "anthropic",
  );
  await expect(key).toHaveValue("");
  await expect(key).toHaveAttribute("type", "password");
  await expect(
    page.getByRole("button", { name: "Connect securely" }),
  ).toBeDisabled();
  await key.fill("fake-anthropic-key-only-for-tests");
  await page.getByRole("button", { name: "Show API key", exact: true }).click();
  await page.getByLabel("AI provider", { exact: true }).selectOption("google");
  await expect(key).toHaveValue("");
  await expect(key).toHaveAttribute("type", "password");
});

test("custom provider connects, selects the exact model, chats and disconnects", async ({
  page,
}) => {
  let connected = false;
  let submitted, chat;
  const status = () => ({
    aiAvailable: connected,
    models: MODEL_CATALOG.map((m) => ({
      ...m,
      ...(m.id === "custom" && connected
        ? {
            name: "org/my-model",
            model: "org/my-model",
            available: true,
            sessionKey: true,
          }
        : { available: false }),
    })),
  });
  await page.route("**/api/status", (r) => r.fulfill({ json: status() }));
  await page.route("**/api/connections", async (r) => {
    connected = r.request().method() === "POST";
    if (connected) submitted = r.request().postDataJSON();
    await r.fulfill({ json: status() });
  });
  await page.route("**/api/chat", async (r) => {
    chat = r.request().postDataJSON();
    await r.fulfill({
      json: { reply: "Custom study reply.", model: "org/my-model" },
    });
  });
  await page.goto("/#ai");
  await page.getByLabel("AI provider", { exact: true }).selectOption("custom");
  const key = page.getByLabel(
    "API key · never stored in plaintext on your device",
    { exact: true },
  );
  await page
    .getByLabel("API base URL", { exact: true })
    .fill("https://api.provider.com/v1");
  await page.getByLabel("Model ID", { exact: true }).fill("org/my-model");
  await key.fill("fake-custom-test-key");
  await page.getByRole("button", { name: "Show API key", exact: true }).click();
  await page
    .getByLabel("API base URL", { exact: true })
    .fill("https://api.other-provider.com/v1");
  await expect(key).toHaveValue("");
  await expect(key).toHaveAttribute("type", "password");
  await expect(
    page.getByRole("button", { name: "Connect securely" }),
  ).toBeDisabled();
  await key.fill("fake-custom-test-key");
  await page.getByRole("button", { name: "Connect securely" }).click();
  await expect(page.locator(".model-option.selected")).toContainText(
    "org/my-model",
  );
  expect(submitted).toEqual({
    provider: "custom",
    apiKey: "fake-custom-test-key",
    baseUrl: "https://api.other-provider.com/v1",
    model: "org/my-model",
    format: "openai",
  });
  await expect(key).toHaveValue("");
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage })),
  ).not.toContain("fake-custom-test-key");
  await page.getByRole("button", { name: "Back to my study space" }).click();
  await expect(
    page.getByRole("button", { name: "Choose AI model", exact: true }),
  ).toContainText("org/my-model");
  await page.getByRole("button", { name: "Let’s study together" }).click();
  await page
    .getByRole("button", { name: "Break it down", exact: true })
    .click();
  await expect(page.locator(".message-text").last()).toContainText(
    "Custom study reply.",
  );
  expect(chat.modelId).toBe("custom");
  await page
    .getByRole("button", { name: "Choose AI model", exact: true })
    .click();
  await page.getByRole("button", { name: "Disconnect session keys" }).click();
  await expect(page.locator(".model-option.selected")).toContainText(
    "Local study mode",
  );
});

test("custom access token option clears credentials, connects and never persists the token", async ({
  page,
}) => {
  let submitted;
  await page.route("**/api/status", (r) =>
    r.fulfill({
      json: {
        aiAvailable: false,
        models: MODEL_CATALOG.map((m) => ({ ...m, available: false })),
      },
    }),
  );
  await page.route("**/api/connections", async (r) => {
    submitted = r.request().postDataJSON();
    await r.fulfill({
      json: {
        aiAvailable: true,
        models: MODEL_CATALOG.map((m) => ({
          ...m,
          available: m.id === "custom",
          sessionKey: m.id === "custom",
        })),
      },
    });
  });
  await page.goto("/#ai");
  await page.getByLabel("AI provider", { exact: true }).selectOption("custom");
  await page
    .getByLabel("API base URL", { exact: true })
    .fill("https://api.provider.com/v1");
  await page.getByLabel("Model ID", { exact: true }).fill("org/my-model");
  await page.locator("#ai-key").fill("fake-api-key-to-clear");
  await page.getByRole("button", { name: "Show API key", exact: true }).click();
  await page
    .getByLabel("Authentication type", { exact: true })
    .selectOption("bearer-token");
  const token = page.getByLabel(
    "Access token · never stored in plaintext on your device",
    { exact: true },
  );
  await expect(token).toHaveValue("");
  await expect(token).toHaveAttribute("type", "password");
  await expect(
    page.getByText("Tokens are not refreshed automatically", { exact: false }),
  ).toBeVisible();
  await token.fill("Bearer fake.access.token");
  await page
    .getByRole("button", { name: "Show access token", exact: true })
    .click();
  await expect(token).toHaveAttribute("type", "text");
  await page
    .getByRole("button", { name: "Hide access token", exact: true })
    .click();
  await page.getByRole("button", { name: "Connect securely" }).click();
  await expect(page.locator(".model-option.selected")).toContainText(
    "Custom model",
  );
  expect(submitted).toEqual({
    provider: "custom",
    authType: "bearer-token",
    accessToken: "Bearer fake.access.token",
    baseUrl: "https://api.provider.com/v1",
    model: "org/my-model",
    format: "openai",
  });
  await expect(token).toHaveValue("");
  expect(
    await page.evaluate(() =>
      JSON.stringify({
        local: { ...localStorage },
        session: { ...sessionStorage },
      }),
    ),
  ).not.toContain("fake.access.token");
  await token.fill("another.fake.token");
  await page
    .getByRole("button", { name: "Show access token", exact: true })
    .click();
  await page
    .getByLabel("Authentication type", { exact: true })
    .selectOption("api-key");
  await expect(page.locator("#ai-key")).toHaveValue("");
  await expect(page.locator("#ai-key")).toHaveAttribute("type", "password");
});

test("NVIDIA is a first-class provider, verifies its key and selects the hosted model", async ({
  page,
}) => {
  let submitted;
  await page.route("**/api/status", (r) =>
    r.fulfill({
      json: {
        aiAvailable: false,
        models: MODEL_CATALOG.map((m) => ({ ...m, available: false })),
      },
    }),
  );
  await page.route("**/api/connections", async (r) => {
    submitted = r.request().postDataJSON();
    await r.fulfill({
      json: {
        aiAvailable: true,
        models: MODEL_CATALOG.map((m) => ({
          ...m,
          available: m.provider === "nvidia",
          sessionKey: m.provider === "nvidia",
        })),
      },
    });
  });
  await page.goto("/#ai");
  await page
    .locator(".model-option")
    .filter({ hasText: /NVIDIA · Hosted on NVIDIA API Catalog/ })
    .click();
  await expect(page.getByLabel("AI provider", { exact: true })).toHaveValue(
    "nvidia",
  );
  await expect(page.getByLabel("API base URL", { exact: true })).toHaveCount(0);
  const key = page.locator("#ai-key");
  await key.fill("fake-nvidia-ui-key");
  await page.getByRole("button", { name: "Connect securely" }).click();
  await expect(page.locator(".model-option.selected")).toContainText(
    "Llama 3.3 70B",
  );
  expect(submitted).toEqual({
    provider: "nvidia",
    modelId: "nvidia-llama",
    apiKey: "fake-nvidia-ui-key",
  });
  await expect(key).toHaveValue("");
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage })),
  ).not.toContain("fake-nvidia-ui-key");
});

for (const format of ["anthropic", "gemini"]) {
  test(`custom ${format} format is selectable and sent with the connection`, async ({
    page,
  }) => {
    let submitted;
    await page.route("**/api/status", (r) =>
      r.fulfill({
        json: {
          aiAvailable: false,
          models: MODEL_CATALOG.map((m) => ({ ...m, available: false })),
        },
      }),
    );
    await page.route("**/api/connections", async (r) => {
      submitted = r.request().postDataJSON();
      await r.fulfill({
        json: {
          aiAvailable: true,
          models: MODEL_CATALOG.map((m) => ({
            ...m,
            available: m.id === "custom",
            sessionKey: m.id === "custom",
          })),
        },
      });
    });
    await page.goto("/#ai");
    await page
      .getByLabel("AI provider", { exact: true })
      .selectOption("custom");
    await page
      .getByLabel("API base URL", { exact: true })
      .fill("https://api.provider.com/v1");
    await page.getByLabel("Model ID", { exact: true }).fill("test-model");
    await page.locator("#ai-key").fill("fake-key-for-previous-format");
    await page
      .getByRole("button", { name: "Show API key", exact: true })
      .click();
    await page.getByLabel("API format", { exact: true }).selectOption(format);
    await expect(page.locator("#ai-key")).toHaveValue("");
    await expect(page.locator("#ai-key")).toHaveAttribute("type", "password");
    await expect(
      page.getByRole("button", { name: "Connect securely" }),
    ).toBeDisabled();
    await page.locator("#ai-key").fill("fake-non-openai-api-key");
    await page.getByRole("button", { name: "Connect securely" }).click();
    await expect(page.locator(".model-option.selected")).toContainText(
      "Custom model",
    );
    expect(submitted).toEqual({
      provider: "custom",
      format,
      baseUrl: "https://api.provider.com/v1",
      model: "test-model",
      apiKey: "fake-non-openai-api-key",
    });
    await expect(page.locator("#ai-key")).toHaveValue("");
  });
}

test("remember opt-in is sent securely and a selected expired AI never silently answers in local mode", async ({
  page,
}) => {
  let live = false,
    remembered = false;
  const models = MODEL_CATALOG.map((m) => ({
    ...m,
    available: live && m.provider === "openai",
    sessionKey: live && m.provider === "openai",
  }));
  const status = () => ({
    sessionStorage: "encrypted-cookie",
    remembered,
    aiAvailable: live,
    models: models.map((m) => ({
      ...m,
      available: live && m.provider === "openai",
      sessionKey: live && m.provider === "openai",
    })),
    sessionExpires: live ? Date.now() + 30 * 24 * 3600 * 1000 : null,
  });
  await page.route("**/api/status", (route) =>
    route.fulfill({ json: status() }),
  );
  await page.route("**/api/connections", async (route) => {
    const payload = route.request().postDataJSON();
    remembered = payload.remember === true;
    live = true;
    await route.fulfill({ json: status() });
  });
  await page.route("**/api/models/test", (route) =>
    route.fulfill({
      json: {
        ...status(),
        reply: "A live test answer.",
        latencyMs: 100,
        usage: { inputTokens: 2, outputTokens: 5 },
      },
    }),
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "Choose AI model", exact: true })
    .click();
  await page.getByLabel(/Remember AI connections/).check();
  await page
    .getByLabel("API key · never stored in plaintext on your device", {
      exact: true,
    })
    .fill("fake-remember-key");
  await page.getByRole("button", { name: "Connect securely" }).click();
  expect(remembered).toBe(true);
  await expect(
    page.getByText(/Remembered on this device · expires/),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Test selected model", exact: true })
    .click();
  await expect(
    page.getByText(
      "This model answered successfully. Your connection is working.",
      { exact: true },
    ),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Back to my study space", exact: true })
    .click();
  live = false;
  await page.reload();
  await expect(page.getByRole("alert")).toContainText(
    "Your selected AI connection is unavailable or expired",
  );
  await page.getByRole("button", { name: "Let’s study together" }).click();
  await page
    .getByRole("button", { name: "Break it down", exact: true })
    .click();
  await expect(page.locator(".model-panel")).toBeVisible();
});
