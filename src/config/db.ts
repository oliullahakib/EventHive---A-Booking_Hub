import { Pool } from "pg";
import { config } from ".";

export const pool = new Pool({ connectionString: config.connection_string });
const dbinit = async() => {
  try {
    //user table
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
    //event table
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
      `)  
      // booking table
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
        `)  

        console.log("Database connected successfully")
  } catch (error: any) {
   throw new Error(error.message)
  }
};

export default dbinit;
