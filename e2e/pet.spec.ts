import { test, expect, type Page } from "@playwright/test";
const tap = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click({ timeout: 3500 });
const mood = (page: Page, value: string) =>
  expect(page.getByRole("img", { name: "Gullu · " + value })).toBeVisible({
    timeout: 1800,
  });
test("verdict reactions and celebration only after a confirmed allocation", async ({
  page,
}) => {
  await page.goto("/");
  await tap(page,"Type instead");await page.getByLabel("Item or question").fill("Books");
  for (const [price, state] of [
    ["100", "Happy"],
    ["600", "Worried"],
    ["4000", "Stop"],
    ["2000", "Stop"],
  ]) {
    await page.getByLabel("Purchase amount in rupees").fill(price);
    await tap(page, "Aagu! Check only");
    await mood(page, state);
    if (price !== "2000") await tap(page, "Edit purchase");
  }
  await tap(page, "Put it in my goal");
  await tap(page, "Review savings");
  await expect(page.locator("[data-mood=celebrate]")).toHaveCount(0);
  await tap(page, "Confirm");
  await mood(page, "Celebrate");
  await tap(page, "Undo");
  await tap(page, "Confirm");
  await mood(page, "Ready");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
test("reduced motion, persistent tone and muted playback", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await mood(page, "Ready");
  await page.getByText("Gullu settings", { exact: true }).click();
  await tap(page, "Blunt");
  await tap(page, "Mute Gullu");
  await page.reload();
  await tap(page,"Type instead");await tap(page, "Use Sarvam");
  await tap(page, "Allow this session");
  await page.getByLabel("Item or question").fill("Lunch");
  await page.getByLabel("Purchase amount in rupees").fill("100");
  await tap(page, "Aagu! Check only");
  await mood(page, "Happy");
  await expect(page.getByText("Within budget.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Read aloud" })).toBeDisabled();
  expect(
    await page
      .locator(".pet")
      .evaluate((e) => e.getAnimations({ subtree: true }).length),
  ).toBe(0);
  await tap(page, "Data settings");
  await tap(page, "Delete everything");
  await tap(page, "Confirm");
  await expect(
    page.getByRole("heading", { name: "Review changes" }),
  ).toBeHidden();
  expect(
    await page.evaluate(() => localStorage.getItem("gullu:pet")),
  ).toBeNull();
});
test("ledger savings and goal report reactions", async ({ page }) => {
  await page.goto("/");
  await tap(page, "Ledger");
  await page
    .getByRole("combobox", { name: "Type" })
    .selectOption("save", { timeout: 3000 });
  await page.getByLabel("Amount (₹)").fill("100");
  await tap(page, "Review");
  await tap(page, "Confirm");
  await mood(page, "Celebrate");
  await tap(page, "Reports");
  await mood(page, "Ready");
});

test("motion setting stops active gestures", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.getByText("Gullu settings", { exact: true }).click();
  await tap(page, "Pause motion");
  await page.getByText("Gullu settings", { exact: true }).click();
  await tap(page,"Type instead");await page.getByLabel("Item or question").fill("Juice");
  await page.getByLabel("Purchase amount in rupees").fill("40");
  await tap(page, "Aagu! Check only");
  await mood(page, "Happy");
  const count = () =>
    page
      .locator(".pet")
      .evaluate((e) => e.getAnimations({ subtree: true }).length);
  expect(await count()).toBe(0);
  await page.getByText("Gullu settings", { exact: true }).click();
  await tap(page, "Enable motion");
  await page.getByText("Gullu settings", { exact: true }).click();
  expect(await count()).toBeGreaterThan(0);
});

