import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';

const SALT_ROUNDS = 12;

export async function registerUser(data) {
  const email = normalizeEmail(data.email);
  const password = String(data.password || '');
  const name = normalizeNullableText(data.name);

  if (!email || !password) {
    throw new AppError('Email and password are required', 400, 'AUTH_VALIDATION_ERROR');
  }

  if (password.length < 8) {
    throw new AppError('Password must be at least 8 characters', 400, 'AUTH_PASSWORD_TOO_SHORT');
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });

  if (existingUser) {
    throw new AppError('User with this email already exists', 409, 'AUTH_EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await prisma.user.create({
    data: { email, passwordHash, name },
    select: publicUserSelect()
  });

  return {
    user,
    token: createToken(user.id)
  };
}

export async function loginUser(data) {
  const email = normalizeEmail(data.email);
  const password = String(data.password || '');

  if (!email || !password) {
    throw new AppError('Email and password are required', 400, 'AUTH_VALIDATION_ERROR');
  }

  const userWithPassword = await prisma.user.findUnique({ where: { email } });

  if (!userWithPassword) {
    throw new AppError('Invalid email or password', 401, 'AUTH_INVALID_CREDENTIALS');
  }

  const isPasswordValid = await bcrypt.compare(password, userWithPassword.passwordHash);

  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401, 'AUTH_INVALID_CREDENTIALS');
  }

  const { passwordHash, ...user } = userWithPassword;

  return {
    user,
    token: createToken(user.id)
  };
}

export function getCurrentUser(user) {
  return { user };
}

function createToken(userId) {
  return jwt.sign({ userId }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function normalizeNullableText(value) {
  const normalized = String(value || '').trim();
  return normalized || null;
}

function publicUserSelect() {
  return {
    id: true,
    email: true,
    name: true,
    createdAt: true,
    updatedAt: true
  };
}
