import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './auth';
import { db } from '../database/db';

export function auditMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  // Only capture state-mutating requests
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const originalJson = res.json.bind(res);
    res.json = (body: any) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const entityType = req.baseUrl.split('/').pop() || 'system';
        const entityId = req.params.id || body?.data?.id || body?.data?.claim_number || body?.data?.policy_number || 'generic';
        
        db.logAudit({
          entity_type: entityType,
          entity_id: String(entityId),
          action: `${req.method}_${req.path.replace(/\//g, '_')}`,
          actor_id: req.user?.id || 'anonymous',
          actor_role: req.user?.role || 'anonymous',
          new_state: body?.data || body,
          ip_address: req.ip || req.socket.remoteAddress || '127.0.0.1',
          user_agent: req.headers['user-agent'] as string || 'unknown'
        });
      }
      return originalJson(body);
    };
  }
  next();
}
