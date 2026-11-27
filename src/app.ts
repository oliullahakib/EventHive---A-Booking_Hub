import express from 'express'
import cors from "cors"
import { authRouter } from './modules/auth/auth.router';
import globalErrorHandler from './middleware/globalErrorHandler';
export const app = express()

// middleware 
app.use(express.json())
app.use(cors({
    origin:["http://localhost:3000"]
}))

//route middleware
app.use("/api/v1/auth",authRouter) 

app.get('/', (req, res) => {
  res.send('Hello World!')
})
app.use(globalErrorHandler)

