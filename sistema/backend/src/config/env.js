const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const config = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  supabase: {
    url: (process.env.SUPABASE_URL || '').trim(),
    key: (process.env.SUPABASE_KEY || '').trim()
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'saep_vetcare_jwt_secret_key_2026_3f9c2a8b1d4e7f0a9c5b3d1e',
    expiresIn: process.env.JWT_EXPIRES_IN || '8h'
  },
  cpfEncryptionKey:
    process.env.CPF_ENCRYPTION_KEY ||
    '4a8f1c9e3b7d2056a1e8c4f9b2d7036e8a5c1f4d9b2e7038a6c4f1d8e9b20573'
};

module.exports = config;
