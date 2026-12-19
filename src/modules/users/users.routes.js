import { Router } from "express";
import { userCollection } from "../../config/db.js";
import { sendSuccess } from "../../utils/response.js";



const router = await Router();



router.get('/', async (req, res) => {
    const result = await userCollection.find().toArray();

    sendSuccess(res, result, 'Users Fetched Successfully');



})