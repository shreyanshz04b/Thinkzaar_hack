import prisma from '@/lib/prisma.js';
import { ok, badRequest } from '@/lib/response.js';
import { createAuditLog } from '@/lib/audit.js';
import { getClientIp } from '@/lib/middleware.js';
import { verifyRefreshToken } from '@/lib/auth.js';

export async function POST(req) {
  const ip = getClientIp(req);
  let body;
  try {
    body = await req.json();
  } catch {
    return badRequest('Invalid JSON');
  }

  const { refreshToken } = body;
  if (!refreshToken || typeof refreshToken !== 'string') {
    return ok({ message: 'Logged out' });
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    return ok({ message: 'Logged out' });
  }

  await prisma.refreshToken.updateMany({
    where: { token: refreshToken, userId: decoded.sub, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  await createAuditLog({ userId: decoded.sub, action: 'LOGOUT', entity: 'User', entityId: decoded.sub, ip });

  return ok({ message: 'Logged out' });
}
