import { pool } from "../../config/db";
import ApiError from "../../utils/ApiError";
import type { IBooking } from "./booking.interface";

const createBookingIntoDB = async(payload:IBooking,user_id:number)=>{
const{ event_id,tickets_booked} = payload
const event = await pool.query(`
    SELECT * FROM events WHERE id = $1
    `,[event_id])
    // i
    if( event.rowCount === 0){
        throw new ApiError(404,"Event not found")
    }
    //ii
    if(event.rows[0].organizer_id === user_id){
        throw new ApiError(403,"Organizers cannot book tickets for their own events")
    }
    //iii
    if(event.rows[0].date <= new Date()){
        throw new ApiError(400,"Cannot book tickets for an event that has already passed")
    }
    //iv
    if(event.rows[0].available_seats < tickets_booked){
        throw new ApiError(400,"Sold Out / Insufficient seats")
    }
    // calculate total price
    let total_price = Number(event.rows[0].price) * tickets_booked
    // vi
    let available_seats = event.rows[0].total_seats-tickets_booked
    const updateEvent = await pool.query(`
        UPDATE events SET available_seats = $1, updated_at = NOW()
        WHERE id = $2 AND available_seats > 0
        RETURNING id 

        `,[available_seats,event_id])

     const booking = await pool.query(`
        INSERT INTO bookings (event_id,attendee_id,tickets_booked,total_price)
        VALUES ($1,$2,$3,$4) RETURNING *
        `,[event_id,user_id,tickets_booked,total_price]) 
        
        return booking.rows[0]
}

export const bookingService = {
    createBookingIntoDB
}