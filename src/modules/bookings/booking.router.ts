import { Router } from "express";
import { bookingController } from "./booking.controller";
import auth from "../../middleware/auth";

const router = Router()
router.get("/",auth("attendee","organizer"),bookingController.getUserBooking)
router.post("/",auth("attendee","organizer"),bookingController.createBooking)
export const bookingRouter = router