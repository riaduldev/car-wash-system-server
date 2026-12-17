import { Router } from "express";
import { getDB } from "../../config/db.js";
import { sendSuccess } from "../../utils/response.js";

const router = Router();

/** GET /services - public list of car wash services. */
router.get("/", async (req, res) => {
  const services = await getDB().collection("services").find({}).toArray();
  return sendSuccess(res, services, "Services loaded");
});

export default router;
