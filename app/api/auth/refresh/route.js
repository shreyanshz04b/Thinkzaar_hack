import { v4 as uuidv4 } from 'uuid';
import prisma from '@/lib/prisma.js';
import { verifyRefreshToken, signAccessToken, signRefreshToken } from '@/lib/auth.js';
import { ok, badRequest, unauthorized } from '@/lib/response.js';

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return badRequest('Invalid JSON');
  }

  const { refreshToken } = body;
  if (!refreshToken || typeof refreshToken !== 'string') {
    return badRequest('refreshToken required');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    return unauthorized('Invalid or expired refresh token');
  }

  const stored = await prisma.refreshToken.findFirst({
    where: {
      token: refreshToken,
      userId: decoded.sub,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: { id: true, userId: true },
  });

  if (!stored) return unauthorized('Refresh token revoked or expired');

  const user = await prisma.user.findFirst({
    where: { id: decoded.sub, deletedAt: null },
    select: { id: true, role: true },
  });

  if (!user) return unauthorized('User not found');

  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

  const newAccessToken = signAccessToken({ sub: user.id, role: user.role });
  const newRefreshToken = signRefreshToken({ sub: user.id });

  const refreshExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await prisma.refreshToken.create({
    data: {
      id: uuidv4(),
      token: newRefreshToken,
      userId: user.id,
      expiresAt: refreshExpiry,
    },
  });

  return ok({ accessToken: newAccessToken, refreshToken: newRefreshToken });
}
