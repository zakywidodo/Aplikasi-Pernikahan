export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function badRequest(message: string, details?: unknown, code = 'BAD_REQUEST') {
  return new AppError(400, code, message, details);
}

export function unauthorized(message = 'Autentikasi diperlukan', code = 'UNAUTHORIZED') {
  return new AppError(401, code, message);
}

export function forbidden(message = 'Anda tidak memiliki akses ke resource ini', code = 'FORBIDDEN') {
  return new AppError(403, code, message);
}

export function notFound(message = 'Data tidak ditemukan', code = 'NOT_FOUND') {
  return new AppError(404, code, message);
}

export function conflict(message: string, code = 'CONFLICT') {
  return new AppError(409, code, message);
}
