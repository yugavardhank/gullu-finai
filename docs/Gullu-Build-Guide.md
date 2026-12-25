# Gullu • Module build and integration guide
Companion to Gullu-SRS.md · Proposed implementation plan · Five-day sprint

## Current repository implementation

This section describes what is present in the repository. The architecture, modules, and acceptance criteria below remain the proposed baseline; they are not evidence that every proposed requirement has shipped.

| Area | Current implementation |
|---|---|
| Web app | React, Vite, strict TypeScript, CSS, and SVG in `src/`. |
| Budget and ledger | Pure TypeScript modules in `src/domain/`, Zod validation, integer paise, IST date calculations, and a versioned browser-local ledger. |
| Persistence | Separate Demo and Personal `localStorage` entries. Confirmed writes use the Web Locks API; there is no account, database, cloud sync, or backup. |
| Voice | Browser recording is converted to mono 16 kHz WAV and sent to server routes only after the user starts voice input. Manual purchase checks do not call Sarvam. |
| Sarvam integration | `server/sarvam.ts` calls Saaras v4 for transcription, Sarvam 105B for purchase-draft extraction, and Bulbul v3 for prepared speech. `api/[route].ts` is the Vercel adapter; Vercel API routes remain disabled until shared edge rate limits are configured. |
| Tests | Vitest unit/component tests and Playwright browser tests. Browser tests mock `/api/*`; they do not verify live Sarvam credentials or provider behavior. |

The delivered app includes purchase checks, a local ledger, reports, and optional voice features. Personal onboarding currently supports one optional goal. Recurring bill scheduling, receipt-image extraction, multi-goal editing, cloud deployment, native-speaker review, and the SRS recording accuracy/latency study are not implemented or verified.

## Proposed architecture and implementation plan

The following sections record the proposal and acceptance baseline. Use the repository implementation section above when describing the current app; update the proposal only when intentionally changing its requirements.

## 1. Architecture and stack

| Layer | Technology | Responsibility |
|---|---|---|
| Mobile web | React, Vite, TypeScript strict, CSS and SVG | Chat steps, editable cards, pet states, accessible buttons |
| Domain | Pure TypeScript, date-fns with an IST date adapter | Ledger replay, planning, forecasts and verdicts. Inject clock for tests. |
| State | React useReducer, Zod, versioned localStorage | Validate one state snapshot per save. One active editing tab. No backend database. |
| Voice | MediaRecorder, browser audio playback, FormData | Record only on tap. Detect supported MIME type at runtime. |
| Integration | Vercel Node functions, fetch, Zod | Server secrets, provider adapters, timeouts, response validation |
| AI | Saaras, Sarvam 105B, Bulbul | Transcription, structured extraction and speech. Prism and Document AI are optional. |
| Quality | Vitest, React Testing Library, Playwright, GitHub Actions | Domain fixtures, interaction tests, mobile browser regression and build checks |

Keep src/domain independent of React and the network. Use src/storage, src/features, src/i18n, src/adapters, api and tests/fixtures. Never place SARVAM_API_KEY in a VITE_ variable. Use synthetic fixtures in CI. A deployed app needs server-side secrets and abuse controls before public sharing.

## 2. Build order and ownership

The coding agent can implement all work in the second column using mocks. The third column identifies where evidence, permission or an external system is needed. A human gate applies only to its associated action.

| Module / requirements | Coding agent deliverable | Human or external dependency | Exit test |
|---|---|---|---|
| M01 Foundation • F01, F09 | Scaffold phone layout, routing, storage schema, migration, demo namespace, delete dialog | Owner chooses public hosting and repo visibility | Reset demo, reopen personal plan unchanged |
| M02 Ledger • F05–06 | Implement replay, bill occurrences, revisions, deduplication and undo | User confirms real entries and corrections | Pay and undo a bill. Cash and liability both restore |
| M03 Planner • F02–04 | Implement reserve allocation, IST dates, verdicts and delay explanations | Product owner reviews living-cost assumption and sample outputs | Pass table in §6 without an API key |
| M04 Onboarding • F02–03 | Build missing-field state machine, validation, edit summary and seed examples | User provides dates, balances and goals | Reload confirmed plan and reproduce same quote |
| M05 Aagu! • F04–06 | Build manual quote, outcome buttons, stale-state guard, review and receipt | User pays externally and declares outcome | Ask, skip, log and undo without network |
| M06 Language • F04, F08 | Implement adapters, consent screen, recorder, slot validation, templates and fallback | Owner provisions key and quota. Browser grants microphone. Native speakers review wording. | Live test each service, deny mic and simulate timeout |
| M07 Reports • F07 | Aggregate ledger, generate weekly prompt and month view, one action preview | User reconciles drift. No bank connection. | Seven-day and month-boundary fixtures agree with ledger |
| M08 Pet and demo • F01, F08 | Bind SVG states, gentle/blunt copy, mute, replay and demo clock | Human judges tone and accessibility | Muted mode communicates every verdict |
| M09 Extensions • F10–12 | Add reorder preview, opt-in receipt draft and in-app reminders | User selects image. Provider access and upload consent required. | Duplicate screenshot never auto-posts |
| M10 Release • N01–06 | Generate test harness, README, build, demo script and deployment configuration | Owner authorizes public release, recruits testers and submits through event accounts | Live phone smoke test, actual results and final submission receipt |

Dependencies — M01 → M02 → M03 → M04 → M05. M06 can start against mocks after M01. M07 uses M02 and M03. M08 joins M05–07. Start M10 testing on day one. M09 is outside the critical path.

## 3. User and system workflows

### Create a plan
Choose Demo or Personal → select language → choose manual or consented voice → gather inputs → validate one field at a time → preview cash, bills, minimum and goal funding → edit or confirm → persist → dashboard. For unknown future income collect a last covered date. For zero balance show a funding gap without requiring invented income.

### Check a purchase
1. User taps Aagu! and says “Headphones rendu vela, konacha?” or enters ₹2,000.
2. Browser sends a short clip to /api/transcribe. The returned text goes to /api/understand with minimal context. Manual numeric entry skips both calls.
3. Show “Headphones · ₹2,000 · Check only”. Missing or ambiguous fields trigger a question. Ask versus Log is explicit whenever confidence is unavailable or low.
4. User confirms the draft. Domain code calculates from current state and clock. Show the result immediately. Speak a localized template only when enabled and consented.
5. Skipped → discard. I paid → preview amount and updated balance → confirm → append once. Put it in my goal → choose goal and amount → preview internal allocation → confirm → append once. Never initiate an external transaction.
6. On date rollover or state revision change, invalidate the quote and recalculate before confirmation. Ignore late audio for an obsolete quote.

### Correct a mistake
History → select entry → edit or undo → replay proposed history → show effect on cash, bill and goal → confirm → save one new revision. If later entries depend on a reversed entry, explain the conflict and request correction of dependent entries first.

### Review and replan
Open app → check expired horizon → resolve overdue inputs → display previous week and current month → select suggested change → compare old/new forecast → confirm or discard. Opening a report cannot change money.

## 4. Data and service contracts

Persist a single versioned envelope with schemaVersion, revision, profile, openingCash, goals, billOccurrences, events, dayBaseline, reviewWeek and preferences. Keep pending network requests and audio in memory only. Separate personal and demo keys. Refuse unknown schema versions without overwriting data.

| Entity | Required fields |
|---|---|
| Profile | language, tone, incomeType, regularIncomePaise?, cadence?, nextReceiptDate or coveredThrough, minimumPaise, startedOn |
| Goal | id, name, pricePaise, openingSavedPaise, targetDate, priority, priceCheckedOn |
| Bill occurrence | id, seriesId?, label, amountPaise, dueDate. Derive paid state from ledger. |
| Event | id, actionId, kind, amountPaise, occurredAt, recordedAt, source, label, goalId?, billId?, replacesId?, reference?, direction? |
| Quote | quoteId, stateRevision, localDate, item, amountPaise, verdict, reasonCode, roomPaise, capacityPaise, impacts[] |

Use stable action IDs for retries. Event kinds are income, discretionary, essential, billPaid, goalAdded, goalReleased, adjustment and reversal. Amounts are positive magnitudes with direction for adjustments. Require goal or bill IDs for linked entries. Check matching external reference or same amount within two minutes and show the original before proceeding. Never treat a matching amount alone as proof.

| POST route | Input → normalized response | Failure path |
|---|---|---|
| /api/transcribe | multipart audio under 30 seconds, language hint → transcript, detectedLanguage | Retry transient error once, then type |
| /api/understand | text, expectedField, todayIST, optional goal aliases → intent, confidence or null, typed slots, missingFields | Show field editor. Never infer an unknown number. |
| /api/speak | approved localized sentence, locale → audio and media type | Keep visible result and replay control |
| /api/receipt (P1) | multipart selected image → amount, payee, time, reference, uncertainFields | Manual draft, no automatic save |

Supported intents include check_purchase, log_spend, log_income, add_goal, update_goal, ask_status, answer_field and other. Use intent-specific schemas for amountRupees as a decimal string, item, date, source, goal alias, cadence and category. Convert to paise once in code. Treat provider text as untrusted data. Reject unexpected fields. Never allow an AI response to invoke a write operation.

Use structured errors with code, message and retryable. Reject invalid input with 400, oversize with 413, unsupported media with 415 and throttling with 429. Set application caps of 2 MB audio, 3 MB image and 2,000 input characters. Validate actual media. Use platform rate limiting or a shared counter. Never rely on a serverless process-local counter. Apply a bounded timeout, cancel obsolete requests and avoid retrying malformed requests.

**Provider verification** — Start with Saaras v4, Sarvam 105B and Bulbul v3 as candidates. Keep model IDs configurable. Confirm available models, request formats, languages, voice, billing and latency with live smoke tests. Use the [Sarvam documentation index](https://docs.sarvam.ai/llms.txt), [transcription reference](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) and [chat reference](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2). Do not assume the draft Prism endpoint or confidence values work. Add Prism only if it improves held-out routing. Keep the manual route independent.

## 5. Approval and inter-application boundaries

| Action | Automatic work allowed | Required handoff |
|---|---|---|
| Write code and run local tests | Coding agent can scaffold, implement, refactor and test | Owner supplies credentials through secure environment settings for live calls |
| Record or process speech | Show recording indicator and draft | User opts into provider processing and grants browser mic permission. No background capture. |
| Estimate and explain | Domain engine calculates. Model parses or reads. | User verifies interpreted amount. No additional approval for read-only arithmetic. |
| Change ledger, goals or profile | Prepare a reversible preview | Explicit confirmation for each mutation. No inferred approval from speech. |
| Pay or transfer funds | None | User independently opens their payment app. Gullu receives no success callback. |
| Upload screenshot | Preview locally and allow cancellation | File picker and upload confirmation. Confirm extracted entry separately. |
| Publish or submit | Prepare build, README, post drafts and demo materials | Owner authorizes publication and uses GitHub, hosting, social and hackathon accounts |
| Delete data | Show exact local scope | User confirms. Local deletion cannot guarantee erasure at external processors. |

Local storage is readable by scripts on the same origin. Avoid third-party analytics, render extracted text as text, restrict script sources, redact logs and disable caching of API responses. Explain that voice, transcript, spoken verdict text and optional images pass through the app server to Sarvam. Do not promise external retention terms without verification.

## 6. Acceptance fixtures

Use the SRS example with zero spend today and no prior earmarks. Run each quote from a fresh snapshot.

| Input | Expected |
|---|---|
| ₹150 / ₹150.01 | YES / YES_BUT |
| ₹600 | YES_BUT, ₹250 daily total for each of nine later days if today's minimum is spent |
| ₹1,500 / ₹1,500.01 | YES_BUT / STOP |
| ₹2,000 | STOP, ₹500 displaced, about nine days |
| ₹2,200 | STOP, protected funds affected, no delay estimate |
| ₹3,600.01 | NO, bill shortfall |
| ₹200 cash, two days, ₹150 minimum, no goals or bills, ₹50 ask | STOP, existing ₹100 living shortfall |
| ₹100 earmark from original state | Cash stays ₹6,000, saved rises ₹100, outstanding daily-baseline reserve falls ₹100 |
| Double confirm same ₹600 payment | One spend, ₹5,400 cash. Undo restores ₹6,000. |
| One covered day or no goals | No division by zero and no invented delay |
| Six observed days / seven with zero savings | Too early / No progress yet |
| Voice failure, rejected mic or offline service | Manual amount, quote and local log still work in loaded app |

## 7. Five-day delivery sequence

| Day | Deliverable | Gate before moving on |
|---|---|---|
| 1 | M01–03, API smoke tests and synthetic demo data | Passing accounting fixtures and a preview build |
| 2 | M04–05 and M06 recorder | Full typed loop on a phone |
| 3 | M06–07 live voice and reports | Voice quote plus manual fallback and weekly report |
| 4 | M08, tester sessions and regression | Freeze features. Skip M09 unless core passes. |
| 5 | M10, public release after approval and submission | Verify live URL, README, evidence and submission receipt |

**90-second demo** — Open labelled demo, show the phone goal, ask about ₹2,000 in Telugu-English, show the nine-day estimate, change to ₹600, record it once, undo, then open the weekly report. End with measured accuracy and latency. Use only actual results.

**Hackathon operations** — Commit meaningful work daily, use three real Sarvam integrations, register qualifying posts, send feedback and check Discord for the separate final submission. A progress update does not submit the project.
