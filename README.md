# biddut-bill-bd — Bangladesh Electricity Bill Calculator (Offline-First PWA)

An **offline-first Progressive Web App (PWA)** built with Next.js (App Router, static export), JavaScript, and Tailwind CSS to estimate Bangladesh postpaid electricity bills for **Residential (`LT-A`)**, **Small Industry (`LT-C`)**, and **Medium Tension Industry (`MT-3`)** meters.

> **Disclaimer:** **Estimated bill, may differ from actual bill.**  
> By default, [`tariff.config.js`](./tariff.config.js) uses **PLACEHOLDER** values (`isPlaceholder: true`) and displays a **"Demo rates, not real"** warning banner. Replace those values with official BERC / distributor rates before relying on bill amounts.

---

## Features

- **Tariff Categories (Config-Driven):**
  - **LT-A (Residential):** Slab-based energy charge, sanctioned load demand charge, fixed service charge.
  - **LT-C (Small Industry):** Flat or Time-of-Use (Peak / Off-Peak) energy charge, MDI & sanctioned load demand charge, Power Factor (PF) penalty/rebate, voltage level.
  - **MT-3 (Medium Tension Industry):** TOU / Flat industrial calculation (`11 kV` / `33 kV`).
- **Pure Calculation Engine:** [`lib/calculateBill.js`](./lib/calculateBill.js) has zero React dependencies and is unit-tested with Vitest ([`lib/calculateBill.test.js`](./lib/calculateBill.test.js) — 11 test cases).
- **Live Visual Breakdown:**
  - Desktop 2-column layout (form + sticky live breakdown) and mobile sticky bottom total bar.
  - Cost composition progress bar (Energy, Demand/Service, VAT, Arrears/Late Fee), slab share bars, and industrial Power Factor health meter.
  - Custom mobile-friendly [`MonthPicker`](./components/MonthPicker.js) for billing month selection.
- **Meter Rollover Protection:** Blocks calculation with a warning if `present < previous` unless **Meter rollover** is enabled with valid `meterDigits`, then calculates `(10^digits - previous + present) × MF`.
- **A4 Print / Save as PDF:** Clean `@media print` stylesheet in [`app/globals.css`](./app/globals.css) hides the form, history, and controls while keeping the bill breakdown, tariff version, estimated disclaimer, and demo banner (when `isPlaceholder: true`).
- **Local Draft & History (No Backend):**
  - Form draft autosaves to `localStorage` so refreshes do not lose inputs.
  - Explicit **Save to History** stores up to 20 bill snapshots with their `tariffVersion` in `localStorage`.
- **Offline-First PWA:**
  - Installable via [`public/manifest.json`](./public/manifest.json) (`standalone`, `192x192`, `512x512`, `maskable` icons).
  - Self-hosted `Inter` and `Noto Sans Bengali` fonts via `next/font/google` for reliable offline rendering.
  - Responsive install popup (hidden when already installed), iOS Safari `"Share → Add to Home Screen"` hint, offline indicator, and `"New version available"` refresh toast in [`components/PwaControls.js`](./components/PwaControls.js).

---

## Project Structure

```text
biddut-bill-bd/
├── app/
│   ├── globals.css           # Tailwind CSS + A4 @media print rules
│   ├── layout.js             # Root layout, self-hosted fonts, PWA metadata
│   ├── not-found.js          # Static export 404 page
│   └── page.js               # Main calculator page (2-col desktop + mobile sticky bar)
├── components/
│   ├── BillBreakdown.js      # Visual hero card, cost bar, slab/TOU/summary tables
│   ├── BillForm.js           # Bilingual inputs, validation, rollover & industrial fields
│   ├── BillHistory.js        # Saved localStorage history (max 20, Clear all)
│   ├── MonthPicker.js        # Custom year/month picker
│   └── PwaControls.js        # Install popup, iOS hint, offline badge, update toast
├── lib/
│   ├── calculateBill.js      # Pure JS calculation & config validation
│   ├── calculateBill.test.js # Vitest unit tests (11 cases)
│   └── history.js            # localStorage draft & history helpers
├── public/
│   ├── icons/                # icon-192.png, icon-512.png, icon-maskable-512.png
│   ├── logo.svg              # App logo & favicon
│   ├── manifest.json         # PWA web app manifest
│   └── sw.js                 # Service worker (versioned precache + offline fallback)
├── scripts/
│   └── gen-icons.mjs         # Generates PNG PWA icons
├── tariff.config.js          # All rates, slabs, PF, VAT, late fee & version metadata
├── next.config.mjs           # Next.js static export (`output: "export"`)
├── vitest.config.mjs         # Vitest Node test config
└── package.json
```

---

## Calculation Formula

1. **Units:** `units = (presentReading - previousReading) × multiplyingFactor`  
   *(With rollover enabled: `units = (10^meterDigits - previousReading + presentReading) × multiplyingFactor`)*
2. **Energy Charge:**
   - `LT-A`: Sum of each slab's `units × rate`
   - `LT-C` / `MT-3`: `units × flatRate` or `(peakKwh × peakRate) + (offPeakKwh × offPeakRate)`
3. **Demand Charge:** Configured `demandRule.basis` (`sanctioned_only` or `max_of_sanctioned_and_mdi`) × `demandChargePerKw`
4. **Service Charge:** Fixed monthly amount from config
5. **Power Factor (Industrial):** `PF = kWh / sqrt(kWh² + kVARh²)` (capped at `1.0`, `0/0` handled safely as `1.0`), then penalty/rebate applied per `powerFactorRule`
6. **Subtotal:** `energyCharge + demandCharge + serviceCharge + pfAdjustment`
7. **VAT & Late Fee:** Computed from explicit `vatRule.base` and `lateFeeRule.base` in `tariff.config.js`
8. **Total:** `subtotal + vat + arrears + lateFee` (each line rounded to 2 decimal places before summing)

---

## Getting Started (Local Development)

### Prerequisites
- Node.js 20+ (tested on Node 24)
- `pnpm` (recommended)

### Install & Run
```powershell
pnpm install
pnpm dev
```
Open `http://localhost:3000`.

### Run Unit Tests
```powershell
pnpm test
```
*(On Windows PowerShell if `.ps1` execution policy is restricted: `.\node_modules\.bin\vitest.cmd run`)*

### Build Static Export (`out/`)
*(Stop `pnpm dev` before building so `.next/` is not locked or overwritten.)*
```powershell
pnpm build
```

---

## Updating Tariff Rates

All rates live in [`tariff.config.js`](./tariff.config.js):

1. Replace all `PLACEHOLDER` values (slabs, flat/TOU rates, demand charges, service charges, PF thresholds, VAT rate, late fee rate) with official BERC / distributor tariff numbers (DESCO, DPDC, BPDB, NESCO, WZPDCL, BREB).
2. Update `version` and `effectiveDate`.
3. Set `isPlaceholder: false` to remove the **"Demo rates, not real"** warning banner.
4. Bump `CACHE_NAME` in [`public/sw.js`](./public/sw.js) (e.g., `bd-bill-calc-v2`) so installed PWAs prompt users with `"New version available — Refresh"`.

---

## Verifying Against a Real Bill

1. Enter official tariff rates into [`tariff.config.js`](./tariff.config.js).
2. Update test #10 (golden test) in [`lib/calculateBill.test.js`](./lib/calculateBill.test.js) with readings, MF, sanctioned load, MDI, PF, arrears, and expected totals from a real postpaid bill.
3. Run `pnpm test` and verify every line item matches.

---

## Testing Offline & PWA Installability

1. Build and serve the static export:
   ```powershell
   pnpm build
   npx serve out
   ```
2. Open the served URL in Chrome/Edge and open **DevTools → Application**:
   - **Manifest:** Confirm `manifest.json`, `start_url`, `display: standalone`, and all 3 icons load cleanly.
   - **Service Workers:** Confirm `/sw.js` is activated and controlling the page.
3. **Offline / Airplane Mode:** Toggle **Offline** in DevTools → Network (or enable Airplane Mode on your phone after visiting the HTTPS site) and reload. The app loads from cache and shows `"No internet — calculator still works offline"`.

---

## Deploying to Vercel or Netlify

Because [`next.config.mjs`](./next.config.mjs) uses `output: "export"`, `pnpm build` outputs a static site in `out/`:

- **Vercel:** Import the GitHub repository (`https://github.com/istiyaquddin/biddut-bill-bd`) on [vercel.com/new](https://vercel.com/new) and click **Deploy**.
- **Netlify:** Set build command to `pnpm build` and publish directory to `out`.
