import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { AppError } from '../utils/errors';
import { env } from '../config/env';

interface PgLikeError {
  code?: string;
  detail?: string;
  constraint?: string;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `Ukuran file maksimal ${env.MAX_UPLOAD_SIZE_MB}MB`
        : `Gagal mengunggah file: ${err.message}`;
    res.status(400).json({
      success: false,
      error: {
        code: 'UPLOAD_ERROR',
        message,
      },
    });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Format JSON pada request body tidak valid',
      },
    });
    return;
  }

  const pgErr = err as PgLikeError;
  if (pgErr?.code === '23505') {
    res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_ENTRY',
        message: 'Data yang sama sudah terdaftar',
      },
    });
    return;
  }

  if (pgErr?.code === '23503') {
    res.status(400).json({
      success: false,
      error: {
        code: 'FOREIGN_KEY_VIOLATION',
        message: 'Referensi data terkait tidak ditemukan atau masih digunakan',
      },
    });
    return;
  }

  console.error('[Unhandled Error]', err);

  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: env.isProd ? 'Terjadi kesalahan pada server' : (err as Error)?.message || 'Internal Server Error',
    },
  });
}
