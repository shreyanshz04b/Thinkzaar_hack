import { v4 as uuidv4 } from 'uuid';
import prisma from '@/lib/prisma.js';
import { hashPassword, signAccessToken, signRefreshToken } from '@/lib/auth.js';
import { registerSchema, parseBody } from '@/lib/validate.js';
import { created, badRequest, conflict, tooManyRequests, serverError } from '@/lib/response.js';
import { authRatelimit, checkRateLimit } from '@/lib/ratelimit.js';
import { getClientIp } from '@/lib/middleware.js';
import { createAuditLog } from '@/lib/audit.js';

export async function POST(req) {
  const ip = getClientIp(req);

  const { success, reset } = await checkRateLimit(authRatelimit, ip);
  if (!success) return tooManyRequests(reset);

  let body;
  try {
    body = await req.json();
  } catch {
    return badRequest('Invalid JSON');
  }

  const { data, errors } = parseBody(registerSchema, body);
  if (errors) return badRequest('Validation failed', errors);

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email: data.email }, { username: data.username }],
      deletedAt: null,
    },
    select: { email: true, username: true },
  });

  if (existing) {
    if (existing.email === data.email) return conflict('Email already in use');
    return conflict('Username already taken');
  }

  const passwordHash = await hashPassword(data.password);
  const userId = uuidv4();

  const user = await prisma.user.create({
    data: {
      id: userId,
      email: data.email,
      username: data.username,
      passwordHash,
      displayName: data.displayName || data.username,
      role: 'USER',
    },
    select: { id: true, email: true, username: true, role: true, displayName: true, createdAt: true },
  });

  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  const refreshToken = signRefreshToken({ sub: user.id });

  const refreshExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await prisma.refreshToken.create({
    data: {
      id: uuidv4(),
      token: refreshToken,
      userId: user.id,
      expiresAt: refreshExpiry,
    },
  });

  await createAuditLog({ userId: user.id, action: 'REGISTER', entity: 'User', entityId: user.id, ip });

  return created({ user, accessToken, refreshToken });
}
