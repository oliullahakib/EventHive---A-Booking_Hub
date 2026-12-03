import type { RequestHandler } from "express";
import ApiError from "../../utils/ApiError";
import type { IErrors } from "../../types";
import { bookingService } from "./booking.service";
import sendResponse from "../../utils/sendResponse";

const createBooking: RequestHandler = async (req, res) => {
  //validation check
  const body = req.body;
  const errors: IErrors[] = [];
  if (!body.event_id) {
    errors.push({ field: "event_id", message: "event_id is required" });
  }
  if (!body.tickets_booked) {
    errors.push({
      field: "tickets_booked",
      message: "tickets_booked is required",
    });
  }
  if (!Number.isInteger(body.tickets_booked) || body.tickets_booked < 1)
    errors.push({ field: "tickets_booked", message: "Must be at least 1" });
  if (errors.length > 0) {
    throw new ApiError(400, "Validation Error", errors);
  }

  const result = await bookingService.createBookingIntoDB(
    req.body,
    req.user?.id,
  );

  sendResponse(res, 201, "Tickets booked successfully", result);
};
const getUserBooking: RequestHandler = async (req, res) => {
  const user_id = req.user?.id;
  const result = await bookingService.getUserBookingFromDB(user_id);
  sendResponse(res, 200, "Bookings retrieved successfully", result);
};
const cancelBooking: RequestHandler = async (req, res) => {
  const user_id = req.user?.id;
  const { id } = req.params;
  if (!/^\d+$/.test(String(id))) throw new ApiError(400, "Invalid id");
  const result = await bookingService.cancelBookingFromDB(
    id as string,
    user_id,
  );
  sendResponse(res, 200, "Booking cancelled successfully", result);
};
export const bookingController = {
  createBooking,
  getUserBooking,
  cancelBooking,
};
