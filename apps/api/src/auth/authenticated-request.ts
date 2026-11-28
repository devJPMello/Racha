import type { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  /** Preenchido pelo `JwtAuthGuard` nas rotas protegidas. */
  userId?: string;
  sessionId?: string;
}
