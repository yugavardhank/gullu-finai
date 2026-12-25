import {
  createContext,
  useContext,
  useEffect,
  useId,
  useState,
  type ReactNode,
} from "react";
import "./pet.css";

const defaults = { muted: false, blunt: false, still: false };
type Prefs = typeof defaults;
const key = "gullu:pet";
function read() {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "{}");
    return {
      muted: value.muted === true,
      blunt: value.blunt === true,
      still: value.still === true,
    };
  } catch {
    return defaults;
  }
}
const Context = createContext({
  prefs: defaults,
  change: (_p: Partial<Prefs>) => {},
  clear: () => {},
  failed: false,
});
export const usePet = () => useContext(Context);
export function PetProvider({ children }: { children: ReactNode }) {
  const [prefs, set] = useState(read);
  const [failed, fail] = useState(false);
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (!e.key || e.key === key) set(read());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function change(p: Partial<Prefs>) {
    const next = { ...prefs, ...p };
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      fail(false);
    } catch {
      fail(true);
    }
  }
  function clear() {
    localStorage.removeItem(key);
    set(defaults);
    fail(false);
  }
  return (
    <Context.Provider value={{ prefs, change, clear, failed }}>
      {children}
    </Context.Provider>
  );
}
const reactions = {
  ready: [
    "Ready",
    "What are you thinking of buying?",
    "Enter an item and price.",
  ],
  happy: ["Happy", "That fits today’s plan.", "Within budget."],
  worried: [
    "Worried",
    "This leaves less for later.",
    "Less spending room ahead.",
  ],
  stop: [
    "Stop",
    "Let’s pause and look at the impact.",
    "This exceeds your plan.",
  ],
  celebrate: ["Celebrate", "A little closer to your goal!", "Savings updated."],
  complete: ["Celebrate", "You reached your savings goal!", "Goal complete."],
  steady: ["Happy", "You’re keeping pace with your goal.", "On track."],
  risk: ["Worried", "Your goal may need more time.", "Goal at risk."],
  short: ["Stop", "Let’s review the gap together.", "Check the shortfall."],
  waiting: [
    "Ready",
    "I’ll track your progress as you go.",
    "Tracking your progress.",
  ],
  skipped: ["Ready", "We’ll leave your plan as it is.", "No money moved."],
  paid: ["Ready", "I’ve updated your spending.", "Payment logged."],
  undone: ["Ready", "Your change has been reversed.", "Change reversed."],
  ledger: [
    "Ready",
    "Let’s keep your records up to date.",
    "Review your entries.",
  ],
} as const;
export type Reaction = keyof typeof reactions;
export function goalReaction(status?: string, short = false): Reaction {
  if (short) return "short";
  if (status === "Complete") return "complete";
  if (status === "On track") return "steady";
  if (status === "At risk" || status === "No progress yet") return "risk";
  if (status === "Behind" || status === "Overdue" || status === "Due")
    return "short";
  return "waiting";
}
export function Pet({ reaction = "ready" }: { reaction?: Reaction }) {
  const { prefs, change, failed } = usePet();
  const [label, gentle, blunt] = reactions[reaction];
  const mood = label.toLowerCase();
  return (
    <div className="pet" data-mood={mood} data-still={prefs.still}>
      <Elephant key={reaction} label={label} />
      <div className="pet-copy">
        <b aria-live="polite">{prefs.blunt ? blunt : gentle}</b>
        <details>
          <summary>Gullu settings</summary>
          <div className="pet-options">
            <button
              type="button"
              aria-pressed={!prefs.blunt}
              onClick={() => change({ blunt: false })}
            >
              Gentle
            </button>
            <button
              type="button"
              aria-pressed={prefs.blunt}
              onClick={() => change({ blunt: true })}
            >
              Blunt
            </button>
            <button
              type="button"
              onClick={() => change({ muted: !prefs.muted })}
            >
              {prefs.muted ? "Unmute Gullu" : "Mute Gullu"}
            </button>
            <button
              type="button"
              onClick={() => change({ still: !prefs.still })}
            >
              {prefs.still ? "Enable motion" : "Pause motion"}
            </button>
          </div>
          {failed && (
            <span>Settings apply here only. Storage unavailable.</span>
          )}
        </details>
      </div>
    </div>
  );
}
export function Elephant({ label = "Ready" }: { label?: string }) {
  const id = useId();
  const joy = label === "Celebrate",
    happy = label === "Happy" || joy,
    worry = label === "Worried",
    stop = label === "Stop";
  const ink = "#16443f";
  return (
    <svg
      className="elephant"
      viewBox="0 0 160 152"
      role="img"
      aria-label={"Gullu · " + label}
    >
      <defs>
        <linearGradient id={id} x2=".3" y2="1">
          <stop stopColor="#a1ebd3" />
          <stop offset="1" stopColor="#50b6a4" />
        </linearGradient>
      </defs>
      <ellipse cx="80" cy="141" rx="48" ry="7" fill="#154a40" opacity=".13" />
      <g
        className="pet-body"
        stroke={ink}
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path d="M108 123q23 6 25-14l5 8" fill="none" />
        <path
          d="M48 124Q42 79 80 79T112 124Q112 141 80 139T48 124"
          fill="#50ac99"
        />
        <ellipse
          cx="80"
          cy="120"
          rx="19"
          ry="17"
          fill="#c0efd2"
          stroke="none"
        />
        {[0, 1].map((i) => (
          <g key={i} transform={i ? "translate(160 0) scale(-1 1)" : ""}>
            <ellipse cx="53" cy="129" rx="16" ry="14" fill="#79cfb9" />
            <path d="M43 138q2-10 7-3q4-9 8 1" fill="#e2f1d8" strokeWidth="2" />
          </g>
        ))}
        <path d="M95 91l22 25-11-1-5 8-15-27" fill="#ec8835" />
        <path d="M46 91Q79 101 114 90L109 103Q79 122 50 103Z" fill="#ffb53a" />
        <g transform="translate(-7 10)">
          <circle cx="80" cy="107" r="10" fill="#ffda68" strokeWidth="2.4" />
          <path
            d="M76 102h8m-8 3h8m-6-3q9 5-1 6l5 5"
            fill="none"
            strokeWidth="1.8"
          />
        </g>
        <g className="pet-head">
          {[0, 1].map((i) => (
            <g key={i} transform={i ? "translate(160 0) scale(-1 1)" : ""}>
              <g className="pet-ear">
                <path
                  d="M55 44C28 7 1 33 10 64Q9 104 48 88L60 68Z"
                  fill="#65c3b2"
                />
                <path
                  d="M47 51C25 19 13 47 19 62Q20 90 42 79Z"
                  fill="#ffb196"
                  stroke="none"
                />
              </g>
            </g>
          ))}
          <path
            fill={"url(#" + id + ")"}
            d="M37 63C37 38 50 26 67 24Q61 16 68 15L79 20Q89 7 93 14L90 23C111 26 124 40 123 65Q126 101 80 100T37 63Z"
          />
          <path
            d="M54 43Q60 35 68 34"
            fill="none"
            stroke="#dcf9e3"
            strokeWidth="5"
          />
          {[0, 1].map((i) => (
            <g key={i} transform={i ? "translate(160 0) scale(-1 1)" : ""}>
              <ellipse
                cx="51"
                cy="77"
                rx="8"
                ry="4"
                fill="#f59280"
                stroke="none"
              />
              <path
                d={
                  worry
                    ? "M49 54Q58 54 63 48"
                    : stop
                      ? "M50 49L64 54"
                      : "M52 51Q57 47 62 50"
                }
                fill="none"
              />
              {happy ? (
                <path d="M51 67q6-12 13 0" fill="none" strokeWidth="4" />
              ) : (
                <g className="pet-eye">
                  <ellipse cx="58" cy="64" rx="5" ry="7" fill={ink} />
                  <circle cx="59" cy="61" r="2" fill="white" stroke="none" />
                </g>
              )}
            </g>
          ))}
          <path
            d={
              worry
                ? "M61 87Q65 81 71 84"
                : stop
                  ? "M61 84h10"
                  : "M58 82Q65 92 72 83"
            }
            fill="none"
          />
          <path
            d="M71 71Q68 113 94 109Q111 107 106 93Q104 87 98 91Q89 98 89 71"
            fill="#80d6bd"
          />
          <path d="M72 78l6 1m-6 6 6 1" strokeWidth="2" opacity=".55" />
        </g>
        {stop && (
          <g>
            <path
              fill="#ed6a43"
              d="M119 79h17l12 12v17l-12 12h-17l-12-12V91Z"
            />
            <path d="M128 89v12m0 8v1" stroke="white" strokeWidth="5" />
          </g>
        )}
        {worry && <path d="M132 18q-17 21 0 21t0-21" fill="#8ad7fa" />}
        {happy && (
          <g className="pet-stars" fill="#ffce42" strokeWidth="2">
            {(joy
              ? [
                  [19, 21],
                  [136, 17],
                  [143, 97],
                  [17, 108],
                ]
              : [[136, 17]]
            ).map(([x, y]) => (
              <path
                key={x}
                transform={"translate(" + x + " " + y + ")"}
                d="M0-11Q1-1 9 0Q1 2 0 11Q-2 1-9 0Q-1-2 0-11Z"
              />
            ))}
          </g>
        )}
      </g>
    </svg>
  );
}
