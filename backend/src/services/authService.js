import bcrypt from 'bcrypt';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';
import * as emailService from './emailService.js';

const SALT_ROUNDS = 12;
const VERIFICATION_TOKEN_TTL_HOURS = 24;
const RESEND_COOLDOWN_MS = 60 * 1000;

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

  let createdUser;
  let verificationToken;

  try {
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const result = await prisma.$transaction(async tx => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          name,
          emailVerified: false
        },
        select: publicUserSelect()
      });

      const token = await createVerificationToken(tx, user.id);
      return { user, token };
    });

    createdUser = result.user;
    verificationToken = result.token;
    await emailService.sendVerificationEmail({ email: createdUser.email, token: verificationToken });
  } catch (error) {
    if (createdUser?.id) {
      await prisma.user.delete({ where: { id: createdUser.id } }).catch(() => {});
    }

    throw error;
  }

  return {
    emailVerificationRequired: true,
    email: createdUser.email,
    message: 'Аккаунт создан. Проверьте email для подтверждения.'
  };
}

export async function verifyEmail(tokenValue) {
  const token = String(tokenValue || '').trim();

  if (!token) {
    throw new AppError('Verification token is required', 400, 'EMAIL_VERIFICATION_TOKEN_REQUIRED');
  }

  const verificationToken = await prisma.emailVerificationToken.findUnique({
    where: { token },
    include: { user: true }
  });

  if (!verificationToken) {
    throw new AppError('Verification token is invalid', 400, 'EMAIL_VERIFICATION_TOKEN_INVALID');
  }

  if (verificationToken.expiresAt.getTime() < Date.now()) {
    await prisma.emailVerificationToken.delete({ where: { id: verificationToken.id } }).catch(() => {});
    throw new AppError('Verification token has expired', 400, 'EMAIL_VERIFICATION_TOKEN_EXPIRED');
  }

  if (!verificationToken.user) {
    throw new AppError('User not found', 404, 'AUTH_USER_NOT_FOUND');
  }

  const user = await prisma.$transaction(async tx => {
    const updatedUser = await tx.user.update({
      where: { id: verificationToken.userId },
      data: { emailVerified: true },
      select: publicUserSelect()
    });

    await tx.emailVerificationToken.deleteMany({
      where: { userId: verificationToken.userId }
    });

    return updatedUser;
  });

  return {
    user,
    message: 'Email подтверждён. Теперь вы можете войти.'
  };
}

export async function resendVerificationEmail(data) {
  const email = normalizeEmail(data.email);

  if (!email) {
    throw new AppError('Email is required', 400, 'AUTH_VALIDATION_ERROR');
  }

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    return {
      email,
      message: 'Если аккаунт существует и email ещё не подтверждён, мы отправили письмо.'
    };
  }

  if (user.emailVerified) {
    return {
      email,
      emailVerified: true,
      message: 'Email уже подтверждён. Вы можете войти.'
    };
  }

  const latestToken = await prisma.emailVerificationToken.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' }
  });

  if (latestToken && Date.now() - latestToken.createdAt.getTime() < RESEND_COOLDOWN_MS) {
    throw new AppError('Verification email was sent recently. Try again in a minute.', 429, 'EMAIL_VERIFICATION_RATE_LIMITED');
  }

  const verificationToken = await prisma.$transaction(async tx => {
    await tx.emailVerificationToken.deleteMany({
      where: { userId: user.id }
    });

    return createVerificationToken(tx, user.id);
  });

  await emailService.sendVerificationEmail({ email: user.email, token: verificationToken });

  return {
    email: user.email,
    emailVerificationRequired: true,
    message: 'Письмо для подтверждения отправлено повторно.'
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

  if (!userWithPassword.emailVerified) {
    return {
      emailVerificationRequired: true,
      email: userWithPassword.email,
      message: 'Подтвердите email, чтобы войти в Trainly.'
    };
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

async function createVerificationToken(tx, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + VERIFICATION_TOKEN_TTL_HOURS * 60 * 60 * 1000);

  await tx.emailVerificationToken.create({
    data: {
      userId,
      token,
      expiresAt
    }
  });

  return token;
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
    emailVerified: true,
    name: true,
    createdAt: true,
    updatedAt: true
  };
}
