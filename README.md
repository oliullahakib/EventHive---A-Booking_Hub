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
- **Role-based access control:** two roles, `attendee` and `organizer`, enforced by middleware.
- **Event management:** organizers create, update and delete their own events.
- **Event search:** case-insensitive search on event title and description.
- **Ticket booking:** seats are decremented inside a database transaction, so concurrent bookings cannot oversell an event.
- **Booking cancellation:** cancelling restores the seats to the event, also inside a transaction.
- **Business rules:**
  - Organizers cannot book tickets for their own events.
  - Tickets cannot be booked or cancelled for events that have already happened.
  - An event's total seats cannot be reduced below the number of tickets already sold.
  - Events with confirmed bookings cannot be deleted.
- **Consistent errors:** a global error handler returns errors in one format, with field-level validation messages.

## Tech Stack

| Layer           | Technology                         |
| --------------- | ---------------------------------- |
| Runtime         | Node.js (ES modules)               |
| Language        | TypeScript                         |
| Framework       | Express 5                          |
| Database        | PostgreSQL (`pg`, raw SQL)         |
| Auth            | `jsonwebtoken`, `bcryptjs`         |
| Build           | `tsup` (bundled ESM output)        |
| Dev server      | `tsx watch`                        |
| Hosting         | Vercel                             |

## Interview Videos

| Topic                    | Link                                                                                          |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| JWT workflow             | [Watch on Google Drive](https://drive.google.com/file/d/1O0rFGPEr3hh96FMGq7xAjjly3bnoXHGI/view?usp=sharing) |
| Role-based access control | [Watch on Google Drive](https://drive.google.com/file/d/1vL-xjrZldDfKUBONTBDo7o0fhH6yCWES/view?usp=sharing) |

## Project Structure

```
src/
├── app.ts                    # Express app, middleware and route mounting
├── server.ts                 # Entry point: initialises the DB and starts the server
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

- Node.js 20 or later
- npm
- A PostgreSQL database (local, or hosted such as Neon or Supabase)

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

| Variable         | Description                                  | Example                                             |
| ---------------- | -------------------------------------------- | --------------------------------------------------- |
| `PORT`           | Port the server listens on                   | `8000`                                              |
| `DATABASE_URL`   | PostgreSQL connection string                 | `postgresql://user:password@localhost:5432/eventhive` |
| `JWT_SECRET`     | Secret used to sign and verify JWTs          | any long random string                              |
| `JWT_EXPIRES_IN` | Token lifetime                               | `7d`                                                |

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

### `users`

| Column       | Type         | Notes                                              |
| ------------ | ------------ | -------------------------------------------------- |
| `id`         | SERIAL       | Primary key                                        |
| `name`       | VARCHAR(255) | Required                                           |
| `email`      | VARCHAR(255) | Required, unique                                   |
| `password`   | VARCHAR(255) | bcrypt hash                                        |
| `role`       | VARCHAR(50)  | `attendee` or `organizer`; defaults to `attendee`  |
| `created_at` | TIMESTAMPTZ  | Defaults to `NOW()`                                |
| `updated_at` | TIMESTAMPTZ  | Defaults to `NOW()`                                |

### `events`

| Column            | Type          | Notes                                    |
| ----------------- | ------------- | ---------------------------------------- |
| `id`              | SERIAL        | Primary key                              |
| `title`           | VARCHAR(255)  | Required                                 |
| `description`     | TEXT          | Required                                 |
| `category`        | VARCHAR(50)   | Required                                 |
| `date`            | TIMESTAMPTZ   | Required                                 |
| `location`        | VARCHAR(255)  | Required                                 |
| `total_seats`     | INT           | Must be greater than 0                   |
| `available_seats` | INT           | Between 0 and `total_seats`              |
| `price`           | NUMERIC(10,2) | Must be 0 or more                        |
| `organizer_id`    | INT           | References `users(id)`                   |
| `created_at`      | TIMESTAMPTZ   | Defaults to `NOW()`                      |
| `updated_at`      | TIMESTAMPTZ   | Defaults to `NOW()`                      |

### `bookings`

| Column           | Type          | Notes                                                       |
| ---------------- | ------------- | ----------------------------------------------------------- |
| `id`             | SERIAL        | Primary key                                                 |
| `event_id`       | INT           | References `events(id)`, deleted when the event is deleted  |
| `attendee_id`    | INT           | References `users(id)`                                      |
| `tickets_booked` | INT           | Must be greater than 0                                      |
| `total_price`    | NUMERIC(10,2) | `price × tickets_booked`                                    |
| `status`         | VARCHAR(50)   | `confirmed` or `cancelled`; defaults to `confirmed`         |
| `created_at`     | TIMESTAMPTZ   | Defaults to `NOW()`                                         |
| `updated_at`     | TIMESTAMPTZ   | Defaults to `NOW()`                                         |

## Authentication & Roles

1. Register with `POST /api/v1/auth/signup`.
2. Log in with `POST /api/v1/auth/login` to receive a JWT. The token payload contains `user_id` and `role`.
3. Send the token on protected routes in the `Authorization` header:

```http
Authorization: Bearer <token>
```

The raw token without the `Bearer ` prefix is also accepted.

| Role        | Can do                                                                      |
| ----------- | --------------------------------------------------------------------------- |
| Public      | Browse, search and view events                                              |
| `attendee`  | Everything public, plus book, list and cancel their own bookings            |
| `organizer` | Everything an attendee can, plus create, update and delete their own events. Organizers cannot book their own events. |

## Response Format

**Success**

```json
{
  "success": true,
  "message": "Human-readable message",
  "data": { }
}
```

**Error**

```json
{
  "status": false,
  "message": "Validation Error",
  "errors": [
    { "field": "email", "message": "email is required" }
  ]
}
```

The `errors` array is only present for validation errors.

## API Endpoints

Base URL: `https://eventhive-umber.vercel.app/api/v1` (or `http://localhost:8000/api/v1` locally)

| Method   | Endpoint                | Access               | Description                      |
| -------- | ----------------------- | -------------------- | -------------------------------- |
| `POST`   | `/auth/signup`          | Public               | Register a new user              |
| `POST`   | `/auth/login`           | Public               | Log in and receive a JWT         |
| `GET`    | `/events`               | Public               | List all events, with search     |
| `GET`    | `/events/:id`           | Public               | Get one event with its organizer |
| `POST`   | `/events`               | Organizer            | Create an event                  |
| `PATCH`  | `/events/:id`           | Organizer (owner)    | Update an event                  |
| `DELETE` | `/events/:id`           | Organizer (owner)    | Delete an event                  |
| `POST`   | `/bookings`             | Attendee, Organizer  | Book tickets                     |
| `GET`    | `/bookings`             | Attendee, Organizer  | List the caller's bookings       |
| `DELETE` | `/bookings/:id/cancel`  | Attendee, Organizer (owner) | Cancel a booking          |

---

### Auth

#### Register a user

`POST /api/v1/auth/signup`

**Request body**

| Field      | Type   | Required | Notes                                                  |
| ---------- | ------ | -------- | ------------------------------------------------------ |
| `name`     | string | Yes      |                                                        |
| `email`    | string | Yes      | Must be unique                                         |
| `password` | string | Yes      | Stored as a bcrypt hash                                |
| `role`     | string | No       | `attendee` (default) or `organizer`                    |

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "secret123",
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
    "name": "Jane Doe",
    "email": "jane@example.com",
    "role": "organizer",
    "created_at": "2026-12-01T10:00:00.000Z",
    "updated_at": "2026-12-01T10:00:00.000Z"
  }
}
```

**Errors**

| Status | Message                    | Cause                           |
| ------ | -------------------------- | ------------------------------- |
| 400    | `Validation Error`         | `name`, `email` or `password` missing |
| 409    | `Email already registered` | Email is already in use         |

#### Log in

`POST /api/v1/auth/login`

**Request body**

| Field      | Type   | Required |
| ---------- | ------ | -------- |
| `email`    | string | Yes      |
| `password` | string | Yes      |

```json
{
  "email": "jane@example.com",
  "password": "secret123"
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
      "name": "Jane Doe",
      "email": "jane@example.com",
      "role": "organizer"
    }
  }
}
```

**Errors**

| Status | Message                     | Cause                                |
| ------ | --------------------------- | ------------------------------------ |
| 400    | `Validation Error`          | `email` or `password` missing        |
| 401    | `Invalid email or password` | No user with that email, or wrong password |

---

### Events

#### List all events

`GET /api/v1/events`

Returns every event, newest first.

**Query parameters**

| Parameter | Type   | Required | Description                                                         |
| --------- | ------ | -------- | ------------------------------------------------------------------- |
| `search`  | string | No       | Case-insensitive partial match against `title` or `description`     |

```bash
curl "https://eventhive-umber.vercel.app/api/v1/events?search=music"
```

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Events retrieved successfully",
  "data": [
    {
      "id": 1,
      "title": "Summer Music Festival",
      "description": "An open-air music festival.",
      "category": "music",
      "date": "2027-06-15T18:00:00.000Z",
      "location": "Dhaka",
      "total_seats": 500,
      "available_seats": 498,
      "price": "25.00",
      "organizer_id": 1,
      "created_at": "2026-12-01T10:05:00.000Z",
      "updated_at": "2026-12-01T10:30:00.000Z"
    }
  ]
}
```

**Errors**

| Status | Message                        | Cause                                  |
| ------ | ------------------------------ | -------------------------------------- |
| 400    | `Search must be a text value`  | `search` was sent more than once or as an object |

#### Get a single event

`GET /api/v1/events/:id`

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Events retrieved successfully",
  "data": {
    "id": 1,
    "title": "Summer Music Festival",
    "description": "An open-air music festival.",
    "category": "music",
    "date": "2027-06-15T18:00:00.000Z",
    "location": "Dhaka",
    "total_seats": 500,
    "available_seats": 498,
    "price": "25.00",
    "organizer_id": 1,
    "organizer": {
      "id": 1,
      "name": "Jane Doe",
      "email": "jane@example.com"
    },
    "created_at": "2026-12-01T10:05:00.000Z",
    "updated_at": "2026-12-01T10:30:00.000Z"
  }
}
```

**Errors**

| Status | Message           | Cause                    |
| ------ | ----------------- | ------------------------ |
| 404    | `Event not found` | No event with that `id`  |

#### Create an event

`POST /api/v1/events` · **Organizer only**

`available_seats` is set to `total_seats` on creation. `organizer_id` is taken from the token.

**Request body**

| Field         | Type              | Required |
| ------------- | ----------------- | -------- |
| `title`       | string            | Yes      |
| `description` | string            | Yes      |
| `category`    | string            | Yes      |
| `date`        | ISO 8601 datetime | Yes      |
| `location`    | string            | Yes      |
| `total_seats` | integer (> 0)     | Yes      |
| `price`       | number (> 0)      | Yes      |

```json
{
  "title": "Summer Music Festival",
  "description": "An open-air music festival.",
  "category": "music",
  "date": "2027-06-15T18:00:00Z",
  "location": "Dhaka",
  "total_seats": 500,
  "price": 25
}
```

**Response `201 Created`**

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "Summer Music Festival",
    "description": "An open-air music festival.",
    "category": "music",
    "date": "2027-06-15T18:00:00.000Z",
    "location": "Dhaka",
    "total_seats": 500,
    "available_seats": 500,
    "price": "25.00",
    "organizer_id": 1,
    "created_at": "2026-12-01T10:05:00.000Z",
    "updated_at": "2026-12-01T10:05:00.000Z"
  }
}
```

**Errors**

| Status | Message                       | Cause                              |
| ------ | ----------------------------- | ---------------------------------- |
| 400    | `Validation Error`            | One or more required fields missing |
| 401    | `Missing/Invalid token`       | No `Authorization` header          |
| 403    | `Caller is not an organizer`  | The caller's role is not `organizer` |

#### Update an event

`PATCH /api/v1/events/:id` · **Organizer only, event owner**

Send any subset of the fields below. Fields you leave out keep their current values. If `total_seats` changes, `available_seats` is recalculated as `total_seats − tickets already sold`.

**Request body** (at least one field)

| Field         | Type              |
| ------------- | ----------------- |
| `title`       | string            |
| `description` | string            |
| `category`    | string            |
| `date`        | ISO 8601 datetime |
| `location`    | string            |
| `total_seats` | integer           |
| `price`       | number            |

```json
{
  "location": "Chattogram",
  "total_seats": 600
}
```

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Event updated successfully",
  "data": {
    "id": 1,
    "title": "Summer Music Festival",
    "location": "Chattogram",
    "total_seats": 600,
    "available_seats": 598,
    "...": "other event fields"
  }
}
```

**Errors**

| Status | Message                          | Cause                                         |
| ------ | -------------------------------- | --------------------------------------------- |
| 400    | `Empty body`                     | None of the updatable fields were sent        |
| 401    | `Missing/Invalid token`          | No `Authorization` header                     |
| 401    | `Total seats below tickets sold` | New `total_seats` is less than confirmed tickets |
| 403    | `Caller is not an organizer`     | The caller's role is not `organizer`          |
| 403    | `Not the owner`                  | The event belongs to another organizer        |
| 404    | `Event not found`                | No event with that `id`                       |

#### Delete an event

`DELETE /api/v1/events/:id` · **Organizer only, event owner**

An event can only be deleted if it has no confirmed bookings. Its cancelled bookings are deleted with it.

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Event deleted successfully",
  "data": null
}
```

**Errors**

| Status | Message                        | Cause                                    |
| ------ | ------------------------------ | ---------------------------------------- |
| 400    | `Event has confirmed bookings` | The event still has confirmed bookings   |
| 401    | `Missing/Invalid token`        | No `Authorization` header                |
| 403    | `Caller is not an organizer`   | The caller's role is not `organizer`     |
| 403    | `Not the owner`                | The event belongs to another organizer   |
| 404    | `Event not found`              | No event with that `id`                  |

---

### Bookings

#### Book tickets

`POST /api/v1/bookings` · **Attendee or Organizer**

`total_price` is calculated as `event price × tickets_booked`. The seat update and the booking insert run in one transaction.

**Request body**

| Field            | Type          | Required |
| ---------------- | ------------- | -------- |
| `event_id`       | integer       | Yes      |
| `tickets_booked` | integer (> 0) | Yes      |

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
    "total_price": "50.00",
    "status": "confirmed",
    "created_at": "2026-12-01T10:30:00.000Z",
    "updated_at": "2026-12-01T10:30:00.000Z"
  }
}
```

**Errors**

| Status | Message                                                     | Cause                                          |
| ------ | ----------------------------------------------------------- | ---------------------------------------------- |
| 400    | `Validation Error`                                          | `event_id` or `tickets_booked` missing         |
| 400    | `Cannot book tickets for an event that has already passed`  | The event date is in the past                  |
| 400    | `Sold Out / Insufficient seats`                             | Not enough seats left                          |
| 400    | `Not enough seats available`                                | Seats ran out during the transaction           |
| 401    | `Missing/Invalid token`                                     | No `Authorization` header                      |
| 403    | `Organizers cannot book tickets for their own events`       | The caller organizes this event                |
| 404    | `Event not found`                                           | No event with that `event_id`                  |

#### List my bookings

`GET /api/v1/bookings` · **Attendee or Organizer**

Returns the caller's bookings, newest first, each with a summary of its event.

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
        "title": "Summer Music Festival",
        "date": "2027-06-15T18:00:00+00:00",
        "location": "Dhaka"
      },
      "tickets_booked": 2,
      "total_price": "50.00",
      "status": "confirmed",
      "created_at": "2026-12-01T10:30:00.000Z"
    }
  ]
}
```

**Errors**

| Status | Message                 | Cause                     |
| ------ | ----------------------- | ------------------------- |
| 401    | `Missing/Invalid token` | No `Authorization` header |

#### Cancel a booking

`DELETE /api/v1/bookings/:id/cancel` · **Attendee or Organizer, booking owner**

Sets the booking's status to `cancelled` and returns its tickets to the event's `available_seats`, in one transaction. The booking row is kept.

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
    "total_price": "50.00",
    "status": "cancelled",
    "created_at": "2026-12-01T10:30:00.000Z",
    "updated_at": "2026-12-01T11:00:00.000Z"
  }
}
```

**Errors**

| Status | Message                           | Cause                                 |
| ------ | --------------------------------- | ------------------------------------- |
| 400    | `Event already passed`            | The event date is in the past         |
| 401    | `Missing/Invalid token`           | No `Authorization` header             |
| 403    | `Booking belongs to another user` | The caller does not own this booking  |
| 404    | `Booking not found`               | No booking with that `id`             |
| 409    | `Already cancelled`               | The booking is already cancelled      |

---

## Deployment

The API is deployed on Vercel at **https://eventhive-umber.vercel.app/**.

`tsup` bundles `src/server.ts` into a single ESM file at `dist/server.js`, and [vercel.json](vercel.json) routes every request to that file through `@vercel/node`. To deploy a new version:

1. Run `npm run build` so `dist/server.js` is up to date.
2. Set `DATABASE_URL`, `JWT_SECRET` and `JWT_EXPIRES_IN` in the Vercel project's environment variables.
3. Deploy with `vercel --prod`, or push to the connected Git branch.

## Author

**oliullahakib**
