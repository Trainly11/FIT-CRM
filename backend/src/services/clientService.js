import { AppError } from '../middleware/errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';

export async function getClients(userId) {
  return prisma.client.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' }
  });
}

export async function getClientById(userId, clientId) {
  const client = await prisma.client.findFirst({
    where: {
      id: Number(clientId),
      userId
    }
  });

  if (!client) {
    throw new AppError('Client not found', 404, 'CLIENT_NOT_FOUND');
  }

  return client;
}

export async function createClient(userId, data) {
  const normalized = normalizeClientData(data);

  if (!normalized.name) {
    throw new AppError('Client name is required', 400, 'CLIENT_NAME_REQUIRED');
  }

  return prisma.client.create({
    data: {
      ...normalized,
      userId
    }
  });
}

export async function updateClient(userId, clientId, updates) {
  await getClientById(userId, clientId);

  const normalized = normalizeClientData(updates, { partial: true });

  return prisma.client.update({
    where: { id: Number(clientId) },
    data: normalized
  });
}

export async function deleteClient(userId, clientId) {
  await getClientById(userId, clientId);

  await prisma.client.delete({
    where: { id: Number(clientId) }
  });

  return true;
}

function normalizeClientData(data = {}, options = {}) {
  const normalized = {};
  const isPartial = Boolean(options.partial);

  if (!isPartial || data.name !== undefined) {
    normalized.name = normalizeText(data.name);
  }

  if (!isPartial || data.phone !== undefined) {
    normalized.phone = normalizeNullableText(data.phone);
  }

  if (!isPartial || data.goal !== undefined) {
    normalized.goal = normalizeNullableText(data.goal);
  }

  if (!isPartial || data.notes !== undefined) {
    normalized.notes = normalizeNullableText(data.notes);
  }

  if (!isPartial || data.subscriptionTitle !== undefined) {
    normalized.subscriptionTitle = normalizeNullableText(data.subscriptionTitle);
  }

  if (!isPartial || data.trainingsTotal !== undefined) {
    normalized.trainingsTotal = normalizeNonNegativeInteger(data.trainingsTotal);
  }

  if (!isPartial || data.trainingsLeft !== undefined) {
    normalized.trainingsLeft = normalizeNonNegativeInteger(data.trainingsLeft);
  }

  if (!isPartial || data.subscriptionEnd !== undefined) {
    normalized.subscriptionEnd = normalizeDateOnly(data.subscriptionEnd);
  }

  return normalized;
}

function normalizeText(value) {
  return String(value || '').trim();
}

function normalizeNullableText(value) {
  const normalized = normalizeText(value);
  return normalized || null;
}

function normalizeNonNegativeInteger(value) {
  const normalized = Number(value);
  return Number.isFinite(normalized) && normalized > 0 ? Math.floor(normalized) : 0;
}

function normalizeDateOnly(value) {
  if (!value) {
    return null;
  }

  const normalized = String(value).trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    return null;
  }

  return new Date(`${normalized}T00:00:00.000Z`);
}
