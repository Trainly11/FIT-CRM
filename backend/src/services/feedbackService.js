import { AppError } from '../middleware/errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';

const ALLOWED_TYPES = new Set(['bug', 'idea', 'inconvenience', 'other']);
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
