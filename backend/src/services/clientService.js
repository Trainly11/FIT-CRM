import { AppError } from '../middleware/errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';

const PACKAGE_TYPES = ['sessions', 'period', 'sessions_period'];
const DEFAULT_PACKAGE_TYPE = 'sessions_period';
const SESSION_PACKAGE_TYPES = new Set(['sessions', 'sessions_period']);
const DATE_PACKAGE_TYPES = new Set(['period', 'sessions_period']);
const PACKAGE_FIELDS = [
  'packageType',
  'packageTitle',
  'totalSessions',
  'remainingSessions',
  'packageStartDate',
  'packageEndDate',
  'packagePrice',
  'packageNotes',
  'subscriptionTitle',
  'trainingsTotal',
  'trainingsLeft',
  'subscriptionEnd'
];

export async function getClients(userId, filters = {}) {
  const status = normalizeClientStatus(filters.status || (filters.includeArchived === 'true' ? 'all' : 'active'));
  const where = { userId };

  if (status === 'active') {
    where.archivedAt = null;
  }

  if (status === 'archived') {
    where.archivedAt = { not: null };
  }

  return prisma.client.findMany({
    where,
    orderBy: getClientsOrderBy(status)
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
  const currentClient = await getClientById(userId, clientId);

  const normalized = normalizeClientData(updates, { partial: true, currentClient });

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

export async function archiveClient(userId, clientId) {
  await getClientById(userId, clientId);

  return prisma.client.update({
    where: { id: Number(clientId) },
    data: {
      archivedAt: new Date()
    }
  });
}

export async function unarchiveClient(userId, clientId) {
  await getClientById(userId, clientId);

  return prisma.client.update({
    where: { id: Number(clientId) },
    data: {
      archivedAt: null
    }
  });
}

function normalizeClientData(data = {}, options = {}) {
  const normalized = {};
  const isPartial = Boolean(options.partial);
  const currentClient = options.currentClient || {};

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

  if (!isPartial || hasPackageUpdates(data)) {
    Object.assign(normalized, normalizePackageData(data, currentClient));
  }

  return normalized;
}

function normalizeClientStatus(value) {
  const status = String(value || 'active').trim().toLowerCase();
  return ['active', 'archived', 'all'].includes(status) ? status : 'active';
}

function getClientsOrderBy(status) {
  if (status === 'archived') {
    return [
      { archivedAt: 'desc' },
      { createdAt: 'desc' }
    ];
  }

  return { createdAt: 'desc' };
}

function normalizeText(value) {
  return String(value || '').trim();
}

function normalizeNullableText(value) {
  const normalized = normalizeText(value);
  return normalized || null;
}

function normalizeNullableInteger(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const normalized = Number(value);
  return Number.isFinite(normalized) ? Math.max(0, Math.floor(normalized)) : null;
}

function normalizeNullableNumber(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const normalized = Number(String(value).replace(',', '.'));
  return Number.isFinite(normalized) ? normalized : null;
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

function hasPackageUpdates(data = {}) {
  return PACKAGE_FIELDS.some(field => data[field] !== undefined);
}

function normalizePackageData(data = {}, currentClient = {}) {
  const rawPackageType = pickValue(data, currentClient, 'packageType') ?? inferPackageType(data);
  const packageType = normalizePackageType(rawPackageType);
  const hasSessions = SESSION_PACKAGE_TYPES.has(packageType);
  const packageTitle = normalizeNullableText(pickValue(data, currentClient, 'packageTitle', 'subscriptionTitle'));
  const packageStartDate = normalizeDateOnly(pickValue(data, currentClient, 'packageStartDate'));
  const packageEndDate = normalizeDateOnly(pickValue(data, currentClient, 'packageEndDate', 'subscriptionEnd'));
  const packagePrice = normalizeNullableNumber(pickValue(data, currentClient, 'packagePrice'));
  const packageNotes = normalizeNullableText(pickValue(data, currentClient, 'packageNotes'));
  let totalSessions = normalizeNullableInteger(pickValue(data, currentClient, 'totalSessions', 'trainingsTotal'));
  let remainingSessions = normalizeNullableInteger(
    pickValue(data, currentClient, 'remainingSessions', 'trainingsLeft')
    ?? totalSessions
  );

  if (!hasSessions) {
    totalSessions = null;
    remainingSessions = null;
  }

  validatePackageData({
    packageType,
    totalSessions,
    remainingSessions,
    packageEndDate
  });

  return {
    packageType,
    packageTitle,
    totalSessions,
    remainingSessions,
    packageStartDate,
    packageEndDate,
    packagePrice,
    packageNotes,
    subscriptionTitle: packageTitle,
    trainingsTotal: hasSessions ? totalSessions ?? 0 : 0,
    trainingsLeft: hasSessions ? remainingSessions ?? 0 : 0,
    subscriptionEnd: packageEndDate
  };
}

function normalizePackageType(value) {
  const normalized = String(value || '').trim();

  if (normalized && !PACKAGE_TYPES.includes(normalized)) {
    throw new AppError('Package type is invalid', 400, 'PACKAGE_TYPE_INVALID');
  }

  return PACKAGE_TYPES.includes(normalized) ? normalized : DEFAULT_PACKAGE_TYPE;
}

function validatePackageData(packageData) {
  const { packageType, totalSessions, remainingSessions, packageEndDate } = packageData;
  const hasSessions = SESSION_PACKAGE_TYPES.has(packageType);
  const hasRequiredEndDate = DATE_PACKAGE_TYPES.has(packageType);

  if (hasSessions) {
    if (!Number.isInteger(totalSessions) || totalSessions <= 0) {
      throw new AppError('Package sessions count is required', 400, 'PACKAGE_SESSIONS_REQUIRED');
    }

    if (!Number.isInteger(remainingSessions) || remainingSessions < 0 || remainingSessions > totalSessions) {
      throw new AppError('Remaining sessions must be between 0 and total sessions', 400, 'PACKAGE_REMAINING_INVALID');
    }
  }

  if (hasRequiredEndDate && !packageEndDate) {
    throw new AppError('Package end date is required', 400, 'PACKAGE_END_DATE_REQUIRED');
  }
}

function pickValue(data, currentClient, primaryKey, legacyKey = primaryKey) {
  if (data[primaryKey] !== undefined) {
    return data[primaryKey];
  }

  if (legacyKey !== primaryKey && data[legacyKey] !== undefined) {
    return data[legacyKey];
  }

  if (currentClient[primaryKey] !== undefined) {
    return currentClient[primaryKey];
  }

  if (legacyKey !== primaryKey && currentClient[legacyKey] !== undefined) {
    return currentClient[legacyKey];
  }

  return undefined;
}

function inferPackageType(data = {}) {
  const totalSessions = normalizeNullableInteger(data.totalSessions ?? data.trainingsTotal);
  const endDate = normalizeDateOnly(data.packageEndDate ?? data.subscriptionEnd);

  if (totalSessions && endDate) {
    return 'sessions_period';
  }

  if (totalSessions) {
    return 'sessions';
  }

  if (endDate) {
    return 'period';
  }

  return DEFAULT_PACKAGE_TYPE;
}
