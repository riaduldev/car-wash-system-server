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
