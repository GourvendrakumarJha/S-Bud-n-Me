import { test, expect } from "./workspace-fixture.js";
import { parseSyllabus } from "../src/study.js";

const content =
  "Chapter 1: Crystal gardens\nCrystal gardens contain blue crystals in shallow trays.\nThe trays are kept beside the north window.\n\nChapter 2: Care\nWater is added to the trays on alternate days.";

async function uploadContent(page, text = content, name = "teaching.txt") {
  await page
    .getByRole("button", { name: "Upload teaching content", exact: true })
    .click();
  await page
    .locator("input[type=file]")
    .setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
  await page
    .getByRole("button", { name: "Use as teaching content", exact: true })
    .click();
  await expect(
    page.getByLabel("Teach only from this file", { exact: true }),
  ).toBeChecked();
}

test("optional teaching file preserves the syllabus, persists, refuses unknown facts and can be removed", async ({
  page,
}) => {
  const original = parseSyllabus(
    "Chapter 1: Original roadmap\nThe original roadmap contains its own separate source material.",
    "original.txt",
  );
  await page.addInitScript(
    (data) => localStorage.setItem("sbud-syllabus", JSON.stringify(data)),
    original,
  );
  await page.goto("/");
  await expect(
    page.getByLabel("Teach only from this file", { exact: true }),
  ).toBeDisabled();
  await uploadContent(page);
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("sbud-syllabus")).name,
    ),
  ).toBe("original.txt");
  await page.reload();
  await expect(
    page.getByLabel("Teach only from this file", { exact: true }),
  ).toBeChecked();
  await page.getByRole("button", { name: "My syllabus", exact: true }).click();
  await page
    .getByRole("button", { name: "Chapter 1: Crystal gardens", exact: true })
    .click();
  await expect(page.locator(".lesson-points")).toContainText("blue crystals");
  await expect(page.locator(".lesson-content")).not.toContainText(
    "original roadmap",
  );
  await expect(page.locator(".lesson-content")).not.toContainText(
    "solar-powered",
  );
  await page
    .getByRole("button", { name: "Break it down", exact: true })
    .click();
  await expect(page.locator(".message-text").last()).toContainText(
    "[Teaching file]",
  );
  await page
    .getByLabel("Ask S-Bud a question", { exact: true })
    .fill("Explain quantum entanglement");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.locator(".message-text").last()).toContainText(
    "won’t add outside facts",
  );
  await page.getByLabel("Teach only from this file", { exact: true }).uncheck();
  await expect(page.locator(".message-text")).toHaveCount(1);
  await expect(page.locator(".lesson-points")).toContainText(
    "original roadmap",
  );
  await page.getByLabel("Teach only from this file", { exact: true }).check();
  await expect(page.locator(".lesson-points")).toContainText("blue crystals");
  await page
    .getByRole("button", { name: "Remove teaching content", exact: true })
    .click();
  await expect(
    page.getByLabel("Teach only from this file", { exact: true }),
  ).toBeDisabled();
  await expect(page.locator(".lesson-points")).toContainText(
    "original roadmap",
  );
  expect(
    await page.evaluate(() => localStorage.getItem("sbud-teaching-file")),
  ).toBeNull();
});

test("file-only AI sends only the teaching text, enables the strict flag and resets chat on mode changes", async ({
  page,
}) => {
  let body;
  await page.route("**/api/status", (r) =>
    r.fulfill({ json: { aiAvailable: true } }),
  );
  await page.route("**/api/chat", async (r) => {
    body = r.request().postDataJSON();
    await r.fulfill({
      json: {
        reply: "The trays are kept beside the north window. [Teaching file]",
      },
    });
  });
  await page.goto("/");
  await uploadContent(page);
  await page
    .getByRole("button", { name: "Chapter 1: Crystal gardens", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Break it down", exact: true })
    .click();
  await expect(page.locator(".message-text").last()).toContainText(
    "[Teaching file]",
  );
  expect(body.sourceOnly).toBe(true);
  expect(body.context).toBe(content);
  expect(body.context).not.toContain("Photosynthesis");
  expect(body.context).not.toContain("study prompt");
  await page.getByLabel("Teach only from this file", { exact: true }).uncheck();
  await expect(page.locator(".message-text")).toHaveCount(1);
  await expect(page.locator(".lesson-content")).toContainText("Photosynthesis");
});

test("outline-only teaching content never becomes invented teaching notes or flashcards", async ({
  page,
}) => {
  await page.goto("/");
  await uploadContent(
    page,
    "Chapter 1: Crystal gardens\nChapter 2: Care and maintenance",
    "outline.txt",
  );
  await page
    .getByRole("button", { name: "Chapter 1: Crystal gardens", exact: true })
    .click();
  await expect(page.locator(".lesson-intro")).toContainText(
    "not enough teaching detail",
  );
  await expect(page.locator(".lesson-points .lesson-point")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Break it down", exact: true })
    .click();
  await expect(page.locator(".message-text").last()).toContainText(
    "won’t add outside facts",
  );
  await page.getByRole("button", { name: "Flashcards", exact: true }).click();
  await expect(page.locator(".flashcard")).toHaveCount(0);
});

test("teaching-content controls fit on mobile and pasted content works", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Upload teaching content", exact: true })
    .click();
  await page.getByRole("button", { name: "Paste text", exact: true }).click();
  await page.getByLabel("Teaching content text", { exact: true }).fill(content);
  await page
    .getByRole("button", { name: "Use as teaching content", exact: true })
    .click();
  await expect(
    page.getByLabel("Teach only from this file", { exact: true }),
  ).toBeChecked();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
