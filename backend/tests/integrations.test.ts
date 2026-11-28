import request from 'supertest';
import { app } from '../src/app';
import { db } from '../src/database/db';
import { IntegrationService } from '../src/services/integrationService';

describe('Assessment 08 - Insurance Integrations & Sandbox Webhooks', () => {
  let policyholderToken: string;

  beforeEach(async () => {
    db.reset();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'policyholder1@insurecore.io', password: 'Password123!' });
    policyholderToken = res.body.data.token;
  });

  it('verifies valid HMAC-SHA256 signature on payment gateway webhook', async () => {
    const payload = JSON.stringify({ event: 'payout.succeeded', transactionId: 'TXN-998811' });
    const signature = IntegrationService.generateWebhookSignature(payload);

    const res = await request(app)
      .post('/api/settlements/webhook')
      .set('x-hub-signature-256', signature)
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('EVENT_ACKNOWLEDGED');
  });

  it('rejects tampered or invalid webhook signature with 401 Unauthorized', async () => {
    const payload = JSON.stringify({ event: 'payout.succeeded', transactionId: 'TXN-998811' });
    const fakeSignature = 'bad_tampered_signature_hash_0000000000000000000000000000000000000000000000000000000000000000';

    const res = await request(app)
      .post('/api/settlements/webhook')
      .set('x-hub-signature-256', fakeSignature)
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_SIGNATURE');
  });

  it('simulates KYC identity verification sandbox with automatic score', async () => {
    const res = await request(app)
      .post('/api/integrations/kyc')
      .set('Authorization', `Bearer ${policyholderToken}`)
      .send({
        documentType: 'PASSPORT',
        idNumber: 'P-9812401'
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('VERIFIED');
    expect(res.body.data.confidenceScore).toBeGreaterThanOrEqual(0.85);
  });

  it('allows evidence upload with MIME type and SHA256 integrity hash calculation', async () => {
    const res = await request(app)
      .post('/api/claims/clm_001/evidence')
      .set('Authorization', `Bearer ${policyholderToken}`)
      .send({
        fileName: 'repair_estimate_mechanic.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 420000,
        documentType: 'REPAIR_ESTIMATE',
        notes: 'Detailed quote from authorized dealership body shop.'
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.file_hash).toMatch(/^sha256_/);
    expect(res.body.data.status).toBe('pending_review');
  });
});
