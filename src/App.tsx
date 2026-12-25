import {
  Settings2,
  Wallet,
  ChartNoAxesColumn,
  BookOpen,
  LockKeyhole,
  X,
  Flower,
  Database,
  CheckCircle2,
} from "lucide-react";
import { Pet, PetProvider, usePet } from "./Pet";
import { Reports } from "./Reports";
import { monday } from "./domain/reports";
import { Onboarding } from "./Onboarding";
import { useRef, useState, useEffect, type FormEvent } from "react";
import { Demo } from "./Demo";
import { istDay, paise, plan } from "./domain/engine";
import {
  demo,
  view,
  duplicate,
  apply,
  save,
  load,
  storageKey,
  type Entry,
  type Book,
  type Mode,
} from "./domain/ledger";

const names = {
  spend: "Purchase",
  essential: "Essential",
  income: "Income",
  bill: "Bill payment",
  save: "Add to goal",
  release: "Release savings",
  balance: "Reconcile balance",
  undo: "Undo",
};
const money = (v: number) =>
  "₹" + (v / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const shift = (d: string, n: number) =>
  new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10);
function read(mode: Mode) {
  try {
    return load(localStorage, mode);
  } catch {
    return undefined;
  }
}
export function App() {
  const [mode, switchMode] = useState<Mode>("demo");
  return (
    <>
      <PetProvider>
        <Workspace switchMode={switchMode} key={mode} mode={mode} />
      </PetProvider>
    </>
  );
}

function Workspace({
  mode,
  switchMode,
}: {
  mode: Mode;
  switchMode: (m: Mode) => void;
}) {
  const settings = useRef<HTMLDialogElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const pet = usePet();
  const personal = mode === "personal";
  const [stored, setStored] = useState(() => read(mode));
  const book = stored ?? (personal ? null : demo);
  const [tab, navigate] = useState<"check" | "ledger" | "reports">("check");
  const [reportEpoch, invalidateReport] = useState(0);
  const [editing, edit] = useState<Entry>();
  const [kind, select] = useState<Entry["kind"]>("spend");
  const [error, warn] = useState("");
  const [busy, setBusy] = useState(false);
  const [serial, reset] = useState(0);
  const writing = useRef(false);
  const [receipt, setReceipt] = useState<Entry>();
  const [pending, preview] = useState<{
    next?: Book;
    description: string;
    outcome?: Entry;
    duplicate?: Entry;
    clear?: boolean;
    day: string;
  }>();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, mode]);
  useEffect(() => {
    if (pending) {
      returnTo.current = document.activeElement as HTMLElement;
      reviewHeading.current?.focus();
      window.scrollTo(0, 0);
    }
  }, [pending]);
  const today = personal ? istDay(new Date()) : demo.start;
  const week = monday(today);
  const reviewKey = storageKey(mode) + ":reviewWeek";
  const reviewDue = !!book && book.start < week && today < book.until;
  useEffect(() => {
    if (!reviewDue) return;
    try {
      if (localStorage.getItem(reviewKey) === week) return;
      navigate("reports");
      localStorage.setItem(reviewKey, week);
    } catch {
      warn("Weekly reminder could not be saved.");
    }
  }, [reviewDue, reviewKey, week]);
  const current = book && view(book, today);
  const budget = current?.budget;
  useEffect(() => {
    function invalidate(e: StorageEvent) {
      if (!e.key || e.key === storageKey(mode)) {
        fresh();
        invalidateReport((n) => n + 1);
        setStored(read(mode));
        warn(
          "Plan changed in another tab. Check again with the updated balance.",
        );
      }
    }
    window.addEventListener("storage", invalidate);
    return () => window.removeEventListener("storage", invalidate);
  }, [mode]);
  function guard(fn: () => void) {
    warn("");
    try {
      fn();
    } catch (e) {
      warn(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Check the entered values, available money and dates. Nothing saved.",
      );
    }
  }
  function timestamp() {
    return personal
      ? new Date().toISOString()
      : new Date(
          today +
            "T" +
            new Date(Date.now() + 19800000).toISOString().slice(11, 23) +
            "+05:30",
        ).toISOString();
  }
  function checkCurrent() {
    warn("");
    const latest = read(mode);
    if (
      (personal && today !== istDay(new Date())) ||
      JSON.stringify(latest) !== JSON.stringify(stored)
    ) {
      fresh();
      setStored(latest);
      warn("The day or plan changed. Check again using the updated budget.");
      return false;
    }
    return true;
  }
  useEffect(() => {
    if (!personal) return;
    const delay = Date.parse(shift(today, 1) + "T00:00:00+05:30") - Date.now();
    const timer = setTimeout(
      () => {
        fresh();
        warn("A new day started. Check again with today's budget.");
      },
      Math.max(1, delay),
    );
    return () => clearTimeout(timer);
  }, [personal, today]);
  function review(e: Entry, fromCheck = false) {
    if (!book) return;
    const next = apply(book, e);
    preview({
      next,
      day: today,
      description: names[e.kind] + " · " + e.label + " · " + money(e.amount),
      outcome: fromCheck ? e : undefined,
      duplicate: e.kind === "undo" ? undefined : duplicate(book, e),
    });
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const get = (k: string) => String(values.get(k) ?? "").trim();
    guard(() => {
      if (!book) return;
      const bill = book.bills.find((x) => x.id === get("bill"));
      review({
        kind,
        id: crypto.randomUUID(),
        amount: bill?.amount ?? paise(get("amount")),
        label: get("label") || bill?.label || names[kind],
        at: timestamp(),
        replaces: editing?.id,
        ref: get("ref") || undefined,
        bill: bill?.id,
        goal: get("goal") || undefined,
      });
    });
  }
  function fresh() {
    setReceipt(undefined);
    edit(undefined);
    select("spend");
    reset((i) => i + 1);
    preview(undefined);
    warn("");
  }
  async function confirm(request = pending) {
    if (!request || busy || writing.current) return false;
    writing.current = true;
    setBusy(true);
    try {
      await navigator.locks.request("gullu-write", () => {
        if (personal && request.day !== istDay(new Date())) {
          fresh();
          throw Error("Day changed. Please check again.");
        }
        if (request.clear) {
          pet.clear();
          localStorage.removeItem(storageKey("personal") + ":reviewWeek");
          localStorage.removeItem(storageKey("demo") + ":reviewWeek");
          navigate("check");
          localStorage.removeItem(storageKey("personal"));
          localStorage.removeItem(storageKey("demo"));
          setStored(null);
        } else if (request.next) {
          setStored(save(localStorage, mode, stored ?? null, request.next));
        } else {
          localStorage.removeItem(storageKey("demo"));
          setStored(null);
        }
        fresh();
        const saved = request.next?.events.at(-1);
        setReceipt(
          request.outcome ??
            (tab === "ledger" &&
            saved?.kind === "save" &&
            request.next?.revision !== book?.revision
              ? saved
              : undefined),
        );
      });
      return true;
    } catch (e) {
      warn(
        "Unsaved. " + (e instanceof Error ? e.message : "Storage unavailable."),
      );
      return false;
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  const after = pending?.next && view(pending.next, today).budget;
  const beforePlan =
    budget && pending?.outcome && today < budget.until ? plan(budget) : null;
  const afterPlan =
    after && pending?.outcome && today < after.until ? plan(after) : null;
  const summary = (b: NonNullable<typeof budget>) => (
    <>
      <aside>
        Balance <b>{money(b.cash)}</b>
      </aside>
      <aside>
        Unpaid bills <b>{money(b.bills)}</b>
      </aside>
      {b.goals.map((g) => (
        <aside key={g.id}>
          {g.id} savings{" "}
          <b>
            {money(g.saved)} / {money(g.price)}
          </b>
        </aside>
      ))}
    </>
  );
  return (
    <div className="workspace">
      <div className="top">
        <div className="topinner">
          <div className="brand">
            <Flower aria-hidden="true" />
            Gullu
          </div>
          {book && stored !== undefined && (
            <nav className="mainNav" aria-label="Main">
              <button
                aria-pressed={tab === "check"}
                onClick={() => {
                  navigate("check");
                  fresh();
                }}
              >
                <Wallet aria-hidden="true" />
                Check
              </button>
              <button
                aria-pressed={tab === "ledger"}
                onClick={() => {
                  navigate("ledger");
                  fresh();
                }}
              >
                <BookOpen aria-hidden="true" />
                Ledger
              </button>
              <button
                aria-pressed={tab === "reports"}
                onClick={() => {
                  navigate("reports");
                  fresh();
                }}
              >
                <ChartNoAxesColumn aria-hidden="true" />
                Reports
              </button>
            </nav>
          )}
          <div className="tools">
            <nav className="tabs" aria-label="Profile">
              {(["demo", "personal"] as const).map((m) => (
                <button
                  key={m}
                  aria-pressed={m === mode}
                  onClick={() => switchMode(m)}
                >
                  {m === "demo" ? "Demo" : "Personal"}
                </button>
              ))}
            </nav>

            <button
              className="gear"
              aria-label="Data settings"
              onClick={() => settings.current?.showModal()}
            >
              <Settings2 />
            </button>
          </div>
        </div>
      </div>
      <dialog ref={settings} aria-labelledby="data-title">
        <header>
          <h2 id="data-title">
            <Database size={20} /> Data settings
          </h2>
          <button
            className="gear"
            aria-label="Close"
            onClick={() => settings.current?.close()}
          >
            <X />
          </button>
        </header>
        <p>
          Demo and Personal have separate ledgers. Your entries are stored in
          this browser.
        </p>
        <nav>
          {!personal && (
            <button
              onClick={() => (
                settings.current?.close(),
                preview({
                  day: today,
                  description:
                    "Remove all demo entries? Your personal ledger stays intact.",
                })
              )}
            >
              Reset demo
            </button>
          )}
          <button
            onClick={() => (
              settings.current?.close(),
              preview({
                clear: true,
                day: today,
                description:
                  "Erase both ledgers, all history and Gullu preferences from this browser? This cannot be undone.",
              })
            )}
          >
            Delete everything
          </button>
        </nav>
      </dialog>
      {error && <p role="alert">{error}</p>}
      {pending ? (
        <section className="review">
          <h2 ref={reviewHeading} tabIndex={-1}>
            Review changes
          </h2>
          <p>{pending.description}</p>
          {afterPlan && beforePlan && (
            <>
              {pending.outcome?.kind === "save" && (
                <p>
                  Set aside for {pending.outcome.goal}. Your total cash stays
                  the same.
                </p>
              )}
              {afterPlan.capacity < 0 && (
                <p role="alert">
                  Plan shortfall after this entry · {money(-afterPlan.capacity)}
                </p>
              )}
              {afterPlan.goals.map((g) => {
                const old = beforePlan.goals.find((x) => x.id === g.id);
                if (
                  !old ||
                  old.funded <= g.funded ||
                  g.id === pending.outcome?.goal
                )
                  return null;
                return (
                  <p key={g.id}>
                    Funding for {g.id} drops by {money(old.funded - g.funded)}.
                  </p>
                );
              })}
            </>
          )}
          {pending.duplicate && (
            <p role="alert">
              Possible duplicate · {pending.duplicate.label} ·{" "}
              {money(pending.duplicate.amount)} · {pending.duplicate.at}
            </p>
          )}
          {budget && after && (
            <>
              <h3>Before</h3>
              {summary(budget)}
            </>
          )}
          {after && (
            <>
              <h3>After</h3>
              {summary(after)}
            </>
          )}
          <nav>
            <button
              disabled={busy}
              onClick={() => {
                preview(undefined);
                requestAnimationFrame(() => returnTo.current?.focus());
              }}
            >
              Cancel
            </button>
            <button
              disabled={busy}
              className="primary"
              onClick={() => confirm()}
            >
              {busy ? "Saving…" : "Confirm"}
            </button>
          </nav>
        </section>
      ) : null}
      <div hidden={!!pending}>
        {stored === undefined ? (
          <section role="alert">
            This ledger could not be read. Existing data has been left
            untouched.
          </section>
        ) : !book ? (
          <Onboarding
            key={serial}
            today={today}
            busy={busy}
            onConfirm={(next) =>
              confirm({ next, day: today, description: "Create plan" })
            }
          />
        ) : tab === "reports" ? (
          <Reports
            key={today + ":" + reportEpoch}
            book={book}
            today={today}
            personal={personal}
            busy={busy}
            onSave={(next) =>
              confirm({ next, day: today, description: "Change goal date" })
            }
            openLedger={() => {
              navigate("ledger");
              fresh();
            }}
          />
        ) : tab === "check" && budget && today < budget.until ? (
          receipt ? (
            <section className="receipt">
              <CheckCircle2 className="done" />
              <small>
                {personal ? "Personal" : "Demo"} · {today}
              </small>
              <h2>
                {receipt.kind === "undo"
                  ? "Entry undone"
                  : receipt.kind === "save"
                    ? "Money set aside"
                    : "Purchase recorded"}
              </h2>
              <Pet
                reaction={
                  receipt.kind === "save"
                    ? "celebrate"
                    : receipt.kind === "undo"
                      ? "undone"
                      : "paid"
                }
              />
              <div role="status">
                <p>
                  {receipt.label} · {money(receipt.amount)}
                </p>
                {summary(budget)}
              </div>
              <nav>
                {receipt.kind !== "undo" && (
                  <button
                    onClick={() =>
                      guard(() =>
                        review(
                          {
                            ...receipt,
                            kind: "undo",
                            id: crypto.randomUUID(),
                            at: timestamp(),
                            replaces: receipt.id,
                          },
                          true,
                        ),
                      )
                    }
                  >
                    Undo
                  </button>
                )}
                <button className="primary" onClick={fresh}>
                  New check
                </button>
              </nav>
            </section>
          ) : (
            <Demo
              key={serial + "-" + today}
              language={book.profile?.language}
              data={budget}
              personal={personal}
              checkCurrent={checkCurrent}
              onReview={(outcome) =>
                guard(() =>
                  review(
                    { ...outcome, id: crypto.randomUUID(), at: timestamp() },
                    true,
                  ),
                )
              }
            />
          )
        ) : (
          current &&
          budget && (
            <section className="ledger">
              <header>
                <strong>Ledger</strong>
                <span>
                  {personal ? "Personal" : "Demo"} · {today}
                </span>
              </header>
              <Pet
                key={serial}
                reaction={receipt?.kind === "save" ? "celebrate" : "ledger"}
              />
              <div className="ledgerBalance">{summary(budget)}</div>
              {today >= budget.until ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const endDate = String(
                      new FormData(e.currentTarget).get("until"),
                    );
                    guard(() => {
                      const until =
                        book.profile?.coverage === "through"
                          ? shift(endDate, 1)
                          : endDate;
                      const next = { ...book, until };
                      view(next, today);
                      preview({
                        day: today,
                        next,
                        description:
                          "Cover expenses through " +
                          shift(until, -1) +
                          ". Record any new income separately.",
                      });
                    });
                  }}
                >
                  <p>
                    Choose a new coverage date to continue using your ledger.
                  </p>
                  <label>
                    {book.profile?.coverage === "through"
                      ? "Last day to cover"
                      : "Next income date"}
                    <input
                      name="until"
                      type="date"
                      required
                      min={
                        book.profile?.coverage === "through"
                          ? today
                          : shift(today, 1)
                      }
                      defaultValue={shift(today, 30)}
                    />
                  </label>
                  <button className="primary">Renew coverage</button>
                </form>
              ) : (
                <form key={serial} onSubmit={submit}>
                  <h3>{editing ? "Correct entry" : "New entry"}</h3>
                  <label>
                    Type
                    <select
                      value={kind}
                      onChange={(e) => select(e.target.value as Entry["kind"])}
                    >
                      {Object.entries(names)
                        .filter(
                          ([k]) =>
                            k !== "undo" &&
                            (!["save", "release"].includes(k) ||
                              book.goals.length) &&
                            (k !== "bill" ||
                              current.unpaid.length ||
                              editing?.bill),
                        )
                        .map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                    </select>
                  </label>
                  {kind === "bill" ? (
                    <label>
                      Bill
                      <select name="bill">
                        {book.bills
                          .filter(
                            (b) =>
                              b.id === editing?.bill ||
                              current.unpaid.includes(b),
                          )
                          .map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.label} · {money(b.amount)}
                            </option>
                          ))}
                      </select>
                    </label>
                  ) : (
                    <label>
                      {kind === "balance" ? "Actual balance (₹)" : "Amount (₹)"}
                      <input
                        name="amount"
                        inputMode="decimal"
                        defaultValue={editing ? editing.amount / 100 : ""}
                        required
                      />
                    </label>
                  )}
                  {["save", "release"].includes(kind) && (
                    <label>
                      Goal
                      <select name="goal" defaultValue={editing?.goal}>
                        {book.goals.map((g) => (
                          <option key={g.id}>{g.id}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Description
                    <input
                      name="label"
                      maxLength={120}
                      defaultValue={editing?.label}
                    />
                  </label>
                  <label>
                    Reference (optional)
                    <input
                      name="ref"
                      maxLength={120}
                      defaultValue={editing?.ref}
                    />
                  </label>
                  <nav>
                    {editing && (
                      <button type="button" onClick={fresh}>
                        Cancel edit
                      </button>
                    )}
                    <button className="primary">Review</button>
                  </nav>
                </form>
              )}
              <div className="history">
                <h3>History</h3>
                {!current.rows.length && (
                  <div className="emptyLedger">
                    <BookOpen size={30} aria-hidden="true" />
                    <p>No entries yet.</p>
                    <span>
                      Confirmed purchases, income and goal savings will appear
                      here.
                    </span>
                  </div>
                )}
                {current.rows
                  .slice()
                  .reverse()
                  .map(({ event: e, time }) => (
                    <div className="row" key={e.id}>
                      <aside>
                        {e.label} <b>{money(e.amount)}</b>
                      </aside>
                      <span>
                        {names[e.kind]} ·{" "}
                        {new Date(time).toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                        })}{" "}
                        IST
                      </span>
                      <nav>
                        <button
                          onClick={() => {
                            edit(e);
                            select(e.kind);
                            reset((i) => i + 1);
                            window.scrollTo(0, 0);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() =>
                            guard(() =>
                              review({
                                ...e,
                                id: crypto.randomUUID(),
                                kind: "undo",
                                replaces: e.id,
                                at: personal
                                  ? new Date().toISOString()
                                  : book.events.at(-1)!.at,
                              }),
                            )
                          }
                        >
                          Undo
                        </button>
                      </nav>
                    </div>
                  ))}
                <details>
                  <summary>Audit history ({book.events.length})</summary>
                  {book.events.map((e) => (
                    <p key={e.id}>
                      {names[e.kind]} · {e.label} · {money(e.amount)} · {e.at} ·{" "}
                      {e.id}
                      {e.replaces && " → " + e.replaces}
                    </p>
                  ))}
                </details>
              </div>
            </section>
          )
        )}
        <footer className="privacy">
          <LockKeyhole size={14} /> Saved on this device · No money moves
        </footer>
      </div>
    </div>
  );
}
