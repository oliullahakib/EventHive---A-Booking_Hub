import { Router } from "express";
import { eventController } from "./event.controller";
import auth from "../../middleware/auth";

const router = Router()
router.get("/",eventController.getAllEvents)
router.get("/:id",eventController.getSingleEvent)
router.post("/",auth("organizer"),eventController.createEvents)
router.patch("/:id",auth("organizer","attendee"),eventController.updateEvents)
router.delete("/:id",auth("organizer","attendee"),eventController.deleteEvents)

export const eventRouter = router