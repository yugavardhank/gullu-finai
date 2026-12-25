# Gullu — mindful purchase checks

Gullu is a mobile-first personal finance companion built for the **Save More Money** track of the Sarvam Year-End Hackathon. Before buying something, ask Gullu for a transparent check against your available cash, upcoming bills, everyday essentials and savings goal. It helps people make an informed choice; it never initiates a payment or connects to a bank account.

The app uses a local, deterministic ledger and budget calculation. Your plan stays in your browser. The demo uses fictional example data, while Personal mode keeps its separate ledger in browser storage.

## Sarvam products

With voice features enabled, Gullu uses:

- **Saaras v4** to transcribe spoken questions in English, Hindi or Telugu.
- **Sarvam 105B** to extract an editable purchase draft from a question.
- **Bulbul v3** to speak a prepared budget result.

Sarvam is optional. Manual entry and the core budget check work without an API key; the language services do not approve purchases or write to the ledger.

## Run locally

Use Node 22.15+ and npm:

    npm ci
    npm run dev

Open the local URL printed by Vite. Try Demo for the fixed example, or create a Personal plan. To run the automated checks and production build:

    npm test
    npm run build

In PowerShell use `npm.cmd` if script execution is restricted. Manual mode and offline tests need no API key.

To enable Sarvam voice features locally, create `.env.local` in the project root and set `SARVAM_API_KEY` there. Never use a `VITE_`-prefixed variable for the key, add it to a URL, or commit it. Restart the dev server after configuration. The Vite server-side bridge keeps the key out of browser code.

**Deployment status:** no hosted demo is configured in this repository. The Vercel adapter is present but has not been deployed or verified. A public deployment needs `SARVAM_API_KEY` configured as a hosting secret and shared edge rate limits enabled for `/api/*` before setting `GULLU_EDGE_LIMITS_ENABLED=true`.

## Local ledger

Demo opens the fixed December 25 example. Personal opens a separate ledger with a starting balance, daily minimum, next receipt date, optional current-cycle bill and optional goal. Switch to Ledger, enter an amount and review the before/after balances. Wait for the review panel to close after confirming. A price check never records a spend.

Records live in browser localStorage under gullu:demo and gullu:personal. Use the same browser and origin, including port. Select Personal again after reload. These records are not encrypted or backed up. Clearing site data or leaving private browsing can erase them. Use a secure context (localhost or HTTPS) with Web Locks support. Reset demo removes the sandbox. Delete everything removes both ledgers from this origin.

## Accounting

src/domain/engine.ts takes integer paise and IST dates. The receipt date is exclusive. src/domain/ledger.ts validates a versioned opening plan and append-only events. Edits replace the original economic effect at the original time. Undo voids an active entry. Balance reconciliation sets the observed cash, independent of earnings. Renewal extends the horizon without crediting income. Goal contributions are earmarks within cash. A bill is settled in full once. Invalid dependent entries block corrections.

Personal setup offers guided questions in English, Hindi and Telugu. It supports one optional goal, opening savings, multiple bills and either a next receipt date or inclusive last covered day. The income amount is informational. Drafts stay in memory and closing or switching modes discards them. Only Confirm stores the plan. Existing ledgers open directly. Sarvam is optional in Aagu!. Recurring bill scheduling, conversational onboarding, full plan editing, reports and AI calls remain future work. The SRS and build guide are in docs.

## Mobile-width browser checks (PowerShell)

    $env:PLAYWRIGHT_BROWSERS_PATH="$PWD\.browsers"
    npx.cmd playwright install chromium --only-shell
    npm.cmd run e2e

Playwright uses a fresh Chromium context per test and a dedicated test origin on port 5197.


## Aagu! purchase check

Open Check in Demo or Personal. Enter the item and a price in rupees, or try "Can I buy headphones for ₹2,000?" and choose Read question. The local parser handles simple single-price questions with digits. Correct the fields before pressing Aagu! Check only. Manual checks do not use the network or initiate payments.

- I paid previews an actual discretionary spend. Correct the ledger balance first if the amount exceeds recorded cash.
- Skipped cancels the proposal. No expense or savings entry is created.
- Put it in my goal lets you edit the allocation within available cash and the remaining goal price. This changes earmarks only.
- Review the before/after amounts and confirm once. Use Undo on the receipt or in Ledger. A different tab changing the plan or a new IST day invalidates the quote.

## Voice-first purchase checks

Use Node 22.15+. In the project root, create .env.local if absent and set SARVAM_API_KEY there using a local editor. Never prefix the key with VITE_, put it in a URL, share the file or commit it. Git ignores .env files. Restart the local server after configuration. For the same local ledger origin run npm run build followed by npm run preview -- --host 127.0.0.1 --port 4187 --strictPort.

In Check, choose Telugu, Hindi or English and tap Speak to Gullu. Allow microphone access when prompted. Say the item and price, then pause or tap Stop and send. Recording ends after at most 25 seconds. A clear request gets a read-only budget check and a spoken reply automatically when sound is enabled. Replay is available if playback is blocked. Confirm the details before recording any payment or saving. Choose Type instead for local entry or opt into Sarvam for an editable draft.

The server holds credentials. Saaras v4 receives mono WAV audio, Sarvam 105B extracts a draft from the question, and Bulbul v3 receives a formatted sentence. Browser audio is converted to 16 kHz PCM. No raw audio, prompts or provider responses are written to the ledger. Sarvam processes the submitted content under its own terms. Only explicitly confirmed entries are saved locally.

npm run smoke uses synthetic data and live API credits. npm test and npm run e2e use mocks. The live smoke checks are not a substitute for the SRS 40-recording accuracy and latency study or real device testing.

For a public deployment configure SARVAM_API_KEY in hosting secrets and enforce shared edge rate limits on /api/* before setting GULLU_EDGE_LIMITS_ENABLED=true on Vercel. The serverless handler stays disabled there until that flag is set. The local bridge has a per-process limit of 30 requests per minute per address. Do not expose the local preview server publicly. The Vercel adapter has not been deployed or verified. Optional server environment overrides are SARVAM_STT_MODEL, SARVAM_CHAT_MODEL, SARVAM_TTS_MODEL and SARVAM_VOICE.


## Reports

Open Reports for the previous Monday–Sunday and this calendar month through today, all in IST. Spending includes purchases, essentials and bills. Reconciliations use the signed cash difference. Contributions and releases affect net savings only. Corrections retain the original date. Days before onboarding are excluded from tracked-day counts. Demo starts on a fixed date without prior history.

A weekly review opens once per week when entering an existing profile with prior-week coverage. Renew expired coverage first. Only the reminder date is stored separately so reading the report cannot change the financial ledger. A goal date preview recalculates the reserve and allowance. Only Confirm date saves the change.

Savings forecasts use up to 28 completed days and exclude opening savings. The monthly estimate requires a regular monthly income and recorded coverage of the entire month. It uses scheduled bills and the opening goal requirement. No estimate can capture unlisted obligations. Reports run locally without an API key.

## Gullu the elephant

The original inline SVG reacts to the local verdict and report status. Gullu nods for YES, tilts for YES_BUT, signals a pause for STOP and NO, and celebrates confirmed savings. Reviewing, skipping and undoing an allocation do not add savings. Open Gullu settings below the caption to change tone, mute spoken verdicts or pause movement. The default is Gentle. Blunt changes the short English captions only. The browser's reduced-motion preference always takes priority. Gestures end automatically.

Demo and Personal share one local preference entry (gullu:pet), separate from financial records. Delete everything resets those preferences. No audio is played automatically.

## Navigation and accessibility

Use the bottom navigation on phones or the header on larger screens to switch between Check, Ledger and Reports. The sliders icon opens Data settings for demo reset and local deletion. These actions still require confirmation. Gullu settings control tone, mute and motion separately. Plus Jakarta Sans and SVG icons are bundled locally. Layout tests cover 360, 390, 768 and 1280 pixel widths, keyboard focus after review and cancellation, and the mobile check button placement.
