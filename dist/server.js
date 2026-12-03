import { createRequire } from "module";
const require = createRequire(import.meta.url);

// src/app.ts
import express from "express";
import cors from "cors";

// src/modules/auth/auth.router.ts
import { Router } from "express";

// src/config/index.ts
import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.join(process.cwd(), ".env") });
var config = {
  port: process.env.PORT,
  connection_string: process.env.DATABASE_URL,
  jwt_secret: process.env.JWT_SECRET,
  expires_in: process.env.JWT_EXPIRES_IN,
};

// src/config/db.ts
import { Pool } from "pg";
var pool = new Pool({ connectionString: config.connection_string });
var dbinit = async () => {
  try {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) CHECK(role IN ('attendee','organizer') ) NOT NULL DEFAULT 'attendee',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
        )
        `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS events(
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      category VARCHAR(50) NOT NULL,
      date TIMESTAMPTZ NOT NULL,
      location VARCHAR(255) NOT NULL,
      total_seats INT CHECK(total_seats > 0) NOT NULL,
      available_seats INT CHECK(available_seats >= 0 AND available_seats <= total_seats) NOT NULL,
      price NUMERIC(10, 2) CHECK(price >= 0) NOT NULL,
      organizer_id INT NOT NULL REFERENCES users(id),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
      )
      `);
    await pool.query(`
        CREATE TABLE IF NOT EXISTS bookings(
        id SERIAL PRIMARY KEY,
        event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        attendee_id INT NOT NULL REFERENCES users(id),
        tickets_booked INT NOT NULL CHECK(tickets_booked > 0),
        total_price NUMERIC(10, 2) NOT NULL CHECK(total_price >= 0),
        status VARCHAR(50) CHECK(status IN ('confirmed','cancelled') ) DEFAULT 'confirmed',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
        )
        `);
    console.log("Database connected successfully");
  } catch (error) {
    throw new Error(error.message);
  }
};
var db_default = dbinit;

// src/utils/ApiError.ts
var ApiError = class extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.statusCode = statusCode;
    this.errors = errors;
  }
  statusCode;
  errors;
};
var ApiError_default = ApiError;

// src/modules/auth/auth.service.ts
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
var registerUserIntoDB = async (payload) => {
  const { name, email, password, role } = payload;
  const user = await pool.query(
    `
            SELECT * FROM users WHERE email = $1
            `,
    [email],
  );
  if (user.rows.length) {
    throw new ApiError_default(409, "Email already registered");
  }
  const hashPassword = await bcrypt.hash(password, 10);
  const result = await pool.query(
    `
            INSERT INTO users(name,email,password,role)
             VALUES($1,$2,$3,COALESCE($4,'attendee')) RETURNING *
            `,
    [name, email, hashPassword, role ?? null],
  );
  delete result.rows[0].password;
  return result.rows[0];
};
var loginUserIntoDB = async (payload) => {
  const { email, password } = payload;
  const user = await pool.query(
    `
    SELECT * FROM users WHERE email = $1
    `,
    [email],
  );
  if (user.rowCount === 0) {
    throw new ApiError_default(401, "Invalid email or password");
  }
  const isPasswordValid = await bcrypt.compare(password, user.rows[0].password);
  if (!isPasswordValid) {
    throw new ApiError_default(401, "Invalid email or password");
  }
  const jwtPayload = { id: user.rows[0].id, role: user.rows[0].role };
  const accessToken = jwt.sign(jwtPayload, config.jwt_secret, {
    expiresIn: config.expires_in,
  });
  delete user.rows[0].password;
  delete user.rows[0].created_at;
  delete user.rows[0].updated_at;
  return { token: accessToken, user: user.rows[0] };
};
var authServices = {
  registerUserIntoDB,
  loginUserIntoDB,
};

// src/utils/sendResponse.ts
var sendResponse = async (res, statusCode, message, data) => {
  res.status(statusCode).json({
    success: true,
    message,
    data,
  });
};
var sendResponse_default = sendResponse;

// src/modules/auth/auth.controller.ts
var registerUser = async (req, res) => {
  const body = req.body;
  const errors = [];
  if (!body.name) {
    errors.push({ field: "name", message: "name is required" });
  }
  if (!body.email) {
    errors.push({ field: "email", message: "email is required" });
  }
  if (!body.password) {
    errors.push({ field: "password", message: "password is required" });
  }
  if (errors.length > 0) {
    throw new ApiError_default(400, "Validation Error", errors);
  }
  const result = await authServices.registerUserIntoDB(req.body);
  sendResponse_default(res, 201, "User registered successfully", result);
};
var loginUser = async (req, res) => {
  const body = req.body;
  const errors = [];
  if (!body.email) {
    errors.push({ field: "eamil", message: "Email is required" });
  }
  if (!body.password) {
    errors.push({ field: "password", message: "Password is required" });
  }
  if (errors.length > 0) {
    throw new ApiError_default(400, "Validation Error", errors);
  }
  const result = await authServices.loginUserIntoDB(body);
  sendResponse_default(res, 200, "Login successful", result);
};
var authController = {
  registerUser,
  loginUser,
};

// src/modules/auth/auth.router.ts
var router = Router();
router.post("/signup", authController.registerUser);
router.post("/login", authController.loginUser);
var authRouter = router;

// src/middleware/globalErrorHandler.ts
var globalErrorHandler = async (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal Server Error";
  let errors = err.errors;
  res
    .status(statusCode)
    .json({ status: false, message, ...(errors && { errors }) });
};
var globalErrorHandler_default = globalErrorHandler;

// src/modules/events/event.router.ts
import { Router as Router2 } from "express";

// src/modules/events/event.service.ts
var createEventsIntoDB = async (payload, organizer_id) => {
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
var getAllEventsFromDB = async (search) => {
  if (!search) {
    const result2 = await pool.query(`
    SELECT * FROM events ORDER BY created_at DESC
    `);
    return result2.rows;
  }
  const result = await pool.query(
    `
  SELECT * FROM events 
  WHERE title ILIKE $1 OR description ILIKE $1
  ORDER BY created_at DESC
  `,
    [`%${search}%`],
  );
  return result.rows;
};
var getSingleEventFromDB = async (id) => {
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
    throw new ApiError_default(404, "Event not found");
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
var updateEventsIntoDB = async (id, payload, user_id) => {
  const { title, description, category, date, location, total_seats, price } =
    payload;
  const event = await getSingleEventFromDB(id);
  if (event.organizer_id != user_id) {
    throw new ApiError_default(403, "Not the owner ");
  }
  let sold = 0;
  const bookingResult = await pool.query(
    `
    SELECT * FROM bookings WHERE event_id = $1 AND status = 'confirmed'
    `,
    [id],
  );
  const bookings = bookingResult.rows;
  bookings.forEach((b) => {
    sold += b.tickets_booked;
  });
  if (total_seats) {
    if (total_seats < sold) {
      throw new ApiError_default(401, "Total seats below tickets sold");
    }
  }
  let available_seats;
  if (total_seats && sold) {
    available_seats = total_seats - sold;
  }
  if (total_seats && !sold) {
    available_seats = total_seats;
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
var deleteEventsIntoDB = async (id, user_id) => {
  const event = await getSingleEventFromDB(id);
  if (event.organizer_id != user_id) {
    throw new ApiError_default(403, "Not the owner ");
  }
  const bookingResult = await pool.query(
    `
    SELECT * FROM bookings WHERE event_id = $1 AND status = 'confirmed'
    `,
    [id],
  );
  if (bookingResult.rows.length) {
    throw new ApiError_default(400, "Event has confirmed bookings");
  }
  await pool.query(
    `
    DELETE FROM events 
    WHERE id = $1 
    `,
    [id],
  );
  return null;
};
var eventsService = {
  createEventsIntoDB,
  getAllEventsFromDB,
  getSingleEventFromDB,
  updateEventsIntoDB,
  deleteEventsIntoDB,
};

// src/modules/events/event.controller.ts
var createEvents = async (req, res) => {
  const body = req.body;
  const errors = [];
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
  if (!body.total_seats) {
    errors.push({ field: "total_seats", message: "total_seats is required" });
  }
  if (!body.price) {
    errors.push({ field: "price", message: "price is required" });
  }
  if (errors.length > 0) {
    throw new ApiError_default(400, "Validation Error", errors);
  }
  const result = await eventsService.createEventsIntoDB(body, req.user?.id);
  sendResponse_default(res, 201, "Event created successfully", result);
};
var getAllEvents = async (req, res) => {
  const { search } = req.query;
  if (search !== void 0 && typeof search !== "string") {
    throw new ApiError_default(400, "Search must be a text value");
  }
  const searchTerm = search?.trim() || void 0;
  const result = await eventsService.getAllEventsFromDB(searchTerm);
  sendResponse_default(res, 200, "Events retrieved successfully", result);
};
var getSingleEvent = async (req, res) => {
  const { id } = req.params;
  const result = await eventsService.getSingleEventFromDB(id);
  sendResponse_default(res, 200, "Events retrieved successfully", result);
};
var updateEvents = async (req, res) => {
  const { id } = req.params;
  const body = req?.body;
  const user_id = req.user?.id;
  const { title, description, category, date, location, total_seats, price } =
    body;
  if (
    !title &&
    !description &&
    !category &&
    !date &&
    !location &&
    !total_seats &&
    !price
  ) {
    throw new ApiError_default(400, "Empty body");
  }
  const result = await eventsService.updateEventsIntoDB(id, req.body, user_id);
  sendResponse_default(res, 200, "Event updated successfully", result);
};
var deleteEvents = async (req, res) => {
  const { id } = req.params;
  const user_id = req.user?.id;
  const result = await eventsService.deleteEventsIntoDB(id, user_id);
  sendResponse_default(res, 200, "Event deleted successfully", result);
};
var eventController = {
  createEvents,
  getAllEvents,
  getSingleEvent,
  updateEvents,
  deleteEvents,
};

// src/middleware/auth.ts
import jwt2 from "jsonwebtoken";
var auth = (...roles) => {
  return async (req, res, next) => {
    let token = req.headers.authorization;
    if (!token) {
      throw new ApiError_default(401, "Missing/Invalid token");
    }
    if (token.split(" ")[0] === "Bearer") {
      token = token.split(" ")[1];
    }
    const decoded = jwt2.verify(token, config.jwt_secret);
    if (!roles.includes(decoded.role)) {
      throw new ApiError_default(403, "Caller is not an organizer");
    }
    req.user = decoded;
    next();
  };
};
var auth_default = auth;

// src/modules/events/event.router.ts
var router2 = Router2();
router2.get("/", eventController.getAllEvents);
router2.get("/:id", eventController.getSingleEvent);
router2.post("/", auth_default("organizer"), eventController.createEvents);
router2.patch("/:id", auth_default("organizer"), eventController.updateEvents);
router2.delete("/:id", auth_default("organizer"), eventController.deleteEvents);
var eventRouter = router2;

// src/modules/bookings/booking.router.ts
import { Router as Router3 } from "express";

// src/modules/bookings/booking.service.ts
var createBookingIntoDB = async (payload, user_id) => {
  const { event_id, tickets_booked } = payload;
  const event = await pool.query(
    `
    SELECT * FROM events WHERE id = $1
    `,
    [event_id],
  );
  if (event.rowCount === 0) {
    throw new ApiError_default(404, "Event not found");
  }
  if (event.rows[0].organizer_id === user_id) {
    throw new ApiError_default(
      403,
      "Organizers cannot book tickets for their own events",
    );
  }
  if (event.rows[0].date <= /* @__PURE__ */ new Date()) {
    throw new ApiError_default(
      400,
      "Cannot book tickets for an event that has already passed",
    );
  }
  if (event.rows[0].available_seats < tickets_booked) {
    throw new ApiError_default(400, "Sold Out / Insufficient seats");
  }
  let total_price = Number(event.rows[0].price) * tickets_booked;
  let available_seats = event.rows[0].available_seats - tickets_booked;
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
      throw new ApiError_default(400, "Not enough seats available");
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
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};
var getUserBookingFromDB = async (user_id) => {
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
var cancelBookingFromDB = async (id, user_id) => {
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
  if (result.rowCount === 0) {
    throw new ApiError_default(404, "Booking not found ");
  }
  if (result.rows[0].attendee_id != user_id) {
    throw new ApiError_default(403, "Booking belongs to another user");
  }
  if (result.rows[0].status === "cancelled") {
    throw new ApiError_default(409, "Already cancelled");
  }
  if (result.rows[0].event_date <= /* @__PURE__ */ new Date()) {
    throw new ApiError_default(400, "Event already passed");
  }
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
var bookingService = {
  createBookingIntoDB,
  getUserBookingFromDB,
  cancelBookingFromDB,
};

// src/modules/bookings/booking.controller.ts
var createBooking = async (req, res) => {
  const body = req.body;
  const errors = [];
  if (!body.event_id) {
    errors.push({ field: "event_id", message: "event_id is required" });
  }
  if (!body.tickets_booked) {
    errors.push({
      field: "tickets_booked",
      message: "tickets_booked is required",
    });
  }
  if (errors.length > 0) {
    throw new ApiError_default(400, "Validation Error", errors);
  }
  const result = await bookingService.createBookingIntoDB(
    req.body,
    req.user?.id,
  );
  sendResponse_default(res, 201, "Tickets booked successfully", result);
};
var getUserBooking = async (req, res) => {
  const user_id = req.user?.id;
  const result = await bookingService.getUserBookingFromDB(user_id);
  sendResponse_default(res, 200, "Bookings retrieved successfully", result);
};
var cancelBooking = async (req, res) => {
  const user_id = req.user?.id;
  const { id } = req.params;
  const result = await bookingService.cancelBookingFromDB(id, user_id);
  sendResponse_default(res, 200, "Booking cancelled successfully", result);
};
var bookingController = {
  createBooking,
  getUserBooking,
  cancelBooking,
};

// src/modules/bookings/booking.router.ts
var router3 = Router3();
router3.get(
  "/",
  auth_default("attendee", "organizer"),
  bookingController.getUserBooking,
);
router3.post(
  "/",
  auth_default("attendee", "organizer"),
  bookingController.createBooking,
);
router3.delete(
  "/:id/cancel",
  auth_default("attendee", "organizer"),
  bookingController.cancelBooking,
);
var bookingRouter = router3;

// src/app.ts
var app = express();
app.use(express.json());
app.use(
  cors({
    origin: ["http://localhost:3000"],
  }),
);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/events", eventRouter);
app.use("/api/v1/bookings", bookingRouter);
app.get("/", (req, res) => {
  res.send("Welcome to EventHive server!!");
});
app.use(globalErrorHandler_default);

// src/server.ts
var main = () => {
  db_default();
  app.listen(config.port, () => {
    console.log(`EventHive server is listening on port ${config.port}`);
  });
};
main();
//# sourceMappingURL=server.js.map
