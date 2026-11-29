import type { IErrors } from "../types";

class ApiError extends Error {
  constructor(
    public statusCode: number,
    message: string,
   public errors?: IErrors[],
  ) {
    super(message);
    this.statusCode=statusCode;
    this.errors = errors
  }
}

export default ApiError
