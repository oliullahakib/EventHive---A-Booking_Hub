import express from 'express'
import cors from "cors"
import { authRouter } from './modules/auth/auth.router';
import globalErrorHandler from './middleware/globalErrorHandler';
import { eventRouter } from './modules/events/event.router';
import { bookingRouter } from './modules/bookings/booking.router';
import ApiError from './utils/ApiError';
export const app = express()

// middleware 
app.use(express.json())
app.use(cors({
    origin:["http://localhost:3000"]
}))
app.use((req,res,next)=>{
  if(req.body ===undefined){
    req.body = {}  
  }
  next()
})
//route middleware
app.use("/api/v1/auth",authRouter) 
app.use("/api/v1/events",eventRouter)
app.use("/api/v1/bookings",bookingRouter)
app.get('/', (req, res) => {
  res.send('Welcome to EventHive server!!')
})
app.use((req, res, next) => {
  next(new ApiError(404, "Invalid id"));
})
app.use(globalErrorHandler)

