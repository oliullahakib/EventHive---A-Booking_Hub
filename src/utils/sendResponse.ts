import type { Response } from "express";

const sendResponse = async(res:Response,statusCode:number,message:string,data:unknown)=>{
 res.status(200).json({
      success: true,
      message,
      data
    })
}

export default sendResponse