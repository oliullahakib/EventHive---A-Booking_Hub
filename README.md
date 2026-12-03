# EventHive

EventHive is a REST API for an event and ticket booking platform. Organizers create and manage events. Attendees browse events and book or cancel tickets. Authentication uses JWT, and access is controlled by user role.

**Live API:** https://eventhive-umber.vercel.app/

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Interview Videos](#interview-videos)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Database Schema](#database-schema)
- [Authentication & Roles](#authentication--roles)
- [Response Format](#response-format)
- [API Endpoints](#api-endpoints)
  - [Auth](#auth)
  - [Events](#events)
  - [Bookings](#bookings)
- [Deployment](#deployment)

---

## Features

- **User accounts:** sign up and log in with bcrypt-hashed passwords and JWT access tokens.
- **Role-based access control:** two roles, `attendee` and `organizer`, enforced by middleware and ownership checks.
- **Event management:** organizers create, update and delete their own events.
- **Event search:** case-insensitive search on event title and description.
- **Ticket booking:** seats are decremented inside a database transaction, so concurrent bookings cannot oversell an event.
- **Booking cancellation:** cancelling restores the seats to the event, also inside a transaction.
- **Business rules:**
  - Organizers cannot book tickets for their own events.
  - Tickets cannot be booked or cancelled for events that have already happened.
  - An event's total seats cannot be reduced below the number of tickets already sold.
  - Events with confirmed bookings cannot be deleted.
- **Input validation:** required fields, value ranges and ids are checked before any database query, and invalid input returns `400`.
- **Consistent errors:** a global error handler returns every error in the same `{ success: false, message }` format, with field-level validation messages.

## Tech Stack

| Layer      | Technology                       |
| ---------- | -------------------------------- |
| Runtime    | Node.js (ES modules)             |
| Language   | TypeScript (strict mode)         |
| Framework  | Express 5                        |
| Database   | PostgreSQL (`pg` Pool, raw SQL)  |
| Auth       | `jsonwebtoken`, `bcryptjs`       |
| Build      | `tsup` (bundled ESM output)      |
| Dev server | `tsx watch`                      |
| Hosting    | Vercel                           |

All queries are parameterized (`$1, $2, ...`). No ORM is used.

## Interview Videos

| Topic                     | Link                                                                                                       |
| ------------------------- | ---------------------------------------------------------------------------------------------------------- |
| JWT authentication flow   | [Watch on Google Drive](https://drive.google.com/file/d/16Ke5-bZ5BsKvYStAwpb7JznsrkpSgNbu/view?usp=sharing) |
| Role-based access control | [Watch on Google Drive](https://drive.google.com/file/d/1vL-xjrZldDfKUBONTBDo7o0fhH6yCWES/view?usp=sharing) |

## Project Structure

```
src/
├── app.ts                    # Express app, middleware and route mounting
├── server.ts                 # Entry point: initialises the DB, then starts the server
├── config/
│   ├── index.ts              # Loads environment variables
│   └── db.ts                 # PostgreSQL pool and table creation
├── middleware/
│   ├── auth.ts               # JWT verification and role check
│   ├── globalErrorHandler.ts # Central error responses
│   └── indext.d.ts           # Adds `req.user` to the Express Request type
├── modules/
│   ├── auth/                 # Sign up and log in
│   ├── events/               # Event CRUD and search
│   └── bookings/             # Book, list and cancel tickets
├── types/                    # Shared TypeScript types
└── utils/
    ├── ApiError.ts           # Error class with status code and field errors
    └── sendResponse.ts       # Success response helper
```

Each module follows the same layering: `router → controller → service`. The router declares routes and middleware, the controller validates input, and the service runs the SQL.

## Getting Started

### Prerequisites

- Node.js 22.x or 24.x (LTS)
- npm
- A PostgreSQL database (local, or hosted on NeonDB, Supabase or Aiven)

### 1. Clone and install

```bash
git clone <repository-url>
cd assignment_2
npm install
```

### 2. Configure environment variables

Copy the example file and fill in your own values:

```bash
cp .env.example .env
```

| Variable         | Description                         | Example                                               |
| ---------------- | ----------------------------------- | ----------------------------------------------------- |
| `PORT`           | Port the server listens on          | `8000`                                                |
| `DATABASE_URL`   | PostgreSQL connection string        | `postgresql://user:password@localhost:5432/eventhive` |
| `JWT_SECRET`     | Secret used to sign and verify JWTs | any long random string                                |
| `JWT_EXPIRES_IN` | Token lifetime                      | `7d`                                                  |

### 3. Run the server

```bash
# Development, with reload on file changes
npm run dev

# Production build
npm run build
npm start
```

The server starts at `http://localhost:8000` (or your `PORT`). On startup it creates the `users`, `events` and `bookings` tables if they do not already exist, so no migration step is needed.

Check that it is running:

```bash
curl http://localhost:8000/
# Welcome to EventHive server!!
```

### Available scripts

| Script          | Description                                   |
| --------------- | --------------------------------------------- |
| `npm run dev`   | Start the dev server with `tsx watch`         |
| `npm run build` | Bundle `src/server.ts` into `dist/` with tsup |
| `npm start`     | Run the built server from `dist/server.js`    |

## Database Schema

The tables are created in [src/config/db.ts](src/config/db.ts). The rules below are enforced in the database with `CHECK`, `UNIQUE`, `NOT NULL` and foreign key constraints, as well as in the application.

### `users`

| Column       | Type         | Notes                                             |
| ------------ | ------------ | ------------------------------------------------- |
| `id`         | SERIAL       | Primary key                                       |
| `name`       | VARCHAR(255) | Required                                          |
| `email`      | VARCHAR(255) | Required, unique                                  |
| `password`   | VARCHAR(255) | bcrypt hash, never returned in responses          |
| `role`       | VARCHAR(50)  | `attendee` or `organizer`; defaults to `attendee` |
| `created_at` | TIMESTAMPTZ  | Defaults to `NOW()`                               |
| `updated_at` | TIMESTAMPTZ  | Defaults to `NOW()`                               |

### `events`

| Column            | Type          | Notes                                                        |
| ----------------- | ------------- | ------------------------------------------------------------ |
| `id`              | SERIAL        | Primary key                                                  |
| `title`           | VARCHAR(255)  | Required                                                     |
| `description`     | TEXT          | Required                                                     |
| `category`        | VARCHAR(50)   | Required                                                     |
| `date`            | TIMESTAMPTZ   | Required                                                     |
| `location`        | VARCHAR(255)  | Required                                                     |
| `total_seats`     | INT           | Must be greater than 0                                       |
| `available_seats` | INT           | Between 0 and `total_seats`; set to `total_seats` on create  |
| `price`           | NUMERIC(10,2) | Must be 0 or more                                            |
| `organizer_id`    | INT           | References `users(id)`                                       |
| `created_at`      | TIMESTAMPTZ   | Defaults to `NOW()`                                          |
| `updated_at`      | TIMESTAMPTZ   | Defaults to `NOW()`; refreshed on update and seat changes    |

### `bookings`

| Column           | Type          | Notes                                                      |
| ---------------- | ------------- | ---------------------------------------------------------- |
| `id`             | SERIAL        | Primary key                                                |
| `event_id`       | INT           | References `events(id)`, deleted when the event is deleted |
| `attendee_id`    | INT           | References `users(id)`                                     |
| `tickets_booked` | INT           | Must be greater than 0                                     |
| `total_price`    | NUMERIC(10,2) | `price × tickets_booked`                                   |
| `status`         | VARCHAR(50)   | `confirmed` or `cancelled`; defaults to `confirmed`        |
| `created_at`     | TIMESTAMPTZ   | Defaults to `NOW()`                                        |
| `updated_at`     | TIMESTAMPTZ   | Defaults to `NOW()`; refreshed on cancel                   |

## Authentication & Roles

1. Register with `POST /api/v1/auth/signup`.
2. Log in with `POST /api/v1/auth/login` to receive a JWT. The token payload is:
   ```json
   { "id": 1, "role": "organizer" }
   ```
3. Send the token on protected routes in the `Authorization` header. Both forms are accepted:
   ```http
   Authorization: Bearer <token>
   Authorization: <token>
   ```

The auth middleware verifies the token and attaches the decoded payload (`id`, `role`) to `req.user`.

| Situation                                      | Status |
| ---------------------------------------------- | ------ |
| Missing, malformed, invalid or expired token   | `401`  |
| Valid token, but the role is not allowed       | `403`  |
| Valid token, but the caller does not own the resource | `403`  |

For endpoints with an `:id`, the id is checked first (`400` if it is not a positive integer), then whether the resource exists (`404`), and only then ownership (`403`).

| Role        | Can do                                                                                                                 |
| ----------- | ---------------------------------------------------------------------------------------------------------------------- |
| Public      | Browse, search and view events                                                                                         |
| `attendee`  | Everything public, plus book, list and cancel their own bookings                                                       |
| `organizer` | Everything an attendee can, plus create, update and delete their own events. Organizers cannot book their own events. |

## Response Format

**Success**

```json
{
  "success": true,
  "message": "Human-readable message",
  "data": {}
}
```

**Error**

```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [{ "field": "tickets_booked", "message": "Must be at least 1" }]
}
```

The `errors` array is only present for validation errors. Business-rule errors return just `success` and `message`.

| Status | Meaning                                                                                                   |
| ------ | --------------------------------------------------------------------------------------------------------- |
| `200`  | Successful `GET`, `PATCH` or `DELETE`                                                                     |
| `201`  | Resource created                                                                                          |
| `400`  | Validation failure, invalid id, insufficient seats, event already passed, seats below tickets sold, or deletion blocked by confirmed bookings |
| `401`  | Missing, expired or invalid token                                                                         |
| `403`  | Wrong role, organizer booking own event, or resource owned by another user                                |
| `404`  | Event, booking or route not found                                                                         |
| `409`  | Email already registered, or booking already cancelled                                                    |
| `500`  | Unexpected server or database failure                                                                     |

## API Endpoints

Base URL: `https://eventhive-umber.vercel.app/api/v1` (or `http://localhost:8000/api/v1` locally)

| Method   | Endpoint               | Access                       | Description                      |
| -------- | ---------------------- | ---------------------------- | -------------------------------- |
| `POST`   | `/auth/signup`         | Public                       | Register a new user              |
| `POST`   | `/auth/login`          | Public                       | Log in and receive a JWT         |
| `GET`    | `/events`              | Public                       | List all events, with search     |
| `GET`    | `/events/:id`          | Public                       | Get one event with its organizer |
| `POST`   | `/events`              | Organizer                    | Create an event                  |
| `PATCH`  | `/events/:id`          | Organizer (event owner)      | Update an event                  |
| `DELETE` | `/events/:id`          | Organizer (event owner)      | Delete an event                  |
| `POST`   | `/bookings`            | Attendee, Organizer          | Book tickets                     |
| `GET`    | `/bookings`            | Attendee, Organizer          | List the caller's bookings       |
| `PATCH`  | `/bookings/:id/cancel` | Attendee, Organizer (booking owner) | Cancel a booking          |

---

### Auth

#### Register a user

`POST /api/v1/auth/signup` · **Public**

**Request body**

| Field      | Type   | Required | Notes                                   |
| ---------- | ------ | -------- | --------------------------------------- |
| `name`     | string | Yes      |                                         |
| `email`    | string | Yes      | Must be unique                          |
| `password` | string | Yes      | Stored as a bcrypt hash                 |
| `role`     | string | No       | `attendee` (default) or `organizer` only |

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

**Response `201 Created`**

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "role": "organizer",
    "created_at": "2026-11-15T09:00:00.000Z",
    "updated_at": "2026-11-15T09:00:00.000Z"
  }
}
```

**Errors**

| Status | Message                    | Cause                                                          |
| ------ | -------------------------- | -------------------------------------------------------------- |
| 400    | `Validation Error`         | `name`, `email` or `password` missing, or `role` is not `attendee` / `organizer` |
| 409    | `Email already registered` | Email is already in use                                        |

#### Log in

`POST /api/v1/auth/login` · **Public**

**Request body**

| Field      | Type   | Required |
| ---------- | ------ | -------- |
| `email`    | string | Yes      |
| `password` | string | Yes      |

```json
{
  "email": "sarah@eventhive.com",
  "password": "securePassword123"
}
```

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com",
      "role": "organizer"
    }
  }
}
```

**Errors**

| Status | Message                     | Cause                                                  |
| ------ | --------------------------- | ------------------------------------------------------ |
| 400    | `Validation Error`          | `email` or `password` missing                          |
| 401    | `Invalid email or password` | Unknown email or wrong password (same message for both) |

---

### Events

#### List all events

`GET /api/v1/events` · **Public**

Returns every event, newest first (`created_at` descending).

**Query parameters**

| Parameter | Type   | Required | Description                                                     |
| --------- | ------ | -------- | --------------------------------------------------------------- |
| `search`  | string | No       | Case-insensitive partial match (`ILIKE`) on `title` or `description` |

```bash
curl "https://eventhive-umber.vercel.app/api/v1/events?search=TypeScript"
```

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Events retrieved successfully",
  "data": [
    {
      "id": 1,
      "title": "TypeScript Advanced Architecture",
      "description": "Deep dive into enterprise TS patterns and modular design.",
      "category": "tech",
      "date": "2026-12-10T10:00:00.000Z",
      "location": "Dhaka Tech Hub",
      "total_seats": 50,
      "available_seats": 50,
      "price": "1500.00",
      "organizer_id": 1,
      "created_at": "2026-11-15T10:30:00.000Z",
      "updated_at": "2026-11-15T10:30:00.000Z"
    }
  ]
}
```

If nothing matches, the response is `200` with `"data": []`.

**Errors**

| Status | Message                       | Cause                                            |
| ------ | ----------------------------- | ------------------------------------------------ |
| 400    | `Search must be a text value` | `search` was sent more than once or as an object |

#### Get a single event

`GET /api/v1/events/:id` · **Public**

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "organizer": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com"
    },
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

**Errors**

| Status | Message           | Cause                          |
| ------ | ----------------- | ------------------------------ |
| 400    | `Invalid id`      | `id` is not a positive integer |
| 404    | `Event not found` | No event with that `id`        |

#### Create an event

`POST /api/v1/events` · **Organizer only**

`available_seats` is set to `total_seats`. `organizer_id` is taken from the token (`req.user.id`), never from the request body.

**Request body**

| Field         | Type              | Required | Rules                  |
| ------------- | ----------------- | -------- | ---------------------- |
| `title`       | string            | Yes      |                        |
| `description` | string            | Yes      |                        |
| `category`    | string            | Yes      | e.g. `tech`, `music`, `workshop` |
| `date`        | ISO 8601 datetime | Yes      |                        |
| `location`    | string            | Yes      | Venue or online link   |
| `total_seats` | integer           | Yes      | Greater than 0         |
| `price`       | number            | Yes      | 0 or greater           |

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.0
}
```

**Response `201 Created`**

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

**Errors**

| Status | Message                      | Cause                                                                 |
| ------ | ---------------------------- | --------------------------------------------------------------------- |
| 400    | `Validation Error`           | A required field is missing, `total_seats` is not greater than 0, or `price` is negative |
| 401    | Missing or invalid token     | No token, or the token is malformed, invalid or expired               |
| 403    | `Caller is not an organizer` | The caller's role is `attendee`                                       |

#### Update an event

`PATCH /api/v1/events/:id` · **Organizer who created the event**

Send any of the fields below; at least one is required. Only the fields you send are changed.

**Seat adjustment:** if `total_seats` is sent, `available_seats` is recalculated as `total_seats − tickets already sold` (the sum of `tickets_booked` across the event's confirmed bookings). If `total_seats` is not sent, `available_seats` stays the same. For example, an event with 50 seats and 10 sold, updated to `total_seats: 60`, ends up with `available_seats: 50`.

Changing `price` only affects future bookings. Existing bookings keep their original `total_price`.

**Request body**

| Field         | Type              | Rules          |
| ------------- | ----------------- | -------------- |
| `title`       | string            |                |
| `description` | string            |                |
| `category`    | string            |                |
| `date`        | ISO 8601 datetime |                |
| `location`    | string            |                |
| `total_seats` | integer           | Greater than 0, and not below tickets already sold |
| `price`       | number            | 0 or greater   |

```json
{
  "title": "TypeScript Masterclass",
  "total_seats": 60
}
```

**Response `200 OK`** (assuming no tickets have been sold yet)

```json
{
  "success": true,
  "message": "Event updated successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Masterclass",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 60,
    "available_seats": 60,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T11:00:00.000Z"
  }
}
```

**Errors**

| Status | Message                          | Cause                                                  |
| ------ | -------------------------------- | ------------------------------------------------------ |
| 400    | `Empty body`                     | None of the updatable fields were sent                 |
| 400    | `Invalid id`                     | `id` is not a positive integer                         |
| 400    | `Validation Error`               | `total_seats` is not greater than 0, or `price` is negative |
| 400    | `Total seats below tickets sold` | New `total_seats` is lower than confirmed tickets sold |
| 401    | Missing or invalid token         | No token, or the token is malformed, invalid or expired |
| 403    | `Not the owner`                  | The caller did not create this event                   |
| 404    | `Event not found`                | No event with that `id`                                |

#### Delete an event

`DELETE /api/v1/events/:id` · **Organizer who created the event**

An event can only be deleted if it has no confirmed bookings. Any cancelled bookings are deleted with it (cascade delete).

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Event deleted successfully",
  "data": null
}
```

**Errors**

| Status | Message                        | Cause                                                   |
| ------ | ------------------------------ | ------------------------------------------------------- |
| 400    | `Invalid id`                   | `id` is not a positive integer                          |
| 400    | `Event has confirmed bookings` | The event still has confirmed bookings                  |
| 401    | Missing or invalid token       | No token, or the token is malformed, invalid or expired |
| 403    | `Not the owner`                | The caller did not create this event                    |
| 404    | `Event not found`              | No event with that `id`                                 |

---

### Bookings

#### Book tickets

`POST /api/v1/bookings` · **Attendee or Organizer**

**Business rules, in order:**

1. The event must exist (`404`).
2. Organizers cannot book their own event (`403`).
3. The event date must not have passed (`400`).
4. There must be enough available seats (`400`).
5. `total_price` is calculated as `event price × tickets_booked`.
6. `available_seats` is decremented and the booking is inserted with status `confirmed`, in one transaction.

**Request body**

| Field            | Type    | Required | Rules     |
| ---------------- | ------- | -------- | --------- |
| `event_id`       | integer | Yes      |           |
| `tickets_booked` | integer | Yes      | At least 1 |

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

**Response `201 Created`**

```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T11:15:00.000Z"
  }
}
```

**Errors**

| Status | Message                                                    | Cause                                          |
| ------ | ---------------------------------------------------------- | ---------------------------------------------- |
| 400    | `Validation Error`                                         | `event_id` missing, or `tickets_booked` missing or less than 1 |
| 400    | `Cannot book tickets for an event that has already passed` | The event date is in the past                  |
| 400    | `Sold Out / Insufficient seats`                            | Not enough seats left                          |
| 401    | Missing or invalid token                                   | No token, or the token is malformed, invalid or expired |
| 403    | `Organizers cannot book tickets for their own events`      | The caller organizes this event                |
| 404    | `Event not found`                                          | No event with that `event_id`                  |

#### List my bookings

`GET /api/v1/bookings` · **Attendee or Organizer**

Returns only the caller's bookings, newest first, each with a summary of its event. If the caller has no bookings, the response is `200` with `"data": []`.

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Masterclass",
        "date": "2026-12-10T10:00:00+00:00",
        "location": "Dhaka Tech Hub"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z"
    }
  ]
}
```

**Errors**

| Status | Message                  | Cause                                                   |
| ------ | ------------------------ | ------------------------------------------------------- |
| 401    | Missing or invalid token | No token, or the token is malformed, invalid or expired |

#### Cancel a booking

`PATCH /api/v1/bookings/:id/cancel` · **Attendee or Organizer who owns the booking**

**Business rules, in order:**

1. The booking must exist (`404`) and belong to the caller (`403`).
2. It must not already be cancelled (`409`).
3. The event date must not have passed (`400`).
4. The status is set to `cancelled` and `tickets_booked` is added back to the event's `available_seats`, in one transaction. The booking row is kept.

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "cancelled",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T12:00:00.000Z"
  }
}
```

**Errors**

| Status | Message                           | Cause                                                   |
| ------ | --------------------------------- | ------------------------------------------------------- |
| 400    | `Invalid id`                      | `id` is not a positive integer                          |
| 400    | `Event already passed`            | The event date is in the past                           |
| 401    | Missing or invalid token          | No token, or the token is malformed, invalid or expired |
| 403    | `Booking belongs to another user` | The caller does not own this booking                    |
| 404    | `Booking not found`               | No booking with that `id`                               |
| 409    | `Already cancelled`               | The booking is already cancelled                        |

---

## Deployment

The API is deployed on Vercel at **https://eventhive-umber.vercel.app/**, with the PostgreSQL database hosted separately.

`tsup` bundles `src/server.ts` into a single ESM file at `dist/server.js`, and [vercel.json](vercel.json) routes every request to that file through `@vercel/node`. To deploy a new version:

1. Run `npm run build` so `dist/server.js` is up to date.
2. Set `DATABASE_URL`, `JWT_SECRET` and `JWT_EXPIRES_IN` in the Vercel project's environment variables.
3. Commit and push to the connected Git branch, or deploy with `vercel --prod`.

## Author

**oliullahakib**
