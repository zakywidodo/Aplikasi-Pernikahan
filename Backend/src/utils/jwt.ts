import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export interface JwtPayloadData {
  userId: string;
  email: string;
  weddingId?: string | null;
}

export function signAuthToken(payload: JwtPayloadData): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyAuthToken(token: string): JwtPayloadData {
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (typeof decoded === 'string' || !decoded.userId || !decoded.email) {
    throw new Error('Token payload tidak valid');
  }
  return {
    userId: String(decoded.userId),
    email: String(decoded.email),
    weddingId: decoded.weddingId ? String(decoded.weddingId) : null,
  };
}
