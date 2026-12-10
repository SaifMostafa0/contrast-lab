import { test } from "@playwright/test";

// Regenerates the README screenshot: SCREENSHOT=1 npx playwright test screenshot
test.skip(!process.env.SCREENSHOT, "Set SCREENSHOT=1 to refresh docs/screenshot.png");

test("README screenshot", async ({ page }) => {
  await page.setViewportSize({ width: 1680, height: 1280 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/?c=brand:4c6ef5,accent:f08c00&pair=500.white");
  await page.getByTestId("fix-it").waitFor();
  await page.screenshot({ path: "docs/screenshot.png", fullPage: false });
});
