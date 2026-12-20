import { Router } from "express";
import { ObjectId } from "mongodb";
import { BRANCHES } from "../../config/branches.js";
import { userCollection } from "../../config/db.js";
import {
  requireRole,
  verifyToken,
} from "../../middleware/auth.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { sendSuccess } from "../../utils/response.js";

const router = Router();

const ROLES = ["user", "branchManager", "admin"];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Only the fields the admin UI needs (never the whole user document). */
function toPublicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    image: user.image ?? null,
    role: user.role ?? "user",
    branch: user.branch ?? null,
    createdAt: user.createdAt ?? null,
  };
}

/** Safe profile fields for the signed-in user's own profile page. */
function toProfileUser(user) {
  return {
    ...toPublicUser(user),
    phone: user.phone ?? null,
    emailVerified: Boolean(user.emailVerified),
    updatedAt: user.updatedAt ?? null,
  };
}

/** GET /users/me - any signed-in user: load own profile. */
router.get("/me", verifyToken, async (req, res) => {
  const user = await userCollection.findOne({ _id: new ObjectId(req.user.id) });

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  return sendSuccess(res, toProfileUser(user), "Profile loaded");
});

/**
 * PATCH /users/me - any signed-in user: update own name, email, and phone.
 * Body: { name, email, phone? }
 */
router.patch("/me", verifyToken, async (req, res) => {
  const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const rawEmail =
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  const rawPhone =
    typeof req.body?.phone === "string" ? req.body.phone.trim() : "";

  if (rawName.length < 2) {
    throw new ApiError(400, "Name must be at least 2 characters long");
  }
  if (rawName.length > 80) {
    throw new ApiError(400, "Name must be 80 characters or fewer");
  }
  if (!EMAIL_PATTERN.test(rawEmail)) {
    throw new ApiError(400, "Please enter a valid email address");
  }
  if (rawPhone.length > 25) {
    throw new ApiError(400, "Phone number must be 25 characters or fewer");
  }

  const userId = new ObjectId(req.user.id);
  const currentUser = await userCollection.findOne({ _id: userId });

  if (!currentUser) {
    throw new ApiError(404, "User not found");
  }

  const emailChanged = rawEmail !== currentUser.email.toLowerCase();

  if (emailChanged) {
    const existingWithEmail = await userCollection.findOne({
      email: rawEmail,
      _id: { $ne: userId },
    });

    if (existingWithEmail) {
      throw new ApiError(409, "This email is already in use by another account");
    }
  }

  const updateFields = {
    name: rawName,
    email: rawEmail,
    phone: rawPhone || null,
    updatedAt: new Date(),
    ...(emailChanged ? { emailVerified: false } : {}),
  };

  const updated = await userCollection.findOneAndUpdate(
    { _id: userId },
    { $set: updateFields },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new ApiError(404, "User not found");
  }

  return sendSuccess(res, toProfileUser(updated), "Profile updated");
});

/** GET /users - admin only: every user, newest first. */
router.get("/", verifyToken, requireRole("admin"), async (req, res) => {
  const users = await userCollection
    .find({})
    .sort({ createdAt: -1 })
    .toArray();

  return sendSuccess(res, users.map(toPublicUser), "Users loaded");
});

/**
 * PATCH /users/:id/role - admin only.
 * Body: { role, branch? } - branch is required for branchManager.
 */
router.patch(
  "/:id/role",
  verifyToken,
  requireRole("admin"),
  async (req, res) => {
    const { id } = req.params;
    const { role, branch } = req.body;

    if (!ObjectId.isValid(id)) {
      throw new ApiError(400, "Invalid user id");
    }
    if (!ROLES.includes(role)) {
      throw new ApiError(400, "role must be user, branchManager or admin");
    }
    if (role === "branchManager" && !BRANCHES.includes(branch)) {
      throw new ApiError(
        400,
        "A valid branch is required for a branch manager",
      );
    }
    // An admin must not lock themselves out.
    if (id === req.user.id) {
      throw new ApiError(400, "You cannot change your own role");
    }

    const update =
      role === "branchManager"
        ? { $set: { role, branch, updatedAt: new Date() } }
        : { $set: { role, updatedAt: new Date() }, $unset: { branch: "" } };

    const updated = await userCollection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      update,
      { returnDocument: "after" },
    );

    if (!updated) {
      throw new ApiError(404, "User not found");
    }

    return sendSuccess(res, toPublicUser(updated), "User role updated");
  },
);

export default router;
