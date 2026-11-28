import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { db, UserRecord } from '../database/db';

export interface AuthenticatedRequest extends Request {
  user?: UserRecord;
  token?: string;
}

export function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authorization header with Bearer token is required.' }
    });
    return;
  }

  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, config.jwt.secret) as { id: string; role: string };
    const user = db.users.get(payload.id);
    if (!user || user.status !== 'active') {
      res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'User account is inactive or not found.' }
      });
      return;
    }

    req.user = user;
    req.token = token;
    next();
  } catch (err: any) {
    res.status(401).json({
      success: false,
      error: { code: 'INVALID_TOKEN', message: err.name === 'TokenExpiredError' ? 'Token has expired.' : 'Invalid token signature.' }
    });
  }
}

export function authorize(...allowedRoles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required.' }
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Access denied. Role '${req.user.role}' does not possess required permissions for this action. Allowed: [${allowedRoles.join(', ')}]`
        }
      });
      return;
    }

    next();
  };
}

export function authorizeClaimAccess(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = req.user!;
  const claimId = req.params.id || req.body.claim_id;

  if (['admin', 'claims_officer', 'underwriter', 'finance_officer'].includes(user.role)) {
    next();
    return;
  }

  if (!claimId) {
    next();
    return;
  }

  const claim = db.claims.get(claimId);
  if (!claim) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: `Claim '${claimId}' does not exist.` }
    });
    return;
  }

  if (user.role === 'policyholder' && claim.claimant_id !== user.id) {
    res.status(403).json({
      success: false,
      error: { code: 'RECORD_ACCESS_DENIED', message: 'Policyholders may only access their own claim records.' }
    });
    return;
  }

  next();
}

export function authorizePolicyAccess(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = req.user!;
  const policyId = req.params.id;

  if (['admin', 'underwriter', 'claims_officer', 'finance_officer', 'agent'].includes(user.role)) {
    next();
    return;
  }

  if (!policyId) {
    next();
    return;
  }

  const policy = db.policies.get(policyId);
  if (!policy) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: `Policy '${policyId}' does not exist.` }
    });
    return;
  }

  if (user.role === 'policyholder' && policy.policyholder_id !== user.id) {
    res.status(403).json({
      success: false,
      error: { code: 'RECORD_ACCESS_DENIED', message: 'Policyholders may only access their own policies.' }
    });
    return;
  }

  next();
}
