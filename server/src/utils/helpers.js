export function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export function isValidId(id) {
  return typeof id === "string" && /^[0-9a-fA-F]{24}$/.test(id);
}

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parsePage(query, defaultLimit = 12) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export function sanitizeUser(user) {
  if (!user) return null;
  const rest = { ...user };
  delete rest.password;
  const id = rest._id?.toString?.() || rest.id;
  return {
    ...rest,
    _id: id,
    id,
    role: rest.role || "user",
    profileImage: rest.profileImage || rest.image || "",
    image: rest.image || rest.profileImage || "",
    wishlist: (rest.wishlist || []).map(String),
  };
}

export function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function cleanString(value, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
