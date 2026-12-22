"use client";

import { cn } from "@/lib/utils";

export interface ChartDatum {
  label: string;
  value: number;
}

export function BarChart({
  data,
  format = (v) => String(v),
  height = 180,
  color = "var(--secondary)",
  emptyLabel = "No data yet",
  className,
}: {
  data: ChartDatum[];
  format?: (value: number) => string;
  height?: number;
  color?: string;
  emptyLabel?: string;
  className?: string;
}) {
  if (!data.length) {
    return (
      <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted">
        {emptyLabel}
      </div>
    );
  }
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className={cn("w-full overflow-x-auto", className)}>
      <div className="flex min-w-full items-end gap-3" style={{ height }}>
        {data.map((item, index) => {
          const pct = Math.max(4, Math.round((item.value / max) * 100));
          return (
            <div key={`${item.label}-${index}`} className="flex min-w-10 flex-1 flex-col items-center gap-2 self-end">
              <span className="text-[10px] font-semibold text-muted">{format(item.value)}</span>
              <div
                className="w-full max-w-12 rounded-t-lg transition-all duration-500"
                style={{ height: `${pct}%`, backgroundColor: color, opacity: 0.75 + (index % 3) * 0.08 }}
                title={`${item.label}: ${format(item.value)}`}
              />
              <span className="max-w-16 truncate text-[10px] text-muted">{item.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HorizontalBars({
  data,
  format = (v) => String(v),
  color = "var(--accent)",
}: {
  data: ChartDatum[];
  format?: (value: number) => string;
  color?: string;
}) {
  if (!data.length) {
    return (
      <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted">
        No data yet
      </div>
    );
  }
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="space-y-3">
      {data.map((item) => (
        <div key={item.label}>
          <div className="mb-1 flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-foreground">{item.label}</span>
            <span className="text-muted">{format(item.value)}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.max(4, (item.value / max) * 100)}%`, backgroundColor: color }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
