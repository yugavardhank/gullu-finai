import { Scenery } from "./Scenery";
import {
  Wallet,
  ReceiptText,
  PiggyBank,
  Smartphone,
  Target,
  CalendarDays,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { Pet } from "./Pet";
import { Voice } from "./Voice";
import { useState } from "react";
import { paise, plan, quote, type Budget } from "./domain/engine";
import { view, demo } from "./domain/ledger";
import { parseQuestion } from "./domain/purchase";

export type Outcome = {
  kind: "save" | "spend";
  amount: number;
  label: string;
  goal?: string;
};
const money = (n: number) =>
  "₹" + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const sample = view(demo).budget;

export function Demo({
  data = sample,
  language = "en-IN",
  personal = false,
  onReview,
  checkCurrent = () => true,
}: {
  data?: Budget;
  language?: string;
  personal?: boolean;
  onReview?: (e: Outcome) => void;
  checkCurrent?: () => boolean;
} = {}) {
  const p = plan(data);
  const [voiceFirst, voiceMode] = useState(true);
  const [item, setItem] = useState("");
  const [amount, setAmount] = useState("");
  const [error, warn] = useState("");
  const [skipped, skip] = useState(false);
  const [answer, show] = useState<ReturnType<typeof quote>>();
  const [saving, setSaving] = useState(false);
  const [allocation, setAllocation] = useState("");
  const goals = p.goals.filter((g) => g.remaining > 0);
  const [selected, choose] = useState(goals[0]?.id);
  const goal = goals.find((g) => g.id === selected);
  const limit = Math.max(0, Math.min(p.available, goal?.remaining ?? 0));
  function clear() {
    warn("");
    skip(false);
    show(undefined);
    setSaving(false);
  }
  function extract() {
    clear();
    const parsed = parseQuestion(item);
    if (!parsed) {
      warn("Use one item and one price, or enter them separately.");
      return;
    }
    setAmount(parsed.amount);
    setItem(parsed.item);
  }
  function check() {
    clear();
    if (!checkCurrent()) return;
    if (!item.trim()) return warn("What would you like to buy?");
    try {
      show(quote(data, paise(amount)));
    } catch {
      warn("Enter a positive rupee amount with at most two decimal places.");
    }
  }
  function reviewSavings() {
    if (!checkCurrent()) return;
    let n = 0;
    try {
      n = paise(allocation);
    } catch {
      warn("Enter a valid amount in rupees.");
      return;
    }
    if (n <= 0 || n > limit)
      return warn("Choose a positive amount up to " + money(limit) + ".");
    warn("");
    onReview?.({ kind: "save", amount: n, goal: selected, label: item.trim() });
  }
  const verdict = useRef<HTMLElement>(null);
  useEffect(() => {
    if (answer) verdict.current?.focus();
  }, [answer]);
  const price = answer ? paise(amount) : 0;
  const gap =
    price > p.afterBills
      ? price - p.afterBills
      : price > p.available
        ? price - p.available
        : 0;
  return (
    <main className="aagu">
      <div className="overview">
        <div className="landscape">
          <Scenery />
          <div className="allowance">
            <span>For extras today</span>
            <strong
              className={
                money(p.room).length > 11
                  ? "xlong"
                  : money(p.room).length > 6
                    ? "long"
                    : ""
              }
            >
              {money(p.room)}
            </strong>
            <div className="horizon">
              <b>{money(Math.abs(p.capacity))}</b>
              {p.capacity < 0 ? "plan shortfall" : "over " + p.days + " days"}
            </div>
          </div>
          <Pet
            reaction={
              answer
                ? (
                    {
                      YES: "happy",
                      YES_BUT: "worried",
                      STOP: "stop",
                      NO: "stop",
                    } as const
                  )[answer.verdict]
                : skipped
                  ? "skipped"
                  : "ready"
            }
          />
        </div>
        <div className="figures">
          <div>
            <Wallet size={17} />
            Balance<b>{money(data.cash)}</b>
          </div>
          <div>
            <ReceiptText size={17} />
            Bills due<b>{money(data.bills)}</b>
          </div>
          <div>
            <PiggyBank size={17} />
            Saved<b>{money(data.goals.reduce((n, g) => n + g.saved, 0))}</b>
          </div>
        </div>
      </div>
      <section className={voiceFirst ? "purchase talkFirst" : "purchase"}>
        <div className="questionHead">
          <div className="kicker">
            <span className="dot" />
            {personal ? "Personal" : "Demo"} ·{" "}
            {new Date(data.today).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            })}
          </div>
          {!answer &&
            (voiceFirst ? (
              <>
                <div className="sarvamMark">Sarvam AI · Voice to voice</div>
                <h1>Ask before you pay.</h1>
                <p className="pitch">
                  Say what you want to buy. Hear what it means for your budget
                  and goals.
                </p>
              </>
            ) : (
              <h1>Can I spend this?</h1>
            ))}
          {!saving && (
            <Voice
              voiceFirst={voiceFirst}
              onManual={() => voiceMode(false)}
              onVoice={(i, a) => {
                if (!checkCurrent()) return;
                clear();
                setItem(i);
                setAmount(a);
                try {
                  show(quote(data, paise(a)));
                } catch {
                  voiceMode(false);
                  warn("Check the amount.");
                }
              }}
              language={language}
              item={item}
              amount={amount}
              answer={answer}
              fill={(i, a) => {
                clear();
                setItem(i);
                setAmount(a);
              }}
            />
          )}
        </div>
        {!answer && voiceFirst ? (
          skipped ? (
            <p role="status">
              Skipped. Your balance and savings are unchanged.
            </p>
          ) : null
        ) : !answer ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              check();
            }}
          >
            {skipped && (
              <p role="status">
                Skipped. Your balance and savings are unchanged.
              </p>
            )}
            <label>
              Item or question
              <input
                maxLength={120}
                value={item}
                placeholder="Headphones for ₹2,000"
                onChange={(e) => {
                  setItem(e.target.value);
                  warn("");
                  skip(false);
                }}
              />
            </label>
            {item.match(/\d/) && (
              <button type="button" className="read" onClick={extract}>
                Read question
              </button>
            )}
            <label className="amountField">
              Amount
              <input
                aria-label="Purchase amount in rupees"
                value={amount}
                inputMode="decimal"
                placeholder="0.00"
                onChange={(e) => {
                  setAmount(e.target.value);
                  warn("");
                  skip(false);
                }}
              />
            </label>
            <nav className="presets" aria-label="Suggested amounts">
              {[150, 600, 2000, 4000].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={String(n) === amount}
                  onClick={() => {
                    clear();
                    setAmount(String(n));
                  }}
                >
                  {money(n * 100)}
                </button>
              ))}
            </nav>
            <button className="primary">
              Aagu! Check only <ArrowRight size={19} />
            </button>
            <button
              type="button"
              className="alternative"
              onClick={() => voiceMode(true)}
            >
              Back to voice
            </button>
          </form>
        ) : (
          <>
            <h1>
              {item.trim()} · {money(price)}
            </h1>
            <article
              ref={verdict}
              tabIndex={-1}
              data-verdict={answer.verdict}
              aria-live="polite"
            >
              <strong>{answer.verdict.replace("_", " ")}</strong>
              <p>{answer.reason}</p>
              {gap > 0 && (
                <p>
                  {money(gap)} short of covering{" "}
                  {price > p.afterBills
                    ? "cash and bill commitments"
                    : "protected expenses and savings"}
                  .
                </p>
              )}
              {answer.impacts.map((i) => (
                <p key={i.id}>
                  <b>
                    {money(i.amount)} from your {i.id} goal · about {i.delay}{" "}
                    {i.delay === 1 ? "day" : "days"} later
                  </b>{" "}
                  at the planned saving rate.
                </p>
              ))}
              {answer.future !== null && (
                <p>
                  {money(answer.future)} per day after today if you spend only
                  the remaining daily minimum today.
                </p>
              )}
              <b>{money(answer.left)} left for extras today if paid</b>
            </article>
            {saving && goal ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  reviewSavings();
                }}
              >
                <label>
                  Goal
                  <select
                    value={selected}
                    onChange={(e) => {
                      choose(e.target.value);
                      warn("");
                    }}
                  >
                    {goals.map((g) => (
                      <option key={g.id}>{g.id}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Set aside (₹)
                  <input
                    inputMode="decimal"
                    value={allocation}
                    onChange={(e) => setAllocation(e.target.value)}
                  />
                </label>
                <p>
                  Up to {money(limit)} after bills and essentials. This earmarks
                  cash inside Gullu. No money moves.
                </p>
                <nav>
                  <button
                    type="button"
                    onClick={() => {
                      setSaving(false);
                      warn("");
                    }}
                  >
                    Back
                  </button>
                  <button className="primary">Review savings</button>
                </nav>
              </form>
            ) : (
              <>
                <nav>
                  <button
                    className="primary"
                    onClick={() => {
                      if (checkCurrent())
                        onReview?.({
                          kind: "spend",
                          amount: price,
                          label: item.trim(),
                        });
                    }}
                  >
                    I paid
                  </button>
                  <button
                    onClick={() => {
                      clear();
                      setItem("");
                      setAmount("");
                      skip(true);
                    }}
                  >
                    Skipped
                  </button>
                </nav>
                {goal && limit > 0 ? (
                  <button
                    className="goal"
                    onClick={() => {
                      setAllocation(String(Math.min(limit, price) / 100));
                      setSaving(true);
                    }}
                  >
                    Put it in my goal
                  </button>
                ) : (
                  <p>
                    {goal
                      ? "No cash available after protected costs."
                      : "No unfinished savings goal."}
                  </p>
                )}
                {voiceFirst && (
                  <button
                    className="primary"
                    onClick={() => {
                      clear();
                      setItem("");
                      setAmount("");
                    }}
                  >
                    Ask another question
                  </button>
                )}
                <button
                  className="read"
                  onClick={() => {
                    clear();
                    voiceMode(false);
                  }}
                >
                  Edit purchase
                </button>
              </>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {(!voiceFirst || answer) && (
          <footer>
            <ShieldCheck size={16} />
            Checking a price never records a payment.
          </footer>
        )}
      </section>
      <section className="targets">
        {data.goals.map((g) => (
          <div key={g.id}>
            <div className="goalLine">
              <div className="goalIcon">
                {/phone/i.test(g.id) ? <Smartphone /> : <Target />}
              </div>
              <div>
                <small>Savings goal</small>
                <h2>{g.id}</h2>
              </div>
              <div className="due">
                <CalendarDays size={15} />
                {new Date(g.date).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  timeZone: "UTC",
                })}
              </div>
            </div>
            <progress
              value={Math.min(g.saved, g.price)}
              max={g.price}
              aria-label={g.id + " saved"}
            />
            <div className="goalSum">
              <span>
                <b>{money(g.saved)}</b> of {money(g.price)}
              </span>
              <b>{Math.min(100, Math.floor((g.saved / g.price) * 100))}%</b>
            </div>
          </div>
        ))}
        <details>
          <summary>How Gullu calculated this</summary>
          <p>
            Balance {money(data.cash)} less {money(data.bills)} in bills,{" "}
            {money(p.protectedCost)} for essentials,{" "}
            {money(data.goals.reduce((sum, g) => sum + g.saved, 0))} already
            saved and {money(p.due)} planned for goals.
          </p>
        </details>
      </section>
    </main>
  );
}
