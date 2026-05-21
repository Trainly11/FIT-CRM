import dotenv from 'dotenv';

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  adminEmail: process.env.ADMIN_EMAIL || 'mtnvch@mail.ru',
  resendApiKey: process.env.RESEND_API_KEY,
  emailFrom: process.env.EMAIL_FROM || 'Trainly <noreply@send.mitunevich.ru>',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173'
};

export function validateEnv() {
  const missing = [];

  if (!env.databaseUrl) missing.push('DATABASE_URL');
  if (!env.jwtSecret) missing.push('JWT_SECRET');

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  if (env.nodeEnv === 'production') {
    if (env.jwtSecret === 'dev-secret-change-later') {
      throw new Error('JWT_SECRET must be changed for production');
    }

    if (!env.corsOrigin || env.corsOrigin === '*') {
      throw new Error('CORS_ORIGIN must be set to the frontend production domain in production');
    }

    if (!env.resendApiKey) {
      throw new Error('RESEND_API_KEY must be set in production');
    }

    if (!process.env.EMAIL_FROM) {
      throw new Error('EMAIL_FROM must be set in production');
    }

    if (!process.env.FRONTEND_URL) {
      throw new Error('FRONTEND_URL must be set in production');
    }
  }
}
