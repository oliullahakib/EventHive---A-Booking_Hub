import type { NextFunction, Request, Response } from "express";
import ApiError from "../utils/ApiError";
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { config } from "../config";

const auth = (...roles:string[])=>{
    return async(req:Request,res:Response,next:NextFunction)=>{
  try {
      let token = req.headers.authorization
      if(!token){
          throw new ApiError(401,"Missing/Invalid token")
      }
      if(token.split(" ")[0] ==="Bearer"){
        token = token.split(" ")[1]
      }
      const decoded = jwt.verify(token as string,config.jwt_secret) as JwtPayload
      if(!roles.includes(decoded.role)){
          throw new ApiError(403,"Caller is not an organizer")
      }
      req.user = decoded
      next()
  } catch (error:any) {
    if(error instanceof ApiError) throw error
    throw new ApiError(401,"Missing?Invalid token")
  }
}
}

export default auth