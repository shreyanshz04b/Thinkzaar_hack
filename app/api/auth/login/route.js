import { v4 as uuidv4 } from 'uuid';
import prisma from '@/lib/prisma.js';
import { verifyPassword, signAccessToken, signRefreshToken } from '@/lib/auth.js';
import { loginSchema, parseBody } from '@/lib/validate.js';
import { ok, badRequest, unauthorized, tooManyRequests } from '@/lib/response.js';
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

  const { data, errors } = parseBody(loginSchema, body);
  if (errors) return badRequest('Validation failed', errors);

  const user = await prisma.user.findFirst({
    where: { email: data.email, deletedAt: null },
    select: { id: true, email: true, username: true, role: true, displayName: true, passwordHash: true, reputationScore: true },
  });

  const dummyHash = '$argon2id$v=19$m=65536,t=3,p=4$placeholder';
  const validPassword = user
    ? await verifyPassword(user.passwordHash, data.password)
    : await verifyPassword(dummyHash, data.password).catch(() => false);

  if (!user || !validPassword) {
    return unauthorized('Invalid credentials');
  }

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

  await createAuditLog({ userId: user.id, action: 'LOGIN', entity: 'User', entityId: user.id, ip });

  const { passwordHash: _, ...safeUser } = user;

  return ok({ user: safeUser, accessToken, refreshToken });
}
