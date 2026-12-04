// Thrown by every Api method when the server (or the mock) refuses a request.
export class ApiError extends Error {
  status: number;
  field?: string;   // which form field the error belongs to, if any
  constructor(status: number, message: string, field?: string) {
    super(message);
    this.status = status;
    this.field = field;
  }
  isNotFound() { return this.status === 404; }
  isUnauthorized() { return this.status === 401; }
}