import request from 'supertest';
import { app } from '../src/app';
import { db } from '../src/database/db';

describe('Assessment 02 & 03 - Quotes, Policies, Endorsements, and Renewals', () => {
  let agentToken: string;
  let policyholderToken: string;
  let underwriterToken: string;

  beforeEach(async () => {
    db.reset();
    const r1 = await request(app).post('/api/auth/login').send({ email: 'agent@insurecore.io', password: 'Password123!' });
    agentToken = r1.body.data.token;
    const r2 = await request(app).post('/api/auth/login').send({ email: 'policyholder1@insurecore.io', password: 'Password123!' });
    policyholderToken = r2.body.data.token;
    const r3 = await request(app).post('/api/auth/login').send({ email: 'underwriter@insurecore.io', password: 'Password123!' });
    underwriterToken = r3.body.data.token;
  });

  it('allows agent to generate a valid quote for auto comprehensive insurance', async () => {
    const res = await request(app)
      .post('/api/quotes')
      .set('Authorization', `Bearer ${agentToken}`)
      .send({
        productId: 'prd_auto_comp',
        targetUserId: 'usr_holder_01',
        totalSumInsured: 60000,
        deductible: 500,
        riskTier: 'preferred',
        selectedCoverages: [{ code: 'AUTO_COLLISION', limit: 60000 }]
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.quote_number).toMatch(/^QTE-2026-/);
    expect(res.body.data.calculated_premium).toBeGreaterThan(0);
  });

  it('rejects quote creation when sum insured is outside allowable product limits', async () => {
    const res = await request(app)
      .post('/api/quotes')
      .set('Authorization', `Bearer ${agentToken}`)
      .send({
        productId: 'prd_auto_comp',
        totalSumInsured: 5000, // Below min limit of $10,000
        deductible: 500
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_COVERAGE_LIMIT');
  });

  it('converts an approved quote into an active policy', async () => {
    // 1. Create quote
    const qRes = await request(app)
      .post('/api/quotes')
      .set('Authorization', `Bearer ${policyholderToken}`)
      .send({
        productId: 'prd_auto_comp',
        totalSumInsured: 40000,
        deductible: 500
      });
    const quoteId = qRes.body.data.id;

    // 2. Convert to policy
    const pRes = await request(app)
      .post(`/api/quotes/${quoteId}/convert`)
      .set('Authorization', `Bearer ${underwriterToken}`);

    expect(pRes.status).toBe(201);
    expect(pRes.body.success).toBe(true);
    expect(pRes.body.data.status).toBe('active');
    expect(pRes.body.data.policy_number).toContain('POL-');

    // 3. Duplicate conversion fails
    const dupRes = await request(app)
      .post(`/api/quotes/${quoteId}/convert`)
      .set('Authorization', `Bearer ${underwriterToken}`);
    expect(dupRes.status).toBe(400);
    expect(dupRes.body.error.code).toBe('QUOTE_ALREADY_CONVERTED');
  });

  it('handles policy endorsements and underwriter approval', async () => {
    // Request endorsement to increase coverage
    const endRes = await request(app)
      .post('/api/policies/pol_001/endorsements')
      .set('Authorization', `Bearer ${policyholderToken}`)
      .send({
        endorsementType: 'coverage_increase',
        changes: { total_sum_insured: 75000 },
        effectiveDate: '2026-06-01',
        premiumDelta: 200
      });

    expect(endRes.status).toBe(201);
    expect(endRes.body.data.status).toBe('requested');
    const endorsementId = endRes.body.data.id;

    // Underwriter approves endorsement
    const appRes = await request(app)
      .put(`/api/policies/endorsements/${endorsementId}/approve`)
      .set('Authorization', `Bearer ${underwriterToken}`);

    expect(appRes.status).toBe(200);
    expect(appRes.body.data.status).toBe('approved');

    // Policy updated
    const polRes = await request(app)
      .get('/api/policies/pol_001')
      .set('Authorization', `Bearer ${policyholderToken}`);
    expect(polRes.body.data.total_sum_insured).toBe(75000);
    expect(polRes.body.data.annual_premium).toBe(1450); // 1250 + 200
  });

  it('calculates automated annual renewal offers', async () => {
    const res = await request(app)
      .post('/api/policies/pol_001/renew')
      .set('Authorization', `Bearer ${policyholderToken}`);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.renewal_premium).toBeGreaterThan(1250);
    expect(res.body.data.status).toBe('offered');
  });
});
