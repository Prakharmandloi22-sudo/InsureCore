import request from 'supertest';
import { app } from '../src/app';
import { db } from '../src/database/db';

describe('Assessment 07 & 12 - Claims Lifecycle & Policy Boundaries', () => {
  let policyholderToken: string;
  let claimsOfficerToken: string;

  beforeEach(async () => {
    db.reset();
    const r1 = await request(app).post('/api/auth/login').send({ email: 'policyholder1@insurecore.io', password: 'Password123!' });
    policyholderToken = r1.body.data.token;
    const r2 = await request(app).post('/api/auth/login').send({ email: 'claims@insurecore.io', password: 'Password123!' });
    claimsOfficerToken = r2.body.data.token;
  });

  it('submits a valid claim within policy dates and active status', async () => {
    const res = await request(app)
      .post('/api/claims')
      .set('Authorization', `Bearer ${policyholderToken}`)
      .send({
        policyId: 'pol_001',
        incidentDate: '2026-05-15',
        claimType: 'collision',
        description: 'Parking lot low speed collision, front fender dent.',
        claimedAmount: 2200
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('submitted');
    expect(res.body.data.claim_number).toMatch(/^CLM-2026-/);
  });

  it('strictly rejects claims submitted against expired policies (Assessment 12 requirement)', async () => {
    const res = await request(app)
      .post('/api/claims')
      .set('Authorization', `Bearer ${policyholderToken}`)
      .send({
        policyId: 'pol_expired_001',
        incidentDate: '2026-02-10',
        claimType: 'collision',
        description: 'Accident occurred after policy expired.',
        claimedAmount: 1800
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('POLICY_NOT_ACTIVE');
  });

  it('strictly rejects claims with incident dates prior to policy inception', async () => {
    const res = await request(app)
      .post('/api/claims')
      .set('Authorization', `Bearer ${policyholderToken}`)
      .send({
        policyId: 'pol_001', // start_date: 2026-01-01
        incidentDate: '2025-11-20', // before inception!
        claimType: 'collision',
        description: 'Pre-existing damage.',
        claimedAmount: 3000
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INCIDENT_PRE_INCEPTION');
  });

  it('enforces complete adjudication workflow: assess, calculate deductible, and approve', async () => {
    // 1. Claims officer assesses clm_001
    const assessRes = await request(app)
      .post('/api/claims/clm_001/assess')
      .set('Authorization', `Bearer ${claimsOfficerToken}`)
      .send({
        notes: 'Damage inspect matches police report. Deductible of $500 applied.',
        deductibleApplied: 500,
        approvedAmount: 3200,
        isFraudSuspected: false
      });

    expect(assessRes.status).toBe(200);
    expect(assessRes.body.data.claim.status).toBe('under_review');
    expect(assessRes.body.data.assessment.calculated_payable_amount).toBe(2700); // 3200 - 500

    // 2. Claims officer approves claim
    const approveRes = await request(app)
      .put('/api/claims/clm_001/approve')
      .set('Authorization', `Bearer ${claimsOfficerToken}`)
      .set('Idempotency-Key', 'idemp_appr_clm001_test')
      .send({ payableAmount: 2700 });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('approved');
    expect(approveRes.body.data.payable_amount).toBe(2700);
  });

  it('allows policyholder to submit an appeal when a claim is rejected', async () => {
    // 1. Reject claim
    await request(app)
      .put('/api/claims/clm_001/reject')
      .set('Authorization', `Bearer ${claimsOfficerToken}`)
      .send({ reason: 'Initial evidence was incomplete.' });

    // 2. Submit appeal
    const appealRes = await request(app)
      .post('/api/claims/clm_001/appeal')
      .set('Authorization', `Bearer ${policyholderToken}`)
      .send({
        reason: 'New third party dashcam footage proves liability on other driver.',
        additionalEvidence: 'Dashcam footage uploaded.'
      });

    expect(appealRes.status).toBe(201);
    expect(appealRes.body.success).toBe(true);
    expect(appealRes.body.data.status).toBe('pending');

    // 3. Claim status updated to 'appealed'
    const claimRes = await request(app)
      .get('/api/claims/clm_001')
      .set('Authorization', `Bearer ${policyholderToken}`);
    expect(claimRes.body.data.status).toBe('appealed');
  });
});
