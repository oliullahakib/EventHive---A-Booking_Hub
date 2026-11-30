import dotenv from "dotenv"
import path from "path"
dotenv.config({path:path.join(process.cwd(),".env")})
export const config = {
    port: process.env.PORT,
    connection_string:process.env.DATABASE_URL,
    jwt_secret:process.env.JWT_SECRET as string,
    expires_in:process.env.JWT_EXPIRES_IN as string
}