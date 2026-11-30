import { Router } from "express";
import { eventController } from "./event.controller";
import auth from "../../middleware/auth";

const router = Router()
router.get("/",eventController.getAllEvents)
router.get("/:id",eventController.getSingleEvent)
router.post("/",auth("organizer"),eventController.createEvents)
router.patch("/:id",auth("organizer"),eventController.updateEvents)
router.delete("/:id",auth("organizer"),eventController.deleteEvents)

export const eventRouter = router