import { pool } from "../../config/db";
import ApiError from "../../utils/ApiError";
import type { IUser } from "./auth.interface";
import bcrypt from "bcryptjs";
const registerUserIntoDB = async (payload: IUser) => {

    const { name, email, password, role } = payload;
    const user = await pool.query(
      `
            SELECT * FROM users WHERE email = $1
            `,
      [email],
    );
    if (user.rows.length) {
      throw new ApiError(409, "User already registered");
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

export const authServices = {
  registerUserIntoDB,
};
