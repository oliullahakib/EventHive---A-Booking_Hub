import type { NextFunction, Request, Response } from "express";

const globalErrorHandler = async(err:any,req:Request,res:Response,next:NextFunction)=>{
let statusCode = err.statusCode || 500
let message = err.message || "Internal Server Error"
res.status(statusCode).json({status:false,message,errors:err})
}

export default globalErrorHandler