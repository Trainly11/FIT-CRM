import dotenv from 'dotenv';

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  adminEmail: process.env.ADMIN_EMAIL || 'mtnvch@mail.ru'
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
  }
}
