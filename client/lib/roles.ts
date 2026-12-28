export function dashboardForRole(role?: string | null) {
  if (role === "admin") return "/dashboard/admin";
  if (role === "seller") return "/dashboard/seller";
  return "/dashboard/user";
}

export function ordersPathForRole(role?: string | null) {
  if (role === "admin") return "/dashboard/admin/orders";
  if (role === "seller") return "/dashboard/seller/purchases";
  return "/dashboard/user/orders";
}

export function paymentsPathForRole(role?: string | null) {
  if (role === "seller") return "/dashboard/seller/payments";
  if (role === "admin") return "/dashboard/admin/transactions";
  return "/dashboard/user/payments";
}

export function profilePathForRole(role?: string | null) {
  if (role === "admin") return "/dashboard/admin/profile";
  if (role === "seller") return "/dashboard/seller/profile";
  return "/dashboard/user/profile";
}

export function safeRedirectPath(value?: string | null) {
  if (!value) return "";
  return value.startsWith("/") && !value.startsWith("//") ? value : "";
}
