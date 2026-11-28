"use client";

import { useRef, useState } from "react";

export default function BillForm({
  values,
  config,
  onChange,
  onSaveToHistory,
  onReset,
  onLoadSample,
  errors = [],
  warnings = [],
  liveCalc,
}) {
  const [showOptional, setShowOptional] = useState(false);
  const [presentBlurred, setPresentBlurred] = useState(false);
  const errorRef = useRef(null);

  const categories = Object.values(config.categories || {});
  const selectedCategory = config.categories?.[values.category];
  const isIndustrial = selectedCategory?.type === "industrial";
  const supportsTou = Boolean(selectedCategory?.supportsTou);

  const prevNum = Number(values.previousReading);
  const presNum = Number(values.presentReading);
  const mfNum = values.multiplyingFactor === "" ? 1 : Number(values.multiplyingFactor);
  const hasBothReadings = values.previousReading !== "" && values.presentReading !== "";

  const isRolloverCondition =
    hasBothReadings && Number.isFinite(prevNum) && Number.isFinite(presNum) && presNum < prevNum;

  // Show rollover box only after blur (or if already enabled) to avoid mid-typing flicker
  const showRolloverPrompt = (isRolloverCondition && presentBlurred) || values.meterRollover;

  // Live unit pill text: never NaN or negative
  let unitPillText = "Usage: —";
  if (liveCalc?.ok && liveCalc.data) {
    const rawDiff = Math.round((presNum - prevNum) * 100) / 100;
    const formattedUnits = liveCalc.data.units.toLocaleString("en-US");
    if (liveCalc.data.rolloverUsed) {
      unitPillText = `Usage: ${formattedUnits} kWh (Rollover)`;
    } else if (mfNum !== 1) {
      unitPillText = `Usage: ${rawDiff.toLocaleString("en-US")} × ${mfNum} = ${formattedUnits} kWh`;
    } else {
      unitPillText = `Usage: ${formattedUnits} kWh`;
    }
  }

  const handleField = (name) => (e) => {
    const val = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    if (name === "presentReading") {
      setPresentBlurred(false);
    }
    onChange(name, val);
  };

  const handleCategorySelect = (code) => {
    const nextCat = config.categories?.[code];
    if (!nextCat || !nextCat.enabled) return;
    onChange("category", code);
    if (nextCat.defaultBillingMode) {
      onChange("billingMode", nextCat.defaultBillingMode);
    }
    if (nextCat.voltageLevels?.length) {
      onChange("voltageLevel", nextCat.voltageLevels[0]);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setPresentBlurred(true);
    const saved = onSaveToHistory();
    if (!saved && errorRef.current) {
      errorRef.current.focus();
    }
  };

  const hasCustomMf = values.multiplyingFactor !== "" && values.multiplyingFactor !== "1";
  const hasOptionalFilled =
    Boolean(values.billingMonth) ||
    (!isIndustrial && hasCustomMf) ||
    (values.arrears !== "" && Number(values.arrears) > 0) ||
    (values.lateFeeDays !== "" && Number(values.lateFeeDays) > 0);

  const errorDescribedBy = errors.length > 0 ? "bill-form-errors" : undefined;

  return (
    <form
      onSubmit={handleSubmit}
      className="no-print rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
      noValidate
    >
      {/* Top Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          1. Select Category / শ্রেণি
        </span>
        <div className="flex items-center gap-3 text-xs">
          {onLoadSample && (
            <button
              type="button"
              onClick={() => {
                setPresentBlurred(true);
                onLoadSample(values.category);
              }}
              className="min-h-[36px] px-1 font-medium text-emerald-700 hover:text-emerald-900 hover:underline"
            >
              Try sample
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setPresentBlurred(false);
              onReset();
            }}
            className="min-h-[36px] px-1 font-medium text-slate-500 hover:text-slate-800 hover:underline"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Category Cards */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {categories.map((cat) => {
          const active = values.category === cat.code;
          return (
            <button
              key={cat.code}
              type="button"
              disabled={!cat.enabled}
              onClick={() => handleCategorySelect(cat.code)}
              className={`min-h-[52px] rounded-xl border px-3.5 py-2 text-left transition ${
                !cat.enabled
                  ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
                  : active
                    ? "border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-600/20"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 text-sm font-semibold">
                  {cat.type === "residential" ? (
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                  {cat.code}
                </span>
                {!cat.enabled && (
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                    Coming soon
                  </span>
                )}
              </div>
              <div className="text-xs opacity-80">
                {cat.type === "residential" ? "Residential / আবাসিক" : "Industrial / শিল্প"}
              </div>
            </button>
          );
        })}
      </div>

      {/* Step 2: Essential Meter Readings */}
      <div className="mt-5">
        <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          2. Meter Readings / মিটার রিডিং
        </span>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="previousReading" className="block text-sm font-medium text-slate-700">
              Previous Reading / আগের রিডিং
            </label>
            <input
              id="previousReading"
              type="text"
              inputMode="decimal"
              aria-describedby={errorDescribedBy}
              placeholder="e.g. 1200"
              value={values.previousReading}
              onChange={handleField("previousReading")}
              className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 py-2 text-base tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div>
            <label htmlFor="presentReading" className="block text-sm font-medium text-slate-700">
              Present Reading / বর্তমান রিডিং
            </label>
            <input
              id="presentReading"
              type="text"
              inputMode="decimal"
              aria-describedby={errorDescribedBy}
              placeholder="e.g. 1350"
              value={values.presentReading}
              onChange={handleField("presentReading")}
              onBlur={() => setPresentBlurred(true)}
              className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 py-2 text-base tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        </div>

        {/* Live Units Pill */}
        <div className="mt-2.5 flex items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold tabular-nums text-slate-800">
            {unitPillText}
          </span>
        </div>
      </div>

      {/* Meter Rollover Option (shown on blur/submit when present < previous) */}
      {showRolloverPrompt && (
        <div className="mt-4 rounded-xl border border-amber-400 bg-amber-50 p-3 text-amber-950">
          <div className="flex items-start gap-2.5">
            <input
              id="meterRollover"
              type="checkbox"
              checked={values.meterRollover}
              onChange={handleField("meterRollover")}
              className="mt-1 h-5 w-5 rounded border-amber-500 text-amber-700 focus:ring-amber-500"
            />
            <div className="flex-1">
              <label htmlFor="meterRollover" className="text-sm font-semibold text-amber-950">
                Meter rollover / মিটার রোলওভার
              </label>
              <p className="text-xs text-amber-900">
                Present reading is lower than previous. Enable this and enter your meter&apos;s
                digit count to calculate wrapped units.
              </p>
              {values.meterRollover && (
                <div className="mt-2 max-w-[180px]">
                  <label htmlFor="meterDigits" className="block text-xs font-medium text-amber-950">
                    Meter Digits (e.g. 5 or 6)
                  </label>
                  <input
                    id="meterDigits"
                    type="text"
                    inputMode="numeric"
                    placeholder="5"
                    value={values.meterDigits}
                    onChange={handleField("meterDigits")}
                    className="mt-1 block min-h-[44px] w-full rounded-lg border border-amber-400 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-amber-600 focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sanctioned Load (+ MF visible in main section for Industrial) */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="sanctionedLoad" className="block text-sm font-medium text-slate-700">
            Sanctioned Load / অনুমোদিত লোড (kW)
          </label>
          <input
            id="sanctionedLoad"
            type="text"
            inputMode="decimal"
            placeholder={isIndustrial ? "e.g. 25" : "e.g. 2 (optional)"}
            value={values.sanctionedLoad}
            onChange={handleField("sanctionedLoad")}
            className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        {isIndustrial && (
          <div>
            <label
              htmlFor="multiplyingFactor"
              className="block text-sm font-medium text-slate-700"
            >
              Multiplying Factor / গুণনীয়ক (MF)
            </label>
            <input
              id="multiplyingFactor"
              type="text"
              inputMode="decimal"
              placeholder="1"
              value={values.multiplyingFactor}
              onChange={handleField("multiplyingFactor")}
              className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        )}
      </div>

      {/* Industrial-only Fields */}
      {isIndustrial && (
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
            Industrial Details ({selectedCategory.code})
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mdi" className="block text-sm font-medium text-slate-700">
                Maximum Demand / MDI (kW)
              </label>
              <input
                id="mdi"
                type="text"
                inputMode="decimal"
                placeholder="e.g. 20"
                value={values.mdi}
                onChange={handleField("mdi")}
                className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="voltageLevel" className="block text-sm font-medium text-slate-700">
                Voltage Level
              </label>
              <select
                id="voltageLevel"
                value={values.voltageLevel}
                onChange={handleField("voltageLevel")}
                className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              >
                {(selectedCategory.voltageLevels || ["LT (230V / 400V)"]).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            {supportsTou && (
              <div className="sm:col-span-2">
                <span className="block text-sm font-medium text-slate-700">Billing Mode</span>
                <div className="mt-1.5 flex flex-wrap gap-4">
                  <label className="inline-flex min-h-[36px] items-center gap-2 text-sm text-slate-800">
                    <input
                      type="radio"
                      name="billingMode"
                      value="flat"
                      checked={values.billingMode === "flat"}
                      onChange={handleField("billingMode")}
                      className="h-4 w-4 text-emerald-600"
                    />
                    Flat Rate
                  </label>
                  <label className="inline-flex min-h-[36px] items-center gap-2 text-sm text-slate-800">
                    <input
                      type="radio"
                      name="billingMode"
                      value="tou"
                      checked={values.billingMode === "tou"}
                      onChange={handleField("billingMode")}
                      className="h-4 w-4 text-emerald-600"
                    />
                    Time-of-Use (Peak / Off-Peak)
                  </label>
                </div>
              </div>
            )}

            {supportsTou && values.billingMode === "tou" && (
              <>
                <div>
                  <label htmlFor="peakKwh" className="block text-sm font-medium text-slate-700">
                    Peak kWh
                  </label>
                  <input
                    id="peakKwh"
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 400"
                    value={values.peakKwh}
                    onChange={handleField("peakKwh")}
                    className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="offPeakKwh" className="block text-sm font-medium text-slate-700">
                    Off-Peak kWh
                  </label>
                  <input
                    id="offPeakKwh"
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 600"
                    value={values.offPeakKwh}
                    onChange={handleField("offPeakKwh")}
                    className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900"
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <span className="block text-sm font-medium text-slate-700">Power Factor</span>
              <div className="mt-1.5 flex flex-wrap gap-4">
                <label className="inline-flex min-h-[36px] items-center gap-2 text-sm text-slate-800">
                  <input
                    type="radio"
                    name="pfMode"
                    value="kvah"
                    checked={values.pfMode === "kvah"}
                    onChange={handleField("pfMode")}
                    className="h-4 w-4 text-emerald-600"
                  />
                  From kWh &amp; kVARh
                </label>
                <label className="inline-flex min-h-[36px] items-center gap-2 text-sm text-slate-800">
                  <input
                    type="radio"
                    name="pfMode"
                    value="direct"
                    checked={values.pfMode === "direct"}
                    onChange={handleField("pfMode")}
                    className="h-4 w-4 text-emerald-600"
                  />
                  Enter PF directly
                </label>
              </div>
            </div>

            {values.pfMode === "kvah" ? (
              <>
                <div>
                  <label htmlFor="kwh" className="block text-sm font-medium text-slate-700">
                    Active Energy (kWh)
                  </label>
                  <input
                    id="kwh"
                    type="text"
                    inputMode="decimal"
                    placeholder="Defaults to units"
                    value={values.kwh}
                    onChange={handleField("kwh")}
                    className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="kvarh" className="block text-sm font-medium text-slate-700">
                    Reactive Energy (kVARh)
                  </label>
                  <input
                    id="kvarh"
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={values.kvarh}
                    onChange={handleField("kvarh")}
                    className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900"
                  />
                </div>
              </>
            ) : (
              <div>
                <label
                  htmlFor="directPowerFactor"
                  className="block text-sm font-medium text-slate-700"
                >
                  Power Factor (0.00 – 1.00)
                </label>
                <input
                  id="directPowerFactor"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.95"
                  value={values.directPowerFactor}
                  onChange={handleField("directPowerFactor")}
                  className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Collapsible Optional Details */}
      <div className="mt-4 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={() => setShowOptional((prev) => !prev)}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <span className="flex flex-wrap items-center gap-2">
            <span>
              Optional: Arrears, Late fee{!isIndustrial ? ", MF" : ""} &amp; Month
            </span>
            {!showOptional && !isIndustrial && hasCustomMf && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                MF: {values.multiplyingFactor}
              </span>
            )}
            {!showOptional && hasOptionalFilled && (
              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] text-slate-700">
                Active
              </span>
            )}
          </span>
          <span>{showOptional ? "Hide ▲" : "Show ▼"}</span>
        </button>

        {showOptional && (
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="billingMonth" className="block text-xs font-medium text-slate-700">
                Billing Month / বিল মাস
              </label>
              <input
                id="billingMonth"
                type="month"
                value={values.billingMonth}
                onChange={handleField("billingMonth")}
                className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            {!isIndustrial && (
              <div>
                <label
                  htmlFor="multiplyingFactor"
                  className="block text-xs font-medium text-slate-700"
                >
                  Multiplying Factor / গুণনীয়ক (MF)
                </label>
                <input
                  id="multiplyingFactor"
                  type="text"
                  inputMode="decimal"
                  placeholder="1"
                  value={values.multiplyingFactor}
                  onChange={handleField("multiplyingFactor")}
                  className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900"
                />
              </div>
            )}

            <div>
              <label htmlFor="arrears" className="block text-xs font-medium text-slate-700">
                Previous Arrears / বকেয়া (৳)
              </label>
              <input
                id="arrears"
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={values.arrears}
                onChange={handleField("arrears")}
                className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900"
              />
            </div>

            <div>
              <label htmlFor="lateFeeDays" className="block text-xs font-medium text-slate-700">
                Late Fee Days / বিলম্ব দিন
              </label>
              <input
                id="lateFeeDays"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={values.lateFeeDays}
                onChange={handleField("lateFeeDays")}
                className="mt-1 block min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900"
              />
            </div>
          </div>
        )}
      </div>

      {/* Warnings & Errors */}
      {warnings.length > 0 && (
        <div className="mt-4 rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
          <ul className="list-disc space-y-1 pl-4">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {errors.length > 0 && (
        <div
          id="bill-form-errors"
          ref={errorRef}
          tabIndex={-1}
          role="alert"
          className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900 focus:outline-none"
        >
          <ul className="list-disc space-y-1 pl-4">
            {errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Explicit Save to History Button */}
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="submit"
          className="min-h-[44px] flex-1 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
        >
          Save to History
        </button>
      </div>
    </form>
  );
}
