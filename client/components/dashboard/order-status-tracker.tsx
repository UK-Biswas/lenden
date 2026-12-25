import { CheckCircle2, Clock, Package, Truck } from "lucide-react";
import type { Order } from "@/lib/types";

const STEPS = [
  { key: "pending", label: "Pending", icon: Clock },
  { key: "confirmed", label: "Confirmed", icon: CheckCircle2 },
  { key: "shipped", label: "Shipped", icon: Truck },
  { key: "delivered", label: "Delivered", icon: Package },
] as const;

export default function OrderStatusTracker({
  status,
  className = "",
}: {
  status: Order["status"];
  className?: string;
}) {
  const currentIndex = STEPS.findIndex((step) => step.key === status);
  const closed = currentIndex === -1;

  return (
    <div
      className={`rounded-xl border border-border bg-surface/50 px-3 py-3 sm:px-4 ${className}`}
      aria-label={
        closed
          ? `Order status: ${status}`
          : `Order progress: ${STEPS.map((step) => step.label).join(" to ")}`
      }
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Order status</p>
        {closed ? (
          <span className="text-[11px] font-semibold capitalize text-red-600">{status}</span>
        ) : (
          <span className="text-[11px] font-semibold text-secondary">
            Step {currentIndex + 1} of {STEPS.length}
          </span>
        )}
      </div>
      <ol className="mt-2.5 flex items-start">
        {STEPS.map((step, index) => {
          const completed = !closed && index < currentIndex;
          const current = !closed && index === currentIndex;
          const reached = completed || current;
          const Icon = step.icon;

          return (
            <li
              key={step.key}
              className="relative flex min-w-0 flex-1 flex-col items-center text-center"
              aria-current={current ? "step" : undefined}
            >
              {index > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2 ${
                    reached ? "bg-secondary" : "bg-border"
                  }`}
                />
              )}
              <span
                className={`relative z-10 grid size-7 place-items-center rounded-full border transition-colors ${
                  current
                    ? "border-secondary bg-secondary text-white ring-4 ring-secondary/15"
                    : completed
                      ? "border-secondary/30 bg-secondary/10 text-secondary"
                      : "border-border bg-white text-muted"
                }`}
              >
                <Icon className="size-3.5" strokeWidth={current ? 2.5 : 2} />
              </span>
              <span
                className={`mt-1.5 text-[10px] font-semibold leading-tight sm:text-[11px] ${
                  current ? "text-primary" : completed ? "text-secondary" : "text-muted"
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
      {closed && (
        <p className="mt-2 text-[11px] leading-4 text-muted">
          This order is closed and no longer moving through fulfilment.
        </p>
      )}
    </div>
  );
}
