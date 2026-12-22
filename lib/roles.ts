export function dashboardForRole(role?: string | null) {
  if (role === "admin") return "/dashboard/admin";
  if (role === "seller") return "/dashboard/seller";
  return "/dashboard/user";
}

export function safeRedirectPath(value?: string | null) {
  if (!value) return "";
  return value.startsWith("/") && !value.startsWith("//") ? value : "";
}
