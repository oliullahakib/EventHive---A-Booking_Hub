import type { NextFunction, Request, Response } from "express";

const globalErrorHandler = async(err:any,req:Request,res:Response,next:NextFunction)=>{
let statusCode = err.statusCode || 500
let message = err.message || "Internal Server Error"
let errors = err.errors
res.status(statusCode).json({success:false,message,...(errors && { errors })})
}

export default globalErrorHandler