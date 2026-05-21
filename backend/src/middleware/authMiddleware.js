import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';

export async function authMiddleware(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw new AppError('Authorization token is required', 401, 'AUTH_TOKEN_REQUIRED');
    }

    const payload = jwt.verify(token, env.jwtSecret);
    const user = await prisma.user.findUnique({
      where: { id: Number(payload.userId) },
      select: { id: true, email: true, emailVerified: true, name: true, createdAt: true, updatedAt: true }
    });

    if (!user) {
      throw new AppError('User not found', 401, 'AUTH_USER_NOT_FOUND');
    }

    if (!user.emailVerified) {
      throw new AppError('Email verification is required', 403, 'EMAIL_VERIFICATION_REQUIRED');
    }

    req.user = user;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }

    next(new AppError('Invalid or expired token', 401, 'AUTH_INVALID_TOKEN'));
  }
}
