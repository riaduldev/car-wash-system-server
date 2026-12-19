import { ObjectId } from "mongodb";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { userCollection } from "../config/db.js";
import { env } from "../config/env.js";
import { ApiError } from "../utils/api-error.js";

// Public keys from the Better Auth JWT plugin.
// jose fetches them once and caches them.
const jwks = createRemoteJWKSet(new URL(`${env.betterAuthUrl}/api/auth/jwks`));

/**
 * Verifies the Bearer JWT and loads the user from MongoDB.
 * Sets req.user = { id, email, role, branch }.
 */
export async function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    throw new ApiError(401, "Missing or invalid Authorization header");
  }

  let payload;
  try {
    ({ payload } = await jwtVerify(authHeader.slice("Bearer ".length), jwks));
  } catch {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (!payload.sub || !ObjectId.isValid(payload.sub)) {
    throw new ApiError(401, "Invalid token subject");
  }

  const user = await userCollection.findOne({ _id: new ObjectId(payload.sub) });
  if (!user) {
    throw new ApiError(401, "User not found");
  }

  // Role and branch come from the database, never from the request body.
  req.user = {
    id: user._id.toString(),
    email: user.email,
    role: user.role ?? "user",
    branch: user.branch ?? null,
  };

  next();
}

/** Allows only the given roles. Use it after verifyToken. */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      throw new ApiError(401, "Not authenticated");
    }
    if (!roles.includes(req.user.role)) {
      throw new ApiError(403, "You do not have permission for this action");
    }
    next();
  };
}
