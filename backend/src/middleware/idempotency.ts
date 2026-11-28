import { Request, Response, NextFunction } from 'express';
import { db } from '../database/db';

export function idempotencyMiddleware(scope: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const idempotencyKey = req.headers['idempotency-key'] as string;
    if (!idempotencyKey) {
      // If endpoint strictly requires idempotency, reject
      if (['settlements', 'claim-approvals'].includes(scope)) {
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_IDEMPOTENCY_KEY',
            message: `An 'Idempotency-Key' header is mandatory for all operations under scope '${scope}'.`
          }
        });
        return;
      }
      next();
      return;
    }

    const existing = db.idempotencyKeys.get(idempotencyKey);
    if (existing) {
      // If it has cached response, return it directly
      if (existing.response_code) {
        res.status(existing.response_code).json({
          ...existing.response_body,
          _idempotent_replay: true
        });
        return;
      }

      // Check if locked
      if (new Date(existing.locked_until) > new Date()) {
        res.status(409).json({
          success: false,
          error: {
            code: 'CONCURRENT_REQUEST',
            message: 'A request with this Idempotency-Key is currently being processed. Please retry shortly.'
          }
        });
        return;
      }
    }

    // Lock key for 30 seconds
    const lockedUntil = new Date(Date.now() + 30000).toISOString();
    db.idempotencyKeys.set(idempotencyKey, {
      key: idempotencyKey,
      scope,
      response_code: 0,
      response_body: null,
      locked_until: lockedUntil,
      created_at: new Date().toISOString()
    });

    // Intercept response to store
    const originalSend = res.send.bind(res);
    res.send = (body: any) => {
      try {
        const parsed = typeof body === 'string' ? JSON.parse(body) : body;
        db.idempotencyKeys.set(idempotencyKey, {
          key: idempotencyKey,
          scope,
          response_code: res.statusCode,
          response_body: parsed,
          locked_until: new Date().toISOString(),
          created_at: new Date().toISOString()
        });
      } catch (err) {
        // ignore parse error
      }
      return originalSend(body);
    };

    next();
  };
}
