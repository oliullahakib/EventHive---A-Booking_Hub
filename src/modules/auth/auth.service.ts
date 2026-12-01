import { config } from "../../config";
import { pool } from "../../config/db";
import ApiError from "../../utils/ApiError";
import type { IUser } from "./auth.interface";
import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken"

const registerUserIntoDB = async (payload: IUser) => {

    const { name, email, password, role } = payload;
    const user = await pool.query(
      `
            SELECT * FROM users WHERE email = $1
            `,
      [email],
    );
    if (user.rows.length) {
      throw new ApiError(409, "Email already registered");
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
const loginUserIntoDB = async(payload:{email:string,password:string})=>{
  const {email,password}=payload
  //is user exist
  const user = await pool.query(`
    SELECT * FROM users WHERE email = $1
    `,[email])
    if( user.rowCount ===0){
      throw new ApiError(401,"Invalid email or password")
    }
    const isPasswordValid = await bcrypt.compare(password,user.rows[0].password)
     if(!isPasswordValid){
      throw new ApiError(401,"Invalid email or password")
    }
//create jwt token
const jwtPayload = {user_id:user.rows[0].id,role:user.rows[0].role}
const accessToken = jwt.sign(jwtPayload,config.jwt_secret,{expiresIn:config.expires_in }as SignOptions)
delete user.rows[0].password
delete user.rows[0].created_at
delete user.rows[0].updated_at
return {token:accessToken,user:user.rows[0]}
}
export const authServices = {
  registerUserIntoDB,
  loginUserIntoDB
};
