import request from 'supertest';
import { app } from '../src/app';
import { db } from '../src/database/db';

describe('Assessment 04 - Insurance Access Security & Authentication', () => {
  beforeEach(() => {
    db.reset();
  });

  describe('POST /api/auth/login', () => {
    it('authenticates valid credentials and returns JWT token and user info', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'claims@insurecore.io', password: 'Password123!' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.role).toBe('claims_officer');
      expect(res.body.data.user.password_hash).toBeUndefined(); // no credential leaks!
    });

    it('rejects invalid password with 401 and safe error code', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'claims@insurecore.io', password: 'WrongPassword999' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('rejects nonexistent user email with 401', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'ghost@insurecore.io', password: 'Password123!' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Role-Based Access Control (RBAC)', () => {
    let policyholderToken: string;
    let financeToken: string;
    let claimsToken: string;

    beforeEach(async () => {
      const res1 = await request(app).post('/api/auth/login').send({ email: 'policyholder1@insurecore.io', password: 'Password123!' });
      policyholderToken = res1.body.data.token;

      const res2 = await request(app).post('/api/auth/login').send({ email: 'finance@insurecore.io', password: 'Password123!' });
      financeToken = res2.body.data.token;

      const res3 = await request(app).post('/api/auth/login').send({ email: 'claims@insurecore.io', password: 'Password123!' });
      claimsToken = res3.body.data.token;
    });

    it('prohibits policyholder from accessing audit logs (403 Forbidden)', async () => {
      const res = await request(app)
        .get('/api/audit')
        .set('Authorization', `Bearer ${policyholderToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('prohibits policyholder from executing claim payouts (403 Forbidden)', async () => {
      const res = await request(app)
        .post('/api/settlements')
        .set('Authorization', `Bearer ${policyholderToken}`)
        .send({ claimId: 'clm_002', paymentMethod: 'direct_deposit' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('prohibits claims officer from executing financial payouts', async () => {
      const res = await request(app)
        .post('/api/settlements')
        .set('Authorization', `Bearer ${claimsToken}`)
        .send({ claimId: 'clm_002', paymentMethod: 'direct_deposit' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('allows finance officer to view settlements list', async () => {
      const res = await request(app)
        .get('/api/settlements')
        .set('Authorization', `Bearer ${financeToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
  });
});
