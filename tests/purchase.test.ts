import { expect, test } from "vitest";
import { parseQuestion } from "../src/domain/purchase";
test.each([
  "Can I buy lunch for ₹150?",
  "lunch 150",
  "Should I spend Rs. 150 on lunch?",
])("extract %s", (s) =>
  expect(parseQuestion(s)).toEqual({ item: "lunch", amount: "150" }),
);
test("Indian grouping and regional item", () =>
  expect(parseQuestion("ఫోన్ ₹1,20,000.50")).toEqual({
    item: "ఫోన్",
    amount: "120000.50",
  }));
test.each([
  "Phone 13 ₹500",
  "₹500",
  "food 1,00",
  "food -200",
  "lunch 200.999",
  "food 0",
  "tea ₹50 or ₹60",
  "food 2k",
  "tea 1 lakh",
  "tea .50",
])("ask instead of guessing %s", (s) => expect(parseQuestion(s)).toBeNull());
