import { Pet, goalReaction } from "./Pet";
import { useState } from "react";
import { report, shiftDay } from "./domain/reports";
import type { Book } from "./domain/ledger";
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n / 100);
const date = (s: string) =>
  new Date(s).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const range = (a: string, b: string) =>
  date(a) + (a === b ? "" : " – " + date(b));
type Summary = ReturnType<typeof report>;
function Actuals({ title, data }: { title: string; data: Summary["week"] }) {
  const peak = Math.max(1, ...data.days.map((d) => d.out));
  return (
    <div className="period">
      <h3>{title}</h3>
      <span>{range(data.start, data.end)}</span>
      {!data.observed ? (
        <p>Tracking hadn’t started yet.</p>
      ) : (
        <>
          <aside>
            Spent <strong>{money(data.outflows)}</strong>
          </aside>
          <div className="spark" aria-hidden="true">
            {data.days.map((d) => (
              <div
                key={d.date}
                title={
                  date(d.date) +
                  " · " +
                  (d.observed ? money(d.out) : "No records")
                }
              >
                <i
                  style={{
                    height: d.observed
                      ? Math.max(4, (d.out / peak) * 100) + "%"
                      : "0",
                    background: d.out ? "#287258" : "#bacfc5",
                  }}
                />
                {data.days.length === 7 && (
                  <small>{new Date(d.date).toUTCString().slice(0, 2)}</small>
                )}
              </div>
            ))}
          </div>
          <p className="caption">
            {data.observed} tracked {data.observed === 1 ? "day" : "days"} ·{" "}
            {data.days.filter((d) => d.observed && !d.out).length} with no
            spending
          </p>
          <aside>
            Income <b>{money(data.income)}</b>
          </aside>
          <aside>
            Net goal savings <b>{money(data.net)}</b>
          </aside>
          <aside>
            Balance adjustments <b>{money(data.adjustment)}</b>
          </aside>
          <details>
            <summary>Spending breakdown</summary>
            <aside>
              Purchases <b>{money(data.extras)}</b>
            </aside>
            <aside>
              Essentials <b>{money(data.essentials)}</b>
            </aside>
            <aside>
              Bills paid <b>{money(data.bills)}</b>
            </aside>
            <h4>Daily outflows</h4>
            {data.days
              .filter((d) => d.observed)
              .map((d) => (
                <aside key={d.date}>
                  {date(d.date)}
                  <b>{money(d.out)}</b>
                </aside>
              ))}
          </details>
        </>
      )}
    </div>
  );
}

export function Reports({
  book,
  today,
  personal,
  busy,
  onSave,
  openLedger,
}: {
  book: Book;
  today: string;
  personal: boolean;
  busy: boolean;
  onSave: (next: Book) => Promise<boolean>;
  openLedger: () => void;
}) {
  const { budget, week, month, goals, plan, estimate } = report(book, today);
  const [changed, setChanged] = useState(false);
  const [draft, setDraft] = useState<string>();
  const focus =
    goals.find(
      (g) =>
        g.status !== "Complete" &&
        (g.gap || (g.late && g.late > 0) || g.date <= today),
    ) ?? goals.find((g) => g.status !== "Complete");
  const proposed =
    focus &&
    draft &&
    draft > today &&
    draft !== focus.date &&
    draft.length === 10 &&
    draft <= "9999-12-30"
      ? {
          ...book,
          goals: book.goals.map((g) =>
            g.id === focus.id ? { ...g, date: draft } : g,
          ),
        }
      : null;
  const updated = proposed ? report(proposed, today) : null;
  const comparison = updated?.goals.find((g) => g.id === focus?.id);
  const estimateTitle =
    estimate && estimate.available < 0
      ? "Estimated gap"
      : "Estimated for extras";
  return (
    <section className="reports">
      <small>
        {personal ? "Personal" : "Demo"} · {date(today)} IST
      </small>
      <h1>Weekly review</h1>
      <Pet
        reaction={goalReaction(
          focus?.status ?? goals[0]?.status,
          !!plan && plan.capacity < 0,
        )}
      />
      <div className="planHero">
        {plan ? (
          <>
            <span>
              {plan.capacity < 0 ? "Plan shortfall" : "For extras"} ·{" "}
              {range(
                today,
                plan.capacity < 0 ? shiftDay(book.until, -1) : plan.end,
              )}
            </span>
            <strong>
              {money(plan.capacity < 0 ? -plan.capacity : plan.weekly)}
            </strong>
            <p>
              {plan.capacity < 0
                ? "No room for extras until the gap is covered."
                : "Paced from your current cash after bills, essentials and goal reserves."}
            </p>
            <details>
              <summary>
                Current plan through {date(shiftDay(book.until, -1))}
              </summary>
              <aside>
                Balance <b>{money(budget.cash)}</b>
              </aside>
              <aside>
                Unpaid bills <b>{money(budget.bills)}</b>
              </aside>
              <aside>
                Essentials <b>{money(plan.protectedCost)}</b>
              </aside>
              <aside>
                Already saved{" "}
                <b>{money(goals.reduce((sum, g) => sum + g.saved, 0))}</b>
              </aside>
              <aside>
                Goal reserve needed <b>{money(plan.due)}</b>
              </aside>
            </details>
          </>
        ) : (
          <p>
            Your coverage has ended. Renew it in Ledger to see your allowance.
          </p>
        )}
      </div>
      <h2>Recorded activity</h2>
      <Actuals title="Last week" data={week} />
      <Actuals title="This month so far" data={month} />
      <h2>Goal forecast</h2>
      {!goals.length && <p>No savings goal in this plan.</p>}
      {goals.map((g) => (
        <div className="period" key={g.id}>
          <aside>
            <b>{g.id}</b>
            <span className="tag">{g.status}</span>
          </aside>
          <progress
            max={g.price}
            value={Math.min(g.price, g.saved)}
            aria-label={g.id + " savings"}
          />
          <p>
            {money(g.saved)} of {money(g.price)} · Target {date(g.date)}
          </p>
          <p>
            {money(g.net)} net over {g.observed} completed days.
          </p>
          {g.projected ? (
            <p>
              At this pace, {date(g.projected)}
              {g.late && g.late > 0 ? " · " + g.late + " days late" : ""}.
            </p>
          ) : g.status === "Too early" ? (
            <p>
              Forecast available after {7 - g.observed} more completed days.
            </p>
          ) : null}
          {g.gap !== null && (
            <aside>
              Current funding gap <b>{money(g.gap)}</b>
            </aside>
          )}
        </div>
      ))}
      {estimate && (
        <div className="period">
          <h3>Full month estimate</h3>
          <p>Based on the recorded schedule, excluding any unlisted bills.</p>
          <aside>
            Expected income <b>{money(estimate.income)}</b>
          </aside>
          <aside>
            Scheduled bills <b>{money(estimate.bills)}</b>
          </aside>
          <aside>
            Daily essentials <b>{money(estimate.essentials)}</b>
          </aside>
          <aside>
            Planned savings <b>{money(estimate.reserve)}</b>
          </aside>
          <aside>
            {estimateTitle}
            <b>{money(Math.abs(estimate.available))}</b>
          </aside>
        </div>
      )}
      <h2>One next step</h2>
      {changed && <p role="status">Date updated.</p>}
      {!plan || !focus ? (
        <>
          <p>
            {plan
              ? "Compare the recorded balance with your actual cash."
              : "Set the next coverage date before spending."}
          </p>
          <button className="primary" onClick={openLedger}>
            Open ledger
          </button>
        </>
      ) : draft === undefined ? (
        <>
          <p>
            {focus.gap || focus.date <= today || (focus.late ?? 0) > 0
              ? "Try a later date for " +
                focus.id +
                " to see how much you would need to set aside."
              : "Check whether a different deadline for " +
                focus.id +
                " would fit your budget better."}
          </p>
          <button
            className="primary"
            onClick={() => {
              setChanged(false);
              setDraft(
                focus.projected && focus.projected > focus.date
                  ? focus.projected
                  : shiftDay(focus.date > today ? focus.date : today, 14),
              );
            }}
          >
            Preview new date
          </button>
        </>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (proposed && (await onSave(proposed))) {
              setChanged(true);
              setDraft(undefined);
            }
          }}
        >
          <p>
            {focus.id} · Current target {date(focus.date)}
          </p>
          <label>
            New target date
            <input
              type="date"
              required
              value={draft}
              min={shiftDay(today, 1)}
              max="9999-12-30"
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          {comparison && updated?.plan ? (
            <>
              <p>
                Forecast · {focus.status} → {comparison.status}
              </p>
              <p>
                Required reserve for this cycle · {money(plan.due)} →{" "}
                {money(updated.plan.due)}
              </p>
              <p>
                For extras through {date(plan.end)} · {money(plan.weekly)} →{" "}
                {money(updated.plan.weekly)}
              </p>
              <p>Only the target date changes. No funds move.</p>
            </>
          ) : (
            <p>Choose a different future date.</p>
          )}
          <nav>
            <button
              type="button"
              disabled={busy}
              onClick={() => setDraft(undefined)}
            >
              Discard
            </button>
            <button className="primary" disabled={!proposed || busy}>
              Confirm date
            </button>
          </nav>
        </form>
      )}
    </section>
  );
}
