import { test, expect, type Page } from "@playwright/test";
test("local ledger", async ({ page }) => {
  const click = (name: string) =>
    page
      .getByRole("button", { name, exact: true })
      .first()
      .click({ timeout: 2500 });
  await page.goto("/");
  await click("Ledger");
  await page.getByLabel("Amount (₹)").fill("600");
  await click("Review");
  await click("Confirm");
  await expect(
    page.getByRole("heading", { name: "Review changes" }),
  ).toBeHidden();
  await page.reload();
  await click("Ledger");
  await expect(page.getByText("₹5,400", { exact: true })).toBeVisible();
  await click("Edit");
  await page.getByLabel("Amount (₹)").fill("200");
  await click("Review");
  await click("Confirm");
  await expect(page.getByText("₹5,800", { exact: true })).toBeVisible();
  await click("Undo");
  await click("Confirm");
  await expect(page.getByText("₹6,000", { exact: true })).toBeVisible();
  await click("Personal");
  await createPlan(page, "9000");
  await expect(
    page.getByRole("heading", { name: "Review changes" }),
  ).toBeHidden();
  await page.reload();
  await click("Personal");
  await click("Ledger");
  await expect(page.getByText("₹9,000", { exact: true })).toBeVisible();
  await click("Data settings");
  await click("Delete everything");
  await click("Confirm");
  await expect(page.getByRole("button", { name: "English" })).toBeVisible();
});
test("duplicate warning and isolated demo reset", async ({ page }) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await click("Ledger");
  for (let i = 0; i < 2; i++) {
    await page.getByLabel("Amount (₹)").fill("250");
    await click("Review");
    if (i === 0) await click("Confirm");
    else {
      await expect(page.getByRole("alert")).toContainText("Possible duplicate");
      await click("Cancel");
    }
  }
  await click("Data settings");
  await click("Reset demo");
  await click("Confirm");
  await expect(page.getByText("No entries yet.")).toBeVisible();
  await expect(page.getByText("₹6,000", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
test("renew expired personal coverage", async ({ page }) => {
  await page.goto("/");
  const click = (name: string) =>
    page
      .getByRole("button", { name, exact: true })
      .first()
      .click({ timeout: 2500 });
  await click("Personal");
  await createPlan(page, "5000");
  await page.clock.setFixedTime(new Date(Date.now() + 32 * 86400000));
  await expect(
    page.getByRole("heading", { name: "Review changes" }),
  ).toBeHidden();
  await page.reload();
  await click("Personal");
  await click("Renew coverage");
  await click("Confirm");
  await click("Ledger");
  await expect(page.getByLabel("Amount (₹)")).toBeVisible();
});
async function createPlan(page: Page, balance: string) {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  for (const label of ["English", "Skip goal", "Pocket money"])
    await click(label);
  await page
    .getByLabel("Next income date")
    .fill(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
  await click("Continue");
  await click("Continue");
  await page.getByLabel("Opening balance (₹)").fill(balance);
  await page.getByLabel("Daily minimum (₹)").fill("0");
  await click("Review plan");
  await click("Confirm");
  await expect(page.getByRole("button", { name: "Ledger" })).toBeVisible();
}
