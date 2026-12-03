import type { RequestHandler } from "express";
import { authServices } from "./auth.service";
import type { IUser } from "./auth.interface";
import ApiError from "../../utils/ApiError";
import sendResponse from "../../utils/sendResponse";
import type { IErrors } from "../../types";

const registerUser:RequestHandler=async(req,res)=>{
    const body:IUser = req.body ?? {}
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
    if(body.role !== undefined && !["attendee","organizer"].includes(body.role)){
errors.push({field:"role",message:"role must be attendee or organizer"})
    }
    if(errors.length>0){
        throw new ApiError(400,"Validation Error",errors)
    }
    const result = await authServices.registerUserIntoDB(req.body)
   
    sendResponse(res,201,"User registered successfully",result)
}
const loginUser:RequestHandler = async(req,res)=>{
const body=req.body
const errors:IErrors[] = []
if(!body.email){
errors.push({field:"eamil",message:"Email is required"})
}
if(!body.password){
errors.push({field:"password",message:"Password is required"})
}
if(errors.length>0){
    throw new ApiError(400,"Validation Error",errors)
}
const result = await authServices.loginUserIntoDB(body)
sendResponse(res,200,"Login successful",result)
}
export const authController = {
    registerUser,
    loginUser
}