# Gullu — mindful purchase checks

**Gullu** is a mobile-first personal finance companion for the **Save More Money** track of the Sarvam Year-End Hackathon. Before buying something, ask Gullu to check the price against available cash, unpaid bills, everyday essentials, and a savings goal. The calculation is deterministic and explainable; Gullu never initiates a payment or connects to a bank account.

The app has a fictional Demo ledger and a separate Personal ledger. Confirmed records stay in the browser. Optional Sarvam voice features turn a spoken question into an editable purchase check and can read the result aloud.

## What works

- Create a personal plan with a balance, daily minimum, income horizon, unpaid bills, and an optional savings goal.
- Check a purchase in English, Hindi, or Telugu. Manual entry works without network access or an API key.
- Preview and explicitly confirm a purchase or goal contribution; skip or undo without silently changing the ledger.
- Track income, purchases, essentials, bill payments, goal contributions and releases, and balance reconciliation.
- View weekly and monthly reports, goal forecasts, and a preview of a revised goal date.
- Use optional speech-to-text, question parsing, and text-to-speech through Sarvam.
- Keep Demo and Personal records separate, review the local-storage disclosure, and reset or delete local data.

## Sarvam products used

When voice features are enabled, Gullu calls:

| Product | Use in Gullu |
| --- | --- |
| **Saaras** (`saaras:v4`) | Transcribes a short English, Hindi, or Telugu voice question. |
| **Sarvam 105B** (`sarvam-105b`) | Extracts an editable purchase draft from the question. |
| **Bulbul** (`bulbul:v3`) | Speaks a prepared budget result in the selected language. |

These are read-only language tasks. They do not calculate the budget, approve a purchase, or write to the ledger. The core manual flow remains usable if Sarvam is unavailable.

## Run locally

Requirements: Node.js 22.15+ and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The app opens in Demo mode; select **Personal** to create a local plan.

To enable Sarvam features, create `.env.local` in the project root and set `SARVAM_API_KEY` there using a local editor. Restart the dev server after changing it. The key is read only by the server; do not use a `VITE_`-prefixed variable, put the key in a URL, or commit the file. `.env*` files are ignored by Git.

## Checks

```sh
npm test
npm run build
```

The test suite includes unit/component checks and Playwright browser flows. On Windows, use `npm.cmd` if PowerShell blocks npm scripts. To install and use Chromium in the repository-local browser directory:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$PWD\.browsers"
npx.cmd playwright install chromium --only-shell
npm.cmd run e2e
```

The optional `npm run smoke` command makes real Sarvam API calls with synthetic inputs and can consume API credits. It was not used for the offline test suite.

## How a purchase check works

1. Enter an item and price, or opt into voice processing and ask in English, Hindi, or Telugu.
2. Review and correct the item and amount. A price check never records a payment.
3. Gullu calculates a verdict from the current local ledger and IST date, showing the reason, remaining allowance, and supported goal impact.
4. Choose to record a payment or earmark money for a goal only after reviewing the proposed change. Confirm once; use Undo if needed.

The ledger stores integer paise and validated, versioned events in `localStorage`. It is self-reported, browser-local data: it is not encrypted, backed up, synced between devices, or recoverable after clearing site data. Use the same browser and origin (including port). The application requires a secure context with Web Locks support for writes.

## Privacy and deployment

Manual use does not call Sarvam. If you choose voice features, Gullu sends the recorded audio, transcript, or prepared verdict details to Sarvam through the server; no ledger history is sent. Do not include account numbers or other sensitive details in a voice question. Provider processing is subject to Sarvam's terms.

There is **no hosted demo URL** configured in this repository. A Vercel adapter is included but has not been deployed or verified. Before enabling its API routes in a public deployment, configure `SARVAM_API_KEY` as a hosting secret and enforce shared edge rate limits on `/api/*`; only then set `GULLU_EDGE_LIMITS_ENABLED=true`. Do not expose the local preview server publicly.

## Hackathon submission status

- The public repository contains the app, source, tests, setup instructions, and the Sarvam integrations above.
- Three user-facing languages are available for setup and voice questions. Native-speaker accuracy has not been measured.
- Automated local checks pass, but live Sarvam calls, real-device microphone behavior, and the 40-recording accuracy/latency study have not been verified.
- A hosted link and demo video have not been published here. Add one to the final submission only after it is actually available.
- The leaderboard also depends on qualifying daily commits, social posts, product feedback, and judge review. Commits made on the same day do not count as separate build-streak days; no score is guaranteed by this repository.

## Demo walkthrough

1. Open Demo and review the example balance, bill, goal, and daily allowance.
2. Check a purchase such as headphones for ₹2,000; review the verdict and goal impact.
3. Edit the amount, record a confirmed purchase, then undo it.
4. Open Reports to see the recorded activity and current goal forecast.
5. Switch to Personal to create a separate plan. For voice, configure the API key and grant microphone permission when asked.

## Scope and project notes

The ledger and reports operate locally. Personal setup currently supports one optional goal; recurring bill scheduling and full plan editing are not implemented. Reports can preview and confirm a goal-date change. Receipt-image extraction, cloud sync, accounts, payment initiation, and automatic transaction discovery are out of scope.

See [Gullu-SRS.md](./docs/Gullu-SRS.md) for the proposed product/accounting baseline and [Gullu-Build-Guide.md](./docs/Gullu-Build-Guide.md) for the architecture, integration, and release notes.
