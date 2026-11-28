"use client";

export default function BillBreakdown({ result, currencySymbol = "৳" }) {
  if (!result) {
    return (
      <section
        aria-live="polite"
        className="no-print flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/80 p-8 text-center"
      >
        <img
          src="/logo.svg"
          alt=""
          width={48}
          height={48}
          className="mb-3 h-12 w-12 rounded-xl opacity-85"
        />
        <p className="text-sm font-medium text-slate-700">Ready to calculate</p>
        <p className="mt-1 max-w-xs text-xs text-slate-500">
          Enter previous and present meter readings on the left to see the live visual bill
          breakdown.
        </p>
      </section>
    );
  }

  const fmt = (num) => `${currencySymbol}${Number(num || 0).toFixed(2)}`;
  const generatedDate = new Date().toLocaleDateString("en-GB", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });

  // Cost composition bar segments (non-negative visual shares)
  const fixedAndDemand = Math.max(
    0,
    result.demandCharge + result.serviceCharge + result.pfAdjustment
  );
  const arrearsAndLate = Math.max(0, result.arrears + result.lateFee);
  const compositionTotal = Math.max(
    0.01,
    result.energyCharge + fixedAndDemand + result.vat + arrearsAndLate
  );
  const pct = (val) => Math.round((Math.max(0, val) / compositionTotal) * 100);
  const energyPct = pct(result.energyCharge);
  const fixedPct = pct(fixedAndDemand);
  const vatPct = pct(result.vat);
  const arrearsPct = Math.max(0, 100 - energyPct - fixedPct - vatPct);

  const avgRatePerUnit = result.units > 0 ? result.total / result.units : 0;

  return (
    <section
      aria-live="polite"
      aria-label="Estimated Bill Breakdown"
      className="print-card rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
    >
      {/* Demo Banner kept visible in print when using placeholder rates */}
      {result.isPlaceholder && (
        <div className="mb-4 rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
          DEMO RATES, NOT REAL — Placeholder tariff values in use ({result.configVersion}).
        </div>
      )}

      {/* Print & Screen Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-start gap-3">
          <img
            src="/logo.svg"
            alt="Logo"
            width={40}
            height={40}
            className="mt-0.5 h-10 w-10 shrink-0 rounded-xl"
          />
          <div>
            <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
              {result.disclaimer}
            </span>
            <p className="mt-1.5 text-xs font-medium text-slate-700">
              {result.categoryName}
              {result.billingMonth ? ` • ${result.billingMonth}` : ""}
              {result.voltageLevel ? ` • ${result.voltageLevel}` : ""}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Date: {generatedDate} • Tariff: {result.configVersion} (Effective:{" "}
              {result.effectiveDate})
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="6" y="14" width="12" height="8" rx="1" />
          </svg>
          Print / Save as PDF
        </button>
      </div>

      {/* Hero Total Card */}
      <div className="mt-4 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-900 p-4 text-white shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="text-xs font-medium uppercase tracking-wide text-emerald-100">
              Estimated Total Payable
            </span>
            <div className="mt-0.5 text-3xl font-bold tabular-nums">{fmt(result.total)}</div>
          </div>
          <div className="text-right text-xs text-emerald-100 tabular-nums">
            <div className="font-semibold text-white">{result.units} kWh used</div>
            {result.units > 0 && <div>Avg {fmt(avgRatePerUnit)} / unit</div>}
          </div>
        </div>
      </div>

      {/* Visual Cost Composition Bar */}
      {result.total > 0 && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>Bill Cost Breakdown</span>
            <span className="tabular-nums text-slate-500">100%</span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
            {energyPct > 0 && (
              <div
                style={{ width: `${energyPct}%` }}
                className="bg-emerald-600"
                title={`Energy: ${energyPct}%`}
              />
            )}
            {fixedPct > 0 && (
              <div
                style={{ width: `${fixedPct}%` }}
                className="bg-sky-500"
                title={`Demand/Service/PF: ${fixedPct}%`}
              />
            )}
            {vatPct > 0 && (
              <div
                style={{ width: `${vatPct}%` }}
                className="bg-amber-500"
                title={`VAT: ${vatPct}%`}
              />
            )}
            {arrearsPct > 0 && (
              <div
                style={{ width: `${arrearsPct}%` }}
                className="bg-rose-500"
                title={`Arrears/Late Fee: ${arrearsPct}%`}
              />
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] tabular-nums text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
              Energy {energyPct}%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
              Demand/Service {fixedPct}%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              VAT {vatPct}%
            </span>
            {arrearsPct > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                Arrears/Late {arrearsPct}%
              </span>
            )}
          </div>
        </div>
      )}

      {/* Meter Summary */}
      <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-4">
        <div>
          <span className="block text-slate-500">Previous</span>
          <span className="font-semibold tabular-nums text-slate-900">
            {result.previousReading}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Present</span>
          <span className="font-semibold tabular-nums text-slate-900">
            {result.presentReading}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">MF</span>
          <span className="font-semibold tabular-nums text-slate-900">
            ×{result.multiplyingFactor}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Units</span>
          <span className="font-semibold tabular-nums text-emerald-800">
            {result.units} kWh{result.rolloverUsed ? " (Rollover)" : ""}
          </span>
        </div>
      </div>

      {/* Slab-wise Breakdown (LT-A) with visual share bars */}
      {result.slabBreakdown?.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
            Slab-wise Energy Charge
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 pr-3 font-medium">Slab</th>
                  <th className="py-2 px-3 text-right font-medium">Units</th>
                  <th className="py-2 px-3 text-right font-medium">Rate</th>
                  <th className="py-2 pl-3 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {result.slabBreakdown.map((slab) => {
                  const sharePct =
                    result.units > 0 ? Math.min(100, Math.round((slab.units / result.units) * 100)) : 0;
                  return (
                    <tr key={slab.label}>
                      <td className="py-2 pr-3 text-slate-800">
                        <div>{slab.label}</div>
                        <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                          <div
                            style={{ width: `${sharePct}%` }}
                            className="h-full rounded-full bg-emerald-500"
                          />
                        </div>
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700">{slab.units}</td>
                      <td className="py-2 px-3 text-right text-slate-700">{fmt(slab.rate)}</td>
                      <td className="py-2 pl-3 text-right font-medium text-slate-900">
                        {fmt(slab.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TOU Breakdown */}
      {result.touBreakdown && (
        <div className="mt-5">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
            Time-of-Use (TOU) Energy Charge
          </h3>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2 pr-3 font-medium">Period</th>
                <th className="py-2 px-3 text-right font-medium">Units</th>
                <th className="py-2 px-3 text-right font-medium">Rate</th>
                <th className="py-2 pl-3 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              <tr>
                <td className="py-2 pr-3 text-slate-800">Peak</td>
                <td className="py-2 px-3 text-right">{result.touBreakdown.peak.units}</td>
                <td className="py-2 px-3 text-right">{fmt(result.touBreakdown.peak.rate)}</td>
                <td className="py-2 pl-3 text-right font-medium">
                  {fmt(result.touBreakdown.peak.amount)}
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-3 text-slate-800">Off-Peak</td>
                <td className="py-2 px-3 text-right">{result.touBreakdown.offPeak.units}</td>
                <td className="py-2 px-3 text-right">{fmt(result.touBreakdown.offPeak.rate)}</td>
                <td className="py-2 pl-3 text-right font-medium">
                  {fmt(result.touBreakdown.offPeak.amount)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Industrial Power Factor Visual Meter */}
      {result.powerFactor !== null && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">Power Factor Health</span>
            <span className="font-bold tabular-nums text-slate-900">
              PF {result.powerFactor.toFixed(2)} (
              {result.pfStatus === "penalty"
                ? "Penalty"
                : result.pfStatus === "rebate"
                  ? "Rebate"
                  : "Normal"}
              )
            </span>
          </div>
          <div className="relative mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              style={{ width: `${Math.min(100, Math.max(0, result.powerFactor * 100))}%` }}
              className={`h-full rounded-full ${
                result.pfStatus === "penalty"
                  ? "bg-rose-500"
                  : result.pfStatus === "rebate"
                    ? "bg-emerald-600"
                    : "bg-sky-600"
              }`}
            />
          </div>
        </div>
      )}

      {/* Main Bill Summary Table */}
      <div className="mt-5">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
          Charges Summary
        </h3>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-slate-100 tabular-nums">
            <tr>
              <td className="py-2 text-slate-700">Energy Charge</td>
              <td className="py-2 text-right font-medium text-slate-900">
                {fmt(result.energyCharge)}
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-700">
                Demand Charge ({result.chargeableDemandKw} kW)
              </td>
              <td className="py-2 text-right font-medium text-slate-900">
                {fmt(result.demandCharge)}
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-700">Service Charge</td>
              <td className="py-2 text-right font-medium text-slate-900">
                {fmt(result.serviceCharge)}
              </td>
            </tr>
            {result.powerFactor !== null && (
              <tr>
                <td className="py-2 text-slate-700">
                  Power Factor (PF: {result.powerFactor.toFixed(2)} —{" "}
                  {result.pfStatus === "penalty"
                    ? "Penalty"
                    : result.pfStatus === "rebate"
                      ? "Rebate"
                      : "Normal"}
                  )
                </td>
                <td
                  className={`py-2 text-right font-medium ${
                    result.pfAdjustment > 0
                      ? "text-red-700"
                      : result.pfAdjustment < 0
                        ? "text-emerald-700"
                        : "text-slate-900"
                  }`}
                >
                  {result.pfAdjustment > 0 ? "+" : result.pfAdjustment < 0 ? "−" : ""}
                  {fmt(Math.abs(result.pfAdjustment))}
                </td>
              </tr>
            )}
            <tr className="bg-slate-50 font-semibold">
              <td className="py-2.5 pl-2 text-slate-900">Subtotal</td>
              <td className="py-2.5 pr-2 text-right text-slate-900">{fmt(result.subtotal)}</td>
            </tr>
            <tr>
              <td className="py-2 text-slate-700">
                VAT ({(result.vatRate * 100).toFixed(1)}%)
              </td>
              <td className="py-2 text-right font-medium text-slate-900">{fmt(result.vat)}</td>
            </tr>
            <tr>
              <td className="py-2 text-slate-700">Previous Arrears</td>
              <td className="py-2 text-right font-medium text-slate-900">{fmt(result.arrears)}</td>
            </tr>
            <tr>
              <td className="py-2 text-slate-700">
                Late Fee ({result.chargeableLateDays} chargeable days)
              </td>
              <td className="py-2 text-right font-medium text-slate-900">{fmt(result.lateFee)}</td>
            </tr>
            <tr className="border-t-2 border-slate-300 bg-emerald-50 text-base font-bold">
              <td className="py-3 pl-2 text-emerald-950">Estimated Total Payable</td>
              <td className="py-3 pr-2 text-right text-emerald-950">{fmt(result.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
