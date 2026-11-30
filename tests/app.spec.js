import { test, expect } from "./workspace-fixture.js";

const uploadText = `Chapter 1: Ecosystems\nAn ecosystem includes living organisms and their physical environment.\nEnergy flows through food chains from producers to consumers.\n\nChapter 2: Biodiversity\nBiodiversity describes the variety of life in a given area.\nConservation protects ecosystems and endangered species.`;

async function uploadPasted(page) {
  await page
    .getByRole("button", { name: "Upload syllabus", exact: true })
    .click();
  await page.getByRole("button", { name: "Paste text", exact: true }).click();
  await page.getByRole("textbox", { name: "Syllabus text" }).fill(uploadText);
  await page.getByRole("button", { name: "Make it my learning space" }).click();
  await expect(
    page.getByRole("heading", { name: "Big syllabus. Little steps." }),
  ).toBeVisible();
}

test("dashboard is complete, filters work, and no client errors occur", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Hey, Alex/ })).toBeVisible();
  await expect(page.locator(".topic-card")).toHaveCount(3);
  await page.getByRole("button", { name: "Biology", exact: true }).click();
  await expect(page.locator(".topic-card")).toHaveCount(2);
  await expect(
    page.getByRole("button", { name: "Cells & their world", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("S-Bud teaches, chats, quizzes, and persists completed lessons", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Let’s study together" }).click();
  await expect(
    page.getByRole("heading", { name: "Let’s figure it out. Together." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Give me an example", exact: true })
    .click();
  await expect(page.locator(".message-text").last()).toContainText(
    "solar-powered kitchen",
  );
  await page.getByRole("button", { name: "B Water", exact: true }).click();
  await expect(page.locator(".quiz-result")).toContainText(
    "That’s an aha moment!",
  );
  await page
    .getByRole("button", { name: "I’ve got this · Mark as explored" })
    .click();
  await expect(
    page.getByRole("button", { name: "Another little discovery, made." }),
  ).toBeDisabled();
  await page.reload();
  await page.getByRole("button", { name: "My progress", exact: true }).click();
  await expect(page.locator(".stat-card").first().locator("strong")).toHaveText(
    "1",
  );
});

test("pasted syllabus replaces starter topics and keeps source-based notes", async ({
  page,
}) => {
  await page.goto("/");
  await uploadPasted(page);
  await expect(page.locator(".topic-card")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Chapter 1: Ecosystems", exact: true })
    .click();
  await expect(page.locator(".lesson-points")).toContainText(
    "Energy flows through food chains",
  );
  await page
    .getByRole("textbox", { name: "Ask S-Bud a question" })
    .fill("Explain ecosystems");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.locator(".message-text").last()).toContainText(
    "Source: My pasted syllabus",
  );
  await page.reload();
  await page.getByRole("button", { name: "My syllabus", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "My pasted syllabus", exact: true }),
  ).toBeVisible();
});

test("text file upload is parsed and search finds the right topic", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Upload syllabus", exact: true })
    .click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Ecology.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(uploadText),
  });
  await page.getByRole("button", { name: "Make it my learning space" }).click();
  await expect(
    page.getByRole("heading", { name: "Ecology.txt", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Search syllabus" })
    .fill("Biodiversity");
  await expect(page.locator(".topic-card")).toHaveCount(1);
  await expect(page.locator(".topic-card")).toContainText(
    "Chapter 2: Biodiversity",
  );
  await page.getByRole("textbox", { name: "Search syllabus" }).fill("not here");
  await expect(
    page.getByRole("heading", { name: "No topics found, just yet." }),
  ).toBeVisible();
});

test("flashcards reveal answers and track remembered cards", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Flashcards", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "I’ve got this", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Flip card to reveal answer" })
    .click();
  await expect(
    page.getByRole("button", { name: "Show question" }),
  ).toContainText("chemical energy");
  await page
    .getByRole("button", { name: "I’ve got this", exact: true })
    .click();
  await expect(page.locator(".flashcard-topline")).toContainText("02");
  await page.getByRole("button", { name: "My progress", exact: true }).click();
  await expect(page.locator(".stat-card").nth(2).locator("strong")).toHaveText(
    "1",
  );
});

test("focus timer can run, pause, reset, and survive modal closing", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Find my focus", exact: true })
    .click();
  await expect(page.locator(".focus-clock")).toContainText("25:00");
  await page.getByRole("button", { name: "15 minutes", exact: true }).click();
  await page
    .getByRole("button", { name: "Let’s do this", exact: true })
    .click();
  await expect(page.locator(".focus-clock strong")).toHaveText("14:59", {
    timeout: 3000,
  });
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();
  await expect(page.locator(".floating-timer")).toBeVisible();
  await page.locator(".floating-timer").click();
  await page.getByRole("button", { name: "Take a pause", exact: true }).click();
  await page
    .getByRole("button", { name: "Reset focus timer", exact: true })
    .click();
  await expect(page.locator(".focus-clock strong")).toHaveText("15:00");
});

test("settings save a name and workspace can be reset", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Settings & preferences", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "What should S-Bud call you?" })
    .fill("Curious");
  await page
    .getByRole("button", { name: "Save my preferences", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Hey, Curious/ }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: /Hey, Curious/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Settings & preferences", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Start fresh · reset workspace", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Yes, reset workspace", exact: true })
    .click();
  await expect(page.locator(".topic-card")).toHaveCount(3);
});

test("mobile navigation, study and uploads fit without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Hey, Alex/ })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("button", { name: "Open navigation", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Study with S-Bud", exact: false })
    .click();
  await expect(
    page.getByRole("heading", { name: "Let’s figure it out. Together." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

for (const extension of ["pdf", "docx"]) {
  test(`${extension.toUpperCase()} syllabus is extracted in the browser`, async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("button", { name: "Upload syllabus", exact: true })
      .click();
    await page
      .locator("input[type=file]")
      .setInputFiles(`tests/fixtures/syllabus.${extension}`);
    await page
      .getByRole("button", { name: "Make it my learning space" })
      .click();
    await expect(
      page.getByRole("heading", { name: `syllabus.${extension}`, exact: true }),
    ).toBeVisible({ timeout: 15000 });
    await expect(page.locator(".topic-card")).toHaveCount(2);
    await page
      .getByRole("button", { name: "Chapter 1: Ecosystems", exact: true })
      .click();
    await expect(page.locator(".lesson-points")).toContainText(
      "Energy flows through food chains",
    );
  });
}

test("outline-only upload never presents invented flashcards", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Upload syllabus", exact: true })
    .click();
  await page.getByRole("button", { name: "Paste text", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Syllabus text" })
    .fill(
      "Unit 1: Photosynthesis\nUnit 2: Atoms and molecules\nUnit 3: Probability",
    );
  await page.getByRole("button", { name: "Make it my learning space" }).click();
  await expect(page.locator(".topic-card")).toHaveCount(3);
  await page.getByRole("button", { name: "Flashcards", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "A little more detail, a lot more recall.",
    }),
  ).toBeVisible();
});

test("voice buttons invoke speech and animate S-Bud", async ({ page }) => {
  await page.addInitScript(() => {
    window.speechSynthesis.speak = (utterance) => {
      window.__spokenText = utterance.text;
      utterance.onstart?.(new Event("start"));
    };
    window.speechSynthesis.cancel = () => {};
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Hear S-Bud's personality", exact: true })
    .click();
  await expect(page.locator(".tutor-card.tutor-bud .tutor-avatar")).toHaveClass(
    /talking/,
  );
  expect(await page.evaluate(() => window.__spokenText)).toContain(
    "study buddy",
  );
  await page
    .getByRole("button", { name: "Stop S-Bud preview", exact: true })
    .click();
  await expect(
    page.locator(".tutor-card.tutor-bud .tutor-avatar"),
  ).not.toHaveClass(/talking/);
  await page.getByRole("button", { name: "Let’s study together" }).click();
  await page.getByRole("button", { name: /Listen to this lesson/ }).click();
  expect(await page.evaluate(() => window.__spokenText)).toContain(
    "chloroplasts",
  );
});

test("connected AI chat sends grounded context through the same-origin API", async ({
  page,
}) => {
  let sentBody;
  await page.route("**/api/status", (route) =>
    route.fulfill({ json: { aiAvailable: true } }),
  );
  await page.route("**/api/chat", async (route) => {
    sentBody = route.request().postDataJSON();
    await route.fulfill({
      json: {
        reply:
          "An ecosystem connects living organisms with their environment. [Your syllabus]",
      },
    });
  });
  await page.goto("/");
  await expect(page.locator(".local-mode")).toContainText("GPT-4.1 mini");
  await uploadPasted(page);
  await page
    .getByRole("button", { name: "Chapter 1: Ecosystems", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Ask S-Bud a question" })
    .fill("Explain ecosystems");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.locator(".message-text").last()).toContainText(
    "[Your syllabus]",
  );
  expect(sentBody.topic).toBe("Chapter 1: Ecosystems");
  expect(sentBody.context).toContain("Energy flows through food chains");
  expect(sentBody.messages.at(-1).content).toBe("Explain ecosystems");
});
