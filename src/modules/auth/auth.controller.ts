import type { RequestHandler } from "express";
import { authServices } from "./auth.service";
import type { IUser } from "./auth.interface";
import type { IErrors } from "../../utils/ApiError";
import ApiError from "../../utils/ApiError";
import sendResponse from "../../utils/sendResponse";

const registerUser:RequestHandler=async(req,res)=>{
    const body:IUser = req.body
    const errors:IErrors[] = []
    if(!body.name){
        errors.push({field:"name",message:"name is required"})
    }
     if(!body.email){
          errors.push({field:"email",message:"email is required"})
    }
    if(!body.password){
        errors.push({field:"password",message:"password is required"}) 
    }
    if(errors.length>0){
        throw new ApiError(400,"Validation Error",errors)
    }
    const result = await authServices.registerUserIntoDB(req.body)
   
    sendResponse(res,201,"User registered successfully",result)
}

export const authController = {
    registerUser
}