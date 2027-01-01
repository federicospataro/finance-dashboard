<div align="center">

# 💳 FinanceIQ

**Personal finance dashboard for bank statements.**
Import the Excel/CSV exported by your home banking and get charts, insights, recurring-expense detection and a clean transaction list — **entirely in the browser, no server, no sign-up.**

[![Live app](https://img.shields.io/badge/live-federicospataro.github.io%2Ffinance--dashboard-22c55e?style=flat-square&logo=github&logoColor=white)](https://federicospataro.github.io/finance-dashboard/)
[![Angular](https://img.shields.io/badge/Angular-18-DD0031?style=flat-square&logo=angular&logoColor=white)](https://angular.dev)
[![PWA](https://img.shields.io/badge/PWA-installable%20%2B%20offline-6366f1?style=flat-square)](https://web.dev/explore/progressive-web-apps)
[![No backend](https://img.shields.io/badge/backend-none-0ea5e9?style=flat-square)](#-privacy)

### 🔗 **[Open the live app → federicospataro.github.io/finance-dashboard](https://federicospataro.github.io/finance-dashboard/)**

</div>

![Overview](docs/screenshot-overview.png)

<table>
<tr>
<td width="50%"><img src="docs/screenshot-charts.png" alt="Charts"></td>
<td width="50%"><img src="docs/screenshot-recurring.png" alt="Recurring monthly expenses"></td>
</tr>
</table>

<p align="center">
  <img src="docs/screenshot-mobile.png" width="270" alt="Mobile layout">
  <br><em>Installable as a PWA on iPhone / Android — the layout adapts to mobile with a slide-in menu.</em>
</p>

> ℹ️ All screenshots use a **synthetic demo dataset** — no real bank data is shown.

---

## ✨ Features

| Area | What it does |
|---|---|
| 📥 **Import** | Reads **Excel** (`.xlsx` / `.xlsm` / `.xls`) directly — no manual conversion — and legacy **CSV**. Merges additional files into the existing dataset without duplicating rows. |
| 🏦 **Balance anchoring** | Type your **real account balance**: the whole balance curve is rebuilt so it ends exactly on that value (the starting balance is derived). |
| 📆 **Global period filter** | `All · This month · Last month · Last 3/6 months · This year` + custom `From/To`, applied to every section at once. Charts switch between monthly and daily buckets automatically. |
| 🚫 **Exclude transactions** | Untick a row to temporarily exclude it from every chart and total (salary, a refund, a transfer…). Re-tick it and everything goes back. A *Simulated* badge shows the effect on the balance. |
| 📊 **Dashboard** | Balance, total income/expenses, period change, plus 5 insights: monthly spending change, top category, average daily spending, highest spending day, savings rate. |
| 📈 **Charts** | Income vs expenses, cumulative balance (rebuilt on the real balance), expenses by category, monthly net savings. |
| 🔁 **Recurring monthly expenses** | Detects subscriptions, rent, bills… repeated every month (≥ 3 occurrences, regular rhythm), reports average amount, range, next expected date and the total **fixed cost per month / per year**. |
| 🏷️ **Categories** | Bank categories preserved, automatic rules fill the generic *"Altre uscite"* bucket, manual override per row by clicking the badge. |
| 🧹 **Duplicate cleanup** | Content-based deduplication (same day + amount + description + details) across files and app versions; a one-click **Duplicates** check as a safety net. |
| ⬇️ **Export** | **CSV** export that can be **re-imported** into the app (categories, original categories and the *excluded* flag are preserved) plus a **JSON** export. |
| 🌍 **UX** | Italian / English, light / dark theme, localStorage persistence, fully responsive (slide-in drawer on mobile, the transactions table becomes a card list with a sort selector), safe-area aware for iPhone notches. |
| 📱 **PWA** | Service worker + manifest + icons: installable on the home screen, works **offline**, with an in-app *“new version available”* banner. |
| 🔒 **Privacy** | No backend, no analytics: **nothing is uploaded**. All data stays in your browser's `localStorage` (see [Privacy](#-privacy)). |

---

## 📱 Use it as an app (PWA)

### iPhone / iPad (Safari)
1. Open **https://federicospataro.github.io/finance-dashboard/**
2. **Share → Add to Home Screen** — the app opens full-screen with its own icon and works offline.
3. Pinch-zoom and input auto-zoom are disabled so the layout never shifts.

> The home-screen app has its own storage: to bring your data over from the desktop use **Export CSV** → save the file (iCloud/Drive) → **Add file** on the phone. Categories, exclusions and the balance are restored.

### Android / desktop
Open the URL in Chrome/Edge and use **Install app** (address bar icon) or the browser menu.

When a new version is deployed, the app downloads it in the background and shows **“🔄 New version available — tap to update”**.

---

## 🔒 Privacy

- **No backend, no database, no third-party calls**: the statement never leaves the device.
- Everything is stored locally in `localStorage`:
  `financeiq_transactions`, `financeiq_manual_balance`, `financeiq_balance_date`, `financeiq_lang`, `financeiq_theme`.
- The only external request is the **Inter** web font from Google Fonts, which is also cached by the service worker for offline use. (Remove the two `<link>` tags in `src/index.html` if you want zero external requests.)
- Clearing the browser site data (or **Clear all** in the app) erases everything.

---

## 🧠 How it works

**Import → normalize → dedupe → analytics.** The pipeline lives in three small, framework-free modules.

| Module | Responsibility |
|---|---|
| `statement-parser.service.ts` | Reads the file: **CSV** via PapaParse, **Excel** via SheetJS (loaded lazily, so CSV users never download it). Scans the sheets, finds the transaction table, strips UTF-8 BOM. |
| `statement-mapper.ts` | Resolves columns **by name** (see [supported columns](#-supported-input)), parses Italian dates/amounts (`31/7/2026`, `-1.234,56`) and Excel serial dates, applies smart categorization, computes the **content hash** (canonical id) and collapses identical rows. Also serializes the round-trippable CSV export. |
| `app-state.service.ts` | Single source of truth with Angular signals. Layers: *all rows → active (not excluded) → in period → analytics*, then feeds dashboard, charts, insights, recurring analysis and the table. |

### Deduplication
Every transaction gets a deterministic id from `day + amount + description + details` (normalized). Importing the same file twice — or two overlapping exports, or files produced by older app versions — never double-counts: existing rows are skipped and keep their category override and exclusion state.

### Balance anchoring
```
starting balance = real balance − net of all transactions up to the anchor day
current balance  = starting balance + net of the active (not excluded) transactions
```
The curve therefore ends exactly on the value you typed; excluding a transaction moves the **end** of the curve (raising it if you remove an expense, lowering it if you remove income) and never the anchor — it's a temporary *what-if*.

### Recurring monthly expenses
For each merchant (expenses only), intervals between consecutive occurrences are measured:
- median interval between **25 and 36 days** (monthly),
- at least **3 occurrences**,
- at least **75 % of intervals within ±30 % of the median**,
- amount never needs to be identical (the average and the min–max range are shown).

Series with fewer occurrences or an irregular rhythm are listed as *to verify* but excluded from the totals; series that stopped are marked *stopped*. Results: fixed cost **per month** and **per year**.

---

## 🛠 Tech stack

- [Angular 18](https://angular.dev) — standalone components, **signals**, `@if/@for` control flow
- [@angular/service-worker](https://angular.dev/ecosystem/service-workers) — PWA (precache + HTTP cache for the web font)
- [Chart.js 4](https://www.chartjs.org/) — charts
- [SheetJS (`xlsx`)](https://sheetjs.com/) — Excel parsing, lazy-loaded chunk
- [PapaParse](https://www.papaparse.com/) — CSV parsing
- SCSS, TypeScript 5.5, no UI framework (custom design system with CSS variables for light/dark)

---

## 🚀 Getting started

```bash
# requirements: Node 18+ (tested on 20 and 24) and npm
npm install
npm start            # dev server → http://localhost:4200
```

Other scripts:

| Script | Description |
|---|---|
| `npm start` | Dev server (`ng serve --open`) — service worker disabled |
| `npm run build` | Production build → `dist/finance-dashboard/browser` (PWA enabled) |
| `npm run build:pages` | Production build with `--base-href /finance-dashboard/`, ready for a GitHub Pages project site |
| `npm run watch` | Development build in watch mode |

On macOS you can also double-click **`avvia.command`** to launch the dev server and open the browser.

---

## 📦 Deployment

The site is published automatically by GitHub Actions:

```
push to main
   └─ .github/workflows/deploy.yml
        ├─ npm ci
        ├─ ng build --configuration production --base-href "/<repo-name>/"
        └─ force-push the build output to the `gh-pages` branch
             └─ GitHub Pages (Settings → Pages → Deploy from a branch: gh-pages / root)
                  → https://federicospataro.github.io/finance-dashboard/
```

- The **base-href is derived from the repository name**, so the workflow works for any project page name.
- The service worker config (`ngsw-config.json`) has its URLs rewritten by the CLI with the same base-href, and `start_url`/`scope` in the manifest are relative (`./`) — the PWA works correctly under the sub-path.
- The workflow uses a dedicated concurrency group (`deploy-gh-pages`) so it doesn't collide with GitHub's internal `pages-build-deployment`.

---

## 🗂 Project structure

```
.
├─ .github/workflows/deploy.yml   # CI: build + publish to gh-pages
├─ docs/                          # README screenshots (synthetic data)
├─ public/
│  ├─ icons/                      # PWA icons (72→512, maskable 192/512, apple-touch 180)
│  ├─ favicon.ico
│  └─ manifest.webmanifest
├─ src/
│  ├─ app/
│  │  ├─ app.component.ts         # shell: sidebar/drawer, topbar, actions, PWA update banner
│  │  ├─ app.config.ts            # providers + service worker registration
│  │  ├─ components/
│  │  │  ├─ upload/               # drag & drop import screen
│  │  │  ├─ dashboard/            # balance + totals cards
│  │  │  ├─ insights/             # 5 highlight cards
│  │  │  ├─ charts/               # Chart.js panels
│  │  │  ├─ period-filter/        # global period bar
│  │  │  ├─ filters/              # table filters + excluded toggle
│  │  │  ├─ recurring/            # monthly recurring expenses panel
│  │  │  └─ transactions-table/   # sortable, paginated, editable table
│  │  ├─ models/transaction.model.ts
│  │  ├─ services/
│  │  │  ├─ app-state.service.ts        # signals store + analytics
│  │  │  ├─ statement-parser.service.ts  # CSV/Excel file reader
│  │  │  ├─ statement-mapper.ts          # row normalisation + CSV export
│  │  │  ├─ recurring-analyzer.ts        # recurrence detection
│  │  │  ├─ categorization.service.ts    # category rules & colors
│  │  │  └─ ui.service.ts                # i18n + theme
│  │  └─ utils/date.utils.ts
│  ├─ index.html                  # meta, manifest, iOS tags
│  ├─ main.ts
│  └─ styles.scss                 # design tokens, base styles
├─ angular.json
├─ ngsw-config.json               # service worker config
├─ package.json
└─ tsconfig*.json
```

---

## 📄 Supported input

Both the bank **Excel** file and the **CSV** export are parsed the same way: columns are looked up **by header name**, in any sheet and any position.

| Column (Italian header) | Required | Notes |
|---|---|---|
| `Data` | ✅ | `d/m/yyyy`, `yyyy-mm-dd` or Excel serial number |
| `Operazione` | ✅ (description) | merchant / operation name |
| `Importo` | ✅ | Italian (`-1.234,56`) or numeric |
| `Dettagli` | — | full narration (used for dedupe, categorization and recurring labels) |
| `Conto o carta` | — | account / card |
| `Categoria` | — | bank category (kept as *original category*) |
| `Valuta` | — | defaults to `EUR` |
| `Categoria originale`*, `Escluso`* | — | *optional extra columns written by **Export CSV**, used only for a lossless re-import* |

Any export in this shape works — it was built and tested against Intesa Sanpaolo statements. Files without a recognisable header row are rejected with a clear message.

---

## ⚠️ Notes & limitations

- **Local-only data**: the dataset lives in the browser profile. Use **Export CSV/JSON** to back it up or move it to another device; there is no cloud sync.
- **Partial statements**: if the imported history doesn't cover all your transactions, the reconstructed starting balance can be negative — that's maths, and the *estimated starting balance* line tells you how far off the history is.
- **Recurrence detection is heuristic**: it looks for a monthly rhythm; one-off payments that happen to be monthly-ish can show up as *to verify* (they are never summed into the fixed costs).
- **iPhone storage**: an installed PWA has its own storage, separate from Safari tabs.
- No license file: personal project, shared as-is.

---

<div align="center">
<sub>Built with Angular 18 · hosted on GitHub Pages · your data stays on your device</sub>
</div>
