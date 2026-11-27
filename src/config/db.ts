import { Pool } from "pg";
import { config } from ".";

export const pool = new Pool({ connectionString: config.connection_string });
const dbinit = () => {
  try {
    pool.query(`
        CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) CHECK(role IN ('attendee','organizer') ) NOT NULL DEFAULT 'attendee',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
        )
        `);
  } catch (error: any) {
   throw new Error(error.message)
  }
};

export default dbinit;
