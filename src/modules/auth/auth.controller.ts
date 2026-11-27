import type { RequestHandler } from "express";

const registerUser:RequestHandler=async(req,res)=>{
try {
    res.status(200).json({
      success: true,
      message: "User registered successfully",
      data: {}
    })
} catch (error:any) {
    console.log(error.message)
}
}

export const authController = {
    registerUser
}