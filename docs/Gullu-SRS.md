# Gullu
## Software requirements specification • v1.0 proposed baseline

Save More Money · Sarvam Year-End Hackathon · Mobile web · India · December 2026

**Product promise** — Ask Gullu before paying. See what remains for essentials and how the purchase could change a goal date.

**Release boundary** — A single person on one browser maintains a self-reported budget. A pet explains deterministic estimates. No payment initiation, UPI interception, account access, automatic transaction discovery, money transfers, financial recommendations or background notifications. No sign-in or cloud sync. Browser data loss or device changes can erase the plan.

### 1. Actors and authority

| Actor | Authority | Boundary |
|---|---|---|
| User | Owns the plan, approves entries, corrects balances, chooses whether to buy | Pays independently outside Gullu |
| Browser | Holds local state, validates drafts, calculates and renders results | Cannot infer payment completion |
| Language services | Transcribe, propose intent and fields, read a prepared sentence | No ledger access, arithmetic, approval or transaction rights |
| Developer / release owner | Configures services, tests devices, approves publication | Uses fictional demo data and keeps credentials server-side |

### 2. Functional requirements

P0 is the release gate. P1 follows a working P0. IDs map to the build guide.

| ID | Priority | Required behavior and acceptance |
|---|---|---|
| F01 | P0 | Start with Try demo or Create plan. Keep demo data in a separate namespace, show a persistent badge, allow reset and exit without touching personal data. |
| F02 | P0 | Collect language, income type, optional regular amount and frequency, next receipt date or last covered date, current total balance, unpaid bills and daily living minimum. Include existing earmarks in total balance. Ask the next missing field, show a full editable summary and save only on confirmation. |
| F03 | P0 | Capture one goal with name, price, amount already earmarked and target date. Preview edits. Allow no active goal after completion or removal. Preserve released funds in the total. |
| F04 | P0 | Aagu! accepts typed or spoken purchase questions. Show editable amount and item. Confirm before calculating. Show verdict, remaining allowance, limiting reason and any supported goal impact. Asking or replaying never writes a transaction. |
| F05 | P0 | I paid previews a spend. Skipped dismisses the proposal. Put it in my goal previews an internal earmark. Confirm the final action exactly once. Show the resulting balance and Undo. |
| F06 | P0 | Support income, discretionary spend, essentials, bill settlement, goal contribution, goal release and balance reconciliation. Show chronological history. Corrections replace the economic effect of an entry and preserve an audit link. |
| F07 | P0 | On first open of an IST week show the previous week, current month to date, current plan and one suggested action. Reopening Reports always works. Separate actuals from forecasts. |
| F08 | P0 | Offer voice input and spoken verdicts, mute, replay, language selection and direct numeric entry. Missing audio permissions or AI failure must leave a usable manual path. |
| F09 | P0 | Show local storage and processing disclosures before first network use. Allow local-only entry. Confirm Delete everything and clear local plan, history, drafts, demo and preferences. Explain the scope of deletion. |
| F10 | P1 | Up to three goals with distinct ranks. Show before/after funding for all goals before saving a reorder. Limit edits to one goal at a time. |
| F11 | P1 | User selects a screenshot and confirms upload. Show extracted fields as an editable draft. Require a separate confirmation to log. Warn on duplicates. Discard image after processing. |
| F12 | P1 | Check stale income dates, bills due within three days, changed status and prices older than 14 days on open. Show one prompt at a time, prioritizing expired plans. |

### 3. Accounting contract

Use integer paise, INR formatting and IST calendar dates. Reject negative inputs, invalid dates, more than two decimal places and unsafe integer arithmetic. Use exact integer ratios for comparisons, round required reserves up and display allowances down. Never parse amounts through floating-point multiplication.

**Time convention** — Today is included. Exclude the next income date. For a last covered date use the following day as the exclusive boundary. N is the number of covered days. At N ≤ 0 request a new horizon before quoting an allowance. Expected income never changes cash until recorded. Reserve all overdue and current-cycle unpaid bills once. For recurring bills materialize each occurrence separately.

**Ledger invariant** — B is total cash including earmarks. S is the sum of saved goal balances. U is unpaid bills. Income increases B. Purchases reduce B. Bill payment reduces B and clears the corresponding liability together. Goal contributions increase S without changing B. Releases decrease S without changing B. Reconciliation adjusts B without counting as earnings. Initial cash and savings are opening balances, excluded from flows.

**Funding** — Let L be the daily living minimum and E today's confirmed essential spending. Protect H = max(0, L − E) + L × (N − 1). This conservative rule assumes the proposed Aagu! purchase is discretionary. Provide a separate essential logging path. If B − U − S < H, flag the shortfall and pause discretionary approvals. Never hide a deficit by silently dropping a goal.

For each goal let R = max(0, price − saved), D = target date − today in calendar days. If R = 0 show Complete. If D ≤ 0 and R > 0 show Due or Overdue and request a date review. Otherwise required cycle reserve is min(R, ceil(R × N / D)). Allocate from max(0, B − U − S − H) in rank order. Flag partial or unfunded goals. Keep the day's requested reserve fixed between plan changes. Contributions reduce the outstanding request paise for paise. Rebuild on date rollover or confirmed plan edits. Persist the daily baseline for reload and undo.

### 4. Purchase decision table

For a valid positive amount A, calculate Q as total outstanding requested reserve, F = B − U − S − Q, T as today's ordinary spend including essentials but excluding bills and earmarks. Today's general cap is floor((F + T) / N). Discretionary room today is max(0, cap − T − max(0, L − E)). Protected discretionary capacity C = F − H. Evaluate in order.

| First matching condition | Result | Explanation |
|---|---|---|
| A > B − U | NO | Cash or bill shortfall |
| A > B − U − S − H | STOP | Would use protected living costs or existing earmarks. Show gap, suppress delay. |
| C < 0 | STOP | Plan already short. Show existing gap separately. |
| A > C | STOP | Would reduce planned goal funding by A − C. Preview impact only. |
| A ≤ discretionary room today | YES | Show remaining discretionary room |
| Otherwise | YES_BUT | Show reduced flexibility. For N > 1 show floor((F − A − max(0,L − E)) / (N − 1)) as the future daily total if nothing else is spent today. |

When a purchase displaces planned reserve, assign the gap to lowest priority first, capped at each outstanding request. For a displaced amount X show approximately ceil(X × D / R) days at the planned saving pace. This is a scenario, never a guaranteed date. Suppress estimates for invalid dates, zero rates or unrelated deficits. Do not count the same gap twice.

**Explicit design change** — The source example protects only future days. Gullu also protects today's unspent minimum. With ₹6,000 cash, ₹2,400 bills, ten days, ₹150 minimum and ₹600 goal reserve, today's total cap is ₹300, discretionary room ₹150 and capacity ₹1,500. A ₹2,000 discretionary purchase displaces ₹500 or about nine days at ₹60/day. Show both total and discretionary labels.

**Truthful logging** — A STOP or NO never prevents recording an actual payment. Show the deficit and require reconciliation if recorded cash cannot explain it. Never automatically release an earmark. Allow goal contributions only from unearmarked cash after bills and living costs. Preview displacement of other goals. Skipping alone creates no savings.

### 5. Reporting

Use Monday through Sunday IST and calendar months. Include zero-spend days. Total outflows include bills once. Show income, outflows, net earmarks and reconciliations separately. For a regular monthly plan show monthly income less scheduled bills, monthly living minimum and planned goal contributions as an estimate. Hide if any input is unknown. For irregular or no income use confirmed cash through the coverage date only.

For the next seven days show a paced discretionary allowance of floor(max(0,C) × min(7,N) / N), labelled with actual dates. Never extend past the known horizon. For each goal use net contributions less releases over up to 28 completed observed days, excluding opening savings. Evaluate Complete and Overdue first. Under seven observed days show Too early. With a nonpositive pace show No progress yet. Otherwise forecast ceil(R × observedDays / netContributions). Compare with D for On track (≤0 days late), At risk (1–14) or Behind (>14). Show current funding gaps separately. Offer a revised date or spending adjustment as a preview.

### 6. Quality and release criteria

- N01 — Five first-time testers attempt onboarding, a quote, a spend and report unaided. Target each onboarding under three minutes. Publish actual completion counts and issues.
- N02 — Test 40 held-out recordings, ten each in Telugu, Hindi, English and mixed speech. Target ≥36 correct intent and exact amount pairs. Report per-group results. Tune on separate examples.
- N03 — Measure end of speech to first audible output, excluding user confirmation time. Report confirmation time separately, median, p95 and failures. Target p95 under six seconds on the stated device/network.
- N04 — Support a 360 px viewport, labelled controls, text equivalents for pet states, keyboard navigation, mute and reduced motion. Test actual Android and iPhone recording and playback before claiming support.
- N05 — Reload preserves confirmed state. Repeated confirmation, duplicate network response and stale quotes cannot post twice. Storage failure displays an unsaved warning. No raw financial payloads in analytics or application logs.
- N06 — Release requires all P0 paths and engine fixtures passing. Record missed quality targets and unsupported languages visibly. These are planned tests, not measured results.
