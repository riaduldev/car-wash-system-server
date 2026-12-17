import { Router } from "express";
import { servicesCollection } from "../../config/db.js";
import { sendSuccess } from "../../utils/response.js";

const serviceRouter = Router();


serviceRouter.post('/', async (req, res) => {
  const data = req.body;
  const result = await servicesCollection.insertOne(data);
  return sendSuccess(res, result, "Service created");
});


/** GET /services - public list of car wash services. */
serviceRouter.get("/", async (req, res) => {
  const services = await servicesCollection.find({}).toArray();
  return sendSuccess(res, services, "Services loaded");
});

export default serviceRouter;
