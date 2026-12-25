import { forecast, istDay, plan } from "./engine";
import { view, type Book } from "./ledger";

const day = 86400000;
const distance = (a: string, b: string) =>
  (Date.parse(b) - Date.parse(a)) / day;
export const shiftDay = (d: string, n: number) =>
  new Date(Date.parse(d) + n * day).toISOString().slice(0, 10);
export const monday = (date: string) =>
  shiftDay(date, -((new Date(date).getUTCDay() + 6) % 7));

export function report(book: Book, today: string) {
  const { rows, budget } = view(book, today);
  const start = monday(today);
  const first = today.slice(0, 7) + "-01";
  const next = shiftDay(first, 32).slice(0, 7) + "-01";
  // Reconciliation is a change from the running cash balance, not a receipt.
  let cash = book.cash;
  const flows = rows.map(({ event: e, time }) => {
    const date = istDay(new Date(time));
    const income = e.kind === "income" ? e.amount : 0;
    const bills = e.kind === "bill" ? e.amount : 0;
    const essentials = e.kind === "essential" ? e.amount : 0;
    const extras = e.kind === "spend" ? e.amount : 0;
    const out = bills + essentials + extras;
    const adjustment = e.kind === "balance" ? e.amount - cash : 0;
    cash += income - out + adjustment;
    const net =
      e.kind === "save" ? e.amount : e.kind === "release" ? -e.amount : 0;
    return {
      date,
      income,
      bills,
      essentials,
      extras,
      out,
      adjustment,
      net,
      goal: e.goal,
    };
  });
  function period(from: string, end: string) {
    const days = Array.from({ length: distance(from, end) + 1 }, (_, i) => {
      const date = shiftDay(from, i);
      return { date, observed: date >= book.start, out: 0 };
    });
    const totals = {
      start: from,
      end,
      days,
      observed: days.filter((d) => d.observed).length,
      income: 0,
      outflows: 0,
      net: 0,
      adjustment: 0,
      bills: 0,
      extras: 0,
      essentials: 0,
    };
    for (const f of flows) {
      if (f.date < from || f.date > end) continue;
      days[distance(from, f.date)].out += f.out;
      totals.outflows += f.out;
      for (const key of [
        "income",
        "net",
        "adjustment",
        "bills",
        "extras",
        "essentials",
      ] as const)
        totals[key] += f[key];
    }
    return totals;
  }
  const week = period(shiftDay(start, -7), shiftDay(start, -1));
  const month = period(first, today);
  const current = today < book.until ? plan(budget) : null;
  const observed = Math.min(28, distance(book.start, today));
  const since = shiftDay(today, -observed);
  function savedSince(id: string, from: string, stop: string) {
    return flows.reduce(
      (sum, f) =>
        sum + (f.goal === id && f.date >= from && f.date < stop ? f.net : 0),
      0,
    );
  }
  const goals = budget.goals.map((g) => {
    const net = savedSince(g.id, since, today);
    const remaining = Math.max(0, g.price - g.saved);
    const horizon = distance(today, g.date);
    const status = forecast(remaining, horizon, observed, net);
    const days =
      observed >= 7 && net > 0 && remaining
        ? Number(
            (BigInt(remaining) * BigInt(observed) + BigInt(net) - 1n) /
              BigInt(net),
          )
        : null;
    const projected =
      days !== null && days <= distance(today, "9999-12-31")
        ? shiftDay(today, days)
        : null;
    const funding = current?.goals.find((x) => x.id === g.id);
    return {
      ...g,
      observed,
      net,
      status,
      projected,
      late: days === null ? null : days - horizon,
      gap: funding ? funding.due - funding.funded : null,
    };
  });
  const profile = book.profile;
  let estimate = null;
  if (
    profile?.regularIncome &&
    profile.cadence === "monthly" &&
    ["salary", "pocket"].includes(profile.incomeType) &&
    book.start <= first &&
    book.until >= next
  ) {
    const bills = book.bills
      .filter((b) => b.due >= first && b.due < next)
      .reduce((a, b) => a + b.amount, 0);
    const essentials = book.minimum * distance(first, next);
    const opening = budget.goals.map((g) => ({
      ...g,
      baseline: undefined,
      saved: g.saved - savedSince(g.id, first, next),
    }));
    const reserve = plan({
      ...budget,
      today: first,
      until: next,
      spent: 0,
      essentials: 0,
      goals: opening,
    }).due;
    const income = profile.regularIncome;
    estimate = {
      income,
      bills,
      essentials,
      reserve,
      available: income - bills - essentials - reserve,
    };
  }
  return {
    week,
    month,
    goals,
    estimate,
    budget,
    plan: current
      ? { ...current, end: shiftDay(today, Math.min(7, current.days) - 1) }
      : null,
  };
}
