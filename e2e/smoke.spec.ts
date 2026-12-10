import { expect, test } from "@playwright/test";

test("enter a colour, inspect a failing pair, and get a shareable URL", async ({ page }) => {
  await page.goto("/");

  // Enter a new brand colour in OKLCH; the scale regenerates and holds the exact input.
  const input = page.getByTestId("color-input-0");
  await input.fill("oklch(0.55 0.15 150)");
  await input.press("Enter");
  const scale = page.getByTestId("scale-brand");
  await expect(scale.getByRole("listitem")).toHaveCount(11);
  await expect(scale).toContainText("your input colour");
  await expect(page).toHaveURL(/[?&]c=brand:[0-9a-f]{6},accent:f08c00/);
  const brandHex = new URL(page.url()).searchParams.get("c")!.split(",")[0].split(":")[1];
  await expect(scale).toContainText(brandHex);

  // Open a failing pair from the matrix: brand-50 text on brand-100 is nearly identical.
  const grid = page.getByRole("grid", { name: "Contrast matrix" });
  const cell = grid.getByTestId("cell-50-100");
  await expect(cell).toContainText("Fail");
  await cell.click();
  await expect(cell).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("pair-title")).toHaveText("brand-50 text on brand-100");
  const ratio = Number(await page.getByTestId("pair-ratio").innerText().then((t) => t.replace(":1", "")));
  expect(ratio).toBeLessThan(4.5);
  await expect(page.getByTestId("fix-it")).toBeVisible();
  await expect(page.getByTestId("pair-apca")).toContainText("Lc");
  await expect(page).toHaveURL(/pair=50\.100/);

  // The grid is keyboard operable: arrow to the next column and open it with Enter.
  await page.keyboard.press("ArrowRight");
  await expect(grid.getByTestId("cell-50-200")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/pair=50\.200/);

  // The URL reproduces the state when loaded fresh (rendered on the server).
  const shared = page.url();
  const fresh = await page.context().newPage();
  await fresh.goto(shared);
  await expect(fresh.getByTestId("pair-title")).toHaveText("brand-50 text on brand-200");
  await expect(fresh.getByTestId("scale-brand")).toContainText(brandHex);
  await expect(fresh).toHaveTitle("brand, accent palette · Contrast Lab");
});

test("fits a phone-width viewport without page-level horizontal scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/?c=brand:4c6ef5,accent:f08c00&pair=500.white");
  await expect(page.getByTestId("pair-title")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
