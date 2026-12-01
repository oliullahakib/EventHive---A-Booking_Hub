import { pool } from "../../config/db";
import ApiError from "../../utils/ApiError";
import type { IEvent } from "./event.interface";
import type { IBooking } from "../bookings/booking.interface";

const createEventsIntoDB = async (payload: IEvent, organizer_id: number) => {
  const { title, description, category, date, location, total_seats, price } =
    payload;
  const result = await pool.query(
    `
        INSERT INTO events(title,description,category,date,location,total_seats,available_seats, price,organizer_id)
        VALUES($1,$2,$3,$4,$5,$6,$6,$7,$8) RETURNING *
        `,
    [
      title,
      description,
      category,
      date,
      location,
      total_seats,
      price,
      organizer_id,
    ],
  );
  return result.rows[0];
};
const getAllEventsFromDB = async (search?:string) => {
  console.log(search)
if(!search){
    const result = await pool.query(`
    SELECT * FROM events ORDER BY created_at DESC
    `);
  return result.rows;
}
const result = await pool.query(`
  SELECT * FROM events 
  WHERE title ILIKE $1 OR description ILIKE $1
  ORDER BY created_at DESC
  `,[`%${search}%`])
  return result.rows
};
const getSingleEventFromDB = async (id: string) => {
  const result = await pool.query(
    `
    SELECT  
    e.*,
    u.id AS organizer_user_id,
    u.name AS organizer_name,
    u.email AS organizer_email
    FROM events e
    INNER JOIN users u
    ON e.organizer_id = u.id
    WHERE e.id = $1
    `,
    [id],
  );
  if (result.rowCount === 0) {
    throw new ApiError(404, "Event not found");
  }
  const row = result.rows[0];
  const {
    organizer_user_id,
    organizer_name,
    organizer_email,
    created_at,
    updated_at,
    ...event
  } = row;
  return {
    ...event,
    organizer: {
      id: organizer_user_id,
      name: organizer_name,
      email: organizer_email,
    },
    created_at,
    updated_at,
  };
};
const updateEventsIntoDB = async (
  id: string,
  payload: Partial<IEvent>,
  user_id: number,
) => {
  const { title, description, category, date, location, total_seats, price } =
    payload;
  const event = await getSingleEventFromDB(id);
  if (event.organizer_id != user_id) {
    throw new ApiError(403, "Not the owner ");
  }
  let sold: number = 0;

  const bookingResult = await pool.query(
    `
    SELECT * FROM bookings WHERE event_id = $1 AND status = 'confirmed'
    `,
    [id],
  );
  const bookings: IBooking[] = bookingResult.rows;
  bookings.forEach((b: IBooking) => {
    sold += b.tickets_booked;
  });
  if (total_seats) {
    if (total_seats < sold) {
      throw new ApiError(401, "Total seats below tickets sold");
    }
  }
  let available_seats;
  if (total_seats && sold) {
    available_seats = total_seats - sold;
  }
  if(total_seats && !sold){
    available_seats = total_seats
  }
  const result = await pool.query(
    `
    UPDATE events SET 
    title = COALESCE($1,title),
    description = COALESCE($2,description),
    category = COALESCE($3,category),
    date = COALESCE($4,date),
    location = COALESCE($5,location),
    total_seats = COALESCE($6,total_seats),
    available_seats = COALESCE($7,available_seats),
    price = COALESCE($8,price),
    updated_at = NOW()
    WHERE id = $9 RETURNING *
    `,
    [
      title ?? null,
      description ?? null,
      category ?? null,
      date ?? null,
      location ?? null,
      total_seats ?? null,
      available_seats ?? null,
      price ?? null,
      id,
    ],
  );
  return result.rows[0];
};
const deleteEventsIntoDB = async (id: string,user_id: number,) => {

  const event = await getSingleEventFromDB(id);
  if (event.organizer_id != user_id) {
    throw new ApiError(403, "Not the owner ");
  }
  
  const bookingResult = await pool.query(
    `
    SELECT * FROM bookings WHERE event_id = $1 AND status = 'confirmed'
    `,
    [id],
  );
 
if(bookingResult.rows.length){
throw new ApiError(400,"Event has confirmed bookings")
}
  await pool.query(
    `
    DELETE FROM events 
    WHERE id = $1 
    `,
    [
      id
    ],
  );
  return null;
};
export const eventsService = {
  createEventsIntoDB,
  getAllEventsFromDB,
  getSingleEventFromDB,
  updateEventsIntoDB,
  deleteEventsIntoDB
};
