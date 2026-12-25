import { test, expect } from "@playwright/test";
for (const width of [360, 390, 768, 1280]) {
  test("accessible workspace at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 810 });
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toBeVisible({ timeout: 1800 });
    const position = await nav.boundingBox();
    if (width <= 390) {
      await page.evaluate(() => document.fonts.ready);
      const button = await page
        .getByRole("button", { name: "Speak to Gullu" })
        .boundingBox();
      expect(button!.y + button!.height).toBeLessThan(position!.y);
    }
    expect(width < 760 ? position!.y > 650 : position!.y < 100).toBe(true);
    for (const label of ["Check", "Reports", "Ledger"]) {
      await nav.getByRole("button", { name: label }).click();
      await expect(nav.getByRole("button", { name: label })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
    const menu = page.getByRole("button", { name: "Data settings" });
    await expect(
      page.getByText("Delete everything", { exact: true }),
    ).toBeHidden();
    await menu.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await page.getByRole("button", { name: "Personal", exact: true }).click();
    await expect(page.getByRole("button", { name: "English" })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
}
test("purchase check retains focus through review and cancel", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Type instead").click()
  await page.getByLabel("Item or question").fill("Lunch");
  await page.getByLabel("Purchase amount in rupees").fill("100");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-verdict]")).toBeFocused({ timeout: 2000 });
  await page.getByRole("button", { name: "I paid" }).click();
  await expect(
    page.getByRole("heading", { name: "Review changes" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "I paid" })).toBeFocused();
});

