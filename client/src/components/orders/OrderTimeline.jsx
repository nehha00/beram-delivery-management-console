import { Check, XCircle, Clock } from "lucide-react";
import { ORDER_FLOW, ORDER_STATUS_META, formatDateTime } from "../../utils/format";

export function OrderLifecycleSteps({ status }) {
  const isCancelled = status === "cancelled";
  const currentIdx = ORDER_FLOW.indexOf(status);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-1 overflow-x-auto pb-1">
        {ORDER_FLOW.map((step, idx) => {
          const meta = ORDER_STATUS_META[step];
          const done = !isCancelled && idx < currentIdx;
          const active = !isCancelled && idx === currentIdx;
          const last = idx === ORDER_FLOW.length - 1;

          return (
            <div key={step} className="flex items-center flex-1 min-w-[68px]">
              <div className="flex flex-col items-center text-center w-full">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-all border-2 ${
                    done
                      ? "bg-teal-600 border-teal-600 text-white"
                      : active
                      ? "bg-[#1e3a8a] border-[#1e3a8a] text-white ring-4 ring-blue-100"
                      : "bg-white border-slate-200 text-slate-400"
                  }`}
                >
                  {done ? <Check className="w-3.5 h-3.5" strokeWidth={2.5} /> : idx + 1}
                </div>
                <span
                  className={`mt-1.5 text-[10px] font-semibold leading-tight ${
                    done
                      ? "text-teal-700"
                      : active
                      ? "text-[#1e3a8a]"
                      : "text-slate-400"
                  }`}
                >
                  {meta.short}
                </span>
              </div>
              {!last && (
                <div
                  className={`h-0.5 flex-1 -mt-4 mx-0.5 rounded-full ${
                    !isCancelled && idx < currentIdx ? "bg-teal-500" : "bg-slate-200"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>

      {isCancelled && (
        <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 font-medium">
          <XCircle className="w-4 h-4 shrink-0" />
          This order was cancelled and will not continue further.
        </div>
      )}
    </div>
  );
}

export function OrderHistoryList({ history = [] }) {
  if (!history.length) {
    return (
      <p className="text-xs text-slate-400 py-4 text-center">No status history recorded yet.</p>
    );
  }

  const ordered = [...history].reverse();

  return (
    <ol className="relative space-y-4 pl-5 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
      {ordered.map((entry, idx) => {
        const meta = ORDER_STATUS_META[entry.to] || {};
        return (
          <li key={`${entry.to}-${entry.at}-${idx}`} className="relative">
            <span
              className={`absolute -left-5 top-1 w-3.5 h-3.5 rounded-full border-2 border-white ring-1 ring-slate-200 ${
                meta.dot || "bg-slate-400"
              }`}
            />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900">
                  {entry.from
                    ? `${ORDER_STATUS_META[entry.from]?.label || entry.from} → ${meta.label || entry.to}`
                    : `Order ${meta.label || entry.to}`}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>{entry.actorName || "System"}</span>
                  <span className="text-slate-300">•</span>
                  <span className="capitalize px-1.5 py-0.2 bg-slate-100 text-slate-600 rounded text-[10px] font-medium">
                    {entry.source || "system"}
                  </span>
                </p>
              </div>
              <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatDateTime(entry.at)}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
