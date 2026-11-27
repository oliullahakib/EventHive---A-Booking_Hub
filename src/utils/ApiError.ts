export interface IErrors {
  field: string;
  message: string;
}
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
