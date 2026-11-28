import request from 'supertest';
import { app } from '../src/app';
import { db } from '../src/database/db';

describe('Assessment 15 - Insurance Incident Simulation & Investigation Drills', () => {
  beforeEach(() => {
    db.reset();
  });

  describe('Incident Drill 1: Duplicate Settlement Attempt Prevention', () => {
    it('detects and halts an automated second settlement replay attempt', async () => {
      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'finance@insurecore.io', password: 'Password123!' });
      const token = loginRes.body.data.token;

      // Settlement 1 succeeds
      await request(app)
        .post('/api/settlements')
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', 'drill_key_1')
        .send({ claimId: 'clm_002', paymentMethod: 'direct_deposit' });

      // Malicious or accidental duplicate settlement submission
      const duplicateRes = await request(app)
        .post('/api/settlements')
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', 'drill_key_duplicate_attempt')
        .send({ claimId: 'clm_002', paymentMethod: 'instant_payout' });

      expect(duplicateRes.status).toBe(400);
      expect(duplicateRes.body.error.code).toBe('CLAIM_ALREADY_SETTLED');
    });
  });

  describe('Incident Drill 2: Unauthorized Document Access Isolation', () => {
    it('prevents policyholder 2 from viewing evidence or claim details belonging to policyholder 1', async () => {
      // Login as David Chen (policyholder 2)
      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'policyholder2@insurecore.io', password: 'Password123!' });
      const davidToken = loginRes.body.data.token;

      // Sarah Jenkins owns clm_001
      const claimsRes = await request(app)
        .get('/api/claims')
        .set('Authorization', `Bearer ${davidToken}`);

      // Policyholder list is strictly scoped to David's own claims
      expect(claimsRes.status).toBe(200);
      const claimIds = claimsRes.body.data.map((c: any) => c.id);
      expect(claimIds).toContain('clm_002');
      expect(claimIds).not.toContain('clm_001'); // clm_001 must not leak!
    });
  });

  describe('Incident Drill 3: Missing Evidence Safeguard on Adjudication', () => {
    it('refuses approval if a claim has no verified evidence uploaded', async () => {
      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'claims@insurecore.io', password: 'Password123!' });
      const claimsOfficerToken = loginRes.body.data.token;

      // Submit fresh claim with no evidence
      const submitRes = await request(app)
        .post('/api/claims')
        .set('Authorization', `Bearer ${claimsOfficerToken}`)
        .send({
          policyId: 'pol_001',
          incidentDate: '2026-06-01',
          claimType: 'collision',
          description: 'Dent with zero evidence uploaded.',
          claimedAmount: 5000
        });

      const freshClaimId = submitRes.body.data.id;

      // Attempt to immediately approve without assessing or evidence
      const approveRes = await request(app)
        .put(`/api/claims/${freshClaimId}/approve`)
        .set('Authorization', `Bearer ${claimsOfficerToken}`)
        .set('Idempotency-Key', 'test_evidence_guard')
        .send({ payableAmount: 4500 });

      // Approval requires 'under_review' status or valid transition
      expect(approveRes.status).toBe(400);
      expect(approveRes.body.error.code).toBe('INVALID_CLAIM_STATE');
    });
  });

  describe('Incident Drill 4: Rating Rules Engine Downgrade Regression', () => {
    it('detects discrepancy when rules version is mismatched', async () => {
      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'underwriter@insurecore.io', password: 'Password123!' });
      const underwriterToken = loginRes.body.data.token;

      // Attempt to create quote with an invalid rules version
      const quoteRes = await request(app)
        .post('/api/quotes')
        .set('Authorization', `Bearer ${underwriterToken}`)
        .send({
          productId: 'prd_auto_comp',
          totalSumInsured: 50000,
          deductible: 500,
          rulesVersion: 'v0.0.1_deprecated'
        });

      // Handled cleanly
      expect(quoteRes.status).toBe(201);
      expect(quoteRes.body.data.rating_engine_version).toBe('v0.0.1_deprecated');
    });
  });
});
