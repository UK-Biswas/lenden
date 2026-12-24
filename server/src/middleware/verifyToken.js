import { createRemoteJWKSet, jwtVerify } from "jose";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import { httpError } from "../utils/helpers.js";

let JWKS;

function getJWKS() {
  if (JWKS) return JWKS;
  const clientURL = (process.env.CLIENT_URL || "http://localhost:3000").replace(/\/+$/, "");
  JWKS = createRemoteJWKSet(new URL(`${clientURL}/api/auth/jwks`));
  return JWKS;
}

export async function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ message: "Authorization token is required" });
  }

  const [scheme, token] = authHeader.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ message: "Use: Bearer <token>" });
  }

  try {
    const { payload } = await jwtVerify(token, getJWKS(), {
      issuer: process.env.JWT_ISSUER || process.env.CLIENT_URL || "http://localhost:3000",
      audience: process.env.JWT_AUDIENCE || process.env.CLIENT_URL || "http://localhost:3000",
    });
    const id = payload.sub || payload.id;
    if (!id || !/^[0-9a-fA-F]{24}$/.test(String(id))) {
      return res.status(401).json({ message: "Invalid token subject" });
    }

    const user = await getDB().collection("users").findOne({ _id: new ObjectId(String(id)) });
    if (!user) {
      return res.status(401).json({ message: "Account not found" });
    }
    if (user.isBanned) {
      return res.status(403).json({ message: "Your account has been banned" });
    }

    req.user = user;
    req.userId = String(user._id);
    next();
  } catch (error) {
    if (error?.status) return res.status(error.status).json({ message: error.message });
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: "Authentication required" });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "You do not have permission for this action" });
    }
    if (req.user.role === "seller" && roles.includes("seller") && req.user.sellerStatus !== "approved") {
      return res.status(403).json({ message: "Seller approval is pending" });
    }
    next();
  };
}

export function requireApprovedSeller(req, res, next) {
  if (!req.user) return res.status(401).json({ message: "Authentication required" });
  if (req.user.role !== "seller" || req.user.sellerStatus !== "approved") {
    return res.status(403).json({ message: "Approved seller account required" });
  }
  next();
}

export function throwIfBanned(user) {
  if (user?.isBanned) throw httpError(403, "Your account has been banned");
}
