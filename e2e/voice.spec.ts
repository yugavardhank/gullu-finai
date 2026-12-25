import { test, expect } from "@playwright/test";
test("consent, editable AI draft and spoken verdict without ledger write", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/*", async (route) => {
    const path = route.request().url().split("/").pop()!;
    calls.push(path);
    await route.fulfill({
      json:
        path === "understand"
          ? {
              intent: "check_purchase",
              confidence: null,
              slots: { item: "tea", amountRupees: "20" },
            }
          : { audioBase64: "UklGRg==", mediaType: "audio/wav" },
    });
  });
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = async function () {
      this.dispatchEvent(new Event("ended"));
    };
  });
  await page.goto("/");
  await page.getByText("Type instead").click();
  await page.getByLabel("Item or question").fill("tea twenty rupees");
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 8000 });
  await tap("Use Sarvam");
  expect(calls).toEqual([]);
  await tap("Allow this session");
  await tap("Understand text");
  await expect(page.getByLabel("Purchase amount in rupees")).toHaveValue("20");
  await expect(page.locator("[data-verdict]")).toHaveCount(0);
  await tap("Aagu! Check only");
  await tap("Read aloud");
  await tap("Replay");
  expect(calls).toEqual(["understand", "speak"]);
  expect(
    await page.evaluate(() => localStorage.getItem("gullu:demo")),
  ).toBeNull();
});
test("permission denial leaves manual check working", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw Error();
    };
  });
  await page.goto("/");
  await page.getByText("Type instead").click();
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 8000 });
  await tap("Use Sarvam");
  await tap("Allow this session");
  await tap("Record question");
  await expect(page.getByText(/Microphone unavailable/)).toBeVisible();
  await page.getByLabel("Item or question").fill("lunch");
  await page.getByLabel("Purchase amount in rupees").fill("100");
  await tap("Aagu! Check only");
  await expect(page.locator("[data-verdict]")).toHaveAttribute(
    "data-verdict",
    "YES",
  );
});

test("synthetic microphone produces mono WAV, transcript and draft", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      const oscillator = ctx.createOscillator();
      const target = ctx.createMediaStreamDestination();
      oscillator.connect(target);
      oscillator.start();
      await ctx.resume();
      return target.stream;
    };
  });
  let wav = false;
  await page.route("**/api/*", async (route) => {
    if (route.request().url().endsWith("/transcribe")) {
      const body = route.request().postDataBuffer()!;
      const i = body.indexOf("RIFF");
      wav =
        i >= 0 &&
        body.readUInt32LE(i + 24) === 16000 &&
        body.readUInt16LE(i + 22) === 1;
      await route.fulfill({ json: { transcript: "tea twenty rupees" } });
    } else
      await route.fulfill({
        json: {
          intent: "check_purchase",
          slots: { item: "tea", amountRupees: "20" },
        },
      });
  });
  await page.goto("/");
  await page.getByText("Type instead").click();
  for (const name of ["Use Sarvam", "Allow this session", "Record question"])
    await page.getByRole("button", { name, exact: true }).click();
  await page.waitForTimeout(900);
  await page.getByText("Stop and send").click({ timeout: 5000 });
  await expect(page.getByLabel("Purchase amount in rupees")).toHaveValue("20");
  expect(wav).toBe(true);
});
test("recovers an editable draft when Telugu-English extraction fails", async ({
  page,
}) => {
  await page.route("**/api/understand", (r) =>
    r.fulfill({ status: 502, json: { error: { code: "INVALID_RESPONSE" } } }),
  );
  await page.goto("/");
  await page.getByText("Type instead").click();
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const input = page.getByLabel("Item or question");
  const amount = page.getByLabel("Purchase amount in rupees");
  await tap("Use Sarvam");
  await tap("Allow this session");
  await input.fill(
    "ఇప్పుడు ఒక ₹100 ఖర్చు పెడుతున్నాను. So, sweets కొనడానికి Christmas-కి.",
  );
  await tap("Understand text");
  await expect(amount).toHaveValue("100", { timeout: 2000 });
  await expect(input).toHaveValue("sweets");
  await expect(page.locator("[data-verdict]")).toHaveCount(0);
  await input.fill("₹50 or ₹100 for sweets");
  await tap("Understand text");
  await expect(amount).toHaveValue("");
  expect(
    await page.evaluate(() => localStorage.getItem("gullu:demo")),
  ).toBeNull();
});
test("one tap to a spoken answer without submitting a form", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = new AudioContext(),
        osc = c.createOscillator(),
        stream = c.createMediaStreamDestination();
      osc.connect(stream);
      osc.start();
      osc.stop(c.currentTime + 0.85);
      await c.resume();
      return stream.stream;
    };
    HTMLMediaElement.prototype.play = async function () {
      document.body.dataset.spoken = "yes";
      this.dispatchEvent(new Event("ended"));
    };
  });
  const calls: string[] = [];
  await page.route("**/api/*", async (r) => {
    const path = r.request().url().split("/").pop()!;
    calls.push(path);
    await r.fulfill({
      json:
        path === "transcribe"
          ? { transcript: "sweets for ₹100" }
          : path === "understand"
            ? {
                intent: "check_purchase",
                slots: { item: "sweets", amountRupees: "100" },
              }
            : { audioBase64: "UklGRg==" },
    });
  });
  await page.goto("/");
  await expect(page.getByLabel("Item or question")).toBeHidden({
    timeout: 1200,
  });
  await page
    .getByRole("button", { name: "Speak to Gullu", exact: true })
    .click();
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "yes", {
    timeout: 7000,
  });
  await expect(page.locator("[data-verdict]")).toHaveAttribute(
    "data-verdict",
    "YES",
  );
  expect(calls).toEqual(["transcribe", "understand", "speak"]);
  expect(
    await page.evaluate(() => localStorage.getItem("gullu:demo")),
  ).toBeNull();
});
