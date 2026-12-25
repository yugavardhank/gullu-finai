import { test, expect } from "@playwright/test";
test("review opens once per IST week, includes zero days and can reopen", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2027-01-03T18:32:00Z"));
  await page.goto("/");
  const book = {
    version: 1,
    revision: 1,
    start: "2026-12-21",
    until: "2027-01-12",
    minimum: 10000,
    cash: 900000,
    goals: [
      { id: "Trip", price: 800000, saved: 0, priority: 1, date: "2027-01-10" },
    ],
    bills: [],
    events: [
      {
        id: "p",
        kind: "spend",
        amount: 12500,
        label: "Lunch",
        at: "2027-01-03T18:29:00.000Z",
      },
    ],
  };
  await page.evaluate(
    (b) => localStorage.setItem("gullu:personal", JSON.stringify(b)),
    book,
  );
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 3000 });
  await tap("Personal");
  await expect(
    page.getByRole("heading", { name: "Weekly review" }),
  ).toBeVisible({ timeout: 2000 });
  await expect(page.getByText("₹125", { exact: true }).first()).toBeVisible();
  await tap("Preview new date");
  await tap("Discard");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("gullu:personal")!).events,
    ),
  ).toEqual(book.events);
  await page.reload();
  await tap("Personal");
  await expect(page.getByText("Ask before you pay.")).toBeVisible();
  await tap("Reports");
  await tap("Preview new date");
  await page.getByLabel("New target date").fill("2027-04-01");
  await tap("Confirm date");
  await expect(page.getByText("Date updated.")).toBeVisible();
  await page.reload();
  await tap("Personal");
  await tap("Reports");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("gullu:personal")!).goals[0].date,
    ),
  ).toBe("2027-04-01");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
test("demo updates monthly actuals without fabricating history or writing on view", async ({
  page,
}) => {
  await page.goto("/");
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await tap("Reports");
  await expect(page.getByText("Tracking hadn’t started yet.")).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("gullu:demo")),
  ).toBeNull();
  await tap("Ledger");
  await page.getByLabel("Amount (₹)").fill("600");
  await tap("Review");
  await tap("Confirm");
  await expect(page.getByText("₹5,400", { exact: true })).toBeVisible();
  await tap("Reports");
  await expect(
    page.locator(".period strong").filter({ hasText: "₹600" }),
  ).toBeVisible();
  await page.getByText("Spending breakdown").click();
  await expect(page.getByText("Purchases", { exact: false })).toContainText(
    "₹600",
  );
  await tap("Ledger");
  await tap("Undo");
  await tap("Confirm");
  await expect(page.getByText("No entries yet.")).toBeVisible();
  await tap("Reports");
  await expect(
    page.getByText("1 tracked day · 1 with no spending"),
  ).toBeVisible();
});

