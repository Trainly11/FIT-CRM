import { env } from '../config/env.js';
import { AppError } from './errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export async function adminMiddleware(req, res, next) {
  try {
    const adminEmail = normalizeEmail(env.adminEmail);
    const userEmail = normalizeEmail(req.user?.email || await getUserEmail(req.user?.id));

    if (!adminEmail || userEmail !== adminEmail) {
      next(new AppError('Admin access is required', 403, 'ADMIN_ACCESS_REQUIRED'));
      return;
    }

    next();
  } catch (error) {
    next(error);
  }
}

async function getUserEmail(userId) {
  if (!userId) {
    return '';
  }

  const user = await prisma.user.findUnique({
    where: {
      id: Number(userId)
    },
    select: {
      email: true
    }
  });

  return user?.email || '';
}
