import { pool } from "../../config/db";
import ApiError from "../../utils/ApiError";

const createBookingIntoDB = async (
  payload: { event_id: number; tickets_booked: number },
  user_id: number,
) => {
  const { event_id, tickets_booked } = payload;
  const event = await pool.query(
    `
    SELECT * FROM events WHERE id = $1
    `,
    [event_id],
  );
  // i
  if (event.rowCount === 0) {
    throw new ApiError(404, "Event not found");
  }
  //ii
  if (event.rows[0].organizer_id === user_id) {
    throw new ApiError(
      403,
      "Organizers cannot book tickets for their own events",
    );
  }
  //iii
  if (event.rows[0].date <= new Date()) {
    throw new ApiError(
      400,
      "Cannot book tickets for an event that has already passed",
    );
  }
  //iv
  if (event.rows[0].available_seats < tickets_booked) {
    throw new ApiError(400, "Sold Out / Insufficient seats");
  }
  // calculate total price
  let total_price = Number(event.rows[0].price) * tickets_booked;
  // vi
  let available_seats = event.rows[0].available_seats - tickets_booked;

  //transaction
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const updateEvent = await client.query(
      `
            UPDATE events SET available_seats = $1, updated_at = NOW()
            WHERE id = $2 AND available_seats >= $3
            RETURNING id 
    
            `,
      [available_seats, event_id, tickets_booked],
    );
    if (updateEvent.rowCount === 0) {
      throw new ApiError(400, "Not enough seats available");
    }

    const booking = await client.query(
      `
            INSERT INTO bookings (event_id,attendee_id,tickets_booked,total_price)
            VALUES ($1,$2,$3,$4) RETURNING *
            `,
      [event_id, user_id, tickets_booked, total_price],
    );
    await client.query("COMMIT");
    return booking.rows[0];
  } catch (err: any) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};
const getUserBookingFromDB = async (user_id: number) => {
  const result = await pool.query(
    `
  SELECT 
   b.id,
   json_build_object (
  'id',         e.id,
  'title',      e.title,
  'date',       e.date,
  'location',   e.location
   ) AS event,
   b.tickets_booked,
   b.total_price,
   b.status,
   b.created_at 
  FROM bookings b
  INNER JOIN events e
  ON b.event_id = e.id
  WHERE attendee_id = $1
  ORDER BY b.created_at DESC, b.id DESC
  `,
    [user_id],
  );

  return result.rows;
};
const cancelBookingFromDB = async (id: string, user_id: number) => {
  //i
  const result = await pool.query(
    `
    SELECT 
    b.*,
    e.date AS event_date,
    e.available_seats 
    FROM bookings b
    INNER JOIN events e
    ON b.event_id = e.id
    WHERE b.id = $1
    `,
    [id],
  );
  //i
  if (result.rowCount === 0) {
    throw new ApiError(404, "Booking not found ");
  }
  if (result.rows[0].attendee_id != user_id) {
    throw new ApiError(403, "Booking belongs to another user");
  }
  //ii
  if (result.rows[0].status === "cancelled") {
    throw new ApiError(409, "Already cancelled");
  }
  //iii
  if (result.rows[0].event_date <= new Date()) {
    throw new ApiError(400, "Event already passed");
  }
  //iv
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const updateBooking = await client.query(
      `
    UPDATE bookings SET status = 'cancelled', updated_at = NOW()
    WHERE id = $1 RETURNING *
    `,
      [id],
    );
    let available_seats = result.rows[0].available_seats;
    if (available_seats >= 0) {
      available_seats += result.rows[0].tickets_booked;
    }
    await client.query(
      `
      UPDATE events SET available_seats = $1, updated_at = NOW()
      WHERE id = $2
      `,
      [available_seats, result.rows[0].event_id],
    );

    await client.query("COMMIT");
    return updateBooking.rows[0];
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};
export const bookingService = {
  createBookingIntoDB,
  getUserBookingFromDB,
  cancelBookingFromDB,
};
