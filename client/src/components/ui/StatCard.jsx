export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = "indigo",
  onClick,
  trend,
}) {
  const accents = {
    indigo: "bg-blue-50 text-[#1e3a8a] border-blue-100",
    teal: "bg-teal-50 text-teal-700 border-teal-100",
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-100",
    amber: "bg-amber-50 text-amber-700 border-amber-100",
    rose: "bg-rose-50 text-rose-600 border-rose-100",
    slate: "bg-slate-100 text-slate-700 border-slate-200/80",
  };

  const Component = onClick ? "button" : "div";

  return (
    <Component
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`text-left w-full bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 ${
        onClick
          ? "hover:border-blue-300/80 hover:shadow-md hover:shadow-slate-900/5 cursor-pointer group"
          : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 truncate">{label}</p>
          <p className="text-2xl font-bold text-slate-900 tracking-tight tabular-nums mt-1.5">
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-150 ${
              onClick ? "group-hover:scale-105" : ""
            } ${accents[accent] || accents.indigo}`}
          >
            <Icon className="w-5 h-5" strokeWidth={1.75} />
          </div>
        )}
      </div>
      {(sublabel || trend) && (
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 truncate">{sublabel}</span>
          {trend && (
            <span className="text-[11px] font-semibold text-teal-700 tabular-nums shrink-0">
              {trend}
            </span>
          )}
        </div>
      )}
    </Component>
  );
}
