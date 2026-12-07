export class ApiError extends Error {
  status: number;
  field?: string;   
  constructor(status: number, message: string, field?: string) {
    super(message);
    this.status = status;
    this.field = field;
  }
  isNotFound() { return this.status === 404; }
  isUnauthorized() { return this.status === 401; }
}