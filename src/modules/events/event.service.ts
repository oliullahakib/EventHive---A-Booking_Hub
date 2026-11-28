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
const getSingleEventFromDB = async(id:string)=>{
const result = await pool.query(`
    SELECT  
    e.*,
    u.id AS organizer_user_id,
    u.name AS organizer_name,
    u.email AS organizer_email
    FROM events e
    INNER JOIN users u
    ON e.organizer_id = u.id
    WHERE e.id = $1
    `,[id])
    const row =result.rows[0]
    const {organizer_user_id,organizer_name, organizer_email,created_at,updated_at,...event}=row
    return {
        ...event,
        organizer:{
            id:organizer_user_id,
           name:organizer_name,
           email:organizer_email
        },
        created_at,
        updated_at
    }
}
export const eventsService = {
    createEventsIntoDB,
    getAllEventsFromDB,
    getSingleEventFromDB
}