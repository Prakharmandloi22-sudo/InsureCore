import dotenv from 'dotenv';
dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  apiBaseUrl: process.env.API_BASE_URL || 'http://localhost:5000',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:3000',
  jwt: {
    secret: process.env.JWT_SECRET || 'insurecore_jwt_super_secret_dev_key_change_in_prod_2026',
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    refreshSecret: process.env.REFRESH_TOKEN_SECRET || 'insurecore_refresh_token_dev_key_2026',
    refreshExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d',
  },
  database: {
    url: process.env.DATABASE_URL || 'postgresql://insurecore_user:insurecore_secure_pass@localhost:5432/insurecore_db',
  },
  pythonService: {
    url: process.env.PYTHON_SERVICE_URL || 'http://localhost:8001',
  },
  storage: {
    uploadDir: process.env.STORAGE_UPLOAD_DIR || './storage/uploads',
    maxSizeBytes: (parseInt(process.env.STORAGE_MAX_FILE_SIZE_MB || '15', 10)) * 1024 * 1024,
  },
  integrations: {
    paymentWebhookSecret: process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET || 'whsec_insurecore_payment_mock_test_key',
    idVerificationApiKey: process.env.ID_VERIFICATION_API_KEY || 'mock_id_sandbox_key_2026',
  }
};
