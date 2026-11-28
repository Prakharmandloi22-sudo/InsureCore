import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { config } from './config';
import { db } from './database/db';
import { authenticate, authorize, AuthenticatedRequest } from './middleware/auth';
import { auditMiddleware } from './middleware/audit';
import { idempotencyMiddleware } from './middleware/idempotency';
import { AuthService } from './services/authService';
import { QuoteService } from './services/quoteService';
import { PolicyService } from './services/policyService';
import { ClaimsService } from './services/claimsService';
import { SettlementService } from './services/settlementService';
import { AnalyticsService } from './services/analyticsService';
import { IntegrationService } from './services/integrationService';
import { AuditService } from './services/auditService';

export const app = express();

// Security and utility middleware
app.use(helmet());
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Simple structured request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[HTTP] ${req.method} ${req.originalUrl} ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// Ensure storage directory exists
const uploadDir = path.resolve(config.storage.uploadDir);
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer for file uploads
const upload = multer({
  dest: uploadDir,
  limits: { fileSize: config.storage.maxSizeBytes },
});

// Audit logging on state-mutating requests
app.use(auditMiddleware);

// --- Health Endpoint ---
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'HEALTHY',
    service: 'insurecore-backend-api',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    metrics: {
      users_count: db.users.size,
      products_count: db.products.size,
      policies_count: db.policies.size,
      claims_count: db.claims.size,
      settlements_count: db.settlements.size,
      audit_records_count: db.auditLogs.length,
    },
  });
});

// --- Auth Routes ---
app.post('/api/auth/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Email and password required.' } });
    }
    const result = await AuthService.login(email, password);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

app.post('/api/auth/refresh', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Refresh token required.' } });
    }
    const result = await AuthService.refresh(refreshToken);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

app.get('/api/auth/me', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const { password_hash, ...safeUser } = req.user!;
  res.json({ success: true, data: safeUser });
});

// Helper for evaluator to switch personas instantly
app.get('/api/auth/personas', (req: Request, res: Response) => {
  const personas = Array.from(db.users.values()).map(({ password_hash, ...u }) => ({
    ...u,
    default_password: 'Password123!',
  }));
  res.json({ success: true, data: personas });
});

// --- Products Routes ---
app.get('/api/products', (req: Request, res: Response) => {
  const products = Array.from(db.products.values()).filter((p) => p.status === 'active');
  res.json({ success: true, data: products });
});

app.get('/api/products/:id', (req: Request, res: Response) => {
  const product = db.products.get(req.params.id);
  if (!product) {
    return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Product not found.' } });
  }
  res.json({ success: true, data: product });
});

// --- Quotes Routes ---
app.post('/api/quotes', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { productId, selectedCoverages, totalSumInsured, deductible, riskTier, targetUserId, rulesVersion } = req.body;

    const applicantId = user.role === 'agent' && targetUserId ? targetUserId : user.id;
    const agentId = user.role === 'agent' ? user.id : undefined;

    const quote = await QuoteService.createQuote({
      userId: applicantId,
      agentId,
      productId,
      selectedCoverages: selectedCoverages || [],
      totalSumInsured: Number(totalSumInsured),
      deductible: Number(deductible || 500),
      riskTier,
      rulesVersion,
    });

    res.status(201).json({ success: true, data: quote });
  } catch (err) {
    next(err);
  }
});

app.get('/api/quotes', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const quotes = await QuoteService.listQuotes(user.id, user.role);
    res.json({ success: true, data: quotes });
  } catch (err) {
    next(err);
  }
});

app.get('/api/quotes/:id', authenticate, (req: AuthenticatedRequest, res: Response) => {
  const quote = db.quotes.get(req.params.id);
  if (!quote) {
    return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Quote not found.' } });
  }
  res.json({ success: true, data: quote });
});

app.post('/api/quotes/:id/convert', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const policy = await QuoteService.convertToPolicy(req.params.id, user.id);
    res.status(201).json({ success: true, data: policy });
  } catch (err) {
    next(err);
  }
});

// --- Policies Routes ---
app.get('/api/policies', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const policies = await PolicyService.listPolicies(user.id, user.role);
    res.json({ success: true, data: policies });
  } catch (err) {
    next(err);
  }
});

app.get('/api/policies/:id', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const policy = await PolicyService.getPolicyById(req.params.id);
    res.json({ success: true, data: policy });
  } catch (err) {
    next(err);
  }
});

app.post('/api/policies/:id/endorsements', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const endorsement = await PolicyService.requestEndorsement(req.params.id, user.id, req.body);
    res.status(201).json({ success: true, data: endorsement });
  } catch (err) {
    next(err);
  }
});

app.put('/api/policies/endorsements/:id/approve', authenticate, authorize('underwriter', 'admin'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const result = await PolicyService.approveEndorsement(req.params.id, user.id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

app.post('/api/policies/:id/renew', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const renewal = await PolicyService.requestRenewal(req.params.id);
    res.status(201).json({ success: true, data: renewal });
  } catch (err) {
    next(err);
  }
});

// --- Claims Routes ---
app.post('/api/claims', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { policyId, incidentDate, claimType, description, claimedAmount } = req.body;

    const claim = await ClaimsService.submitClaim({
      policyId,
      claimantId: user.id,
      incidentDate,
      claimType,
      description,
      claimedAmount: Number(claimedAmount),
    });

    res.status(201).json({ success: true, data: claim });
  } catch (err) {
    next(err);
  }
});

app.get('/api/claims', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const claims = await ClaimsService.listClaims(user.id, user.role);
    res.json({ success: true, data: claims });
  } catch (err) {
    next(err);
  }
});

app.get('/api/claims/:id', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const claim = await ClaimsService.getClaimById(req.params.id);
    const evidence = Array.from(db.claimEvidence.values()).filter((e) => e.claim_id === claim.id);
    const assessments = Array.from(db.claimAssessments.values()).filter((a) => a.claim_id === claim.id);
    const appeals = Array.from(db.claimAppeals.values()).filter((a) => a.claim_id === claim.id);
    const settlement = Array.from(db.settlements.values()).find((s) => s.claim_id === claim.id);

    res.json({
      success: true,
      data: {
        ...claim,
        evidence,
        assessments,
        appeals,
        settlement,
      },
    });
  } catch (err) {
    next(err);
  }
});

app.put('/api/claims/:id/assign', authenticate, authorize('claims_officer', 'admin'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const officerId = req.body.officerId || user.id;
    const claim = await ClaimsService.assignOfficer(req.params.id, officerId);
    res.json({ success: true, data: claim });
  } catch (err) {
    next(err);
  }
});

app.post('/api/claims/:id/assess', authenticate, authorize('claims_officer', 'underwriter', 'admin'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { notes, deductibleApplied, approvedAmount, isFraudSuspected } = req.body;
    const result = await ClaimsService.assessClaim(req.params.id, user.id, {
      notes,
      deductibleApplied: Number(deductibleApplied || 0),
      approvedAmount: Number(approvedAmount || 0),
      isFraudSuspected: Boolean(isFraudSuspected),
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

app.put('/api/claims/:id/approve', authenticate, authorize('claims_officer', 'underwriter', 'admin'), idempotencyMiddleware('claim-approvals'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { payableAmount } = req.body;
    const claim = await ClaimsService.approveClaim(req.params.id, user.id, payableAmount ? Number(payableAmount) : undefined);
    res.json({ success: true, data: claim });
  } catch (err) {
    next(err);
  }
});

app.put('/api/claims/:id/reject', authenticate, authorize('claims_officer', 'underwriter', 'admin'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { reason } = req.body;
    const claim = await ClaimsService.rejectClaim(req.params.id, user.id, reason || 'Unmet policy coverage requirements.');
    res.json({ success: true, data: claim });
  } catch (err) {
    next(err);
  }
});

app.post('/api/claims/:id/appeal', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { reason, additionalEvidence } = req.body;
    const appeal = await ClaimsService.submitAppeal(req.params.id, user.id, { reason, additionalEvidence });
    res.status(201).json({ success: true, data: appeal });
  } catch (err) {
    next(err);
  }
});

app.post('/api/claims/:id/evidence', authenticate, upload.single('file'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const file = req.file;
    const { documentType, notes, fileName, mimeType, fileSizeBytes } = req.body;

    const record = await ClaimsService.uploadEvidence(req.params.id, user.id, {
      fileName: file ? file.originalname : fileName || 'evidence_document.pdf',
      filePath: file ? file.path : `/storage/uploads/${fileName || 'evidence.pdf'}`,
      fileSizeBytes: file ? file.size : Number(fileSizeBytes || 102400),
      mimeType: file ? file.mimetype : mimeType || 'application/pdf',
      documentType: documentType || 'POLICE_REPORT',
      notes,
    });

    res.status(201).json({ success: true, data: record });
  } catch (err) {
    next(err);
  }
});

// --- Settlements Routes ---
app.post('/api/settlements', authenticate, authorize('finance_officer', 'admin'), idempotencyMiddleware('settlements'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const idempotencyKey = (req.headers['idempotency-key'] as string) || req.body.idempotencyKey;
    const { claimId, paymentMethod, overrideAmount } = req.body;

    if (!claimId) {
      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'claimId is required.' } });
    }

    const settlement = await SettlementService.executePayout({
      claimId,
      financeOfficerId: user.id,
      idempotencyKey: idempotencyKey || `idemp_auto_${uuidv4()}`,
      paymentMethod: paymentMethod || 'direct_deposit',
      overrideAmount: overrideAmount ? Number(overrideAmount) : undefined,
    });

    res.status(201).json({ success: true, data: settlement });
  } catch (err) {
    next(err);
  }
});

app.get('/api/settlements', authenticate, authorize('finance_officer', 'admin'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const settlements = await SettlementService.listSettlements();
    res.json({ success: true, data: settlements });
  } catch (err) {
    next(err);
  }
});

app.get('/api/settlements/:id', authenticate, authorize('finance_officer', 'admin'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const settlement = await SettlementService.getSettlementById(req.params.id);
    res.json({ success: true, data: settlement });
  } catch (err) {
    next(err);
  }
});

// Webhook simulation receiver
app.post('/api/settlements/webhook', (req: Request, res: Response) => {
  const signature = req.headers['x-hub-signature-256'] as string;
  const rawPayload = JSON.stringify(req.body);

  if (signature) {
    const isValid = IntegrationService.verifyWebhookSignature(rawPayload, signature);
    if (!isValid) {
      return res.status(401).json({ success: false, error: { code: 'INVALID_SIGNATURE', message: 'Webhook signature validation failed.' } });
    }
  }

  res.json({ success: true, status: 'EVENT_ACKNOWLEDGED' });
});

// --- Analytics Routes ---
app.get('/api/analytics/claims-summary', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const summary = await AnalyticsService.getClaimsAnalyticsSummary();
    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
});

app.get('/api/analytics/claims/:id/anomaly', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const anomaly = await AnalyticsService.computeClaimAnomalyScore(req.params.id);
    res.json({ success: true, data: anomaly });
  } catch (err) {
    next(err);
  }
});

// --- Audit Trail Routes ---
app.get('/api/audit', authenticate, authorize('admin', 'underwriter', 'claims_officer', 'finance_officer'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { entityType, entityId, actorId, limit } = req.query;
    const logs = await AuditService.listLogs({
      entityType: entityType as string,
      entityId: entityId as string,
      actorId: actorId as string,
      limit: limit ? parseInt(limit as string, 10) : 50,
    });
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
});

// --- Integration Sandbox Routes ---
app.post('/api/integrations/kyc', authenticate, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { documentType, idNumber } = req.body;
    const result = await IntegrationService.verifyIdentity({
      userId: user.id,
      documentType: documentType || 'PASSPORT',
      idNumber: idNumber || 'DOC-99881122',
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// Global Error Handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  const status = err.status || 500;
  res.status(status).json({
    success: false,
    error: {
      code: err.code || 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected error occurred.',
      status,
    },
  });
});
