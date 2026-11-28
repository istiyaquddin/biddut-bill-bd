"use client";

export default function BillHistory({
  history = [],
  currencySymbol = "৳",
  onSelect,
  onDelete,
  onClearAll,
}) {
  if (history.length === 0) {
    return (
      <section className="no-print rounded-2xl border border-slate-200 bg-white p-4 text-center text-xs text-slate-500">
        No saved calculations yet. Click &ldquo;Save to History&rdquo; to store a bill snapshot
        locally (up to 20).
      </section>
    );
  }

  return (
    <section className="no-print rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">
          Saved History ({history.length}/20)
        </h2>
        <button
          type="button"
          onClick={onClearAll}
          className="min-h-[36px] px-2 text-xs font-medium text-red-600 hover:text-red-800 hover:underline"
        >
          Clear all
        </button>
      </div>

      <ul className="divide-y divide-slate-100">
        {history.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <button
              type="button"
              onClick={() => onSelect(item)}
              className="min-h-[44px] flex-1 text-left hover:text-emerald-700"
            >
              <div className="flex flex-wrap items-center gap-2 text-sm font-medium tabular-nums text-slate-900">
                <span>
                  {item.result.categoryCode} • {item.result.units} kWh →{" "}
                  <span className="font-semibold text-emerald-800">
                    {currencySymbol}
                    {Number(item.result.total).toFixed(2)}
                  </span>
                </span>
                {item.tariffVersion && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                    {item.tariffVersion}
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-500">
                {item.result.billingMonth || "No month"} • Saved{" "}
                {new Date(item.savedAt).toLocaleString()}
              </div>
            </button>
            <button
              type="button"
              onClick={() => onDelete(item.id)}
              aria-label="Delete history item"
              className="min-h-[44px] rounded-lg px-2.5 py-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-red-600"
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
