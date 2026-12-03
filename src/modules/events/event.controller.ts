import type { RequestHandler } from "express";
import ApiError from "../../utils/ApiError";
import { eventsService } from "./event.service";
import sendResponse from "../../utils/sendResponse";
import type { IErrors } from "../../types";

const createEvents: RequestHandler = async (req, res) => {
  //validation check
  const body = req.body;
  const errors: IErrors[] = [];
  if (!body.title) {
    errors.push({ field: "title", message: "title is required" });
  }
  if (!body.description) {
    errors.push({ field: "description", message: "description is required" });
  }
  if (!body.category) {
    errors.push({ field: "category", message: "category is required" });
  }
  if (!body.date) {
    errors.push({ field: "date", message: "date is required" });
  }
  if (!body.location) {
    errors.push({ field: "location", message: "location is required" });
  }
  if (body.total_seats === undefined)
    errors.push({ field: "total_seats", message: "total_seats is required" });
  else if (!Number.isInteger(body.total_seats) || body.total_seats <= 0)
    errors.push({
      field: "total_seats",
      message: "total_seats must be greater than 0",
    });

  if (body.price === undefined)
    errors.push({ field: "price", message: "price is required" });
  else if (typeof body.price !== "number" || body.price < 0)
    errors.push({ field: "price", message: "price must be 0 or greater" });
  if (errors.length > 0) {
    throw new ApiError(400, "Validation Error", errors);
  }

  const result = await eventsService.createEventsIntoDB(body, req.user?.id);
  sendResponse(res, 201, "Event created successfully", result);
};
const getAllEvents: RequestHandler = async (req, res) => {
  const { search } = req.query;
  if (search !== undefined && typeof search !== "string") {
    throw new ApiError(400, "Search must be a text value");
  }
  const searchTerm = search?.trim() || undefined;
  const result = await eventsService.getAllEventsFromDB(searchTerm);
  sendResponse(res, 200, "Events retrieved successfully", result);
};
const getSingleEvent: RequestHandler = async (req, res) => {
  const { id } = req.params;
  if (!/^\d+$/.test(String(id))) throw new ApiError(400, "Invalid id");
  const result = await eventsService.getSingleEventFromDB(id as string);
  sendResponse(res, 200, "Event retrieved successfully", result);
};
const updateEvents: RequestHandler = async (req, res) => {
  const body = req?.body;
  const fields = [
    "title",
    "description",
    "category",
    "date",
    "location",
    "total_seats",
    "price",
  ];
  if (!fields.some((f) => body[f] !== undefined))
    throw new ApiError(400, "Empty body");
  const { id } = req.params;
  if (!/^\d+$/.test(String(id))) throw new ApiError(400, "Invalid id");
   const errors: IErrors[] = [];
  if (body.total_seats !== undefined && (!Number.isInteger(body.total_seats) || body.total_seats <= 0)) {
    errors.push({ field: "total_seats", message: "total_seats must be greater than 0" });
  }
  if (body.price !== undefined && (typeof body.price !== "number" || body.price < 0)) {
    errors.push({ field: "price", message: "price must be 0 or greater" });
  }
  if (errors.length > 0) throw new ApiError(400, "Validation Error", errors);
  const user_id = req.user?.id;
  const result = await eventsService.updateEventsIntoDB(
    id as string,
    req.body,
    user_id,
  );
  sendResponse(res, 200, "Event updated successfully", result);
};
const deleteEvents: RequestHandler = async (req, res) => {
  const { id } = req.params;
  if (!/^\d+$/.test(String(id))) throw new ApiError(400, "Invalid id");
  const user_id = req.user?.id;

  const result = await eventsService.deleteEventsIntoDB(id as string, user_id);
  sendResponse(res, 200, "Event deleted successfully", result);
};

export const eventController = {
  createEvents,
  getAllEvents,
  getSingleEvent,
  updateEvents,
  deleteEvents,
};
