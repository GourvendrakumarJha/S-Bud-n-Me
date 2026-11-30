import { test as base, expect } from "@playwright/test";
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem("sbud-profile-index")) {
        localStorage.setItem(
          "sbud-profile-index",
          JSON.stringify([
            { id: "test-guest", name: "Alex", protected: false },
          ]),
        );
        localStorage.setItem(
          "sbud-profile:test-guest",
          JSON.stringify({
            version: 1,
            id: "test-guest",
            name: "Alex",
            protected: false,
            importLegacy: true,
          }),
        );
        localStorage.setItem("sbud-active-profile", "test-guest");
      }
    });
    await use(page);
  },
});
export { expect };
