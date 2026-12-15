import { Request, Response, NextFunction } from 'express';
import { IS_PRODUCTION } from '../config/env.js';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('[Error Occurred]:', err);

  const statusCode = err.statusCode || err.status || 500;
  // Never expose raw internal 5xx details in production
  const message =
    IS_PRODUCTION && statusCode >= 500
      ? 'An unexpected server error occurred. Please try again later.'
      : err.message || 'Internal Server Error';

  res.status(statusCode).json({
    success: false,
    message,
    stack: !IS_PRODUCTION ? err.stack : undefined,
  });
};
