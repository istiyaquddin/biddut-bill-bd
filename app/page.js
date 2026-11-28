"use client";

import { useEffect, useMemo, useState } from "react";
import { tariffConfig } from "@/tariff.config";
import { calculateBill } from "@/lib/calculateBill";
import {
  clearDraft,
  clearHistory,
  deleteHistoryEntry,
  loadDraft,
  loadHistory,
  saveDraft,
  saveHistoryEntry,
} from "@/lib/history";
import BillForm from "@/components/BillForm";
import BillBreakdown from "@/components/BillBreakdown";
import BillHistory from "@/components/BillHistory";
import PwaControls from "@/components/PwaControls";

const INITIAL_VALUES = {
  category: "LT-A",
  billingMonth: "",
  previousReading: "",
  presentReading: "",
  multiplyingFactor: "1",
  meterRollover: false,
  meterDigits: "5",
  sanctionedLoad: "",
  mdi: "",
  voltageLevel: "LT (230V / 400V)",
  billingMode: "flat",
  peakKwh: "",
  offPeakKwh: "",
  pfMode: "kvah",
  kwh: "",
  kvarh: "0",
  directPowerFactor: "0.95",
  arrears: "",
  lateFeeDays: "",
};

export default function HomePage() {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [mounted, setMounted] = useState(false);
  const [history, setHistory] = useState([]);
  const [snapshotResult, setSnapshotResult] = useState(null);
  const [snapshotNotice, setSnapshotNotice] = useState("");
  const [submitErrors, setSubmitErrors] = useState([]);

  // Load localStorage draft & history only on client after mount
  useEffect(() => {
    setHistory(loadHistory());
    const draft = loadDraft();
    if (draft) {
      setValues((prev) => ({ ...prev, ...draft }));
    }
    setMounted(true);
  }, []);

  // Autosave form draft on change after mount
  useEffect(() => {
    if (mounted) {
      saveDraft(values);
    }
  }, [values, mounted]);

  const hasReadings = values.previousReading !== "" && values.presentReading !== "";

  // Live calculation as user types (does NOT write to history)
  const liveCalc = useMemo(() => {
    if (!hasReadings) return null;
    return calculateBill(values, tariffConfig);
  }, [values, hasReadings]);

  const activeResult = snapshotResult || (liveCalc?.ok ? liveCalc.data : null);
  const activeWarnings = snapshotResult ? [] : liveCalc?.warnings || [];
  const activeErrors = submitErrors.length > 0 ? submitErrors : liveCalc?.errors || [];

  const handleFieldChange = (name, value) => {
    setSnapshotResult(null);
    setSnapshotNotice("");
    setSubmitErrors([]);
    setValues((prev) => ({ ...prev, [name]: value }));
  };

  const handleReset = () => {
    setValues(INITIAL_VALUES);
    setSnapshotResult(null);
    setSnapshotNotice("");
    setSubmitErrors([]);
    clearDraft();
  };

  const handleLoadSample = (categoryCode) => {
    setSnapshotResult(null);
    setSnapshotNotice("");
    setSubmitErrors([]);
    if (categoryCode === "MT-3") {
      setValues({
        ...INITIAL_VALUES,
        category: "MT-3",
        previousReading: "5000",
        presentReading: "6000",
        multiplyingFactor: "1",
        sanctionedLoad: "40",
        mdi: "50",
        voltageLevel: "11 kV",
        billingMode: "tou",
        peakKwh: "400",
        offPeakKwh: "600",
        pfMode: "direct",
        directPowerFactor: "0.96",
      });
    } else if (categoryCode === "LT-C") {
      setValues({
        ...INITIAL_VALUES,
        category: "LT-C",
        previousReading: "2000",
        presentReading: "2100",
        multiplyingFactor: "10",
        sanctionedLoad: "40",
        mdi: "30",
        pfMode: "kvah",
        kwh: "800",
        kvarh: "600",
      });
    } else {
      setValues({
        ...INITIAL_VALUES,
        category: "LT-A",
        previousReading: "1000",
        presentReading: "1150",
        multiplyingFactor: "1",
        sanctionedLoad: "2",
      });
    }
  };

  const handleSaveToHistory = () => {
    const calc = calculateBill(values, tariffConfig);
    if (!calc.ok || !calc.data) {
      setSubmitErrors(calc.errors);
      return false;
    }
    setSubmitErrors([]);
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      savedAt: new Date().toISOString(),
      tariffVersion: tariffConfig.version,
      inputs: values,
      result: calc.data,
    };
    setHistory(saveHistoryEntry(entry));
    return true;
  };

  const handleSelectHistory = (item) => {
    setValues(item.inputs);
    setSnapshotResult(item.result);
    setSubmitErrors([]);
    const savedVer = item.tariffVersion || item.result?.configVersion;
    if (savedVer && savedVer !== tariffConfig.version) {
      setSnapshotNotice(
        `Showing saved snapshot from tariff "${savedVer}" (current config is "${tariffConfig.version}"). Edit any field to recalculate with current rates.`
      );
    } else {
      setSnapshotNotice("Showing saved bill snapshot. Edit any field to recalculate.");
    }
  };

  const handleDeleteHistory = (id) => {
    setHistory(deleteHistoryEntry(id));
  };

  const handleClearHistory = () => {
    setHistory(clearHistory());
  };

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 pb-24 pt-6 sm:px-6 lg:pb-10 lg:pt-8">
      {/* Header */}
      <header className="no-print space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo.svg"
              alt="Electricity Bill Calculator Logo"
              width={44}
              height={44}
              className="h-11 w-11 shrink-0 rounded-xl shadow-sm"
            />
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                Bangladesh Electricity Bill Calculator
              </h1>
              <p className="text-xs text-slate-600 sm:text-sm">
                Postpaid estimator (LT-A &amp; LT-C) •{" "}
                <span className="font-semibold text-amber-900">{tariffConfig.disclaimer}</span>
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-medium text-slate-700">
            {tariffConfig.version} • {tariffConfig.effectiveDate}
          </span>
        </div>
      </header>

      {/* PWA Offline / Install / Update Controls */}
      <PwaControls />

      {/* Prominent Placeholder Banner */}
      {tariffConfig.isPlaceholder && (
        <div
          role="note"
          className="no-print rounded-xl border-2 border-amber-400 bg-amber-50 p-3.5 text-sm text-amber-950 shadow-sm"
        >
          <p className="font-bold text-amber-950">Demo rates, not real</p>
          <p className="mt-0.5 text-xs text-amber-900">
            Currently using placeholder rates in <code>tariff.config.js</code>. Replace with
            official BERC / distributor rates before relying on amounts.
          </p>
        </div>
      )}

      {/* Snapshot Notice when loading from history */}
      {snapshotNotice && (
        <div className="no-print rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2.5 text-xs font-medium text-sky-900">
          {snapshotNotice}
        </div>
      )}

      {/* Desktop 2-Column Layout (resets to block in @media print) */}
      <div className="print-layout-reset grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="no-print space-y-5 lg:col-span-6">
          <BillForm
            values={values}
            config={tariffConfig}
            onChange={handleFieldChange}
            onSaveToHistory={handleSaveToHistory}
            onReset={handleReset}
            onLoadSample={handleLoadSample}
            errors={activeErrors}
            warnings={activeWarnings}
            liveCalc={liveCalc}
          />
          <BillHistory
            history={history}
            currencySymbol={tariffConfig.currencySymbol}
            onSelect={handleSelectHistory}
            onDelete={handleDeleteHistory}
            onClearAll={handleClearHistory}
          />
        </div>

        <div className="print-layout-reset lg:sticky lg:top-6 lg:col-span-6">
          <BillBreakdown result={activeResult} currencySymbol={tariffConfig.currencySymbol} />
        </div>
      </div>

      {/* Mobile Sticky Bottom Total Bar */}
      {activeResult && (
        <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-2">
            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Estimated Total ({activeResult.units} kWh)
              </span>
              <span className="text-lg font-bold tabular-nums text-emerald-900">
                {tariffConfig.currencySymbol}
                {Number(activeResult.total).toFixed(2)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveToHistory}
                className="min-h-[44px] rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Print
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
