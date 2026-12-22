export function formatBDT(amount: number | string | undefined | null) {
  const value = Number(amount || 0);
  return `৳${value.toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;
}

export function formatDate(value?: string | Date | null, withTime = false) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function shortId(id?: string) {
  if (!id) return "—";
  return id.length > 10 ? `…${id.slice(-8)}` : id;
}

export const CONDITION_LABELS: Record<string, string> = {
  new: "New",
  "like-new": "Like New",
  used: "Used",
  refurbished: "Refurbished",
};

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
] as const;

export const PAYMENT_STATUSES = ["unpaid", "paid", "failed", "refunded"] as const;

export function statusTone(status?: string) {
  switch (status) {
    case "approved":
    case "active":
    case "delivered":
    case "paid":
      return "success" as const;
    case "pending":
    case "unpaid":
    case "confirmed":
    case "shipped":
      return "warning" as const;
    case "rejected":
    case "cancelled":
    case "failed":
    case "removed":
      return "danger" as const;
    case "refunded":
    case "sold":
      return "secondary" as const;
    default:
      return "outline" as const;
  }
}

export function titleCase(value?: string) {
  if (!value) return "—";
  return value.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
