import { test, expect } from "@playwright/test";
test("edit plan before saving, then reload all opening data", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.goto("/");
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 3000 });
  const fill = (name: string, value: string) =>
    page.getByLabel(name, { exact: true }).fill(value, { timeout: 3000 });
  await tap("Personal");
  await tap("English");
  await fill("Goal name", "Laptop");
  await fill("Target price (₹)", "15000");
  await fill("Already saved (₹)", "2000");
  await fill("Target date", "2027-04-04");
  await tap("Continue");
  await tap("Salary");
  await fill("Regular amount (₹)", "50000");
  await page.getByLabel("Frequency").selectOption("monthly");
  await fill("Next income date", "2027-01-04");
  await tap("Continue");
  for (const label of ["Rent", "Internet"]) {
    await tap("Add bill");
    await fill("Bill name", label);
    await fill("Amount (₹)", "500");
    await fill("Due date", "2026-12-29");
    await tap("Keep bill");
  }
  await tap("Continue");
  await fill("Opening balance (₹)", "1000");
  await fill("Daily minimum (₹)", "150");
  await tap("Review plan");
  await expect(page.getByRole("alert")).toContainText("saved");
  await fill("Opening balance (₹)", "6000");
  await tap("Review plan");
  await expect(page.getByText("₹200", { exact: true })).toBeVisible();
  await tap("Edit balance");
  await fill("Opening balance (₹)", "7000");
  await tap("Review plan");
  await expect(page.getByText("₹1,200", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("gullu:personal")),
  ).toBeNull();
  await tap("Confirm");
  await expect(page.getByRole("button", { name: "Ledger" })).toBeVisible();
  await page.reload();
  await tap("Personal");
  await tap("Ledger");
  await expect(page.getByText("₹7,000", { exact: true })).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("gullu:personal")!),
  );
  expect(saved.profile).toMatchObject({
    language: "en-IN",
    incomeType: "salary",
    regularIncome: 5000000,
    cadence: "monthly",
  });
  expect(saved.goals[0].saved).toBe(200000);
  expect(saved.bills).toHaveLength(2);
  expect(saved.events).toEqual([]);
});
test("no income includes last covered day and shows deficit", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.goto("/");
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 3000 });
  for (const name of ["Personal", "English", "Skip goal", "No income"])
    await tap(name);
  await page.getByLabel("Last day to cover").fill("2026-12-25");
  await tap("Continue");
  await tap("Continue");
  await page.getByLabel("Opening balance (₹)").fill("0");
  await page.getByLabel("Daily minimum (₹)").fill("100");
  await tap("Review plan");
  await expect(page.getByText("Shortfall")).toBeVisible();
  await tap("Confirm");
  await expect(page.getByRole("button", { name: "Ledger" })).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("gullu:personal")!).until,
    ),
  ).toBe("2026-12-26");
});
test("irregular income, abandoned draft and localized setup", async ({
  page,
}) => {
  await page.goto("/");
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 3000 });
  for (const [language, skip, income] of [
    ["తెలుగు", "ప్రస్తుతానికి వద్దు", "అప్పుడప్పుడు వచ్చే ఆదాయం"],
    ["हिन्दी", "अभी नहीं", "अनियमित आय"],
  ]) {
    await tap("Personal");
    await tap(language);
    await tap(skip);
    await tap(income);
    await expect(page.getByRole("checkbox")).toBeChecked();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
    await tap("Demo");
    expect(
      await page.evaluate(() => localStorage.getItem("gullu:personal")),
    ).toBeNull();
  }
});
test("underfunded goal shows actual funding and removal frees earmarks", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.goto("/");
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 3000 });
  await tap("Personal");
  await tap("English");
  await page.getByLabel("Goal name").fill("Phone");
  await page.getByLabel("Target price (₹)").fill("5000");
  await page.getByLabel("Already saved (₹)").fill("100");
  await page.getByLabel("Target date").fill("2026-12-26");
  await tap("Continue");
  await tap("Irregular income");
  await page.getByLabel("Last day to cover").fill("2026-12-25");
  await tap("Continue");
  await tap("Continue");
  await page.getByLabel("Opening balance (₹)").fill("500");
  await page.getByLabel("Daily minimum (₹)").fill("100");
  await tap("Review plan");
  await expect(page.getByText("Funded this cycle · ₹300 / ₹4,900")).toBeVisible(
    { timeout: 2000 },
  );
  await tap("Edit goal");
  await tap("Skip goal");
  await expect(page.getByText("₹400", { exact: true })).toBeVisible();
  await tap("Confirm");
  await expect(page.getByRole("button", { name: "Ledger" })).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("gullu:personal")!),
  );
  expect(saved.cash).toBe(50000);
  expect(saved.goals).toEqual([]);
});
test("no-income renewal keeps the inclusive end date", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.goto("/");
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  for (const name of ["Personal", "English", "Skip goal", "No income"])
    await tap(name);
  await page.getByLabel("Last day to cover").fill("2026-12-25");
  await tap("Continue");
  await tap("Continue");
  await page.getByLabel("Opening balance (₹)").fill("900");
  await page.getByLabel("Daily minimum (₹)").fill("100");
  await tap("Review plan");
  await tap("Confirm");
  await expect(page.getByRole("button", { name: "Ledger" })).toBeVisible();
  await page.clock.setFixedTime(new Date("2026-12-26T06:00:00Z"));
  await page.reload();
  await tap("Personal");
  await page
    .getByLabel("Last day to cover")
    .fill("2026-12-28", { timeout: 2000 });
  await tap("Renew coverage");
  await expect(
    page.getByText(/Cover expenses through 2026-12-28/),
  ).toBeVisible();
  await tap("Confirm");
  await expect(
    page.getByRole("heading", { name: "Review changes" }),
  ).toBeHidden();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("gullu:personal")!).until,
    ),
  ).toBe("2026-12-29");
  await page.reload();
  await tap("Personal");
  await expect(page.getByText("Ask before you pay.")).toBeVisible();
});

