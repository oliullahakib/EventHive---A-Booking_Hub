import { pool } from "../../config/db";
import type { IEvent } from "./event.interface";

const createEventsIntoDB = async(payload:IEvent,organizer_id:number)=>{
    const {title,description,category,date,location,total_seats,price}= payload
    const result = await pool.query(`
        INSERT INTO events(title,description,category,date,location,total_seats,available_seats, price,organizer_id)
        VALUES($1,$2,$3,$4,$5,$6,$6,$7,$8) RETURNING *
        `,[title,description,category,date,location,total_seats,price,organizer_id])
        return result.rows[0]
}
const getAllEventsFromDB = async()=>{
const result = await pool.query(`
    SELECT * FROM events
    `)
    return result.rows
}
export const eventsService = {
    createEventsIntoDB,
    getAllEventsFromDB
}