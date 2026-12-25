import { z } from "zod";
import { istDay, plan, post, type Budget } from "./engine";
const id = z.string().trim().min(1).max(120);
const amount = z.int().nonnegative();
const day = z.iso.date();
const entry = z.object({
  id,
  at: z.iso.datetime(),
  label: id,
  amount,
  ref: id.optional(),
  goal: id.optional(),
  bill: id.optional(),
  horizon: day.optional(),
  replaces: id.optional(),
  kind: z.enum([
    "spend",
    "essential",
    "income",
    "save",
    "release",
    "bill",
    "balance",
    "undo",
  ]),
});
const book = z.object({
  version: z.literal(1),
  profile: z
    .object({
      language: z.enum(["en-IN", "hi-IN", "te-IN"]),
      incomeType: z.enum(["salary", "pocket", "irregular", "none"]),
      regularIncome: z.int().positive().optional(),
      cadence: z.enum(["weekly", "fortnightly", "monthly"]).optional(),
      coverage: z.enum(["receipt", "through"]),
    })
    .optional(),
  revision: amount,
  start: day,
  until: day,
  cash: amount,
  minimum: amount,
  bills: z.array(
    z.object({ id, label: id, amount: z.int().positive(), due: day }),
  ),
  goals: z.array(
    z.object({
      id,
      price: z.int().positive(),
      saved: amount,
      date: day,
      priority: z.int().positive(),
    }),
  ),
  events: z.array(entry),
});
export type Book = z.infer<typeof book>;
export type Entry = z.infer<typeof entry>;
export const demo: Book = {
  version: 1,
  revision: 0,
  start: "2026-12-25",
  until: "2027-01-04",
  cash: 600000,
  minimum: 15000,
  bills: [{ id: "rent", label: "Rent", amount: 240000, due: "2026-12-30" }],
  goals: [
    { id: "phone", price: 1200000, saved: 0, date: "2027-07-13", priority: 1 },
  ],
  events: [],
};

export function view(b: Book, today = b.start) {
  const active = new Map<
    string,
    { event: Entry; time: string; order: number }
  >();
  const ids = new Set<string>();
  for (const e of b.events) {
    if (ids.has(e.id)) throw Error("Repeated action ID");
    ids.add(e.id);
    const old = e.replaces ? active.get(e.replaces) : undefined;
    if ((e.replaces || e.kind === "undo") && !old)
      throw Error("Entry already changed");
    if (old) active.delete(old.event.id);
    if (e.kind !== "undo")
      active.set(e.id, {
        event: e,
        time: old?.time ?? e.at,
        order: old?.order ?? ids.size,
      });
  }
  const rows = [...active.values()].sort(
    (a, b) => Date.parse(a.time) - Date.parse(b.time) || a.order - b.order,
  );
  const unpaid = new Map(
    b.bills.filter((x) => x.due < b.until).map((x) => [x.id, x]),
  );
  if (new Set(b.bills.map((x) => x.id)).size !== b.bills.length)
    throw Error("Repeated bill ID");
  let budget: Budget = {
    today: b.start,
    until: b.until,
    cash: b.cash,
    minimum: b.minimum,
    spent: 0,
    essentials: 0,
    goals: b.goals,
    bills: [...unpaid.values()].reduce((n, x) => n + x.amount, 0),
  };
  plan(budget);
  function advance(date: string) {
    if (date < budget.today) throw Error("Date before opening balance");
    if (date !== budget.today)
      budget = { ...budget, today: date, spent: 0, essentials: 0 };
  }
  for (const { event: e, time } of rows) {
    advance(istDay(new Date(time)));
    if (e.kind === "undo") continue;
    if (e.kind === "balance") {
      budget = { ...budget, cash: e.amount };
      continue;
    }
    if (e.kind === "bill") {
      if (!e.bill || unpaid.get(e.bill)?.amount !== e.amount)
        throw Error("Choose an unpaid bill and its full amount");
      unpaid.delete(e.bill);
    }
    if (
      ["bill", "spend", "essential"].includes(e.kind) &&
      e.amount > budget.cash
    )
      throw Error(
        "Insufficient recorded cash. Reconcile the balance or correct dependent entries first.",
      );
    if (
      e.kind === "release" &&
      e.amount > (budget.goals.find((g) => g.id === e.goal)?.saved ?? 0)
    )
      throw Error("Release exceeds savings. Check dependent entries.");
    const { last, ...next } = post(
      { ...budget, until: e.horizon ?? b.until },
      { ...e, kind: e.kind },
    );
    budget = { ...next, until: b.until };
  }
  advance(today);
  return { budget, rows, unpaid: [...unpaid.values()] };
}
export function apply(b: Book, e: Entry) {
  if (b.events.some((x) => x.id === e.id)) return b;
  const next = book.parse({
    ...b,
    revision: b.revision + 1,
    events: [...b.events, { ...e, horizon: b.until }],
  });
  view(next, istDay(new Date(e.at)));
  return next;
}
export function duplicate(b: Book, e: Entry) {
  return view(b, istDay(new Date(e.at))).rows.find(
    ({ event: x, time }) =>
      x.id !== e.replaces &&
      ((e.ref && x.ref === e.ref) ||
        (x.amount === e.amount &&
          Math.abs(Date.parse(time) - Date.parse(e.at)) <= 120000)),
  )?.event;
}

export type Mode = "demo" | "personal";
export const storageKey = (mode: Mode) => "gullu:" + mode;
type Store = Pick<Storage, "getItem" | "setItem">;
function validate(value: unknown) {
  const b = book.parse(value);
  if (b.revision !== b.events.length) throw Error("Invalid revision");
  view(
    b,
    b.events.reduce((latest, e) => {
      const d = istDay(new Date(e.at));
      return d > latest ? d : latest;
    }, b.start),
  );
  return b;
}
export function load(store: Store, mode: Mode) {
  const raw = store.getItem(storageKey(mode));
  return raw === null ? null : validate(JSON.parse(raw));
}
export function save(
  store: Store,
  mode: Mode,
  expected: Book | null,
  next: Book,
) {
  if (
    JSON.stringify(load(store, mode)) !==
    JSON.stringify(expected && validate(expected))
  )
    throw Error("Plan changed in another tab. Reload before saving.");
  const canonical = validate(next);
  store.setItem(storageKey(mode), JSON.stringify(canonical));
  return canonical;
}
