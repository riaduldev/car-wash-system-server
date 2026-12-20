import { Router } from "express";
import { ObjectId } from "mongodb";
import { servicesCollection } from "../../config/db.js";
import {
  requireRole,
  verifyToken,
} from "../../middleware/auth.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { sendSuccess } from "../../utils/response.js";

const serviceRouter = Router();

function parseObjectId(id) {
  if (!ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid service id");
  }
  return new ObjectId(id);
}

/**
 * POST /services - create a service.
 * Only a branch manager or an admin can do this.
 */
serviceRouter.post(
  "/",
  verifyToken,
  requireRole("branchManager", "admin"),
  async (req, res) => {
    const now = new Date().toISOString();

    const service = {
      ...req.body,
      // The owner always comes from the verified token, not the body.
      createdBy: req.user.id,
      createdByEmail: req.user.email,
      createdAt: now,
      updatedAt: now,
    };

    // A branch manager can only create services for their own branch.
    if (req.user.role === "branchManager") {
      if (!req.user.branch) {
        throw new ApiError(400, "Your account has no branch assigned");
      }
      service.branch = req.user.branch;
    }

    if (!service.name || !service.branch) {
      throw new ApiError(400, "name and branch are required");
    }

    const result = await servicesCollection.insertOne(service);
    return sendSuccess(res, result, "Service created");
  },
);

/** GET /services - public list of car wash services. */
serviceRouter.get("/", async (req, res) => {
  const services = await servicesCollection.find({}).toArray();
  return sendSuccess(res, services, "Services loaded");
});

/**
 * DELETE /services/:id - delete a service.
 * Admin can delete any service. Branch manager can delete only their branch services.
 */
serviceRouter.delete(
  "/:id",
  verifyToken,
  requireRole("branchManager", "admin"),
  async (req, res) => {
    const serviceId = parseObjectId(req.params.id);
    const service = await servicesCollection.findOne({ _id: serviceId });

    if (!service) {
      throw new ApiError(404, "Service not found");
    }

    if (req.user.role === "branchManager") {
      if (!req.user.branch) {
        throw new ApiError(400, "Your account has no branch assigned");
      }
      if (service.branch !== req.user.branch) {
        throw new ApiError(403, "You can only delete services from your own branch");
      }
    }

    await servicesCollection.deleteOne({ _id: serviceId });
    return sendSuccess(res, { _id: req.params.id }, "Service deleted");
  },
);

export default serviceRouter;
