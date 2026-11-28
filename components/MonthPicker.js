"use client";

import { useEffect, useRef, useState } from "react";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const FULL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function MonthPicker({ id = "billingMonth", value = "", onChange }) {
  const now = new Date();
  const parsedYear = value && /^\d{4}-\d{2}$/.test(value) ? Number(value.slice(0, 4)) : now.getFullYear();
  const parsedMonth = value && /^\d{4}-\d{2}$/.test(value) ? Number(value.slice(5, 7)) - 1 : -1;

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parsedYear);
  const containerRef = useRef(null);

  useEffect(() => {
    if (value && /^\d{4}-\d{2}$/.test(value)) {
      setViewYear(Number(value.slice(0, 4)));
    }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const selectMonth = (year, monthIndex) => {
    const mm = String(monthIndex + 1).padStart(2, "0");
    onChange(`${year}-${mm}`);
    setOpen(false);
  };

  const displayLabel =
    parsedMonth >= 0 && parsedMonth < 12
      ? `${FULL_MONTHS[parsedMonth]} ${parsedYear}`
      : "Select billing month";

  return (
    <div ref={containerRef} className="relative mt-1">
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-sm transition focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 ${
          value
            ? "border-slate-300 bg-white font-medium text-slate-900"
            : "border-slate-300 bg-white text-slate-400"
        }`}
      >
        <span className="flex items-center gap-2 truncate">
          <svg
            className="h-4 w-4 shrink-0 text-emerald-700"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" strokeLinecap="round" />
          </svg>
          <span className="truncate">{displayLabel}</span>
        </span>
        <span className="text-xs text-slate-400">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose billing month"
          className="absolute left-0 z-40 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl ring-1 ring-slate-900/5"
        >
          {/* Year Header */}
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setViewYear((y) => y - 1)}
              aria-label="Previous year"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              ‹
            </button>
            <span className="text-sm font-bold tabular-nums text-slate-900">{viewYear}</span>
            <button
              type="button"
              onClick={() => setViewYear((y) => y + 1)}
              aria-label="Next year"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              ›
            </button>
          </div>

          {/* 12-Month Grid */}
          <div className="grid grid-cols-3 gap-1.5">
            {MONTHS.map((label, idx) => {
              const isSelected = parsedYear === viewYear && parsedMonth === idx;
              const isCurrent =
                now.getFullYear() === viewYear && now.getMonth() === idx;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => selectMonth(viewYear, idx)}
                  className={`min-h-[38px] rounded-xl text-xs font-semibold transition ${
                    isSelected
                      ? "bg-emerald-700 text-white shadow-sm"
                      : isCurrent
                        ? "border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                        : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Footer Quick Actions */}
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
            <button
              type="button"
              onClick={() => selectMonth(now.getFullYear(), now.getMonth())}
              className="font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"
            >
              This month
            </button>
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className="font-medium text-slate-500 hover:text-slate-800 hover:underline"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
