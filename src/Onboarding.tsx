import { Elephant } from "./Pet";
import { useState, type FormEvent } from "react";
import { plan, paise } from "./domain/engine";
import { view, type Book } from "./domain/ledger";

type Profile = NonNullable<Book["profile"]>;
const languages = { "en-IN": "English", "hi-IN": "हिन्दी", "te-IN": "తెలుగు" };
const stepOrder = [
  "language",
  "goal",
  "income",
  "dates",
  "bills",
  "balance",
  "review",
] as const;
type Step = (typeof stepOrder)[number];
type Bill = Book["bills"][number];
const shift = (date: string, n: number) =>
  new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
const money = (n: number) =>
  "₹" + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });

export function Onboarding({
  today,
  busy,
  onConfirm,
}: {
  today: string;
  busy: boolean;
  onConfirm: (b: Book) => void;
}) {
  const [step, setStep] = useState<Step>("language");
  const [language, lang] = useState<Profile["language"]>("en-IN");
  const [kind, income] = useState<Profile["incomeType"]>("salary");
  const [unknown, unsure] = useState(false);
  const [fields, update] = useState<Record<string, string>>({
    saved: "0",
    cadence: "monthly",
  });
  const [goal, setGoal] = useState<Book["goals"][number]>();
  const [bills, setBills] = useState<Bill[]>([]);
  const [draft, change] = useState<Bill>();
  const [editing, edit] = useState(false);
  const [error, warn] = useState("");
  const [result, show] = useState<Book>();
  const t = (en: string, hi: string, te: string) =>
    language === "en-IN" ? en : language === "hi-IN" ? hi : te;
  const types = {
    salary: t("Salary", "वेतन", "జీతం"),
    pocket: t("Pocket money", "पॉकेट मनी", "పాకెట్ మనీ"),
    irregular: t("Irregular income", "अनियमित आय", "అప్పుడప్పుడు వచ్చే ఆదాయం"),
    none: t("No income", "कोई आय नहीं", "ఆదాయం లేదు"),
  };
  const cadence = {
    weekly: t("Weekly", "हर हफ़्ते", "ప్రతి వారం"),
    fortnightly: t("Every two weeks", "हर दो हफ़्ते", "రెండు వారాలకు"),
    monthly: t("Monthly", "हर महीने", "ప్రతి నెల"),
  };
  const through = kind === "none" || unknown;
  const regular = kind === "salary" || kind === "pocket";
  const until =
    through && fields.last && fields.last <= "9999-12-30"
      ? shift(fields.last, 1)
      : fields.next;
  const last = until ? shift(until, -1) : today;
  const questions = {
    language: "Hi, I’m Gullu. How should we chat?",
    goal: t(
      "What are you saving for?",
      "आप किसके लिए बचत कर रहे हैं?",
      "మీరు దేని కోసం పొదుపు చేస్తున్నారు?",
    ),
    income: t(
      "How do you get money?",
      "आपको पैसे कैसे मिलते हैं?",
      "మీకు డబ్బు ఎలా వస్తుంది?",
    ),
    dates: through
      ? t(
          "How long must your money last?",
          "पैसे कब तक चलने चाहिए?",
          "ఈ డబ్బు ఎప్పటి వరకు సరిపోవాలి?",
        )
      : t(
          "When will you get money next?",
          "अगली बार पैसे कब मिलेंगे?",
          "మళ్లీ డబ్బు ఎప్పుడు వస్తుంది?",
        ),
    bills: t(
      "Which bills are still unpaid?",
      "कौन से बिल बाकी हैं?",
      "ఇంకా ఏ బిల్లులు చెల్లించాలి?",
    ),
    balance: t(
      "What do you have today?",
      "आज आपके पास कितने पैसे हैं?",
      "ఈ రోజు మీ దగ్గర ఎంత ఉంది?",
    ),
    review: t(
      "Does this plan look right?",
      "क्या यह योजना सही है?",
      "ఈ ప్లాన్ సరైనదేనా?",
    ),
  };
  const go = (s: Step) => {
    window.scrollTo(0, 0);
    warn("");
    change(undefined);
    setStep(s);
  };
  const next = t("Continue", "आगे बढ़ें", "కొనసాగించు");
  const applyField = (name: string, value: string) =>
    update((f) => ({ ...f, [name]: value }));
  const field = (
    key: string,
    label: string,
    type: "money" | "date" | "text" = "money",
    required = true,
  ) => (
    <label>
      {label}
      <input
        type={type === "date" ? "date" : "text"}
        inputMode={type === "money" ? "decimal" : undefined}
        required={required}
        maxLength={120}
        min={
          type === "date"
            ? key === "last"
              ? today
              : shift(today, 1)
            : undefined
        }
        max={type === "date" ? "9999-12-30" : undefined}
        value={fields[key] ?? ""}
        onChange={(e) => applyField(key, e.target.value)}
      />
    </label>
  );
  const invalid = t(
    "Enter a valid amount with up to two decimals.",
    "दो दशमलव तक सही राशि लिखें।",
    "రెండు దశాంశాల వరకు సరైన మొత్తం ఇవ్వండి.",
  );
  function build(g = goal) {
    const cash = paise(fields.cash);
    if (g && g.saved > cash) {
      go("balance");
      warn(
        t(
          "Include the money already saved in your opening balance.",
          "बचत को शुरुआती राशि में शामिल करें।",
          "ముందే దాచిన డబ్బును కూడా మొత్తంలో కలపండి.",
        ),
      );
      return;
    }
    if (!until || until <= today) {
      go("dates");
      warn(t("Choose a current date.", "तारीख जाँचें।", "తేదీ తనిఖీ చేయండి."));
      return;
    }
    if (bills.some((b) => b.due >= until)) {
      go("bills");
      warn(
        t(
          "Update bills beyond the new date.",
          "नई तारीख के बाद के बिल बदलें।",
          "కొత్త తేదీ తర్వాతి బిల్లులు మార్చండి.",
        ),
      );
      return;
    }
    const nextBook: Book = {
      version: 1,
      revision: 0,
      start: today,
      until,
      cash,
      minimum: paise(fields.minimum),
      events: [],
      bills,
      goals: g ? [g] : [],
      profile: {
        language,
        incomeType: kind,
        coverage: through ? "through" : "receipt",
        ...(regular && fields.amount
          ? {
              regularIncome: paise(fields.amount),
              cadence: fields.cadence as Profile["cadence"],
            }
          : {}),
      },
    };
    plan(view(nextBook).budget);
    show(nextBook);
    edit(false);
    go("review");
  }
  function advance(s: Step) {
    if (editing) build();
    else go(s);
  }
  function chooseGoal(g?: typeof goal) {
    setGoal(g);
    if (editing) {
      if (!g) {
        show({ ...result!, goals: [] });
        edit(false);
        go("review");
      } else build(g);
    } else go("income");
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    warn("");
    try {
      if (step === "goal") {
        const price = paise(fields.price),
          saved = paise(fields.saved);
        if (!fields.name.trim() || !price || saved > price)
          return warn(
            t(
              "Use a goal name and a positive price at least as high as your savings.",
              "नाम और बचत से कम न होने वाली कीमत लिखें।",
              "పేరు, పొదుపు కంటే తక్కువ కాని ధర ఇవ్వండి.",
            ),
          );
        chooseGoal({
          id: fields.name.trim(),
          price,
          saved,
          date: fields.target,
          priority: 1,
        });
      } else if (step === "dates") {
        if (regular && fields.amount && !paise(fields.amount))
          return warn(invalid);
        advance("bills");
      } else if (step === "bills" && draft) {
        const values = new FormData(e.currentTarget);
        const label = String(values.get("label")).trim(),
          amount = paise(String(values.get("cost")));
        if (!label || !amount)
          return warn(
            t(
              "Enter a name and a positive amount.",
              "नाम और राशि लिखें।",
              "పేరు, మొత్తం ఇవ్వండి.",
            ),
          );
        setBills([
          ...bills.filter((b) => b.id !== draft.id),
          { id: draft.id, label, amount, due: String(values.get("due")) },
        ]);
        change(undefined);
      } else if (step === "bills") advance("balance");
      else if (step === "balance") build();
      else if (step === "review" && result) onConfirm(result);
    } catch {
      warn(invalid);
    }
  }
  const preview =
    result && step === "review" ? plan(view(result).budget) : null;
  const editButton = (s: Step) => (
    <button
      type="button"
      aria-label={t("Edit " + s, "बदलें", "మార్చు")}
      onClick={() => {
        edit(true);
        go(s);
      }}
    >
      {t("Edit", "बदलें", "మార్చు")}
    </button>
  );
  const billLabel = t("Unpaid bills", "बाकी बिल", "బకాయి బిల్లులు");
  const total = t("Opening balance (₹)", "कुल राशि (₹)", "మొత్తం నిల్వ (₹)");
  const daily = t(
    "Daily minimum (₹)",
    "रोज़ का न्यूनतम खर्च (₹)",
    "రోజువారీ కనీస ఖర్చు (₹)",
  );
  const dateLabel = through
    ? t("Last day to cover", "आखिरी दिन", "చివరి రోజు")
    : t("Next income date", "अगली आय की तारीख", "తదుపరి ఆదాయ తేదీ");
  const skip = t("Skip goal", "अभी नहीं", "ప్రస్తుతానికి వద్దు");
  return (
    <section className="setup" lang={language}>
      <header>
        <Elephant />
        <strong>
          {t("Step", "चरण", "దశ")} {stepOrder.indexOf(step) + 1} / 7
        </strong>
        <progress
          max={7}
          value={stepOrder.indexOf(step) + 1}
          aria-label="Setup"
        />
      </header>
      {step !== "language" && step !== "review" && (
        <div className="answer">
          {step === "goal"
            ? languages[language]
            : step === "income"
              ? (goal?.id ??
                t("No goal yet", "अभी कोई लक्ष्य नहीं", "ఇంకా లక్ష్యం లేదు"))
              : step === "dates"
                ? types[kind]
                : step === "bills"
                  ? dateLabel + " · " + (through ? last : until)
                  : billLabel +
                    " · " +
                    money(bills.reduce((sum, b) => sum + b.amount, 0))}
        </div>
      )}
      <h1 aria-live="polite">{questions[step]}</h1>
      <form key={step} onSubmit={submit}>
        {step === "language" && (
          <>
            <p>
              Choose a language for setup. Your answers stay in this browser.
              Clearing site data removes your plan.
            </p>
            {Object.entries(languages).map(([code, name]) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  lang(code as Profile["language"]);
                  if (editing) {
                    show({
                      ...result!,
                      profile: {
                        ...result!.profile!,
                        language: code as Profile["language"],
                      },
                    });
                    go("review");
                    edit(false);
                  } else go("goal");
                }}
              >
                {name}
              </button>
            ))}
          </>
        )}
        {step === "goal" && (
          <>
            {field("name", t("Goal name", "लक्ष्य", "లక్ష్యం"), "text")}
            {field("price", t("Target price (₹)", "कीमत (₹)", "ధర (₹)"))}
            {field(
              "saved",
              t("Already saved (₹)", "पहले से बचाए (₹)", "ఇప్పటికే దాచినది (₹)"),
            )}
            {field(
              "target",
              t("Target date", "लक्ष्य की तारीख", "లక్ష్య తేదీ"),
              "date",
            )}
            <button type="button" onClick={() => chooseGoal()}>
              {skip}
            </button>
          </>
        )}
        {step === "income" &&
          Object.entries(types).map(([value, name]) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                income(value as Profile["incomeType"]);
                unsure(value === "irregular");
                go("dates");
              }}
            >
              {name}
            </button>
          ))}
        {step === "dates" && (
          <>
            {regular && (
              <>
                <p>
                  {t(
                    "Optional. Expected income won’t increase your balance.",
                    "वैकल्पिक। आने वाली आय अभी नहीं जोड़ी जाएगी।",
                    "ఐచ్ఛికం. రాబోయే ఆదాయాన్ని ఇప్పుడే కలపము.",
                  )}
                </p>
                {field(
                  "amount",
                  t("Regular amount (₹)", "नियमित आय (₹)", "క్రమమైన ఆదాయం (₹)"),
                  "money",
                  false,
                )}
                <label>
                  {t("Frequency", "कितनी बार", "ఎంత తరచుగా")}
                  <select
                    value={fields.cadence}
                    onChange={(e) => applyField("cadence", e.target.value)}
                  >
                    {Object.entries(cadence).map(([value, name]) => (
                      <option key={value} value={value}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {kind !== "none" && (
              <label>
                <input
                  type="checkbox"
                  checked={unknown}
                  onChange={(e) => unsure(e.target.checked)}
                />
                {t("Next date unknown", "अगली तारीख पता नहीं", "తేదీ తెలియదు")}
              </label>
            )}
            {field(through ? "last" : "next", dateLabel, "date")}
          </>
        )}
        {step === "bills" && (
          <>
            <p>
              {t(
                "Include overdue bills and payments due through",
                "इस दिन तक के और पुराने बिल जोड़ें",
                "ఈ తేదీ వరకు ఉన్న బకాయిలు చేర్చండి",
              )}{" "}
              {last}
            </p>
            {!draft &&
              bills.map((b) => (
                <div key={b.id}>
                  <b>
                    {b.label} · {money(b.amount)}
                  </b>{" "}
                  · {b.due}
                  <nav>
                    <button type="button" onClick={() => change(b)}>
                      {t("Edit", "बदलें", "మార్చు")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBills(bills.filter((x) => x.id !== b.id))
                      }
                    >
                      {t("Remove", "हटाएँ", "తొలగించు")}
                    </button>
                  </nav>
                </div>
              ))}
            {draft ? (
              <>
                <label>
                  {t("Bill name", "बिल का नाम", "బిల్లు పేరు")}
                  <input
                    name="label"
                    maxLength={120}
                    required
                    defaultValue={draft.label}
                  />
                </label>
                <label>
                  {t("Amount (₹)", "राशि (₹)", "మొత్తం (₹)")}
                  <input
                    name="cost"
                    inputMode="decimal"
                    required
                    defaultValue={draft.amount ? draft.amount / 100 : ""}
                  />
                </label>
                <label>
                  {t("Due date", "भुगतान की तारीख", "గడువు తేదీ")}
                  <input
                    name="due"
                    type="date"
                    required
                    max={last}
                    defaultValue={draft.due}
                  />
                </label>
                <button type="button" onClick={() => change(undefined)}>
                  {t("Cancel", "रद्द करें", "రద్దు")}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() =>
                  change({
                    id: crypto.randomUUID(),
                    label: "",
                    amount: 0,
                    due: today,
                  })
                }
              >
                {t("Add bill", "बिल जोड़ें", "బిల్లు చేర్చు")}
              </button>
            )}
          </>
        )}
        {step === "balance" && (
          <>
            <p>
              {t(
                "Include existing goal savings in your balance.",
                "कुल राशि में बचत भी शामिल करें।",
                "దాచిన డబ్బును కూడా మొత్తంలో కలపండి.",
              )}
            </p>
            {field("cash", total)}
            {field("minimum", daily)}
          </>
        )}
        {preview && result && (
          <>
            <div className="funding">
              <b>
                {preview.capacity < 0
                  ? t("Shortfall", "कमी", "లోటు")
                  : t(
                      "Available for extras",
                      "अतिरिक्त खर्च के लिए",
                      "అదనపు ఖర్చులకు",
                    )}
              </b>
              <strong>{money(Math.abs(preview.capacity))}</strong>
              <small>
                {preview.days} {t("days", "दिन", "రోజులు")} ·{" "}
                {t("Essentials", "ज़रूरतें", "అవసరాలు")}{" "}
                {money(preview.protectedCost)} ·{" "}
                {t("Goal reserve", "लक्ष्य", "లక్ష్యం")} {money(preview.due)}
              </small>
              {preview.goals.map((g) => (
                <small key={g.id}>
                  {t("Funded this cycle", "इस अवधि की बचत", "ఈ కాలానికి కేటాయింపు")} ·{" "}
                  {money(g.funded)} / {money(g.due)}
                </small>
              ))}
            </div>
            <aside>
              {languages[language]}
              {editButton("language")}
            </aside>
            <aside>
              <div>
                {goal ? (
                  <>
                    {goal.id} · {goal.date}
                    <br />
                    {money(goal.saved)} / {money(goal.price)}
                  </>
                ) : (
                  t("No goal yet", "अभी कोई लक्ष्य नहीं", "ఇంకా లక్ష్యం లేదు")
                )}
              </div>
              {editButton("goal")}
            </aside>
            <aside>
              <div>
                {types[kind]}{" "}
                {result.profile?.regularIncome &&
                  money(result.profile.regularIncome)}{" "}
                {result.profile?.cadence && cadence[result.profile.cadence]}
                <br />
                {dateLabel} · {through ? last : until}
              </div>
              {editButton("income")}
            </aside>
            <aside>
              <div>
                {billLabel} · {money(view(result).budget.bills)}
                {bills.map((b) => (
                  <div key={b.id}>
                    {b.label} · {money(b.amount)} · {b.due}
                  </div>
                ))}
              </div>
              {editButton("bills")}
            </aside>
            <aside>
              <div>
                {total} · {money(result.cash)}
                <br />
                {daily} · {money(result.minimum)}
              </div>
              {editButton("balance")}
            </aside>
            <p>
              {t(
                "Confirm to save on this browser only.",
                "केवल इस ब्राउज़र में सहेजने के लिए पुष्टि करें।",
                "ఈ బ్రౌజర్‌లో మాత్రమే భద్రపరచడానికి నిర్ధారించండి.",
              )}
            </p>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {step !== "language" && step !== "income" && (
          <button className="primary" disabled={busy} type="submit">
            {busy
              ? "…"
              : step === "review"
                ? t("Confirm", "पुष्टि करें", "నిర్ధారించు")
                : draft
                  ? t("Keep bill", "बिल रखें", "బిల్లు ఉంచు")
                  : step === "balance" || editing
                    ? t("Review plan", "योजना देखें", "ప్లాన్ చూడండి")
                    : next}
          </button>
        )}
        {!editing && !draft && step !== "language" && step !== "review" && (
          <button
            type="button"
            onClick={() => go(stepOrder[stepOrder.indexOf(step) - 1])}
          >
            {t("Back", "पीछे", "వెనక్కి")}
          </button>
        )}
      </form>
    </section>
  );
}
