# Bangladesh Electricity Bill Calculator (Offline-First PWA)

An offline-first Progressive Web App (PWA) for estimating Bangladesh postpaid electricity bills across **LT-A (Residential)**, **LT-C (Small Industry)**, and **MT-3 (Medium Tension Industry)**.

> **Important:** By default, `tariff.config.js` contains **PLACEHOLDER** rates (`isPlaceholder: true`). Replace them with official BERC / distributor tariff rates before relying on amounts.

---

## 1. How to Run Locally

```powershell
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

### Run Unit Tests
```powershell
pnpm test
```
(Or on Windows PowerShell if script execution policy blocks `.ps1` shims: `.\node_modules\.bin\vitest.cmd run`)

### Build Static Export (`out/`)
```powershell
pnpm build
```
*(Note: Stop `pnpm dev` before running `pnpm build` so `.next/` is not shared simultaneously.)*

---

## 2. How to Update Tariff Rates

All rates, slabs, VAT, late fee rules, demand charge rules, and power factor thresholds live in **[tariff.config.js](./tariff.config.js)**. No rate is hardcoded in `lib/calculateBill.js` or UI components.

1. Open `tariff.config.js`.
2. Replace every `PLACEHOLDER` value with official BERC / distributor numbers (DESCO, DPDC, BPDB, NESCO, WZPDCL, BREB).
3. Update `version` and `effectiveDate`.
4. Set `isPlaceholder: false` to hide the `"Demo rates, not real"` warning banner.
5. Bump `CACHE_NAME` in `public/sw.js` (e.g. `bd-bill-calc-v2`) before deploying so installed PWAs prompt users to refresh.

---

## 3. How to Test Offline & Installability (PWA)

1. Build and serve the static export locally:
   ```powershell
   pnpm build
   npx serve out
   ```
2. Open the served URL in Chrome/Edge.
3. Open **DevTools → Application**:
   - **Manifest:** Verify `manifest.json`, `start_url`, `display: standalone`, and `192x192` / `512x512` / `maskable` icons load without errors.
   - **Service Workers:** Verify `/sw.js` is activated and controlling the page.
4. **Offline / Airplane Mode Test:**
   - Check **Offline** in DevTools → Network (or turn on Airplane Mode on your phone after opening the deployed HTTPS URL).
   - Reload the page — the `"No internet — calculator still works"` badge appears and all calculations + history continue working.

---

## 4. How to Deploy (Vercel / Netlify)

Because `next.config.mjs` sets `output: "export"`, `pnpm build` outputs a pure static site in `out/`:

- **Vercel:** Connect the repo, leave Framework Preset as **Next.js** (or set Output Directory to `out`), and deploy.
- **Netlify:** Build command `pnpm build` (or `npm run build`), Publish directory `out`.

---

## 5. How to Verify Against a Real Bill

1. Take a real postpaid electricity bill (residential `LT-A` or industrial `LT-C` / `MT-3`).
2. Fill in the official rates from your distributor's tariff sheet into `tariff.config.js`.
3. Add or update the golden test (#10) in `lib/calculateBill.test.js` with the real bill's:
   - `previousReading`, `presentReading`, `multiplyingFactor`
   - `sanctionedLoad`, `mdi` (if industrial), `kWh` / `kVARh` (if industrial)
   - `arrears`, `lateFeeDays`
4. Run `pnpm test` and compare every line (`energyCharge`, `demandCharge`, `serviceCharge`, `pfAdjustment`, `subtotal`, `vat`, `total`) against the printed bill.
