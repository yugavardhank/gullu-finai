import { test, expect } from "vitest";
import { goalReaction } from "../src/Pet";
test.each([
  ["Complete", "complete"],
  ["Too early", "waiting"],
  ["At risk", "risk"],
  ["Behind", "short"],
  ["Overdue", "short"],
  ["On track", "steady"],
  ["No progress yet", "risk"],
])("reflects %s in the report", (status, expected) =>
  expect(goalReaction(status)).toBe(expected),
);
test("a funding gap takes precedence over a good pace", () =>
  expect(goalReaction("On track", true)).toBe("short"));
