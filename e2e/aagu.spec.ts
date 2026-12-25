import { test, expect, type Page } from "@playwright/test";
const tap = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).click({ timeout: 5000 });
const entries = (p: Page) =>
  p.evaluate(
    () =>
      JSON.parse(localStorage.getItem("gullu:demo") ?? '{"events":[]}').events,
  );
async function check(p: Page, value = "2000") {
  await p.locator(".aagu").waitFor();
  if (await p.getByText("Type instead").isVisible())
    await tap(p, "Type instead");
  await p.getByLabel("Item or question").fill("Headphones", { timeout: 2000 });
  await p.getByLabel("Purchase amount in rupees").fill(value);
  await tap(p, "Aagu! Check only");
}
test.beforeEach(async ({ page }) => {
  await page.goto("/");
});
test("check and skip never post, even after editing", async ({ page }) => {
  await expect(page.locator("[data-verdict]")).toHaveCount(0);
  await check(page);
  await expect(page.getByText(/9 days later/)).toBeVisible();
  await tap(page, "Edit purchase");
  await page.getByLabel("Purchase amount in rupees").fill("150");
  await tap(page, "Aagu! Check only");
  await expect(page.locator("[data-verdict]")).toHaveAttribute(
    "data-verdict",
    "YES",
  );
  await tap(page, "Skipped");
  await expect(page.getByText(/Skipped.*unchanged/)).toBeVisible();
  expect(await entries(page)).toEqual([]);
});
test("typed question requires verification and exactly one confirmed post", async ({
  page,
}) => {
  await tap(page, "Type instead");
  await page
    .getByLabel("Item or question")
    .fill("Can I buy headphones for ₹2,000?", { timeout: 2000 });
  await tap(page, "Read question");
  await expect(page.getByLabel("Purchase amount in rupees")).toHaveValue(
    "2000",
  );
  await expect(page.locator("[data-verdict]")).toHaveCount(0);
  await tap(page, "Aagu! Check only");
  await tap(page, "I paid");
  await tap(page, "Cancel");
  expect(await entries(page)).toEqual([]);
  await tap(page, "I paid");
  await page
    .getByRole("button", { name: "Confirm", exact: true })
    .evaluate((b) => {
      (b as HTMLButtonElement).click();
      (b as HTMLButtonElement).click();
    });
  await expect(page.getByRole("status")).toContainText("₹4,000");
  expect(await entries(page)).toHaveLength(1);
  await tap(page, "Undo");
  await tap(page, "Confirm");
  await expect(page.getByRole("status")).toContainText("₹6,000");
  await page.reload();
  await tap(page, "Ledger");
  await expect(page.getByText("No entries yet.")).toBeVisible();
});
test("earmark checks bounds and leaves cash intact", async ({ page }) => {
  await check(page, "4000");
  await tap(page, "Put it in my goal");
  await page.getByLabel("Set aside (₹)").fill("2100.01");
  await tap(page, "Review savings");
  await expect(page.getByRole("alert")).toContainText("₹2,100");
  await page.getByLabel("Set aside (₹)").fill("100");
  await tap(page, "Review savings");
  expect(await entries(page)).toEqual([]);
  await tap(page, "Confirm");
  await expect(page.getByRole("status")).toContainText("₹6,000");
  expect(await entries(page)).toMatchObject([
    { goal: "phone", amount: 10000, kind: "save" },
  ]);
  await tap(page, "Ledger");
  await expect(page.getByText("₹100 / ₹12,000")).toBeVisible();
});
test("cross-tab update invalidates pending payment", async ({
  page,
  context,
}) => {
  await check(page, "600");
  await tap(page, "I paid");
  const other = await context.newPage();
  await other.goto("/");
  await check(other, "150");
  await tap(other, "I paid");
  await tap(other, "Confirm");
  await expect(page.getByRole("alert")).toContainText("another tab");
  await expect(page.getByRole("button", { name: "Confirm" })).toHaveCount(0);
  await expect(page.locator("[data-verdict]")).toHaveCount(0);
  await expect(page.getByText("₹1,350", { exact: true })).toBeVisible();
  expect(await entries(page)).toHaveLength(1);
});
test("cash deficit requires reconciliation, bill deficit permits truthful logging", async ({
  page,
}) => {
  await check(page, "6100");
  await tap(page, "I paid");
  await expect(page.getByRole("alert")).toContainText("Reconcile");
  expect(await entries(page)).toEqual([]);
  await tap(page, "Edit purchase");
  await check(page, "4000");
  await tap(page, "I paid");
  await tap(page, "Confirm");
  await expect(page.getByRole("status")).toContainText("₹2,000");
  expect(await entries(page)).toHaveLength(1);
});

test("midnight IST cancels a personal purchase under review", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-25T18:25:00Z"));
  await tap(page, "Personal");
  for (const name of ["English", "Skip goal", "No income"])
    await tap(page, name);
  await page.getByLabel("Last day to cover").fill("2026-12-30");
  await tap(page, "Continue");
  await tap(page, "Continue");
  await page.getByLabel("Opening balance (₹)").fill("1000");
  await page.getByLabel("Daily minimum (₹)").fill("100");
  await tap(page, "Review plan");
  await tap(page, "Confirm");
  await check(page, "200");
  await expect(page.locator("[data-verdict]")).toHaveAttribute(
    "data-verdict",
    "YES_BUT",
  );
  await expect(page.getByText("No unfinished savings goal.")).toBeVisible();
  await tap(page, "I paid");
  await page.clock.setFixedTime(new Date("2026-12-25T18:31:00Z"));
  await tap(page, "Confirm");
  await expect(page.getByRole("alert")).toContainText("Day changed");
  await expect(page.locator("[data-verdict]")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("gullu:personal")!).events,
    ),
  ).toEqual([]);
});
test("repeated check after a confirmed spend warns about a duplicate", async ({
  page,
}) => {
  await check(page, "100");
  await tap(page, "I paid");
  await tap(page, "Confirm");
  await tap(page, "New check");
  await check(page, "100");
  await tap(page, "I paid");
  await expect(page.getByText(/Possible duplicate/)).toBeVisible();
  await tap(page, "Cancel");
  expect(await entries(page)).toHaveLength(1);
});
