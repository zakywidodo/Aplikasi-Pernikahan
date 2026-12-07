import { Request, Response, NextFunction } from 'express';
import { ZodType } from 'zod';
import { badRequest } from '../utils/errors';

interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export function validateRequest(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const errors: Array<{ path: string; message: string }> = [];

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({ path: `params.${issue.path.join('.')}`, message: issue.message });
        }
      } else {
        req.params = result.data as Record<string, string>;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({ path: `query.${issue.path.join('.')}`, message: issue.message });
        }
      } else {
        req.query = result.data as Record<string, string>;
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            path: issue.path.length > 0 ? issue.path.join('.') : 'body',
            message: issue.message,
          });
        }
      } else {
        req.body = result.data;
      }
    }

    if (errors.length > 0) {
      next(badRequest('Validasi data gagal', errors, 'VALIDATION_ERROR'));
      return;
    }

    next();
  };
}
