import { AppError } from '../middleware/errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';

const ALLOWED_TYPES = new Set(['bug', 'idea', 'inconvenience', 'other']);
const ALLOWED_STATUSES = new Set(['new', 'reviewed', 'resolved']);
const DEFAULT_STATUS = 'new';
const MAX_MESSAGE_LENGTH = 5000;
const MAX_PAGE_LENGTH = 300;

export async function createFeedback(userId, data = {}) {
  const normalized = normalizeFeedbackInput(data);

  if (!normalized.message) {
    throw new AppError('Feedback message is required', 400, 'FEEDBACK_MESSAGE_REQUIRED');
  }

  if (!ALLOWED_TYPES.has(normalized.type)) {
    throw new AppError('Feedback type is invalid', 400, 'FEEDBACK_TYPE_INVALID');
  }

  return prisma.feedback.create({
    data: {
      userId,
      type: normalized.type,
      message: normalized.message,
      page: normalized.page,
      status: DEFAULT_STATUS
    }
  });
}

export async function getFeedbackList() {
  return prisma.feedback.findMany({
    orderBy: {
      createdAt: 'desc'
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true
        }
      }
    }
  });
}

export async function updateFeedbackStatus(feedbackId, status) {
  const id = Number(feedbackId);
  const normalizedStatus = normalizeText(status);

  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Feedback not found', 404, 'FEEDBACK_NOT_FOUND');
  }

  if (!ALLOWED_STATUSES.has(normalizedStatus)) {
    throw new AppError('Feedback status is invalid', 400, 'FEEDBACK_STATUS_INVALID');
  }

  const feedback = await prisma.feedback.findUnique({
    where: {
      id
    }
  });

  if (!feedback) {
    throw new AppError('Feedback not found', 404, 'FEEDBACK_NOT_FOUND');
  }

  return prisma.feedback.update({
    where: {
      id: feedback.id
    },
    data: {
      status: normalizedStatus
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true
        }
      }
    }
  });
}

function normalizeFeedbackInput(data = {}) {
  return {
    type: normalizeText(data.type || 'other'),
    message: normalizeText(data.message).slice(0, MAX_MESSAGE_LENGTH),
    page: normalizeNullableText(data.page, MAX_PAGE_LENGTH)
  };
}

function normalizeText(value) {
  return String(value || '').trim();
}

function normalizeNullableText(value, maxLength) {
  const normalized = normalizeText(value).slice(0, maxLength);
  return normalized || null;
}
