import request from 'supertest';
import { app } from '../src/app';
import { db } from '../src/database/db';

describe('Assessment 07, 12 & Domain Capstone: Concurrency, Idempotency & Duplicate Settlement Prevention', () => {
  let financeToken: string;

  beforeEach(async () => {
    db.reset();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'finance@insurecore.io', password: 'Password123!' });
    financeToken = res.body.data.token;
  });

  it('successfully executes settlement for an approved claim (clm_002)', async () => {
    const res = await request(app)
      .post('/api/settlements')
      .set('Authorization', `Bearer ${financeToken}`)
      .set('Idempotency-Key', 'idemp_settle_clm002_success_1')
      .send({
        claimId: 'clm_002',
        paymentMethod: 'direct_deposit'
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('completed');
    expect(res.body.data.payout_amount).toBe(7500);

    // Verify claim status transitioned to settled
    const claim = db.claims.get('clm_002')!;
    expect(claim.status).toBe('settled');
  });

  it('DOMAINE CAPSTONE GUARANTEE: strictly prevents duplicate payout of the same claim', async () => {
    // 1. First payout executes and succeeds
    const firstPayout = await request(app)
      .post('/api/settlements')
      .set('Authorization', `Bearer ${financeToken}`)
      .set('Idempotency-Key', 'idemp_txn_key_first')
      .send({ claimId: 'clm_002', paymentMethod: 'direct_deposit' });
    expect(firstPayout.status).toBe(201);

    // 2. A second payout attempt for the same claim with a different key is REJECTED!
    const secondPayout = await request(app)
      .post('/api/settlements')
      .set('Authorization', `Bearer ${financeToken}`)
      .set('Idempotency-Key', 'idemp_txn_key_duplicate_attempt')
      .send({ claimId: 'clm_002', paymentMethod: 'direct_deposit' });

    expect(secondPayout.status).toBe(400);
    expect(secondPayout.body.success).toBe(false);
    expect(secondPayout.body.error.code).toBe('CLAIM_ALREADY_SETTLED');
    expect(secondPayout.body.error.message).toContain('Double settlement is strictly prohibited');
  });

  it('returns cached idempotent response when identical Idempotency-Key is replayed', async () => {
    const key = 'idemp_replay_test_key_999';

    // 1. Initial request
    const res1 = await request(app)
      .post('/api/settlements')
      .set('Authorization', `Bearer ${financeToken}`)
      .set('Idempotency-Key', key)
      .send({ claimId: 'clm_002', paymentMethod: 'bank_transfer' });
    expect(res1.status).toBe(201);

    // 2. Replay request
    const res2 = await request(app)
      .post('/api/settlements')
      .set('Authorization', `Bearer ${financeToken}`)
      .set('Idempotency-Key', key)
      .send({ claimId: 'clm_002', paymentMethod: 'bank_transfer' });

    // Returns same payload without error and without creating a second settlement record
    expect(res2.status).toBe(201);
    expect(res2.body.data.id).toBe(res1.body.data.id);
    expect(res2.body.data.transaction_reference).toBe(res1.body.data.transaction_reference);
    expect(res2.body._idempotent_replay).toBe(true);

    // Assert only one settlement exists in database for this claim
    const settlementsForClaim = Array.from(db.settlements.values()).filter((s) => s.claim_id === 'clm_002');
    expect(settlementsForClaim.length).toBe(1);
  });

  it('rejects settlement request if mandatory Idempotency-Key is missing', async () => {
    const res = await request(app)
      .post('/api/settlements')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ claimId: 'clm_002', paymentMethod: 'direct_deposit' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('MISSING_IDEMPOTENCY_KEY');
  });
});
