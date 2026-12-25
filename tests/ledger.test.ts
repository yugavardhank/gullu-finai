import { expect, test } from "vitest";
import {
  demo,
  apply,
  load,
  save,
  duplicate,
  view,
  type Entry,
} from "../src/domain/ledger";
const a: Entry = {
  id: "a",
  kind: "spend",
  amount: 60000,
  label: "Dinner",
  at: "2026-12-25T12:00:00.000Z",
};
const b = apply(demo, a);
test("double confirm and correction chain", () => {
  expect(apply(b, a)).toEqual(b);
  const c = apply(b, { ...a, id: "b", replaces: "a", amount: 20000 });
  expect(view(c).budget.cash).toBe(580000);
  expect(c.events).toHaveLength(2);
  expect(() => apply(c, { ...a, id: "x", replaces: "a" })).toThrow();
  expect(
    view(apply(c, { ...a, id: "d", kind: "undo", replaces: "b" })).budget.cash,
  ).toBe(600000);
});
test("duplicates use reference or two minute window", () => {
  const book = apply(demo, { ...a, ref: "UPI1" });
  expect(
    duplicate(book, { ...a, id: "b", at: "2026-12-25T12:02:00.000Z" })?.id,
  ).toBe("a");
  expect(
    duplicate(book, { ...a, id: "b", at: "2026-12-25T12:02:01.000Z" }),
  ).toBeUndefined();
  expect(duplicate(book, { ...a, id: "b", ref: "UPI1", amount: 1 })?.id).toBe(
    "a",
  );
});
test("bill undo restores both sides", () => {
  const c = apply(demo, { ...a, kind: "bill", bill: "rent", amount: 240000 });
  expect(view(c).budget).toMatchObject({ cash: 360000, bills: 0 });
  expect(() =>
    apply(c, { ...a, id: "b", kind: "bill", bill: "rent", amount: 240000 }),
  ).toThrow();
  expect(
    view(apply(c, { ...a, id: "b", kind: "undo", replaces: "a" })).budget.bills,
  ).toBe(240000);
});
test("dependency guard and IST rollover", () => {
  const c = apply(demo, { ...a, kind: "save", goal: "phone" });
  const d = apply(c, { ...a, id: "b", kind: "release", goal: "phone" });
  expect(() =>
    apply(d, { ...a, id: "c", kind: "undo", replaces: "a" }),
  ).toThrow();
  expect(view(b, "2026-12-26").budget).toMatchObject({
    cash: 540000,
    spent: 0,
  });
});
test("adjustment leaves spending unchanged", () => {
  expect(
    view(apply(b, { ...a, kind: "balance", amount: 0, id: "b" })).budget,
  ).toMatchObject({ cash: 0, spent: 60000 });
});
test("storage isolation, stale writes and unknown versions", () => {
  const db = new Map<string, string>();
  const store = {
    getItem: (k: string) => db.get(k) ?? null,
    setItem: (k: string, v: string) => db.set(k, v),
  };
  save(store, "demo", null, b);
  expect(load(store, "demo")).toEqual(b);
  expect(load(store, "personal")).toBeNull();
  expect(() => save(store, "demo", null, demo)).toThrow();
  db.set([...db.keys()][0], '{"version":99}');
  expect(() => load(store, "demo")).toThrow();
  expect(() => save(store, "demo", b, demo)).toThrow();
  expect(() =>
    save(
      {
        ...store,
        setItem() {
          throw Error("quota");
        },
      },
      "personal",
      null,
      b,
    ),
  ).toThrow();
});
