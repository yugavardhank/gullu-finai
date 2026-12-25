import { test, expect } from "vitest";
import { report } from "../src/domain/reports";
import { demo, apply, type Book, type Entry } from "../src/domain/ledger";
const base: Book = {
  ...demo,
  start: "2026-12-01",
  until: "2027-02-01",
  cash: 5000000,
  minimum: 10000,
  goals: [
    {
      id: "phone",
      saved: 50000,
      price: 200000,
      date: "2027-01-14",
      priority: 1,
    },
  ],
};
function add(
  b: Book,
  kind: Entry["kind"],
  amount: number,
  time: string,
  extra: Partial<Entry> = {},
) {
  return apply(b, {
    id: "e" + b.events.length,
    at: new Date(time).toISOString(),
    label: kind,
    amount,
    kind,
    ...extra,
  });
}
const today = "2027-01-04";
test("IST midnight, Sunday, corrections and undo use effective time", () => {
  let b = add(base, "spend", 400, "2026-12-31T18:29:59Z");
  b = add(b, "essential", 100, "2026-12-31T18:30:00Z");
  b = add(b, "income", 200, "2027-01-03T18:30:00Z");
  b = add(b, "spend", 300, "2027-01-04", { replaces: "e0" });
  const r = report(b, today);
  expect(r.week).toMatchObject({
    start: "2026-12-28",
    end: "2027-01-03",
    outflows: 400,
    income: 0,
  });
  expect(r.month).toMatchObject({
    start: "2027-01-01",
    end: today,
    outflows: 100,
    income: 200,
  });
  expect(r.week.days.map((d: { out: number }) => d.out)).toEqual([
    0, 0, 0, 300, 100, 0, 0,
  ]);
  expect(
    report(add(b, "undo", 300, today, { replaces: "e3" }), today).week.outflows,
  ).toBe(100);
});
test("bill counted once and reconciliation is a signed change", () => {
  let b = add(base, "bill", 240000, "2026-12-30", { bill: "rent" });
  b = add(b, "balance", 4750000, "2026-12-31");
  expect(report(b, today).week).toMatchObject({
    outflows: 240000,
    bills: 240000,
    adjustment: -10000,
    income: 0,
  });
});
test("28 completed days omit today and opening savings but include releases", () => {
  let b = add(base, "save", 1000, "2026-12-06", { goal: "phone" });
  b = add(b, "save", 30000, "2026-12-07", { goal: "phone" });
  b = add(b, "release", 2000, "2027-01-03", { goal: "phone" });
  b = add(b, "save", 1000, today, { goal: "phone" });
  const r = report(b, today);
  expect(r.month.net).toBe(-1000);
  expect(r.goals[0]).toMatchObject({
    observed: 28,
    net: 28000,
    status: "Behind",
    late: 110,
    projected: "2027-05-04",
  });
});
test("missing days differ from zeros and plan ends before income", () => {
  const r = report(demo, demo.start);
  expect(r.week.observed).toBe(0);
  expect(r.month.observed).toBe(1);
  expect(r.goals[0].status).toBe("Too early");
  expect(r.plan).toMatchObject({ weekly: 105000, end: "2026-12-31" });
  expect(report(demo, "2027-01-03").plan?.end).toBe("2027-01-03");
  expect(report(demo, demo.until).plan).toBeNull();
});
test("monthly estimate requires regular income and coverage, includes leap day", () => {
  const b: Book = {
    ...base,
    start: "2028-02-01",
    until: "2028-03-01",
    goals: [],
    bills: [{ id: "b", label: "Rent", due: "2028-02-29", amount: 50000 }],
    profile: {
      language: "en-IN",
      incomeType: "salary",
      regularIncome: 500000,
      cadence: "monthly",
      coverage: "receipt",
    },
  };
  expect(report(b, b.start).estimate?.available).toBe(160000);
  expect(report({ ...b, until: "2028-02-28" }, b.start).estimate).toBeNull();
  expect(
    report(
      { ...b, profile: { ...b.profile!, incomeType: "irregular" } },
      b.start,
    ).estimate,
  ).toBeNull();
});
test("completed and overdue take precedence, no savings after seven days", () => {
  expect(report(base, "2026-12-08").goals[0].status).toBe("No progress yet");
  expect(report(base, "2027-01-15").goals[0].status).toBe("Overdue");
  expect(
    report({ ...base, goals: [{ ...base.goals[0], saved: 200000 }] }, today)
      .goals[0].status,
  ).toBe("Complete");
});

test.each([
  [10, "On track"],
  [9, "At risk"],
  [1, "At risk"],
  [-1, "Overdue"],
] as const)(
  "forecast dates use projected whole days for horizon %i",
  (days, status) => {
    const b = add(
      {
        ...base,
        goals: [
          {
            ...base.goals[0],
            date: new Date(Date.parse(today) + days * 86400000)
              .toISOString()
              .slice(0, 10),
            price: 88000,
          },
        ],
      },
      "save",
      28000,
      "2026-12-31",
      { goal: "phone" },
    );
    const g = report(b, today).goals[0];
    expect(g.status).toBe(status);
    expect(g.projected).toBe("2027-01-14");
  },
);
test("monthly plan uses opening goal requirements, not amounts already moved this month", () => {
  const b: Book = {
    ...base,
    profile: {
      language: "en-IN",
      incomeType: "salary",
      regularIncome: 500000,
      cadence: "monthly",
      coverage: "receipt",
    },
  };
  const after = add(b, "save", 40000, "2027-01-03", { goal: "phone" });
  expect(report(after, today).estimate).toEqual({
    income: 500000,
    bills: 0,
    essentials: 310000,
    reserve: 150000,
    available: 40000,
  });
  expect(report(after, today).month.net).toBe(40000);
  expect(report(after, today).month.outflows).toBe(0);
});
